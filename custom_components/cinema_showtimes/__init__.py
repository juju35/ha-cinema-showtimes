"""Cinema Showtimes."""

from pathlib import Path

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.helpers import device_registry as dr

from .const import DOMAIN, VERSION
from .coordinator import CinemaCoordinator


async def async_setup(hass, config):
    path = "/cinema_showtimes/cinema-showtimes.js"
    await hass.http.async_register_static_paths(
        [StaticPathConfig(path, str(Path(__file__).parent / "frontend" / "cinema-showtimes.js"), False)]
    )
    add_extra_js_url(hass, f"{path}?v={VERSION}")
    return True


async def async_setup_entry(hass, entry):
    coordinator = CinemaCoordinator(hass, entry)
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator
    reg = dr.async_get(hass)
    for device in dr.async_entries_for_config_entry(reg, entry.entry_id):
        if not any(domain == DOMAIN and code in entry.options["theaters"] for domain, code in device.identifiers):
            reg.async_update_device(device.id, remove_config_entry_id=entry.entry_id)
    await hass.config_entries.async_forward_entry_setups(entry, ["sensor"])
    return True


async def async_unload_entry(hass, entry):
    return await hass.config_entries.async_unload_platforms(entry, ["sensor"])
