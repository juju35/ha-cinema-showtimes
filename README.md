# ha-cinema-showtimes

<!-- ha-marketplace:exclude-start -->
[![Marketplace](https://img.shields.io/badge/Marketplace-Custom-41BDF5.svg)](https://www.home-assistant.io/integrations/marketplace/)
[![HACS Validation](https://github.com/juju35/ha-cinema-showtimes/actions/workflows/hacs.yml/badge.svg)](https://github.com/juju35/ha-cinema-showtimes/actions/workflows/hacs.yml)
[![Validate](https://github.com/juju35/ha-cinema-showtimes/actions/workflows/validate.yml/badge.svg)](https://github.com/juju35/ha-cinema-showtimes/actions/workflows/validate.yml)
[![Lint](https://github.com/juju35/ha-cinema-showtimes/actions/workflows/lint.yml/badge.svg)](https://github.com/juju35/ha-cinema-showtimes/actions/workflows/lint.yml)
[![Release](https://img.shields.io/github/v/release/juju35/ha-cinema-showtimes)](https://github.com/juju35/ha-cinema-showtimes/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/juju35/ha-cinema-showtimes/blob/main/LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/julienstep9)
<!-- ha-marketplace:exclude-end -->

<p align="center"><img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/custom_components/cinema_showtimes/brand/icon.png" alt="Cinema Showtimes" width="120"></p>

<p align="center">💛 <b>Free and open source.</b> Support my work with a coffee or a <a href="https://github.com/juju35/ha-cinema-showtimes">star on GitHub ⭐</a><br>
<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="36"></a></p>

Home Assistant integration that answers **"what is on at the cinema?"**: the films and the showtimes of the cinemas you choose, with Lovelace cards included. The next showing at a glance, day by day and cinema by cinema, and **every film on the whole screen**. France first.

[![Open your Home Assistant instance and open a repository inside the Marketplace.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-cinema-showtimes&category=integration)

| Card | Type | What it shows |
|---|---|---|
| [Cinema Showtimes](#card) | `custom:cinema-showtimes-card` | The films of a day by their next showing, with a tab per cinema |
| [Cinema Showtimes Mini](#mini-card) | `custom:cinema-showtimes-mini-card` | The next three films, with a zoom to the full card |

| The films of the evening | A film |
|---|---|
| <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/card-dark.png"><img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/card.png" alt="The films of the evening" width="400"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/film-phone-dark.png"><img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/film-phone.png" alt="A film on the whole screen" width="400"></picture> |

## Features

- **By their next showing**: the film that starts first is on top, with the time left and when it ends
- **Several cinemas**, a tab each; your **favourites** come first, on all your devices
- **Four days** ahead; a showing after midnight stays with its evening
- **A film on the whole screen**: its picture, its ratings, what it is about, and its showings in all your cinemas, day by day
- **To the booking page** in one tap, where the cinema has one
- **Five sensors per cinema** for your automations: films and showings left today, next film, next showing, last update
- **A cinema that does not answer** keeps what was known for a day; the others go on
- `custom:cinema-showtimes-card` and `custom:cinema-showtimes-mini-card`, **shipped with the integration** and loaded automatically, with a visual editor
- **Illustrated header**: the front of a cinema whose sign tells the next showing; its lights are on with a dark theme
- **No account, no key**. The position of your home is sent to nobody
- English, French, German, Spanish, Serbian (Cyrillic and Latin), Italian, Dutch, Portuguese, Polish, Romanian, Danish, Swedish, Bulgarian, Russian, Ukrainian, Hungarian, Slovak, Czech, Slovenian, Latvian and Greek

> [!IMPORTANT]
> The listings come from the public pages of AlloCiné and La Bobine, which have no official interface: they may change or stop at any time. This project is linked to neither of them.

## Prerequisites

- Home Assistant 2025.8 or later
- Cinemas in mainland France
- An Internet connection

<!-- ha-marketplace:exclude-start -->
## Installation

### Via the Marketplace (recommended)

Click the button below to add the repository directly:

[![Add to the Marketplace](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=juju35&repository=ha-cinema-showtimes&category=integration)

Then click **Install** and restart Home Assistant.

Or manually:

1. Open **Settings → Marketplace → Add from link** (top right; this needs a GitHub account connected)
2. Add `https://github.com/juju35/ha-cinema-showtimes` — Type: **Integration**
3. Open **Cinema Showtimes** and click **Install**
4. Restart Home Assistant

The cards are **part of the integration**: at startup they are added to the dashboard resources (`/cinema_showtimes_static/cinema-showtimes-card.js`, module). After an install or an update, restart Home Assistant and refresh the browser (clear the companion app cache if needed).

If your dashboards are in YAML mode, the cards are loaded on every page without going through the resources.

### Manual

1. Download `cinema_showtimes.zip` from the [latest release](https://github.com/juju35/ha-cinema-showtimes/releases/latest) (the repository alone does not hold the built cards)
2. Unzip it into `/config/custom_components/cinema_showtimes/`
3. Restart Home Assistant
<!-- ha-marketplace:exclude-end -->

## Configuration

### Integration

[![Add integration](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=cinema_showtimes)

1. **Settings → Devices & services → Add integration → Cinema Showtimes**: look for cinemas around your home, by town or postcode, or by name, then tick the ones to follow.
2. **Configure → Add cinemas** looks for others; **My cinemas** keeps only those that stay ticked.
3. **Configure → Settings**: how often the listings are read, and whether the other ratings, pictures and trailers are.

| Option | Default | Description |
|---|---|---|
| Read every | 60 minutes | 30, 60, 120 or 240 minutes |
| Other ratings, pictures and trailers | on | Read from La Bobine once a day. Without it: the listings, the posters and the rating of AlloCiné |

### Card

Add the **Cinema Showtimes** card from the card picker: every option is in the visual editor. In YAML:

```yaml
type: custom:cinema-showtimes-card
```

```yaml
type: custom:cinema-showtimes-mini-card
```

Every option, at its default:

```yaml
type: custom:cinema-showtimes-card
title: Rialto Harbour
entities: []
limit: 5
posters: true
ratings: true
hide_past: true
show_title: true
show_subtitle: true
illustration: true
illustration_theme: auto
```

| Option | Type | Default | Description |
|---|---|---|---|
| `title` | string | the name of the cinema | Both: title of the card |
| `entities` | list | all | Both: the cinemas shown, by their *Movies today* sensor |
| `default_cinema` | string | the first one | Both: the code of the cinema shown first |
| `limit` | number | `5` | Both: how many films are shown before the button |
| `posters` | boolean | `true` | Both: the posters in the lists |
| `ratings` | boolean | `true` | Both: the ratings of a film |
| `hide_past` | boolean | `true` | Both: leave out the showings that have started |
| `show_title` | boolean | `true` | Both: show the title |
| `show_subtitle` | boolean | `true` | Both: the line under the title |
| `illustration` | boolean | `true` | Both: the illustrated header |
| `animations` | boolean | `true` | Both: the animations and the transitions: `false` stops everything that moves in this card, as the reduced motion setting of the system does for all of them |
| `illustration_theme` | string | `auto` | Both: `auto` (Home Assistant's theme), `day` or `night` |
| `zoom` | boolean | `true` | Mini card: the detail button |
| `language` | string | Home Assistant's | Both: force a language of the card |

### Entities

The names below are for a cinema called *Rialto*, in English; the ids follow the language of Home Assistant.

| Entity | What it gives |
|---|---|
| `sensor.rialto_movies_today` | How many films are on today |
| `sensor.rialto_remaining_shows_today` | How many showings are left today, up to those after midnight |
| `sensor.rialto_next_movie` | The film of the next showing |
| `sensor.rialto_next_show` | When the next showing starts |
| `sensor.rialto_last_update` | When the listings were read |

```yaml
automation:
  - alias: Time to leave for the cinema
    triggers:
      - trigger: template
        value_template: "{{ (states('sensor.rialto_next_show') | as_datetime(now()) - now()).total_seconds() < 1800 }}"
    actions:
      - action: notify.mobile_app_phone
        data:
          message: "{{ states('sensor.rialto_next_movie') }} starts in half an hour"
```

### Privacy

- The cinemas around your home are looked for by postcode: the towns are compared with your position **inside Home Assistant**. `geo.api.gouv.fr` gives the towns, AlloCiné gets postcodes.
- La Bobine gets the centre of the town of a cinema, never your home.
- Your browser loads the posters and the pictures from the sites that host them, and the picture of a trailer from YouTube when a film is opened.

### Diagnostics

**Settings → Devices & services → Cinema Showtimes → ⋮ → Download diagnostics** gives the settings and the counts. The cinemas and the distances are left out: the file can be attached to an issue.

## Screenshots

### Animations

A 6-second loop. With `prefers-reduced-motion`, everything stays still.

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/banner.gif" alt="header animation" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/banner-dark.gif" alt="header animation, dark theme" width="400"> |

### Card

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/card.png" alt="the card" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/card-dark.png" alt="the card, dark theme" width="400"> |

Classic header (`illustration: false`), without the posters:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/card-classic.png" alt="classic header" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/card-classic-dark.png" alt="classic header, dark theme" width="400"> |

A film on the whole screen, on a computer:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/film.png" alt="a film" width="400"> | <img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/film-dark.png" alt="a film, dark theme" width="400"> |

And on a phone, where the showings come first:

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/film-phone.png" alt="a film on a phone" width="240"> | <img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/film-phone-dark.png" alt="a film on a phone, dark theme" width="240"> |

### Mini card

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/mini-card.png" alt="mini card" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/mini-card-dark.png" alt="mini card, dark theme" width="380"> |

Unfolded with its detail button (top right; click it again or anywhere outside the card to go back):

| Light | Dark |
|---|---|
| <img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/mini-card-zoom.png" alt="mini card unfolded" width="380"> | <img src="https://raw.githubusercontent.com/juju35/ha-cinema-showtimes/main/screenshots/mini-card-zoom-dark.png" alt="mini card unfolded, dark theme" width="380"> |

## How it works

- **When a film ends** is its start and its length: trailers and advertising come on top.
- **The distance** of a cinema is measured to the centre of its town.
- **VF** is the French version, **VOST** the original one with subtitles, **VO** the original one without.
- The times are always those of the cinemas, wherever Home Assistant is.
- When a cinema does not answer, it is asked again after 10 minutes, then less and less often.

To debug:

```yaml
logger:
  default: warning
  logs:
    custom_components.cinema_showtimes: debug
```

## Development

The cards' source is split into ES modules under `src/cinema-showtimes-card/` (entry `src/cinema-showtimes-card/index.js`). `npm run build` assembles them into `custom_components/cinema_showtimes/frontend/cinema-showtimes-card.js`, which is not committed: build it before the tests, the screenshots and the release (modules share one scope once assembled, so top-level names stay unique; a new module must be listed in `index.js`).

```bash
npm ci && npm run build
pip install -r requirements_test.txt && pytest
node --test test/*.test.mjs
npm run screenshots   # the stills and the GIFs, light and dark (needs ffmpeg), into screenshots/
```

Python tests live in `tests/` (pytest); the cards' JavaScript tests live in `test/`. The screenshots are rendered by the **Screenshots** workflow on each pull request and committed to its branch by the screenshots bot.

### Releasing

1. Bump the version in `custom_components/cinema_showtimes/manifest.json`, `VERSION` in `custom_components/cinema_showtimes/const.py` and `CINEMA_CARD_VERSION` in `src/cinema-showtimes-card/core.js`
2. Add a `## <version> - <date>` section at the top of [CHANGELOG.md](https://github.com/juju35/ha-cinema-showtimes/blob/main/CHANGELOG.md)
3. Merge to `main`, then run the **Release** workflow by hand (`gh workflow run release.yml`)

## Translations

The integration and its cards follow the language of Home Assistant. Currently supported:

| Language | Code |
|---|---|
| Français | `fr` |
| English | `en` |
| Deutsch | `de` |
| Español | `es` |
| Српски (Serbian, Cyrillic) | `sr` |
| Srpski (Serbian, Latin) | `sr-Latn` |
| Italiano | `it` |
| Nederlands | `nl` |
| Português (Portugal) | `pt` |
| Polski | `pl` |
| Română | `ro` |
| Dansk | `da` |
| Svenska | `sv` |
| Български | `bg` |
| Русский | `ru` |
| Українська | `uk` |
| Magyar | `hu` |
| Slovenčina | `sk` |
| Čeština | `cs` |
| Slovenščina | `sl` |
| Latviešu | `lv` |
| Ελληνικά | `el` |

Brazilian Portuguese (`pt-BR`): the integration has its own texts; the cards use the European Portuguese ones.

Contributions for additional languages are welcome!

## License

[MIT](https://github.com/juju35/ha-cinema-showtimes/blob/main/LICENSE)

## Support

If you find this project useful, you can support its development:

<a href="https://buymeacoffee.com/julienstep9"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="50"></a>
