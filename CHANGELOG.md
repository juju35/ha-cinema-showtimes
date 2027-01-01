# Changelog

## 0.2.0 - 2027-01-01

### Features
- **`animations: false`**: stops everything that moves in one card, its animations and its transitions, and keeps its states and its buttons. In YAML and in the visual editor, for the full card and the mini card. Nothing changes without it, and the reduced motion setting of the system still stops them everywhere.

### Fixes
- **Integration icon**: a clapperboard with a clock badge, in the common style of the integrations.
- **Posters**: one could show only its top half, now and then. The cards now load a small version of them, about eight times lighter, instead of the original.

### Performance
- The JavaScript files of the release are minified: they are about a quarter smaller, so dashboards download and read them faster. Nothing else changes.
- The card shows faster the first time after an update, away from home above all: Home Assistant now sends the files of the integration compressed, 30 KB instead of 90 KB

## 0.1.3 - 2026-12-29

### Fixes

- The searches by town and by name open again, at the installation and in the options

## 0.1.2 - 2026-12-27

### Fixes

- The favourite cinemas are no longer lost when their list could not be read, or was changed on another device meanwhile

## 0.1.1 - 2026-12-27

### Fixes

- With the classic header (`illustration: false`), the page no longer moves up every minute when it is scrolled to its end

### Performance

- The cards are no longer drawn again when the listings received have not changed
- Several posters that do not load are replaced in a single draw, and are not asked again for an hour

## 0.1.0 - 2026-12-27

### Features

- First version: the films and the showtimes of the cinemas you choose in France, without any account
- Cinemas found around home, by town or by name; the position of the home is sent to nobody
- Five sensors per cinema: films and showings left today, next film, next showing, last update
- `custom:cinema-showtimes-card` and `custom:cinema-showtimes-mini-card`, shipped with the integration: the films by their next showing, day by day and cinema by cinema
- A film on the whole screen: its picture, its ratings, what it is about, and its showings in all your cinemas
- Favourite cinemas, kept for each user
- Illustrated header: the front of a cinema whose sign tells the next showing, by day and by night
- 22 languages
