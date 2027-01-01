"""Befehle der Karte. Jeder angemeldete Benutzer darf buchen, übernehmen darf nur ein Administrator."""
from __future__ import annotations

from collections.abc import Callable
from datetime import date
from functools import wraps
import logging
import math
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.websocket_api import ActiveConnection
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from .const import DOMAIN
from .lookup import async_lookup
from .pantry import PantryError
from .runtime import SIGNAL, KuehliRuntime

_LOGGER = logging.getLogger(__name__)


def _finite(v: Any) -> float:
    if isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v):
        raise vol.Invalid("Zahl erwartet")
    return v


def _whole(v: Any) -> int:
    if type(v) is not int:  # bool ist in Python auch ein int
        raise vol.Invalid("Ganze Zahl erwartet")
    return v


def _day(v: Any) -> str | None:
    if v is None:
        return None
    try:
        return date.fromisoformat(v).isoformat()
    except (TypeError, ValueError) as err:
        raise vol.Invalid("Datum erwartet") from err


ID = vol.All(_whole, vol.Range(min=1))
NAME = vol.All(str, vol.Strip, vol.Length(min=1, max=100))
SIZE = vol.Any(None, vol.All(str, vol.Strip, vol.Length(min=1, max=20)))
CODE = vol.All(str, vol.Match(r"^\d{8,14}$"))
AMOUNT = vol.All(_finite, vol.Range(min=0, min_included=False, max=999))
REST = vol.All(_finite, vol.Range(min=0, min_included=False, max=1))
STEP = {vol.Required("op"): vol.In(["consume", "open"]), vol.Required("entry"): ID, vol.Optional("amount"): AMOUNT}


@callback
def _runtime(hass: HomeAssistant) -> KuehliRuntime:
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    if not entries:
        raise PantryError("Kühli ist gerade nicht eingerichtet.")
    return entries[0].runtime_data


def _command(schema: dict[Any, Any], admin: bool = False) -> Callable:
    """Eingaben prüfen und Fehler so melden, dass die Karte sie anzeigen kann."""
    def decorate(func: Callable) -> Callable:
        name = f"{DOMAIN}/{func.__name__}"

        @wraps(func)
        async def run(hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]) -> None:
            data = {k: v for k, v in msg.items() if k not in ("id", "type")}
            try:
                connection.send_result(msg["id"], await func(hass, _runtime(hass), **data))
            except PantryError as err:
                connection.send_error(msg["id"], DOMAIN, str(err))

        handler = websocket_api.async_response(run)
        if admin:
            handler = websocket_api.require_admin(handler)
        return websocket_api.websocket_command({vol.Required("type"): name, **schema})(handler)
    return decorate


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/subscribe"})
@callback
def subscribe(hass: HomeAssistant, connection: ActiveConnection, msg: dict[str, Any]) -> None:
    """Ganzen Vorrat schicken, jetzt und nach jeder Änderung. Läuft weiter, wenn Kühli neu geladen wird."""
    @callback
    def send() -> None:
        try:
            event = _runtime(hass).snapshot()
        except PantryError as err:
            event = {"error": str(err)}
        connection.send_event(msg["id"], event)

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(hass, SIGNAL, send)
    connection.send_result(msg["id"])
    send()


@_command({})
async def get(hass: HomeAssistant, rt: KuehliRuntime) -> dict[str, Any]:
    return rt.snapshot()


async def _list(rt: KuehliRuntime, tx: int, key: str, names: list[str]) -> dict[str, Any]:
    """Einkaufszettel nachziehen. Geht das nicht, bleibt die Buchung trotzdem gültig."""
    done: list[str] = []
    out: dict[str, Any] = {key: []}
    for name in names:
        try:
            if uid := await (rt.list_add if key == "listed" else rt.list_done)(name):
                done.append(uid)
                out[key].append(name)
        except Exception:  # noqa: BLE001  # die Liste kann von jeder Integration kommen
            _LOGGER.warning("Einkaufszettel nicht erreichbar", exc_info=True)
            out["list_error"] = True
    if done:
        try:
            rt.pantry.transaction(tx)[key] = done
            rt.changed()
        except PantryError:
            pass  # inzwischen schon zurückgenommen
    return out


@_command({
    vol.Required("name"): NAME, vol.Required("amount"): vol.All(_whole, vol.Range(min=1, max=99)), vol.Required("date"): _day,
    vol.Optional("product_id"): ID, vol.Optional("location_id"): ID, vol.Optional("location"): NAME,
    vol.Optional("size"): SIZE, vol.Optional("code"): CODE, vol.Optional("keep"): bool,
    vol.Optional("house"): vol.Any(None, bool), vol.Optional("strict"): bool,
})
async def add(hass: HomeAssistant, rt: KuehliRuntime, **data: Any) -> dict[str, Any]:
    result = rt.pantry.add(**data)
    rt.changed()
    return {**result, **await _list(rt, result["tx"], "checked", [result["product"]])}


@_command({vol.Required("steps"): vol.All([STEP], vol.Length(min=1, max=50))})
async def book(hass: HomeAssistant, rt: KuehliRuntime, steps: list[dict[str, Any]]) -> dict[str, Any]:
    result = rt.pantry.book(steps)
    rt.changed()
    used = any(s["op"] == "consume" for s in steps)
    return {**result, **await _list(rt, result["tx"], "listed", [p["name"] for p in result["products"] if used and p["left"] < p["min"]])}


@_command({
    vol.Required("entry_id"): ID, vol.Required("size"): SIZE, vol.Optional("count"): vol.All(_whole, vol.Range(min=1)),
    vol.Optional("rest"): REST, vol.Optional("code"): CODE, vol.Optional("date"): _day, vol.Optional("location_id"): ID,
})
async def measure(hass: HomeAssistant, rt: KuehliRuntime, **data: Any) -> dict[str, Any]:
    result = rt.pantry.measure(**data)
    rt.changed()
    return result


@_command({vol.Required("tx"): ID})
async def undo(hass: HomeAssistant, rt: KuehliRuntime, tx: int) -> dict[str, Any]:
    old = rt.pantry.undo(tx)
    rt.changed()
    try:
        await rt.list_undo(old.get("listed", []), old.get("checked", []))
    except Exception:  # noqa: BLE001
        _LOGGER.warning("Einkaufszettel nicht erreichbar", exc_info=True)
        return {"list_error": True}
    return {}


@_command({
    vol.Required("product_id"): ID, vol.Optional("name"): NAME, vol.Optional("min"): vol.All(_whole, vol.Range(min=0, max=99)),
    vol.Optional("house"): bool, vol.Optional("strict"): bool,
})
async def update_product(hass: HomeAssistant, rt: KuehliRuntime, product_id: int, **change: Any) -> None:
    rt.pantry.update_product(product_id, **change)
    rt.changed()


@_command({vol.Required("product_id"): ID})
async def delete_product(hass: HomeAssistant, rt: KuehliRuntime, product_id: int) -> None:
    rt.pantry.delete_product(product_id)
    rt.changed()


@_command({vol.Required("location_id"): ID, vol.Required("name"): NAME})
async def rename_location(hass: HomeAssistant, rt: KuehliRuntime, location_id: int, name: str) -> None:
    rt.pantry.rename_location(location_id, name)
    rt.changed()


@_command({vol.Required("location_id"): ID})
async def delete_location(hass: HomeAssistant, rt: KuehliRuntime, location_id: int) -> None:
    rt.pantry.delete_location(location_id)
    rt.changed()


@_command({vol.Required("code"): CODE})
async def lookup(hass: HomeAssistant, rt: KuehliRuntime, code: str) -> dict[str, str]:
    return await async_lookup(hass, code)


@_command({vol.Required("data"): {
    vol.Required("products"): [{
        vol.Required("id"): ID, vol.Required("name"): NAME, vol.Required("location_id"): ID, vol.Required("min"): vol.All(_whole, vol.Range(min=0)),
        vol.Required("house"): vol.Any(None, bool), vol.Required("strict"): bool, vol.Required("undated"): bool, vol.Required("sizes"): [NAME]}],
    vol.Required("locations"): [{vol.Required("id"): ID, vol.Required("name"): NAME}],
    vol.Required("barcodes"): [{vol.Required("code"): vol.All(str, vol.Length(min=1, max=40)), vol.Required("product_id"): ID, vol.Required("size"): SIZE}],
    vol.Required("stock"): [{
        vol.Required("id"): ID, vol.Required("product_id"): ID, vol.Required("location_id"): ID, vol.Required("amount"): AMOUNT,
        vol.Required("date"): _day, vol.Required("open"): bool, vol.Required("size"): SIZE}],
}}, admin=True)
async def load(hass: HomeAssistant, rt: KuehliRuntime, data: dict[str, Any]) -> None:
    rt.pantry.load(data)
    rt.changed()


@callback
def async_register(hass: HomeAssistant) -> None:
    for command in (subscribe, get, add, book, measure, undo, update_product, delete_product,
                    rename_location, delete_location, lookup, load):
        websocket_api.async_register_command(hass, command)
