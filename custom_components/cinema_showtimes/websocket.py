"""The listings for the cards: far too long for the attributes of an entity, they come over a subscription."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

import voluptuous as vol
from homeassistant.auth.models import User
from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from .const import DOMAIN, SIGNAL_LOADED, ZONE
from .coordinator import CinemaCoordinator


def seen_by(hass: HomeAssistant, coordinator: CinemaCoordinator, user: User) -> dict[str, Any]:
    """What the cards are given: the cinemas whose films this user may read, in the order they were added."""
    registry = er.async_get(hass)
    known = coordinator.data or {}
    cinemas = []
    for code, theater in coordinator.theaters.items():
        entity_id = registry.async_get_entity_id("sensor", DOMAIN, f"{code}_movies")
        if entity_id is None or not user.permissions.check_entity(entity_id, POLICY_READ):
            continue
        record = known.get(code)
        cinemas.append(
            {
                "code": code,
                "entity_id": entity_id,
                "name": theater["name"],
                "city": theater["city"],
                "km": coordinator.km.get(code),
                "days": record["days"] if record else None,
                "updated": record["updated"].isoformat() if record else None,
            }
        )
    return {"zone": str(ZONE), "cinemas": cinemas}


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/subscribe"})
@callback
def ws_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Follow the listings, across the changes of the options."""
    sent: dict[str, Any] | None = None
    unfollow: Callable[[], None] | None = None

    @callback
    def _follow(coordinator: CinemaCoordinator) -> None:
        nonlocal unfollow

        @callback
        def _push() -> None:
            nonlocal sent
            if (seen := seen_by(hass, coordinator, connection.user)) != sent:
                sent = seen
                connection.send_message(websocket_api.event_message(msg["id"], seen))

        if unfollow:
            unfollow()
        unfollow = coordinator.async_add_listener(_push)
        _push()

    unlisten = async_dispatcher_connect(hass, SIGNAL_LOADED, _follow)

    @callback
    def _stop() -> None:
        unlisten()
        if unfollow:
            unfollow()

    connection.subscriptions[msg["id"]] = _stop
    connection.send_result(msg["id"])
    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.state is ConfigEntryState.LOADED:
            _follow(entry.runtime_data)
