// ---------------------------------------------------------------------------
// The mini card: the header and the next three films; its detail button unfolds the full card
// ---------------------------------------------------------------------------
import { CinemaCard } from "./full-card.js";
import { esc } from "./helpers.js";

const NEXT = 3;

export class CinemaMiniCard extends CinemaCard {
  static get mini() {
    return true;
  }

  static getConfigElement() {
    return document.createElement("cinema-showtimes-mini-card-editor");
  }

  // Each film once, at its next showing; the language alone, the format is in the full card.
  _miniLine() {
    const films = this._data.films.filter((f) => f.next).slice(0, NEXT);
    if (!films.length) return "";
    const one = (f, i) => `<button class="soon" data-key="soon-${esc(f.id)}" data-action="film" data-arg="${esc(f.id)}">${this._config.posters === false ? "" : this._poster(f, "stamp")}<span class="col"><span class="at"><b${i ? "" : ' class="hot"'}>${esc(this._hour(f.next.at))}</b><small>${esc(f.next.version.split(" ")[0])}</small></span><span class="what">${esc(f.title)}</span></span></button>`;
    return `<div class="soons">${films.map(one).join("")}</div>`;
  }
}
