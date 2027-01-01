"""Einrichten ohne Fragen, alles Weitere ist freiwillig und steht in den Optionen."""
from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry, ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers import entity_registry as er, selector

from .const import CONF_LIST, CONF_RECIPE_SENSOR, CONF_RECIPE_TOPIC, DOMAIN, TITLE


class KuehliConfigFlow(ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is None:
            return self.async_show_form(step_id="user")
        return self.async_create_entry(title=TITLE, data={})

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return KuehliOptionsFlow()


class KuehliOptionsFlow(OptionsFlow):
    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(data={k: v for k, v in user_input.items() if v})
        own = [e.entity_id for e in er.async_entries_for_config_entry(er.async_get(self.hass), self.config_entry.entry_id)]
        schema = vol.Schema({
            vol.Optional(CONF_LIST): selector.EntitySelector(selector.EntitySelectorConfig(domain="todo", exclude_entities=own)),
            vol.Optional(CONF_RECIPE_SENSOR): selector.EntitySelector(selector.EntitySelectorConfig(domain="sensor", exclude_entities=own)),
            vol.Optional(CONF_RECIPE_TOPIC): selector.TextSelector(),
        })
        return self.async_show_form(
            step_id="init", data_schema=self.add_suggested_values_to_schema(schema, self.config_entry.options))
