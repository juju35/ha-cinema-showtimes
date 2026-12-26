"""Public cinema listings. AlloCiné dates are local wall times."""

import asyncio
import html
import math
import re
from datetime import timedelta
from urllib.parse import quote

import aiohttp

BASE = "https://www.allocine.fr/_/"
GEO = "https://geo.api.gouv.fr/communes"
ERRORS = (aiohttp.ClientError, TimeoutError, KeyError, ValueError, TypeError, AttributeError, IndexError)


def distance(lat, lon, y, x):
    a = (
        math.sin(math.radians(lat - y) / 2) ** 2
        + math.cos(math.radians(lat)) * math.cos(math.radians(y)) * math.sin(math.radians(lon - x) / 2) ** 2
    )
    return 12742 * math.asin(math.sqrt(min(1, a)))


def nearby(cities, lat, lon, radius):
    codes = {}
    for city in cities:
        if not city.get("centre"):
            continue
        x, y = city["centre"]["coordinates"]
        km = distance(lat, lon, y, x)
        if km <= radius:
            for z in city["codesPostaux"]:
                codes.setdefault(z, {})[city["nom"].casefold()] = round(km, 1)
    return sorted(codes.items(), key=lambda item: min(item[1].values()))


def parse_movie(row):
    f = row["movie"]
    times = []
    for group, shows in row["showtimes"].items():
        for s in shows or []:
            label = "VOST" if group.startswith("original_st") else "VO" if group.startswith("original") else "VF"
            if "sme" in group:
                label += " SME"
            if "F_3D" in (s.get("projection") or []):
                label += " 3D"
            for fmt in s.get("experience") or []:
                if fmt != "PLF":
                    label += " " + {"E_4DX": "4DX", "DOLBY_CINEMA": "Dolby Cinema"}.get(fmt, fmt)
            links = (s.get("data") or {}).get("ticketing") or []
            url = next((u for link in links for u in link.get("urls") or [] if u.startswith("https://")), "")
            times.append([s["startsAt"][11:16], label, url])
    directors = []
    for credit in f.get("credits") or []:
        if (credit.get("position") or {}).get("name") == "DIRECTOR":
            p = credit.get("person") or {}
            directors.append(" ".join(filter(None, [p.get("firstName"), p.get("lastName")])))
    return {
        "id": str(f["internalId"]),
        "title": f["title"],
        "poster": (f.get("poster") or {}).get("url"),
        "synopsis": html.unescape(re.sub("<[^>]+>", "", f.get("synopsis") or "")),
        "director": ", ".join(directors),
        "runtime": f.get("runtime"),
        "genres": ", ".join(g["translate"] for g in f.get("genres") or []),
        "allocine_rating": ((f.get("stats") or {}).get("userRating") or {}).get("score"),
        "times": sorted(times),
    }


class Client:
    def __init__(self, session):
        self.session = session
        self.limit = asyncio.Semaphore(3)
        self.centers = {}

    async def request(self, url, method="GET", **params):
        async with (
            self.limit,
            self.session.request(
                method,
                url,
                params=params,
                headers={"User-Agent": "CinemaShowtimes/0.1 HomeAssistant"},
                timeout=aiohttp.ClientTimeout(total=18),
            ) as res,
        ):
            res.raise_for_status()
            return await res.json(content_type=None)

    async def search(self, query):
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

    async def around(self, hass, radius):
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

    async def day(self, code, day):
        films = []
        for page in range(1, 21):
            data = await self.request(
                f"{BASE}showtimes/theater-{code}/d-{day}/", "POST", **({"page": page} if page > 1 else {})
            )
            if data.get("error"):
                if data.get("message") == "next.showtime.on":
                    return []
                raise ValueError("Invalid response")
            films.extend(parse_movie(row) for row in data["results"])
            pagination = data.get("pagination") or {}
            if page >= pagination.get("totalPages", 1):
                return [f for f in films if f["times"]]
            if pagination.get("page") != page:
                break
        raise ValueError("Invalid pagination")

    async def enrich(self, theater, day):
        city = (theater["city"], theater["zip"])
        if city not in self.centers:
            cities = await self.request(GEO, codePostal=theater["zip"], fields="centre,nom")
            self.centers[city] = next(
                (c["centre"]["coordinates"] for c in cities if c["nom"].casefold() == city[0].casefold()), None
            )
        if not self.centers[city]:
            return {}
        lon, lat = self.centers[city]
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
