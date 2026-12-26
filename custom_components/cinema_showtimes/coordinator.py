"""A failed cinema does not take down its neighbours."""

import asyncio
import logging
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import ERRORS, Client
from .const import DOMAIN

LOG = logging.getLogger(__name__)
PARIS = ZoneInfo("Europe/Paris")


class CinemaCoordinator(DataUpdateCoordinator):
    def __init__(self, hass, entry):
        super().__init__(
            hass, LOG, name=DOMAIN, config_entry=entry, update_interval=timedelta(minutes=entry.options["interval"])
        )
        self.client = Client(async_get_clientsession(hass))
        self.options = entry.options
        self.cache = {}

    async def _async_update_data(self):
        day = datetime.now(PARIS).date()
        out = {}
        for code, theater in self.options["theaters"].items():
            dates = [day + timedelta(days=i) for i in range(4)]
            pages = await asyncio.gather(*(self.client.day(code, d) for d in dates), return_exceptions=True)
            if isinstance(pages[0], Exception):
                LOG.warning("No current data for %s: %s", code, type(pages[0]).__name__)
                continue
            key = (theater["zip"], theater["city"], day)
            if self.options["bobine"] and key not in self.cache:
                try:
                    self.cache[key] = await self.client.enrich(theater, day)
                except ERRORS:
                    LOG.debug("Bobine unavailable for %s", code)
            self.cache = {k: v for k, v in self.cache.items() if k[-1] == day}
            days = {}
            for date, films in zip(dates, pages, strict=True):
                if isinstance(films, Exception):
                    continue
                for film in films:
                    film.update(self.cache.get(key, {}).get(film["id"], {}))
                days[str(date)] = films
            out[code] = {"days": days, "updated": datetime.now(PARIS)}
        if not out:
            raise UpdateFailed("AlloCiné unavailable")
        return out
