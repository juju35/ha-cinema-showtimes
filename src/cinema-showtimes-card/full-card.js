// ---------------------------------------------------------------------------
// The full card: a tab per cinema, a pill per day, and the films by their next showing
// ---------------------------------------------------------------------------
import { IllustratedCard } from "./base-card.js";
import { ICONS } from "./core.js";
import { sheetHtml } from "./film-sheet.js";
import { esc, safeUrl, svgIcon } from "./helpers.js";
import { byVersion, dayOf, daysOf, filmsOn, firstDay, lengthOf, MINUTE, noonOf, plusDays, toCome } from "./listing.js";
import { follow, store, toggleFavorite } from "./store.js";

export const DEFAULT_LIMIT = 5;

export class CinemaCard extends IllustratedCard {
  static getConfigElement() {
    return document.createElement("cinema-showtimes-card-editor");
  }

  constructor() {
    super();
    // The cinema, the day and the whole list chosen on the card, until it leaves the page.
    this._pick = {};
    this._prices = true;
    this._onData = () => this._dataChanged();
  }

  setConfig(config) {
    this._pick = {};
    super.setConfig(config);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._pick = {};
    this._stop?.();
    this._stop = null;
  }

  getCardSize() {
    return this._isFolded() ? 3 : 10;
  }

  // What the render depends on, besides the listings: language, theme, the minute.
  _signature() {
    const h = this._hass;
    return [h.language, h.locale, h.themes?.darkMode, Math.floor(this._now() / MINUTE)];
  }

  // Follows the listings while the card is on the page.
  _loadData() {
    this._stop ??= follow(this._hass, this._onData);
  }

  _toCome(at) {
    return toCome(at, this._now());
  }

  _options(more = {}) {
    return { now: this._now(), zone: this._zone, hidePast: this._config.hide_past !== false, ...more };
  }

  _films(cinema, day) {
    return filmsOn(cinema, day, this._options());
  }

  // The times are those of the cinemas, wherever Home Assistant is.
  _date(ms, options) {
    const f = this._hass.locale?.time_format;
    const clock = options.hour ? (f === "12" ? { hour12: true } : f === "24" ? { hourCycle: "h23" } : {}) : {};
    return new Intl.DateTimeFormat(this._loc(), { ...options, ...clock, timeZone: this._zone }).format(new Date(ms));
  }

  _dayName(day, options) {
    return this._date(noonOf(day), options);
  }

  _dayLabel(day) {
    if (day === this._today) return this._t("today");
    return day === plusDays(this._today, 1) ? this._t("tomorrow") : this._dayName(day, { weekday: "short", day: "numeric" });
  }

  _liked(code) {
    return !!store.favorites?.has(code);
  }

  _distance(cinema) {
    if (cinema.km === null || cinema.km === undefined) return "";
    // Measured to the centre of the town: no more precise than a kilometre.
    return cinema.km < 1 ? `< ${this._num(1)} km` : `${this._num(Math.round(cinema.km))} km`;
  }

  _booking(cinema, show) {
    return safeUrl(show.url) || `https://www.allocine.fr/seance/salle_gen_csalle=${encodeURIComponent(cinema.code)}.html`;
  }

  _collect() {
    const { data, error } = store.feed;
    this._zone = data?.zone ?? "Europe/Paris";
    this._today = dayOf(this._now(), this._zone);
    const wanted = [this._config.entities ?? []].flat().filter(Boolean);
    const all = (data?.cinemas ?? []).filter((c) => !wanted.length || wanted.includes(c.entity_id));
    // The favourites first, each in the order they were added.
    this._cinemas = [...all.filter((c) => this._liked(c.code)), ...all.filter((c) => !this._liked(c.code))];
    const code = this._pick.code ?? this._config.default_cinema;
    const cinema = this._cinemas.find((c) => c.code === code) ?? this._cinemas[0] ?? null;
    const days = daysOf(cinema, this._options());
    const first = firstDay(cinema, this._options());
    const day = days.includes(this._pick.day) ? this._pick.day : first;
    const films = day ? this._films(cinema, day) : [];
    this._data = {
      waiting: !data && !error,
      missing: !cinema && !(!data && !error),
      cinema,
      gone: !!cinema && !cinema.days,
      days,
      day,
      films,
      next: films.find((f) => f.next) ?? null,
    };
    // A film no longer listed closes its sheet.
    if (this._detail && !this._sheetDays(this._detail.id).some((d) => d.count)) this._detail = null;
  }

  // The days of a film in all the cinemas, with how many showings each has.
  _sheetDays(id) {
    const days = [...new Set(this._cinemas.flatMap((c) => daysOf(c, this._options())))].sort();
    return days.map((day) => ({ day, count: this._cinemas.reduce((n, c) => n + (this._films(c, day).find((f) => f.id === id)?.shows.length ?? 0), 0) }));
  }

  _emptyText() {
    return this._data.missing ? this._t("no_source") : null;
  }

  _title() {
    return this._data.cinema?.name ?? this._t("title");
  }

  _level() {
    return this._data.next ? "warn" : "na";
  }

  // "In 18 min", then the hour, then the day.
  _when(show, day) {
    const minutes = Math.ceil((show.at - this._now()) / MINUTE);
    if (minutes <= 0) return this._t("now");
    if (minutes < 60) return this._t("in_min", { n: this._num(minutes) });
    return day === this._today ? this._hour(show.at) : this._dayLabel(day);
  }

  _pillText() {
    const { waiting, gone, next, day } = this._data;
    if (waiting) return this._t("loading");
    if (gone) return this._t("offline");
    return next ? this._when(next.next, day) : this._t("no_showing");
  }

  _statsText() {
    const { waiting, gone, films } = this._data;
    if (waiting || gone || !films.length) return [];
    return [this._p("films", films.length), this._p("n_showings", films.reduce((n, f) => n + f.shows.length, 0))];
  }

  _sceneInfo() {
    const { next } = this._data;
    return next ? this._t("sign", { time: this._hour(next.next.at) }).toLocaleUpperCase(this._loc()) : "";
  }

  _poster(film, cls) {
    const url = this._picture(film.poster);
    return url ? `<img class="${cls}" src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="${cls} blank">${svgIcon(ICONS.badge)}</span>`;
  }

  _time(film, show) {
    const next = show === film.next && film === this._data.next;
    const end = next && film.runtime ? ` → ${this._hour(show.at + film.runtime * MINUTE)}` : "";
    return `<a class="time${next ? " hot" : ""}${this._toCome(show.at) ? "" : " past"}" href="${esc(this._booking(this._data.cinema, show))}" target="_blank" rel="noopener noreferrer">${esc(this._hour(show.at) + end)}</a>`;
  }

  _film(film) {
    const facts = [lengthOf(film.runtime), film.genres].filter(Boolean).join(" · ");
    const open = `data-action="film" data-arg="${esc(film.id)}"`;
    const poster = this._config.posters === false ? "" : `<button class="art" ${open} aria-label="${esc(film.title)}">${this._poster(film, "poster")}</button>`;
    const badge = film.next && this._data.day === this._today ? `<span class="when${film === this._data.next ? " hot" : ""}">${esc(this._when(film.next, this._today))}</span>` : "";
    const rows = byVersion(film.shows).map(([version, shows]) => `<div class="vrow"><span>${esc(version)}</span><div>${shows.map((s) => this._time(film, s)).join("")}</div></div>`);
    return `<article class="tile" data-key="film-${esc(film.id)}">${poster}<div class="col">
        <div class="fhead"><button class="ftitle" ${open}><span class="nm">${esc(film.title)}${svgIcon(ICONS.next)}</span>${facts ? `<span class="sm">${esc(facts)}</span>` : ""}</button>${badge}</div>
        ${rows.join("")}
      </div></article>`;
  }

  _body() {
    const { waiting, gone, cinema, days, day, films } = this._data;
    if (waiting) return `<div class="none">${esc(this._t("loading"))}</div>`;
    const tabs = this._cinemas.length > 1 ? `<div class="tabs">${this._cinemas.map((c) => `<button class="tab${c === cinema ? " on" : ""}" data-key="tab-${esc(c.code)}" data-action="cinema" data-arg="${esc(c.code)}" aria-pressed="${c === cinema}">${esc(c.name)}</button>`).join("")}</div>` : "";
    if (gone) return `${tabs}<div class="none">${esc(this._t("gone"))}</div>`;
    const pills = days.map((d) => `<button class="pill${d === day ? " on" : ""}" data-key="day-${d}" data-action="day" data-arg="${d}" aria-pressed="${d === day}">${esc(this._dayLabel(d))}</button>`).join("");
    const limit = Math.max(1, Math.round(Number(this._config.limit)) || DEFAULT_LIMIT);
    const more = films.length - limit;
    const button = more > 0 ? `<button class="more" data-action="all" aria-expanded="${!!this._pick.all}">${esc(this._pick.all ? this._t("less") : this._p("more", more))}</button>` : "";
    const list = films.slice(0, this._pick.all ? undefined : limit).map((f) => this._film(f)).join("");
    return `${tabs}<div class="pills">${pills}</div>${list || `<div class="none">${esc(this._t("nothing"))}</div>`}${button}`;
  }

  // The film as told where it is told best: the cinema shown, else the first one that lists it.
  _detailHtml() {
    const { id, day } = this._detail;
    const lists = [this._data.cinema, ...this._cinemas].flatMap((c) => [day, ...daysOf(c, this._options())].flatMap((d) => this._films(c, d)));
    return sheetHtml(this, lists.find((f) => f.id === id));
  }

  _action(action, arg, ev) {
    if (action === "film") return this._openDetail({ id: arg, day: this._data.day }, ev.detail === 0);
    if (action === "sheet-day") this._detail.day = arg;
    else if (action === "prices") this._prices = !this._prices;
    else if (action === "like") return toggleFavorite(this._hass, arg);
    else if (action === "cinema") this._pick = { code: arg, day: this._pick.day };
    else if (action === "day") this._pick = { ...this._pick, day: arg, all: false };
    else if (action === "all") this._pick = { ...this._pick, all: !this._pick.all };
    this._redraw();
  }
}
