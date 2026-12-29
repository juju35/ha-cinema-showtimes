"""The search for cinemas, at the installation and in the options."""

from __future__ import annotations

from unittest.mock import patch

import pytest
import voluptuous_serialize
from homeassistant.config_entries import SOURCE_USER
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import config_validation as cv

from custom_components.cinema_showtimes.api import Client
from custom_components.cinema_showtimes.const import DOMAIN

from .common import THEATERS, entry_of, setup


async def start(hass: HomeAssistant, mode: str) -> str:
    """Open the installation, on a way to search."""
    flow = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert flow["type"] is FlowResultType.MENU
    await hass.config_entries.flow.async_configure(flow["flow_id"], {"next_step_id": mode})
    return flow["flow_id"]


@pytest.mark.parametrize("mode", ["nearby", "city", "name"])
async def test_the_search_forms_can_be_shown(hass: HomeAssistant, listings, mode: str) -> None:
    """Home Assistant turns the schema into JSON to show the form, which a plain function in it prevents."""
    form = await hass.config_entries.flow.async_configure(await start(hass, mode))
    assert form["step_id"] == mode
    assert voluptuous_serialize.convert(form["data_schema"], custom_serializer=cv.custom_serializer)


async def test_install(hass: HomeAssistant, listings) -> None:
    flow_id = await start(hass, "city")
    configure = hass.config_entries.flow.async_configure
    listings.broken = {"search"}
    assert (await configure(flow_id, {"query": "Exemple"}))["errors"] == {"base": "cannot_connect"}
    listings.broken = set()
    assert (await configure(flow_id, {"query": "nowhere"}))["errors"] == {"base": "empty"}
    assert (await configure(flow_id, {"query": "Exemple"}))["step_id"] == "pick"
    assert (await configure(flow_id, {"theaters": []}))["errors"] == {"base": "required"}
    done = await configure(flow_id, {"theaters": ["X0001"]})
    assert done["type"] is FlowResultType.CREATE_ENTRY
    assert done["options"]["theaters"] == {"X0001": THEATERS["X0001"]}
    await hass.async_block_till_done()
    again = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    assert again["reason"] == "single_instance_allowed"


async def test_around_home(hass: HomeAssistant, listings) -> None:
    flow_id = await start(hass, "nearby")
    with patch.object(Client, "around", side_effect=OverflowError):
        answer = await hass.config_entries.flow.async_configure(flow_id, {"radius": 30})
    assert answer["errors"] == {"base": "large"}
    with patch.object(Client, "around", return_value={"X0001": {**THEATERS["X0001"], "km": 3}}):
        await hass.config_entries.flow.async_configure(flow_id, {"radius": 5})
    done = await hass.config_entries.flow.async_configure(flow_id, {"theaters": ["X0001"]})
    assert "km" not in done["options"]["theaters"]["X0001"]


async def test_the_options(hass: HomeAssistant, listings) -> None:
    entry = entry_of("X0001")
    await setup(hass, entry)
    flows = hass.config_entries.options

    async def go(*steps: str) -> str:
        flow_id = (await flows.async_init(entry.entry_id))["flow_id"]
        for step in steps:
            await flows.async_configure(flow_id, {"next_step_id": step})
        return flow_id

    flow_id = await go("add", "name")
    await flows.async_configure(flow_id, {"query": "Vallon"})
    await flows.async_configure(flow_id, {"theaters": ["X0002"]})
    assert list(entry.options["theaters"]) == ["X0001", "X0002"]
    await hass.async_block_till_done()
    flow_id = await go("manage")
    assert (await flows.async_configure(flow_id, {"theaters": []}))["errors"] == {"base": "required"}
    await flows.async_configure(flow_id, {"theaters": ["X0002"]})
    assert list(entry.options["theaters"]) == ["X0002"]
    await hass.async_block_till_done()
    await flows.async_configure(await go("settings"), {"interval": 120, "bobine": False})
    assert (entry.options["interval"], entry.options["bobine"]) == (120, False)
    await hass.async_block_till_done()
