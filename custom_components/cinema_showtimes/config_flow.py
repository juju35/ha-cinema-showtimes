"""One installation, multiple independent cinemas."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant import config_entries
from homeassistant.config_entries import ConfigFlowResult
from homeassistant.core import callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import SelectSelector, SelectSelectorConfig, SelectSelectorMode

from .api import ERRORS, Client
from .const import CONF_BOBINE, CONF_INTERVAL, CONF_THEATERS, DEFAULT_INTERVAL, DOMAIN


def choices(items: dict[str, dict[str, str]]) -> SelectSelector:
    """A list of cinemas to tick."""
    return SelectSelector(
        SelectSelectorConfig(
            options=[
                {"value": key, "label": f"{item['name']} — {item['city']} ({item['zip']})"}
                for key, item in items.items()
            ],
            multiple=True,
            mode=SelectSelectorMode.LIST,
        )
    )


class Search:
    """The search for cinemas, the same at the installation and in the options."""

    current: dict[str, Any] | None = None

    async def async_step_nearby(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return await self.search("nearby", user_input)

    async def async_step_city(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return await self.search("city", user_input)

    async def async_step_name(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return await self.search("name", user_input)

    async def search(self, mode: str, user_input: dict[str, Any] | None) -> ConfigFlowResult:
        """Ask what to look for, then look for it."""
        errors = {}
        schema = (
            {vol.Required("radius", default=10): vol.In([5, 10, 20, 30])}
            if mode == "nearby"
            else {vol.Required("query"): vol.All(str, str.strip, vol.Length(min=2, max=100))}
        )
        if user_input:
            client = Client(async_get_clientsession(self.hass))
            try:
                results = (
                    await client.around(self.hass, user_input["radius"])
                    if mode == "nearby"
                    else await client.search(user_input["query"])
                )
            except OverflowError:
                errors["base"] = "large"
            except ERRORS:
                errors["base"] = "cannot_connect"
            else:
                self.found = {
                    k: {i: v[i] for i in ("name", "city", "zip")}
                    for k, v in results.items()
                    if not self.current or k not in self.current[CONF_THEATERS]
                }
                if self.found:
                    return await self.async_step_pick()
                errors["base"] = "empty"
        return self.async_show_form(step_id=mode, data_schema=vol.Schema(schema), errors=errors)

    async def async_step_pick(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input and user_input[CONF_THEATERS]:
            new = {k: self.found[k] for k in user_input[CONF_THEATERS] if k in self.found}
            if new:
                if self.current is None:
                    return self.async_create_entry(
                        title="Cinema Showtimes",
                        data={},
                        options={CONF_THEATERS: new, CONF_INTERVAL: DEFAULT_INTERVAL, CONF_BOBINE: True},
                    )
                return self.async_create_entry(
                    title="", data={**self.current, CONF_THEATERS: {**self.current[CONF_THEATERS], **new}}
                )
        return self.async_show_form(
            step_id="pick",
            data_schema=vol.Schema({vol.Required(CONF_THEATERS): choices(self.found)}),
            errors={"base": "required"} if user_input else {},
        )


class CinemaFlow(Search, config_entries.ConfigFlow, domain=DOMAIN):
    """The installation: the cinemas to follow."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        return self.async_show_menu(step_id="user", menu_options=["nearby", "city", "name"])

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: config_entries.ConfigEntry) -> Options:
        """The options."""
        return Options()


class Options(Search, config_entries.OptionsFlowWithReload):
    """The options: other cinemas, fewer of them, how often they are read."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        self.current = dict(self.config_entry.options)
        return self.async_show_menu(step_id="init", menu_options=["add", "manage", "settings"])

    async def async_step_add(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self.async_show_menu(step_id="add", menu_options=["nearby", "city", "name"])

    async def async_step_manage(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        old = self.current[CONF_THEATERS]
        if user_input and user_input[CONF_THEATERS]:
            selected = {k: v for k, v in old.items() if k in user_input[CONF_THEATERS]}
            if selected:
                return self.async_create_entry(title="", data={**self.current, CONF_THEATERS: selected})
        return self.async_show_form(
            step_id="manage",
            data_schema=vol.Schema({vol.Required(CONF_THEATERS, default=list(old)): choices(old)}),
            errors={"base": "required"} if user_input else {},
        )

    async def async_step_settings(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input:
            return self.async_create_entry(title="", data={**self.current, **user_input})
        return self.async_show_form(
            step_id="settings",
            data_schema=vol.Schema(
                {
                    vol.Required(CONF_INTERVAL, default=self.current[CONF_INTERVAL]): vol.In([30, 60, 120, 240]),
                    vol.Required(CONF_BOBINE, default=self.current[CONF_BOBINE]): bool,
                }
            ),
        )
