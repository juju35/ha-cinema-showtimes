// Mock Cinema Showtimes listings for the screenshots and the tests: invented cinemas and films, on a fixed clock (NOW), a
// Saturday evening.
export const NOW = Date.parse("2026-12-26T18:12:00+01:00");

// Drawn posters and pictures: nothing is fetched. The cards only take https addresses, which the harness answers.
export const PICTURES = "https://pictures.example/";

const film = (id, title, runtime, genres, more = {}) => ({ id, title, runtime, genres, poster: `${PICTURES}${id}.svg`, synopsis: "", director: "", ...more });
const FILMS = {
  tides: film("1", "The Night of Tides", 124, "Thriller, Fantasy", {
    synopsis: "A lock keeper finds out that the sea goes a little further out every night, and that someone in the village knows the exact hour when it will not come back.",
    director: "Maud Kerlan", countries: "France, Ireland", release_date: "2026-12-09", still_path: `${PICTURES}wide.svg`,
    allocine_rating: 4.1, letterboxd_rating: 4, senscritique_rating: 7.6, imdb_rating: 7.9,
  }),
  foxes: film("2", "The Foxes of Mars", 92, "Animation"),
  train: film("3", "Last Train to Oslo", 141, "Adventure"),
  lighthouse: film("4", "A Lighthouse in Winter", 98, "Drama"),
  violin: film("5", "Nora's Violin", 107, "Musical"),
  map: film("6", "The Map Maker", 118, "Documentary"),
  bread: film("7", "Bread and Snow", 101, "Comedy"),
};
// "18:30" on the 26th, "+00:15" after midnight, a version after a space: "20:45 VOST".
const on = (day, name, ...times) => ({
  ...FILMS[name],
  shows: times.map((text) => {
    const [time, ...version] = text.split(" ");
    const date = time.startsWith("+") ? day + 1 : day;
    return { start: `2026-12-${date}T${time.replace("+", "")}:00+01:00`, version: version.join(" ") || "VF", url: "https://tickets.example/book" };
  }),
});
const HALLES = {
  "2026-12-26": [on(26, "tides", "14:00", "18:30", "20:45 VOST", "21:15"), on(26, "foxes", "15:00", "18:45"), on(26, "train", "19:00 VOST Dolby Cinema", "20:15 VF 4DX", "21:45 VOST Dolby Cinema"), on(26, "lighthouse", "16:00", "20:30"), on(26, "violin", "21:00 VOST"), on(26, "map", "21:30"), on(26, "bread", "22:00", "+00:15")],
  "2026-12-27": [on(27, "tides", "10:45", "14:00", "18:30 VOST", "21:15"), on(27, "foxes", "11:00")],
  "2026-12-28": [on(28, "tides", "14:00", "20:45 VOST")],
  "2026-12-29": [on(29, "tides", "18:30", "21:00 VOST")],
};
const VALLON = { "2026-12-26": [on(26, "tides", "20:00")], "2026-12-27": [on(27, "tides", "16:10", "20:30 VOST")], "2026-12-28": [], "2026-12-29": [on(29, "tides", "20:30 VOST")] };
const cinema = (n, name, city, km, days) => ({ code: `X000${n}`, entity_id: `sensor.cinema_${n}`, name, city, km, days, updated: "2026-12-26T18:00:00+01:00" });

// What the integration sends. `state`: "ok", "one" (a single cinema), "off" (the first one does not answer), "quiet" (no
// film), "none" (no cinema), "wait" (nothing received yet), "error" (the integration is not there).
export const mockData = (state = "ok") => {
  const first = cinema(1, "Rialto Harbour", "Port-Exemple", 0.7, { off: null, quiet: { "2026-12-26": [], "2026-12-27": [] } }[state] === undefined ? HALLES : { off: null, quiet: { "2026-12-26": [], "2026-12-27": [] } }[state]);
  const cinemas = { one: [first], quiet: [first], none: [] }[state] ?? [first, cinema(2, "Valley Studio", "Le Vallon", 7.9, VALLON)];
  return { zone: "Europe/Paris", cinemas };
};

export const mockHass = ({ dark = false, state = "ok", favorites = ["X0001"], calls = [], fail = false } = {}) => ({
  language: "en",
  locale: { language: "en", number_format: "language", time_format: "24" },
  themes: { darkMode: dark },
  config: { time_zone: "Europe/Paris" },
  states: {},
  entities: Object.fromEntries([1, 2].map((n) => [`sensor.cinema_${n}`, { entity_id: `sensor.cinema_${n}`, platform: "cinema_showtimes", device_id: `d${n}`, translation_key: "movies" }])),
  devices: { d1: { name: "Rialto Harbour", identifiers: [["cinema_showtimes", "X0001"]] }, d2: { name: "Valley Studio", identifiers: [["cinema_showtimes", "X0002"]] } },
  calls,
  callWS: async (msg) => {
    calls.push(msg);
    if (fail) throw new Error("refused");
    return { value: { favorites } };
  },
  connection: {
    subscribed: 0,
    async subscribeMessage(receive) {
      if (state === "error") throw new Error("unknown command");
      this.subscribed++;
      this.receive = receive;
      if (state !== "wait") receive(mockData(state));
      return () => this.subscribed--;
    },
  },
});

// The drawings of the posters, by file name.
export const picture = (name) => {
  const wide = name === "wide.svg";
  const [w, h] = wide ? [1280, 480] : [200, 300];
  const [sky, ground, light] = { "2.svg": ["#5b3a8c", "#e8743b", "#ffffff"], "3.svg": ["#c4502e", "#5a1f14", "#ffd9a0"], "4.svg": ["#8fb6bd", "#e9eef0", "#ffffff"], "5.svg": ["#e9c46a", "#b5622d", "#4a2412"], "6.svg": ["#3f7f6d", "#1f4a3f", "#f2e6cf"], "7.svg": ["#a9c4d8", "#f4f7f9", "#c98a4a"] }[name] ?? ["#17304f", "#2f6f9a", "#f4e3b2"];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="M0 0H${w}V${h}H0Z" fill="${sky}"/><circle cx="${w * 0.66}" cy="${h * 0.28}" r="${h * 0.11}" fill="${light}"/><path d="M0 ${h * 0.7}Q${w * 0.25} ${h * 0.6} ${w * 0.5} ${h * 0.7}T${w} ${h * 0.68}V${h}H0Z" fill="${ground}"/></svg>`;
};
