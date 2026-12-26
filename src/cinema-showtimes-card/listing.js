// ---------------------------------------------------------------------------
// The listings: which films on which day, and their next showing. Pure functions, in the time of the cinemas.
// ---------------------------------------------------------------------------
export const MINUTE = 60000;

const dayFormats = new Map();
// The day (2026-12-26) and the time (18:30) of an instant in a time zone.
const partsOf = (ms, zone) => {
  if (!dayFormats.has(zone)) dayFormats.set(zone, new Intl.DateTimeFormat("sv-SE", { timeZone: zone, dateStyle: "short", timeStyle: "short" }));
  return dayFormats.get(zone).format(new Date(ms)).split(" ");
};
export const dayOf = (ms, zone) => partsOf(ms, zone)[0];
// Noon of a day, in UTC: a moment that is on that day everywhere cinemas are French.
export const noonOf = (day) => Date.parse(`${day}T12:00:00Z`);
export const plusDays = (day, n) => new Date(noonOf(day) + n * 86400000).toISOString().slice(0, 10);

// A showing is to come until its minute is over.
export const toCome = (at, now) => at + MINUTE > now;

/** The films of a cinema on a day, those with the nearest showing first. The day of a cinema ends with its last showing,
 * after midnight; past midnight, what is left of the evening before is part of today. */
export const filmsOn = (cinema, day, { now, zone, hidePast = true }) => {
  const today = dayOf(now, zone);
  const films = new Map();
  for (const [listed, list] of Object.entries(cinema?.days ?? {})) {
    const late = day === today && listed < today;
    if (listed !== day && !late) continue;
    for (const film of list) {
      const shows = film.shows
        .map((s) => ({ ...s, at: Date.parse(s.start) }))
        .filter((s) => (!late || dayOf(s.at, zone) === today) && (!hidePast || toCome(s.at, now)));
      if (!shows.length) continue;
      const known = films.get(film.id);
      films.set(film.id, { ...film, shows: [...(known?.shows ?? []), ...shows].sort((a, b) => a.at - b.at) });
    }
  }
  const out = [...films.values()].map((film) => ({ ...film, next: film.shows.find((s) => toCome(s.at, now)) ?? null }));
  return out.sort((a, b) => (a.next?.at ?? Number.POSITIVE_INFINITY) - (b.next?.at ?? Number.POSITIVE_INFINITY) || a.shows[0].at - b.shows[0].at || a.title.localeCompare(b.title));
};

/** The days that can be chosen, from today on, in order. */
export const daysOf = (cinema, { now, zone }) => {
  const today = dayOf(now, zone);
  return Object.keys(cinema?.days ?? {}).filter((d) => d >= today).sort();
};

/** The day shown at first: today, or the next one with a showing to come when today has none left. */
export const firstDay = (cinema, options) => {
  const days = daysOf(cinema, options);
  return days.find((d) => filmsOn(cinema, d, { ...options, hidePast: true }).length) ?? days[0] ?? null;
};

/** The showings by version, in the order of their first one: [["VF", [show, …]], …]. */
export const byVersion = (shows) => {
  const groups = new Map();
  for (const s of shows) groups.set(s.version, [...(groups.get(s.version) ?? []), s]);
  return [...groups];
};

/** "2 h 04", null without a length. */
export const lengthOf = (minutes) => {
  if (!(minutes > 0)) return null;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h ? `${h} h ${String(m).padStart(2, "0")}` : `${m} min`;
};
