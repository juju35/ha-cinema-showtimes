"""What is read in the listings, and what is asked."""

from __future__ import annotations

from datetime import date
from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock

import pytest

from custom_components.cinema_showtimes.api import Client, _minutes, nearby, parse_movie, parse_movies

CITY = {"centre": {"coordinates": [1.5, 47.1]}, "codesPostaux": ["00100"], "nom": "Saint-Exemple"}
DAY = date(2026, 12, 26)


def show(start: str, link: str = "", **more: Any) -> dict[str, Any]:
    """A showing, as the source writes it."""
    return {"startsAt": f"{start}:00", "data": {"ticketing": [{"urls": [link]}]} if link else None, **more}


def row(film_id: int = 23, **showtimes: Any) -> dict[str, Any]:
    """A film and its showings, as the source writes them."""
    return {"movie": {"internalId": film_id, "title": f"Film {film_id}"}, "showtimes": showtimes}


def client_of(*pages: Any) -> Client:
    """A client that is given these answers, one after the other."""
    client = Client(None)
    client.request = AsyncMock(side_effect=pages)
    return client


def page(number: int, total: int, *rows: Any) -> dict[str, Any]:
    """A page of a listing."""
    return {"results": list(rows), "pagination": {"page": number, "totalPages": total}}


def test_nearby() -> None:
    assert nearby([CITY], 47.1, 1.5, 5) == [("00100", {"saint-exemple": 0})]
    assert not nearby([CITY], 47.1, 4, 5)


def test_the_version_of_a_showing() -> None:
    special = show("2026-12-26T18:35", experience=["DOLBY_CINEMA"], projection=["F_3D"])
    shows = parse_movie(row(original_st=[special], dubbed=[show("2026-12-26T14:00", experience=["PLF"])]))["shows"]
    assert [(s["start"], s["version"]) for s in shows] == [
        ("2026-12-26T14:00:00+01:00", "VF"),
        ("2026-12-26T18:35:00+01:00", "VOST 3D Dolby Cinema"),
    ]


def test_a_showing_after_midnight_keeps_its_date() -> None:
    shows = parse_movie(row(dubbed=[show("2026-12-27T00:15"), show("2026-12-26T21:00")]))["shows"]
    assert [s["start"] for s in shows] == ["2026-12-26T21:00:00+01:00", "2026-12-27T00:15:00+01:00"]


def test_a_showing_in_two_groups_is_there_once() -> None:
    link = "https://example.org/1"
    shows = parse_movie(
        row(
            dubbed=[show("2026-12-26T21:00", link)],
            multiple=[show("2026-12-26T21:00", link), show("2026-12-26T21:00")],
        )
    )["shows"]
    assert [s["url"] for s in shows] == [link]
    # Two rooms at the same time are two showings.
    rooms = parse_movie(row(dubbed=[show("2026-12-26T21:00", link), show("2026-12-26T21:00", f"{link}2")]))["shows"]
    assert len(rooms) == 2


def test_only_a_secure_booking_page() -> None:
    assert parse_movie(row(dubbed=[show("2026-12-26T21:00", "http://example.org")]))["shows"][0]["url"] == ""


@pytest.mark.parametrize(
    ("text", "minutes"), [("2h 04min", 124), ("1h", 60), ("55min", 55), (None, None), ("", None), ("soon", None)]
)
def test_the_length(text: str | None, minutes: int | None) -> None:
    assert _minutes(text) == minutes


def test_a_film_that_cannot_be_read_leaves_the_others() -> None:
    good = row(dubbed=[show("2026-12-26T21:00")])
    assert [f["id"] for f in parse_movies([{"movie": None, "showtimes": {}}, good])] == ["23"]
    assert parse_movies([]) == []
    with pytest.raises(ValueError, match="Invalid films"):
        parse_movies([{"movie": None}])


async def test_the_pages_of_a_day() -> None:
    client = client_of(
        page(1, 2, row(1, dubbed=[show("2026-12-26T21:00")]), row(2)),
        page(2, 2, row(3, dubbed=[show("2026-12-26T19:00")])),
    )
    assert [f["id"] for f in await client.day("X0001", DAY)] == ["1", "3"]


async def test_an_empty_second_page_keeps_the_first() -> None:
    nothing = {"error": True, "message": "next.showtime.on"}
    client = client_of(page(1, 2, row(1, dubbed=[show("2026-12-26T21:00")])), nothing)
    assert [f["id"] for f in await client.day("X0001", DAY)] == ["1"]
    assert await client_of(nothing).day("X0001", DAY) == []


@pytest.mark.parametrize("answer", [{"error": True, "message": "other"}, page(2, 3)])
async def test_an_answer_that_is_not_a_listing(answer: Any) -> None:
    with pytest.raises(ValueError, match="Invalid"):
        await client_of(answer).day("X0001", DAY)


async def test_around_home_nothing_tells_where_it_is() -> None:
    client = client_of([CITY])
    found = {"name": "Ciné des Halles", "city": "Saint-Exemple", "zip": "00100"}
    client.search = AsyncMock(return_value={"X0001": found, "X0009": {**found, "zip": "00900"}})

    async def job(function, *args):
        return function(*args)

    home = SimpleNamespace(latitude=47.123456, longitude=1.543219)
    hass = SimpleNamespace(config=home, async_add_executor_job=job)
    assert await client.around(hass, 5) == {"X0001": found}
    asked = str(client.request.await_args_list) + str(client.search.await_args_list)
    assert "47.1" not in asked
    assert "1.54" not in asked


async def test_what_the_ratings_are_asked_with() -> None:
    film = {"allocine_id": 23, "imdb_rating": 7.9, "still_path": None, "other": 1}
    client = client_of([CITY], [{"movie": film}])
    theater = {"name": "Ciné des Halles", "city": "Saint-Exemple", "zip": "00100"}
    assert await client.enrich(theater, DAY) == {"23": {"imdb_rating": 7.9}}
    # The centre of the town of the cinema, not the home.
    asked = client.request.await_args.kwargs
    assert (asked["latitude"], asked["longitude"]) == (47.1, 1.5)
    client = client_of([])
    assert await client.enrich(theater, DAY) == {}
