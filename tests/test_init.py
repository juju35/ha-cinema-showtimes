"""The sensors, what the cards are given, a cinema that does not answer, and what stays private."""

from __future__ import annotations

import json
from datetime import datetime, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from pytest_homeassistant_custom_component.common import async_fire_time_changed

from custom_components.cinema_showtimes.const import DOMAIN, KEPT, RETRY_INTERVAL
from custom_components.cinema_showtimes.diagnostics import async_get_config_entry_diagnostics

from .common import entry_of, setup


def value(hass: HomeAssistant, key: str, cinema: str = "cine_des_halles") -> str:
    """The state of a sensor of a cinema."""
    names = {
        "movies": "movies_today",
        "remaining": "remaining_shows_today",
        "next_movie": "next_movie",
        "next_time": "next_show",
        "updated": "last_update",
    }
    return hass.states.get(f"sensor.{cinema}_{names[key]}").state


async def at(hass: HomeAssistant, freezer, iso: str) -> None:
    """Let the clock reach a time."""
    freezer.move_to(iso)
    async_fire_time_changed(hass, datetime.fromisoformat(iso))
    await hass.async_block_till_done(wait_background_tasks=True)


async def test_the_sensors(hass: HomeAssistant, listings, freezer) -> None:
    await setup(hass, entry_of())
    assert (value(hass, "movies"), value(hass, "remaining")) == ("2", "3")
    assert (value(hass, "next_movie"), value(hass, "next_time")) == ("La nuit des marées", "2026-12-26T17:30:00+00:00")
    assert "days" not in hass.states.get("sensor.cine_des_halles_movies_today").attributes
    # A showing after midnight is still one of the evening.
    listings.broken = {"X0001"}
    await at(hass, freezer, "2026-12-26T21:00:00+01:00")
    assert (value(hass, "remaining"), value(hass, "next_time")) == ("1", "2026-12-26T23:15:00+00:00")


async def test_the_last_showing_of_the_evening_after_midnight(hass: HomeAssistant, listings, freezer) -> None:
    coordinator = await setup(hass, entry_of("X0001"))
    freezer.move_to("2026-12-27T00:05:00+01:00")
    await coordinator.async_refresh()
    assert next(iter(coordinator.data["X0001"]["days"])) == "2026-12-26"
    assert value(hass, "next_time") == "2026-12-26T23:15:00+00:00"
    freezer.move_to("2026-12-27T00:20:00+01:00")
    await coordinator.async_refresh()
    assert next(iter(coordinator.data["X0001"]["days"])) == "2026-12-27"


async def test_a_cinema_that_does_not_answer_keeps_what_was_known(hass: HomeAssistant, listings, freezer) -> None:
    coordinator = await setup(hass, entry_of())
    known = coordinator.data["X0001"]
    listings.broken = {"X0001"}
    freezer.tick(timedelta(hours=1))
    await coordinator.async_refresh()
    assert coordinator.data["X0001"] == known
    assert coordinator.data["X0002"]["updated"] > known["updated"]
    # Asked again sooner, then less and less often, up to the interval.
    assert coordinator.update_interval == RETRY_INTERVAL
    for _ in range(4):
        await coordinator.async_refresh()
    assert coordinator.update_interval == timedelta(hours=1)
    listings.broken = set()
    await coordinator.async_refresh()
    assert coordinator.data["X0001"]["updated"] > known["updated"]
    # Not for ever.
    listings.broken = {"X0001"}
    freezer.tick(KEPT)
    await coordinator.async_refresh()
    assert "X0001" not in coordinator.data
    assert value(hass, "movies") == "unavailable"


async def test_a_day_that_fails_is_not_a_day_without_films(hass: HomeAssistant, listings) -> None:
    listings.broken = {"2026-12-26"}
    coordinator = await setup(hass, entry_of("X0001"))
    assert (value(hass, "movies"), value(hass, "remaining")) == ("unknown", "unknown")
    assert value(hass, "next_time") == "2026-12-27T13:00:00+00:00"
    listings.broken = set()
    await coordinator.async_refresh()
    assert value(hass, "movies") == "2"
    listings.broken = {"2026-12-26"}
    await coordinator.async_refresh()
    assert value(hass, "movies") == "2"


async def test_no_cinema_answers(hass: HomeAssistant, listings) -> None:
    listings.broken = {"X0001", "X0002"}
    entry = entry_of()
    entry.add_to_hass(hass)
    await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.SETUP_RETRY


async def test_the_ratings_are_optional(hass: HomeAssistant, listings) -> None:
    coordinator = await setup(hass, entry_of("X0001"))
    film = coordinator.data["X0001"]["days"]["2026-12-26"][0]
    assert film["imdb_rating"] == 7.9
    listings.broken = {"extras"}
    coordinator._extras.clear()
    await coordinator.async_refresh()
    assert value(hass, "movies") == "2"
    assert "imdb_rating" not in coordinator.data["X0001"]["days"]["2026-12-26"][0]


async def test_the_ratings_turned_off(hass: HomeAssistant, listings) -> None:
    coordinator = await setup(hass, entry_of("X0001", bobine=False))
    assert "imdb_rating" not in coordinator.data["X0001"]["days"]["2026-12-26"][0]


async def test_a_cinema_removed_and_unload(hass: HomeAssistant, listings) -> None:
    entry = entry_of()
    await setup(hass, entry)
    registry = dr.async_get(hass)
    assert len(dr.async_entries_for_config_entry(registry, entry.entry_id)) == 2
    chosen = {"X0002": entry.options["theaters"]["X0002"]}
    hass.config_entries.async_update_entry(entry, options={**entry.options, "theaters": chosen})
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    devices = dr.async_entries_for_config_entry(registry, entry.entry_id)
    assert [device.identifiers for device in devices] == [{(DOMAIN, "X0002")}]
    assert await hass.config_entries.async_unload(entry.entry_id)


async def subscribe(client: Any) -> dict[str, Any]:
    """Follow the listings, as the cards do; returns the first message."""
    await client.send_json_auto_id({"type": f"{DOMAIN}/subscribe"})
    assert (await client.receive_json())["success"]
    return (await client.receive_json())["event"]


async def test_what_the_cards_are_given(hass: HomeAssistant, listings, hass_ws_client) -> None:
    entry = entry_of()
    coordinator = await setup(hass, entry)
    client = await hass_ws_client(hass)
    seen = await subscribe(client)
    assert seen["zone"] == "Europe/Paris"
    assert [c["name"] for c in seen["cinemas"]] == ["Ciné des Halles", "Ciné Vallon"]
    assert seen["cinemas"][0]["days"]["2026-12-26"][0]["title"] == "La nuit des marées"
    assert seen["cinemas"][0]["km"] > 0
    listings.days["X0001", "2026-12-26"] = []
    await coordinator.async_refresh()
    assert (await client.receive_json())["event"]["cinemas"][0]["days"]["2026-12-26"] == []
    # The same subscription goes on after a change of the options.
    chosen = {"X0002": entry.options["theaters"]["X0002"]}
    hass.config_entries.async_update_entry(entry, options={**entry.options, "theaters": chosen})
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert [c["code"] for c in (await client.receive_json())["event"]["cinemas"]] == ["X0002"]


async def test_a_user_sees_the_cinemas_they_may_read(
    hass: HomeAssistant, listings, hass_ws_client, hass_admin_user
) -> None:
    await setup(hass, entry_of())
    hass_admin_user.groups = []
    allowed = "sensor.cine_vallon_movies_today"
    hass_admin_user.mock_policy({"entities": {"entity_ids": {allowed: {"read": True}}}})
    seen = await subscribe(await hass_ws_client(hass))
    assert [c["entity_id"] for c in seen["cinemas"]] == [allowed]


async def test_diagnostics_do_not_tell_where_the_home_is(hass: HomeAssistant, listings) -> None:
    entry = entry_of()
    await setup(hass, entry)
    told = json.dumps(await async_get_config_entry_diagnostics(hass, entry), ensure_ascii=False)
    assert json.loads(told)["films_by_day"] == [[2, 1, 0, 0], [1, 0, 0, 0]]
    for private in ("Halles", "Vallon", "Exemple", "00100", "X0001", "marées", "km"):
        assert private not in told
