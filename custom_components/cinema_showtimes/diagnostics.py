"""Diagnostics: the settings and the counts, without the cinemas: they tell where the home is."""

from __future__ import annotations

from typing import Any

from homeassistant.core import HomeAssistant

from .const import CONF_BOBINE, CONF_INTERVAL, VERSION
from .coordinator import CinemaConfigEntry


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: CinemaConfigEntry) -> dict[str, Any]:
    """No name, town, distance or film."""
    coordinator = entry.runtime_data
    known = coordinator.data or {}
    return {
        "version": VERSION,
        "last_update_success": coordinator.last_update_success,
        "last_error": type(coordinator.last_exception).__name__ if coordinator.last_exception else None,
        "interval": entry.options[CONF_INTERVAL],
        "bobine": entry.options[CONF_BOBINE],
        "cinemas": len(coordinator.theaters),
        "known": len(known),
        "films_by_day": [[len(films) for films in record["days"].values()] for record in known.values()],
    }
