"""One installation, multiple independent cinemas."""

import voluptuous as vol
from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import SelectSelector, SelectSelectorConfig, SelectSelectorMode

from .api import ERRORS, Client
from .const import DOMAIN


def choices(items):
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
    current = None

    async def async_step_nearby(self, user_input=None):
        return await self.search("nearby", user_input)

    async def async_step_city(self, user_input=None):
        return await self.search("city", user_input)

    async def async_step_name(self, user_input=None):
        return await self.search("name", user_input)

    async def search(self, mode, user_input):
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
                    if not self.current or k not in self.current["theaters"]
                }
                if self.found:
                    return await self.async_step_pick()
                errors["base"] = "empty"
        return self.async_show_form(step_id=mode, data_schema=vol.Schema(schema), errors=errors)

    async def async_step_pick(self, user_input=None):
        if user_input and user_input["theaters"]:
            new = {k: self.found[k] for k in user_input["theaters"] if k in self.found}
            if new:
                if self.current is None:
                    return self.async_create_entry(
                        title="Cinema Showtimes", data={}, options={"theaters": new, "interval": 60, "bobine": True}
                    )
                return self.async_create_entry(
                    title="", data={**self.current, "theaters": {**self.current["theaters"], **new}}
                )
        return self.async_show_form(
            step_id="pick",
            data_schema=vol.Schema({vol.Required("theaters"): choices(self.found)}),
            errors={"base": "required"} if user_input else {},
        )


class CinemaFlow(Search, config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        return self.async_show_menu(step_id="user", menu_options=["nearby", "city", "name"])

    @staticmethod
    @callback
    def async_get_options_flow(config_entry):
        return Options()


class Options(Search, config_entries.OptionsFlowWithReload):
    async def async_step_init(self, user_input=None):
        self.current = self.config_entry.options
        return self.async_show_menu(step_id="init", menu_options=["add", "manage", "settings"])

    async def async_step_add(self, user_input=None):
        return self.async_show_menu(step_id="add", menu_options=["nearby", "city", "name"])

    async def async_step_manage(self, user_input=None):
        old = self.current["theaters"]
        if user_input and user_input["theaters"]:
            selected = {k: v for k, v in old.items() if k in user_input["theaters"]}
            if selected:
                return self.async_create_entry(title="", data={**self.current, "theaters": selected})
        return self.async_show_form(
            step_id="manage",
            data_schema=vol.Schema({vol.Required("theaters", default=list(old)): choices(old)}),
            errors={"base": "required"} if user_input else {},
        )

    async def async_step_settings(self, user_input=None):
        if user_input:
            return self.async_create_entry(title="", data={**self.current, **user_input})
        return self.async_show_form(
            step_id="settings",
            data_schema=vol.Schema(
                {
                    vol.Required("interval", default=self.current["interval"]): vol.In([30, 60, 120, 240]),
                    vol.Required("bobine", default=self.current["bobine"]): bool,
                }
            ),
        )
