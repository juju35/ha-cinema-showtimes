// ---------------------------------------------------------------------------
// Registration
// ---------------------------------------------------------------------------
import { pickerDefine } from "./card-picker.js";
import { CINEMA_CARD_VERSION } from "./core.js";
import { CinemaCard } from "./full-card.js";
import { CinemaMiniCard } from "./mini-card.js";
import { CinemaCardEditor, CinemaMiniCardEditor } from "./visual-editors.js";

export const define = (name, cls) => {
  if (!customElements.get(name)) pickerDefine(name, cls);
};
define("cinema-showtimes-card", CinemaCard);
define("cinema-showtimes-mini-card", CinemaMiniCard);
define("cinema-showtimes-card-editor", CinemaCardEditor);
define("cinema-showtimes-mini-card-editor", CinemaMiniCardEditor);

window.customCards = window.customCards || [];
for (const card of [
  {
    type: "cinema-showtimes-card",
    name: "Cinema Showtimes",
    description: "What is on in your cinemas: the films, their showings and a full-screen sheet for each film.",
  },
  {
    type: "cinema-showtimes-mini-card",
    name: "Cinema Showtimes Mini",
    description: "The next three films, with a detail button to the full card.",
  },
]) {
  if (!window.customCards.some((c) => c.type === card.type))
    window.customCards.push({ ...card, preview: true, documentationURL: "https://github.com/juju35/ha-cinema-showtimes" });
}

console.info(
  `%c CINEMA-SHOWTIMES %c v${CINEMA_CARD_VERSION} `,
  "color: white; background: #8e2433; font-weight: 700;",
  "color: #8e2433; background: white; font-weight: 700;",
);
