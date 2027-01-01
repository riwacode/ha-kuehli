"""Hält den Vorrat im Speicher, sichert ihn und sagt allen Bescheid, wenn sich etwas ändert."""
from __future__ import annotations

from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.storage import Store

from .const import CONF_LIST, CONF_RECIPE_SENSOR, CONF_RECIPE_TOPIC, DOMAIN, TITLE
from .pantry import Pantry

SIGNAL = f"{DOMAIN}_changed"
type KuehliConfigEntry = ConfigEntry[KuehliRuntime]


def store(hass: HomeAssistant) -> Store[dict[str, Any]]:
    return Store(hass, 1, DOMAIN)


class KuehliRuntime:
    def __init__(self, hass: HomeAssistant, entry: KuehliConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.pantry = Pantry()
        self.platforms: list[Platform] = []
        self.device = DeviceInfo(identifiers={(DOMAIN, entry.entry_id)}, name=TITLE, entry_type=DeviceEntryType.SERVICE)
        self._store = store(hass)

    async def async_load(self) -> None:
        self.pantry = Pantry(await self._store.async_load(), self.hass.config.language)

    async def async_save_now(self) -> None:
        await self._store.async_save(self.pantry.data)

    @callback
    def changed(self) -> None:
        """Nach jeder Änderung: gleich sichern, dann Karten, Sensor und Liste auffrischen."""
        self._store.async_delay_save(lambda: self.pantry.data, 1)
        async_dispatcher_send(self.hass, SIGNAL)

    # --- Einkaufszettel (eigene Liste oder eine vorhandene) ---
    @property
    def list_id(self) -> str | None:
        return self.entry.options.get(CONF_LIST) or er.async_get(self.hass).async_get_entity_id(
            Platform.TODO, DOMAIN, f"{self.entry.entry_id}_list")

    async def _todo(self, service: str, data: dict[str, Any], answer: bool = False) -> Any:
        return await self.hass.services.async_call(
            "todo", service, data, target={"entity_id": self.list_id}, blocking=True, return_response=answer)

    async def _items(self, name: str) -> list[dict[str, Any]]:
        found = await self._todo("get_items", {"status": ["needs_action", "completed"]}, True)
        return [i for i in found[self.list_id]["items"] if i["summary"].strip().casefold() == name.strip().casefold()]

    async def list_add(self, name: str) -> str | None:
        """Nummer des neuen Eintrags, None wenn es schon draufsteht. Erledigtes wird wieder offen statt doppelt."""
        items = await self._items(name)
        if any(i["status"] == "needs_action" for i in items):
            return None
        if items:
            await self._todo("update_item", {"item": items[0]["uid"], "status": "needs_action"})
            return items[0]["uid"]
        await self._todo("add_item", {"item": name})
        return next((i["uid"] for i in await self._items(name) if i["status"] == "needs_action"), None)

    async def list_done(self, name: str) -> str | None:
        for i in await self._items(name):
            if i["status"] == "needs_action":
                await self._todo("update_item", {"item": i["uid"], "status": "completed"})
                return i["uid"]
        return None

    async def list_undo(self, listed: list[str], checked: list[str]) -> None:
        for uid in listed:
            await self._todo("remove_item", {"item": uid})
        for uid in checked:
            await self._todo("update_item", {"item": uid, "status": "needs_action"})

    @callback
    def snapshot(self) -> dict[str, Any]:
        o = self.entry.options
        return {**self.pantry.snapshot(), "config": {
            "list": self.list_id, "recipe_sensor": o.get(CONF_RECIPE_SENSOR), "recipe_topic": o.get(CONF_RECIPE_TOPIC)}}
