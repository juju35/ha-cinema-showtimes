"""Integration test against a temporary Home Assistant, without cloud traffic."""

import shutil
from pathlib import Path
from unittest.mock import AsyncMock, patch

from homeassistant import bootstrap, loader
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr

D = "cinema_showtimes"
CINEMAS = {
    "P0091": {"name": "Pathé Rennes", "city": "Rennes", "zip": "35000"},
    "W3577": {"name": "Cinéville Vern", "city": "Vern-sur-Seiche", "zip": "35770"},
}


async def test_setup(tmp_path):
    shutil.copytree(Path("custom_components"), tmp_path / "custom_components")
    hass = HomeAssistant(str(tmp_path))
    hass.config.skip_pip = True
    loader.async_setup(hass)
    try:
        await bootstrap.async_from_config_dict(
            {
                "homeassistant": {
                    "name": "Test",
                    "latitude": 48,
                    "longitude": -1,
                    "time_zone": "Europe/Paris",
                    "unit_system": "metric",
                    "currency": "EUR",
                    "country": "FR",
                },
                "http": {"server_host": "127.0.0.1", "server_port": 18423},
                "frontend": {},
            },
            hass,
        )
        with (
            patch("custom_components.cinema_showtimes.api.Client.search", AsyncMock(return_value=CINEMAS)),
            patch("custom_components.cinema_showtimes.api.Client.day", AsyncMock(return_value=[])),
            patch("custom_components.cinema_showtimes.api.Client.enrich", AsyncMock(return_value={})),
        ):
            flow = hass.config_entries.flow
            start = await flow.async_init(D, context={"source": "user"})
            fid = start["flow_id"]
            await flow.async_configure(fid, {"next_step_id": "city"})
            pick = await flow.async_configure(fid, {"query": "Rennes"})
            assert pick["step_id"] == "pick"
            created = await flow.async_configure(fid, {"theaters": list(CINEMAS)})
            entry = created["result"]
            await hass.async_block_till_done()
            assert len(hass.states.async_all("sensor")) == 10, entry.state
            assert len([e for e in hass.states.async_all("sensor") if "cinema_code" in e.attributes]) == 2
            flow = hass.config_entries.options
            fid = (await flow.async_init(entry.entry_id))["flow_id"]
            await flow.async_configure(fid, {"next_step_id": "manage"})
            await flow.async_configure(fid, {"theaters": ["P0091"]})
            await hass.async_block_till_done()
            assert len(hass.states.async_all("sensor")) == 5
            assert len(list(dr.async_entries_for_config_entry(dr.async_get(hass), entry.entry_id))) == 1
            fid = (await flow.async_init(entry.entry_id))["flow_id"]
            await flow.async_configure(fid, {"next_step_id": "add"})
            await flow.async_configure(fid, {"next_step_id": "name"})
            step = await flow.async_configure(fid, {"query": "Vern"})
            assert step["step_id"] == "pick"
            await flow.async_configure(fid, {"theaters": ["W3577"]})
            await hass.async_block_till_done()
            assert len(hass.states.async_all("sensor")) == 10
            assert not any("km" in item for item in entry.options["theaters"].values())
    finally:
        await hass.async_stop(force=True)
