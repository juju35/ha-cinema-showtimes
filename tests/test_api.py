from unittest.mock import AsyncMock

from custom_components.cinema_showtimes.api import Client, nearby, parse_movie


def test_local():
    cities = [{"centre": {"coordinates": [-1.6, 48.1]}, "codesPostaux": ["35000"], "nom": "Rennes"}]
    assert nearby(cities, 48.1, -1.6, 5) == [("35000", {"rennes": 0})]
    assert not nearby(cities, 48.1, 2, 5)


def test_versions():
    film = parse_movie(
        {
            "movie": {"internalId": 23, "title": "Test"},
            "showtimes": {
                "original_st": [
                    {"startsAt": "2026-12-27T18:35:00", "experience": ["DOLBY_CINEMA"], "projection": ["F_3D"]}
                ]
            },
        }
    )
    assert film["times"] == [["18:35", "VOST 3D Dolby Cinema", ""]]


async def test_pages():
    client = Client(None)
    client.request = AsyncMock(
        side_effect=[
            {"results": [], "pagination": {"page": 1, "totalPages": 2}},
            {"error": True, "message": "next.showtime.on"},
        ]
    )
    assert await client.day("P0091", "2026-12-27") == []
    assert client.request.await_count == 2


async def test_nearby_no_distance():
    import asyncio
    from types import SimpleNamespace

    client = Client(None)
    client.request = AsyncMock(
        return_value=[{"centre": {"coordinates": [-1.6, 48.1]}, "codesPostaux": ["35000"], "nom": "Rennes"}]
    )
    client.search = AsyncMock(return_value={"P0091": {"name": "Pathé Rennes", "city": "Rennes", "zip": "35000"}})
    hass = SimpleNamespace(
        config=SimpleNamespace(latitude=48.1, longitude=-1.6), async_add_executor_job=asyncio.to_thread
    )
    assert await client.around(hass, 5) == {"P0091": {"name": "Pathé Rennes", "city": "Rennes", "zip": "35000"}}
