<img src="custom_components/cinema_showtimes/brand/icon.png" width="72" alt="Cinema Showtimes">

# Cinema Showtimes

Follow French cinemas listed by AlloCiné in Home Assistant. The integration includes a full dashboard card and a mini card. English and French are available in this preview.

[Guide en français](README.fr.md)

## Install

Requires Home Assistant 2026.12 or later. Copy `custom_components/cinema_showtimes` into the Home Assistant configuration directory under `custom_components/`. Restart Home Assistant and reload the browser. The integration registers both cards automatically.

Under **Settings → Devices & services → Add integration → Cinema Showtimes**, choose a search method and select one or more cinemas. Use the integration options to add more, keep only checked cinemas, set the refresh interval (30, 60, 120 or 240 minutes) or disable Bobine. Remove the integration to stop tracking every cinema.

## Dashboard

Add **Cinema Showtimes** or **Cinema Showtimes Mini** in the card picker. Both have visual editors. Select a cinema tab and a date. Tap a poster or title to compare showtimes across your selected cinemas. Showtimes open an external ticketing page when supplied, otherwise the cinema listing. This does not purchase a ticket. The mini card displays three upcoming shows. Expand with the top right button and tap outside to collapse.

```yaml
type: custom:cinema-showtimes-card
limit: 4
hide_past: true
posters: true
ratings: true
illustration_theme: auto
```

```yaml
type: custom:cinema-showtimes-mini-card
```

Both support an optional title, a default cinema code (`default_cinema`) and a selection of movie sensor IDs (`entities`). Leave the list empty for automatic discovery. Illustration modes are `auto`, `day` and `night`.

Each cinema has five sensors. The movie sensor counts today's films and exposes four days of listings under `days`, excluded from recorder history. The other sensors report remaining sessions today, the next movie and its start time within the available schedule, and the last update.

## Data and limits

AlloCiné supplies cinema search, French local showtimes, posters and booking links. Bobine optionally enriches matching AlloCiné IDs with stills, ratings and trailer links. Results depend on upstream availability. These public interfaces are unofficial and may change. The integration is independent of these services. Only French metropolitan time is supported.

Home coordinates stay local. Nearby search compares municipality centres from geo.api.gouv.fr and sends nearby postcodes to AlloCiné. Up to 60 postcodes per search are supported. Dense areas and autocomplete limits can omit cinemas. Try a more specific name or town. Bobine receives the cinema municipality centre, never the configured home position. Images are loaded from their original hosts by the browser. External pages open only on interaction.

## Development

Use Python 3.14 and Node.js 22+. Install the requirements in the validation workflow. Run `pytest`, `ruff check .`, `npm install`, `npx playwright install webkit`, `npm run build` and `npm test`. Commit the generated frontend alongside its sources. The setup test starts a temporary Home Assistant on loopback with mocked cinema providers.

Inspired by [gladys-allocine](https://github.com/vincentBesseau/gladys-allocine). MIT license.
