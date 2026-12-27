"""Constants for the Cinema Showtimes integration."""

from __future__ import annotations

from datetime import timedelta
from typing import Final
from zoneinfo import ZoneInfo

DOMAIN: Final = "cinema_showtimes"
VERSION: Final = "0.1.1"

# The cinemas are French: what is listed is in their time, whatever the one of Home Assistant.
ZONE: Final = ZoneInfo("Europe/Paris")
DAYS: Final = 4

CONF_THEATERS: Final = "theaters"
CONF_INTERVAL: Final = "interval"
CONF_BOBINE: Final = "bobine"
DEFAULT_INTERVAL: Final = 60

# After a failure: asked again sooner, then less and less often, up to the interval chosen.
RETRY_INTERVAL: Final = timedelta(minutes=10)
# How long a listing stays shown while its cinema does not answer.
KEPT: Final = timedelta(days=1)

# Sent once the cinemas are loaded, again after a change of the options: the cards follow the new ones.
SIGNAL_LOADED: Final = f"{DOMAIN}_loaded"

FRONTEND_URL: Final = "/cinema_showtimes_static"
CARD_FILENAME: Final = "cinema-showtimes-card.js"
