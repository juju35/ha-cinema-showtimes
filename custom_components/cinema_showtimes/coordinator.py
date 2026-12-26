"""Reads the listings of each cinema. One that does not answer keeps what was known, and its neighbours go on."""

from __future__ import annotations

import asyncio
import logging
from datetime import date, datetime, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import ERRORS, Client, distance
from .const import CONF_BOBINE, CONF_INTERVAL, CONF_THEATERS, DAYS, DOMAIN, KEPT, RETRY_INTERVAL, ZONE

_LOGGER = logging.getLogger(__name__)

type CinemaConfigEntry = ConfigEntry[CinemaCoordinator]


def start_of(show: dict[str, str]) -> datetime:
    """When a showing starts."""
    return datetime.fromisoformat(show["start"])


class CinemaCoordinator(DataUpdateCoordinator[dict[str, dict[str, Any]]]):
    """The listings by cinema: `days`, the films by day of listing, and `updated`, when they were read."""

    config_entry: CinemaConfigEntry

    def __init__(self, hass: HomeAssistant, entry: CinemaConfigEntry) -> None:
        self.interval = timedelta(minutes=entry.options[CONF_INTERVAL])
        super().__init__(hass, _LOGGER, name=DOMAIN, config_entry=entry, update_interval=self.interval)
        self.client = Client(async_get_clientsession(hass))
        self.theaters: dict[str, dict[str, str]] = entry.options[CONF_THEATERS]
        self.enriched: bool = entry.options[CONF_BOBINE]
        # How far each cinema is, as far as it is known. Measured here, and kept out of the diagnostics.
        self.km: dict[str, float] = {}
        self._extras: dict[tuple[str, str, date], dict[str, dict[str, Any]]] = {}
        self._misses = 0

    async def _async_update_data(self) -> dict[str, dict[str, Any]]:
        now = datetime.now(ZONE)
        out = {}
        missed = False
        for code, theater in self.theaters.items():
            record, whole = await self._async_read(code, theater, now)
            missed |= not whole
            if record:
                out[code] = record
        self._misses = self._misses + 1 if missed else 0
        self.update_interval = (
            min(RETRY_INTERVAL * 2 ** min(self._misses - 1, 5), self.interval) if missed else self.interval
        )
        if not out:
            raise UpdateFailed("No cinema answers")
        return out

    async def _async_read(
        self, code: str, theater: dict[str, str], now: datetime
    ) -> tuple[dict[str, Any] | None, bool]:
        """What is on in a cinema, None when nothing is known; and whether every day was read."""
        today = now.date()
        dates = [today + timedelta(days=i) for i in range(DAYS)]
        pages = await asyncio.gather(*(self.client.day(code, day) for day in dates), return_exceptions=True)
        before = (self.data or {}).get(code)
        if before and now - before["updated"] >= KEPT:
            before = None
        extras = await self._async_extras(theater, today)
        await self._async_measure(code, theater)
        days: dict[str, list[dict[str, Any]]] = {}
        # The last showings of yesterday, after midnight, are still to come.
        yesterday = str(today - timedelta(days=1))
        if before and any(start_of(s) > now for f in before["days"].get(yesterday, ()) for s in f["shows"]):
            days[yesterday] = before["days"][yesterday]
        failed = 0
        for day, films in zip(dates, pages, strict=True):
            if isinstance(films, BaseException):
                if not isinstance(films, ERRORS):
                    raise films
                failed += 1
                _LOGGER.debug("%s on %s: %s", code, day, type(films).__name__)
                if before and str(day) in before["days"]:
                    days[str(day)] = before["days"][str(day)]
                continue
            days[str(day)] = [{**film, **extras.get(film["id"], {})} for film in films]
        if failed == len(dates):
            # Not one answer: what was known keeps its own date, until it is too old.
            return ({"days": days, "updated": before["updated"]} if before else None), False
        return {"days": days, "updated": now}, not failed

    async def _async_extras(self, theater: dict[str, str], today: date) -> dict[str, dict[str, Any]]:
        """The ratings and the pictures, read once a day by town. Without them, the listings stay whole."""
        if not self.enriched:
            return {}
        self._extras = {key: value for key, value in self._extras.items() if key[-1] == today}
        key = (theater["zip"], theater["city"], today)
        if key not in self._extras:
            try:
                self._extras[key] = await self.client.enrich(theater, today)
            except ERRORS as err:
                _LOGGER.debug("No ratings or pictures: %s", type(err).__name__)
        return self._extras.get(key, {})

    async def _async_measure(self, code: str, theater: dict[str, str]) -> None:
        """How far the town of a cinema is from home."""
        if code in self.km:
            return
        try:
            center = await self.client.center(theater)
        except ERRORS as err:
            _LOGGER.debug("No distance: %s", type(err).__name__)
            return
        if center:
            lon, lat = center
            self.km[code] = round(distance(self.hass.config.latitude, self.hass.config.longitude, lat, lon), 1)

    def showings(self, code: str) -> list[tuple[datetime, str]]:
        """When each showing of a cinema starts, and its film, in order."""
        days = self.data[code]["days"].values()
        return sorted((start_of(show), film["title"]) for films in days for film in films for show in film["shows"])
