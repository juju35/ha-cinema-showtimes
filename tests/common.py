"""Invented listings, shared by the tests."""

from __future__ import annotations

from datetime import date
from typing import Any

from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.cinema_showtimes.const import DOMAIN

NOW = "2026-12-26T18:15:00+01:00"
THEATERS = {
    "X0001": {"name": "Ciné des Halles", "city": "Saint-Exemple", "zip": "00100"},
    "X0002": {"name": "Ciné Vallon", "city": "Le Vallon", "zip": "00200"},
}


def film(film_id: str, title: str, *starts: str, **more: Any) -> dict[str, Any]:
    """A film as the client gives it."""
    shows = [{"start": f"{start}:00+01:00", "version": "VF", "url": ""} for start in starts]
    return {"id": film_id, "title": title, "runtime": 124, "shows": shows, **more}


class Listings:
    """What the cinemas answer; a day in `broken`, or a cinema, does not."""

    def __init__(self) -> None:
        self.days: dict[tuple[str, str], list[dict[str, Any]]] = {
            ("X0001", "2026-12-26"): [
                film("1", "La nuit des marées", "2026-12-26T14:00", "2026-12-26T18:30", "2026-12-27T00:15"),
                film("2", "Un phare en hiver", "2026-12-26T20:30"),
            ],
            ("X0001", "2026-12-27"): [film("1", "La nuit des marées", "2026-12-27T14:00")],
            ("X0002", "2026-12-26"): [film("1", "La nuit des marées", "2026-12-26T20:00")],
        }
        self.extras: dict[str, dict[str, Any]] = {"1": {"imdb_rating": 7.9}}
        self.broken: set[str] = set()
        self.asked = 0

    async def day(self, code: str, day: date) -> list[dict[str, Any]]:
        self.asked += 1
        if code in self.broken or str(day) in self.broken:
            raise TimeoutError
        return self.days.get((code, str(day)), [])

    async def enrich(self, theater: dict[str, str], day: date) -> dict[str, dict[str, Any]]:
        if "extras" in self.broken:
            raise TimeoutError
        return self.extras

    async def center(self, theater: dict[str, str]) -> list[float] | None:
        return [2.0, 47.0]

    async def search(self, query: str) -> dict[str, dict[str, str]]:
        if "search" in self.broken:
            raise TimeoutError
        return THEATERS if query != "nowhere" else {}


def entry_of(*codes: str, bobine: bool = True) -> MockConfigEntry:
    """The integration following these cinemas, all of them unless told."""
    chosen = {code: THEATERS[code] for code in codes or THEATERS}
    options = {"theaters": chosen, "interval": 60, "bobine": bobine}
    return MockConfigEntry(domain=DOMAIN, title="Cinema Showtimes", unique_id=DOMAIN, data={}, options=options)


async def setup(hass: HomeAssistant, entry: MockConfigEntry) -> Any:
    """Add the entry and load it; returns its coordinator."""
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry.runtime_data
