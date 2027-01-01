"""Sensor: Wie viel läuft bald ab? Die Liste steht in den Attributen, praktisch für Benachrichtigungen."""
from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.event import async_track_time_change
from homeassistant.util import dt as dt_util

from .const import DUE_DAYS
from .runtime import SIGNAL, KuehliConfigEntry, KuehliRuntime


async def async_setup_entry(hass: HomeAssistant, entry: KuehliConfigEntry, add: AddConfigEntryEntitiesCallback) -> None:
    add([DueSensor(entry.runtime_data)])


class DueSensor(SensorEntity):
    _attr_has_entity_name = True
    _attr_translation_key = "due"
    _attr_should_poll = False
    _attr_icon = "mdi:food-off-outline"
    _unrecorded_attributes = frozenset({"items"})

    def __init__(self, runtime: KuehliRuntime) -> None:
        self._rt = runtime
        self._attr_device_info = runtime.device
        self._attr_unique_id = f"{runtime.entry.entry_id}_due"
        self._calc()

    @callback
    def _calc(self) -> None:
        items = self._rt.pantry.due(dt_util.now().date(), DUE_DAYS)
        self._attr_native_value = len(items)
        self._attr_extra_state_attributes = {"items": items}

    @callback
    def _update(self, *_: Any) -> None:
        self._calc()
        self.async_write_ha_state()

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL, self._update))
        self.async_on_remove(async_track_time_change(self.hass, self._update, hour=0, minute=0, second=5))
