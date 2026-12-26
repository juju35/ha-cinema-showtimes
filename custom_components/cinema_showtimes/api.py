"""Public cinema listings. The dates of AlloCiné are local wall times, those of a day run past midnight."""

from __future__ import annotations

import asyncio
import html
import logging
import math
import re
from datetime import date, datetime, timedelta
from typing import Any
from urllib.parse import quote

import aiohttp
from homeassistant.core import HomeAssistant

from .const import VERSION, ZONE

_LOGGER = logging.getLogger(__name__)

BASE = "https://www.allocine.fr/_/"
GEO = "https://geo.api.gouv.fr/communes"
ERRORS = (aiohttp.ClientError, TimeoutError, KeyError, ValueError, TypeError, AttributeError, IndexError)


def distance(lat: float, lon: float, y: float, x: float) -> float:
    """Kilometres between two points."""
    a = (
        math.sin(math.radians(lat - y) / 2) ** 2
        + math.cos(math.radians(lat)) * math.cos(math.radians(y)) * math.sin(math.radians(lon - x) / 2) ** 2
    )
    return 12742 * math.asin(math.sqrt(min(1, a)))


def nearby(cities: list[dict[str, Any]], lat: float, lon: float, radius: float) -> list[tuple[str, dict[str, float]]]:
    """The postcodes around a point, the nearest first, with the distance of each of their towns."""
    codes: dict[str, dict[str, float]] = {}
    for city in cities:
        if not city.get("centre"):
            continue
        x, y = city["centre"]["coordinates"]
        km = distance(lat, lon, y, x)
        if km <= radius:
            for z in city["codesPostaux"]:
                codes.setdefault(z, {})[city["nom"].casefold()] = round(km, 1)
    return sorted(codes.items(), key=lambda item: min(item[1].values()))


def _version(group: str, show: dict[str, Any]) -> str:
    """How a showing is said: its language, then its format."""
    label = "VOST" if group.startswith("original_st") else "VO" if group.startswith("original") else "VF"
    if "sme" in group:
        label += " SME"
    if "F_3D" in (show.get("projection") or []):
        label += " 3D"
    for fmt in show.get("experience") or []:
        if fmt != "PLF":
            label += " " + {"E_4DX": "4DX", "DOLBY_CINEMA": "Dolby Cinema"}.get(fmt, fmt)
    return label


def _shows(row: dict[str, Any]) -> list[dict[str, str]]:
    """The showings of a film, each once: the same one can be in several groups."""
    found: dict[tuple[str, str, str], dict[str, str]] = {}
    for group, shows in (row.get("showtimes") or {}).items():
        for show in shows or []:
            links = (show.get("data") or {}).get("ticketing") or []
            url = next((u for link in links for u in link.get("urls") or [] if u.startswith("https://")), "")
            # With its date: a showing after midnight is listed on the evening before.
            start = datetime.fromisoformat(show["startsAt"][:16]).replace(tzinfo=ZONE).isoformat()
            version = _version(group, show)
            found.setdefault((start, version, url), {"start": start, "version": version, "url": url})
    # One without a booking page adds nothing to the same one with it.
    booked = {(start, version) for start, version, url in found if url}
    kept = [show for (start, version, url), show in found.items() if url or (start, version) not in booked]
    return sorted(kept, key=lambda show: (show["start"], show["version"]))


def _minutes(runtime: str | None) -> int | None:
    """A length written "2h 04min", in minutes."""
    found = re.fullmatch(r"\s*(?:(\d+)\s*h)?\s*(?:(\d+)\s*(?:min|mn)?)?\s*", str(runtime or ""))
    return (int(found[1] or 0) * 60 + int(found[2] or 0)) or None if found else None


def parse_movie(row: dict[str, Any]) -> dict[str, Any]:
    """A film and its showings in one cinema, on one day."""
    film = row["movie"]
    directors = []
    for credit in film.get("credits") or []:
        if (credit.get("position") or {}).get("name") == "DIRECTOR":
            person = credit.get("person") or {}
            directors.append(" ".join(filter(None, [person.get("firstName"), person.get("lastName")])))
    return {
        "id": str(film["internalId"]),
        "title": film["title"],
        "poster": (film.get("poster") or {}).get("url"),
        "synopsis": html.unescape(re.sub("<[^>]+>", "", film.get("synopsis") or "")),
        "director": ", ".join(directors),
        "runtime": _minutes(film.get("runtime")),
        "genres": ", ".join(g["translate"] for g in film.get("genres") or []),
        "allocine_rating": ((film.get("stats") or {}).get("userRating") or {}).get("score"),
        "shows": _shows(row),
    }


def parse_movies(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """The films of a page. One that cannot be read is left out; none that can, and the page is not a listing."""
    films = []
    for row in rows:
        try:
            films.append(parse_movie(row))
        except ERRORS as err:
            _LOGGER.debug("A film could not be read: %s", type(err).__name__)
    if rows and not films:
        raise ValueError("Invalid films")
    return films


class Client:
    """What is asked, a few requests at a time."""

    def __init__(self, session: aiohttp.ClientSession) -> None:
        self.session = session
        self.limit = asyncio.Semaphore(3)
        # The centre of a town, None when it is not found: [longitude, latitude].
        self.centers: dict[tuple[str, str], list[float] | None] = {}

    async def request(self, url: str, method: str = "GET", **params: Any) -> Any:
        """The JSON of an address."""
        async with (
            self.limit,
            self.session.request(
                method,
                url,
                params=params,
                headers={"User-Agent": f"CinemaShowtimes/{VERSION} HomeAssistant"},
                timeout=aiohttp.ClientTimeout(total=18),
            ) as res,
        ):
            res.raise_for_status()
            return await res.json(content_type=None)

    async def search(self, query: str) -> dict[str, dict[str, str]]:
        """The cinemas of a town, a postcode or a name."""
        response = await self.request(BASE + "localization_city/" + quote(query.strip(), safe=""))
        results = {}
        for row in response["values"]["theaters"]:
            node = row["node"]
            if re.fullmatch("[A-Za-z0-9]+", node["internalId"]):
                results[node["internalId"]] = {
                    "name": node["name"],
                    "city": node["location"]["city"],
                    "zip": node["location"]["zip"],
                }
        return results

    async def around(self, hass: HomeAssistant, radius: float) -> dict[str, dict[str, str]]:
        """The cinemas around the home, whose position is compared here and sent to nobody."""
        cities = await self.request(GEO, fields="centre,codesPostaux,nom")
        codes = await hass.async_add_executor_job(nearby, cities, hass.config.latitude, hass.config.longitude, radius)
        if len(codes) > 60:
            raise OverflowError
        results = {}
        failed = False
        for i in range(0, len(codes), 3):
            batch = codes[i : i + 3]
            pages = await asyncio.gather(*(self.search(z) for z, _ in batch), return_exceptions=True)
            for (z, distances), page in zip(batch, pages, strict=True):
                if isinstance(page, Exception):
                    failed = True
                    continue
                for key, item in page.items():
                    km = distances.get(item["city"].casefold())
                    if item["zip"] == z and km is not None:
                        results[key] = {**item, "km": km}
        if not results and failed:
            raise ValueError("Search unavailable")
        return {
            key: {k: v for k, v in item.items() if k != "km"}
            for key, item in sorted(results.items(), key=lambda pair: pair[1]["km"])
        }

    async def day(self, code: str, day: date) -> list[dict[str, Any]]:
        """The films of a cinema on a day."""
        films: list[dict[str, Any]] = []
        for page in range(1, 21):
            data = await self.request(
                f"{BASE}showtimes/theater-{code}/d-{day}/", "POST", **({"page": page} if page > 1 else {})
            )
            if data.get("error"):
                # Nothing on that day, or nothing more on this page: what the pages before gave stays.
                if data.get("message") == "next.showtime.on":
                    return films
                raise ValueError("Invalid response")
            films.extend(film for film in parse_movies(data["results"]) if film["shows"])
            pagination = data.get("pagination") or {}
            if page >= pagination.get("totalPages", 1):
                return films
            if pagination.get("page") != page:
                break
        raise ValueError("Invalid pagination")

    async def center(self, theater: dict[str, str]) -> list[float] | None:
        """The centre of the town of a cinema: the only position sent, and what its distance is measured to."""
        town = (theater["city"], theater["zip"])
        if town not in self.centers:
            cities = await self.request(GEO, codePostal=theater["zip"], fields="centre,nom")
            self.centers[town] = next(
                (c["centre"]["coordinates"] for c in cities if c["nom"].casefold() == town[0].casefold()), None
            )
        return self.centers[town]

    async def enrich(self, theater: dict[str, str], day: date) -> dict[str, dict[str, Any]]:
        """The other ratings, the pictures and the trailers, by AlloCiné film."""
        if not (center := await self.center(theater)):
            return {}
        lon, lat = center
        out = {}
        for page in range(1, 5):
            rows = await self.request(
                "https://bobine.art/api/showtimes/search",
                latitude=lat,
                longitude=lon,
                range=8,
                start=f"{day}T00:00:00Z",
                end=f"{day + timedelta(days=4)}T00:00:00Z",
                page=page,
                page_size=20,
            )
            for row in rows:
                f = row["movie"]
                out[str(f["allocine_id"])] = {
                    k: f[k]
                    for k in (
                        "imdb_rating",
                        "letterboxd_rating",
                        "senscritique_rating",
                        "trailer_youtube_id",
                        "still_path",
                        "countries",
                        "release_date",
                    )
                    if f.get(k)
                }
            if len(rows) < 20:
                break
        return out
