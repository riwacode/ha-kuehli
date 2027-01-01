"""Kühli: Vorrat mit Haltbarkeit, Barcodes und Einkaufszettel."""
from __future__ import annotations

from hashlib import sha256
from pathlib import Path

from homeassistant.components import panel_custom
from homeassistant.components.frontend import add_extra_js_url, async_remove_panel
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.typing import ConfigType

from .const import CONF_LIST, DOMAIN, TITLE
from .runtime import SIGNAL, KuehliConfigEntry, KuehliRuntime, store
from .websocket import async_register

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
CARD = Path(__file__).parent / "frontend" / "kuehli.js"
CARD_URL = f"/{DOMAIN}_static/kuehli.js"


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Karte ausliefern und Befehle anmelden, einmal je Start."""
    await hass.http.async_register_static_paths([StaticPathConfig(CARD_URL, str(CARD), True)])
    # Der Inhalt bestimmt die Adresse: Nach einem Update lädt jedes Handy die neue Karte.
    digest = sha256(await hass.async_add_executor_job(CARD.read_bytes)).hexdigest()[:10]
    hass.data[DOMAIN] = f"{CARD_URL}?v={digest}"
    async_register(hass)
    return True


def _platforms(entry: ConfigEntry) -> list[Platform]:
    """Eine eigene Liste gibt es nur, wenn keine vorhandene gewählt ist."""
    return [Platform.SENSOR] if entry.options.get(CONF_LIST) else [Platform.SENSOR, Platform.TODO]


async def async_setup_entry(hass: HomeAssistant, entry: KuehliConfigEntry) -> bool:
    runtime = KuehliRuntime(hass, entry)
    await runtime.async_load()
    entry.runtime_data = runtime
    runtime.platforms = _platforms(entry)
    await hass.config_entries.async_forward_entry_setups(entry, runtime.platforms)
    add_extra_js_url(hass, hass.data[DOMAIN])
    await panel_custom.async_register_panel(
        hass, frontend_url_path=DOMAIN, webcomponent_name="kuehli-panel", module_url=hass.data[DOMAIN],
        sidebar_title=TITLE, sidebar_icon="mdi:fridge-outline", config={},
    )
    entry.async_on_unload(lambda: async_remove_panel(hass, DOMAIN))
    entry.async_on_unload(entry.add_update_listener(_async_reload))
    # Offene Karten erfahren, wenn Kühli geht oder wiederkommt
    entry.async_on_state_change(lambda: async_dispatcher_send(hass, SIGNAL))
    return True


async def _async_reload(hass: HomeAssistant, entry: ConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: KuehliConfigEntry) -> bool:
    if ok := await hass.config_entries.async_unload_platforms(entry, entry.runtime_data.platforms):
        await entry.runtime_data.async_save_now()
    return ok


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Kühli entfernen heißt: Der Vorrat ist weg."""
    await store(hass).async_remove()
