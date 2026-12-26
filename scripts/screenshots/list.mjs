// Every capture of screenshots/: the stills (stills.mjs) and the GIFs (animations.mjs), each with its dark twin. The
// screenshots test reads it to flag a file of screenshots/ that no script produces any more.
// A light shot and its dark twin, both in English.
const pair = (file, extra = {}) => [
  { file, theme: "light", ...extra },
  { file: `${file}-dark`, theme: "dark", ...extra },
];

export const FULL = 480;
export const MINI = 440;
const OPEN = ['[data-action="film"]'];
export const SHOTS = [
  // The films of the evening.
  ...pair("card", { tag: "cinema-showtimes-card", config: {} }),
  // Without the illustration nor the posters.
  ...pair("card-classic", { tag: "cinema-showtimes-card", config: { illustration: false, posters: false } }),
  // A film on the whole screen, of a computer then of a phone.
  ...pair("film", { tag: "cinema-showtimes-card", config: {}, clicks: OPEN, screen: [1280, 860] }),
  ...pair("film-phone", { tag: "cinema-showtimes-card", config: {}, clicks: OPEN, screen: [390, 844] }),
  // The mini card, then unfolded by its detail button.
  ...pair("mini-card", { tag: "cinema-showtimes-mini-card", config: {}, width: MINI }),
  ...pair("mini-card-zoom", { tag: "cinema-showtimes-mini-card", config: {}, clicks: ['[data-action="zoom"]'] }),
];

export const GIFS = [
  // The bulbs of the sign blink, the clouds drift by day.
  { name: "banner", tag: "cinema-showtimes-card", width: 480, banner: true, config: {} },
];
