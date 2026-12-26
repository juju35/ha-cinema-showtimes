# Cinema Showtimes Integration — Agent Context

## Purpose
What is on in the cinemas chosen, as sensors and cards. Reads the listings of AlloCiné and, as an option, the ratings and
the pictures of La Bobine; no dependency. Ships its own Lovelace cards, served by the integration.

## Architecture

```
custom_components/cinema_showtimes/
├── __init__.py        # Setup; serves the cards; removes the devices of the cinemas no longer followed
├── api.py             # Client: what is asked, and the reading of a listing (pure functions)
├── coordinator.py     # CinemaCoordinator (entry.runtime_data): the listings by cinema, what is kept, the distances
├── sensor.py          # Five sensors by cinema
├── websocket.py       # cinema_showtimes/subscribe: what the cards show
├── config_flow.py     # The search for cinemas, shared by the installation and the options
├── diagnostics.py     # Settings and counts, no cinema
├── const.py           # Constants, VERSION
└── frontend/cinema-showtimes-card.js   # Assembled from src/cinema-showtimes-card/, not committed
```

## Rules
- A film: `id`, `title`, `poster`, `synopsis`, `director`, `runtime` (minutes), `genres`, the ratings, `shows`. A showing: `start` (ISO, with its offset), `version`, `url`.
- `days` is keyed by the day of the listing, not the date of the showing: one after midnight is on the evening before.
- A film that cannot be read is left out; a page where none can is an error. An empty page after the first keeps the ones before.
- A day that fails keeps what was known, for a day (`KEPT`), and is never told as a day without films. Asked again after `RETRY_INTERVAL`, then less and less often.
- `days` never goes in the attributes of an entity: the cards get it from `cinema_showtimes/subscribe`, with the cinemas the user may read.
- One subscription for all the cards (`store.js`). It follows the reloads of the entry (`SIGNAL_LOADED`).
- The favourites are in Home Assistant's user data (`frontend/set_user_data`), not in the integration.
- The card also shows `cast`, `original_title` and the `price` of a showing when a film has them; no source gives them today.
- Only `https` addresses go to the page; a picture that does not load is replaced.

## Release
The version is in `manifest.json`, `const.py` and `CINEMA_CARD_VERSION`; see `CLAUDE.md`.
