// ---------------------------------------------------------------------------
// The sheet of a film, on the whole screen: its picture, its ratings, what it is about, and its showings day by day in
// every cinema followed
// ---------------------------------------------------------------------------
import { ICONS } from "./core.js";
import { esc, svgIcon } from "./helpers.js";
import { lengthOf } from "./listing.js";

const RATINGS = [["AlloCiné", "allocine_rating", 5], ["Letterboxd", "letterboxd_rating", 5], ["SensCritique", "senscritique_rating", 10], ["IMDb", "imdb_rating", 10]];

const picture = (url, cls) => `<img class="${cls}" src="${esc(url)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;

const hero = (card, film) => {
  const back = card._picture(film.still_path) || card._picture(film.poster);
  const poster = card._picture(film.poster);
  const close = esc(card._t("close"));
  const released = film.release_date ? card._date(Date.parse(`${film.release_date}T12:00:00Z`), { day: "numeric", month: "short", year: "numeric" }) : "";
  const facts = [film.countries, released, lengthOf(film.runtime)].filter(Boolean).join(" · ");
  return `<div class="hero">
      <button class="close" data-action="close" title="${close}" aria-label="${close}">${svgIcon(ICONS.close)}</button>
      ${back ? picture(back, "back") : ""}<div class="shade"></div>
      <div class="htop">${poster ? picture(poster, "hposter") : ""}
        <div class="htitles"><h2 id="sheet-title">${esc(film.title)}</h2>
          ${film.original_title && film.original_title !== film.title ? `<div class="orig">${esc(film.original_title)}</div>` : ""}
          ${film.director ? `<div>${esc(card._t("directed_by", { name: film.director }))}</div>` : ""}
        </div>
      </div>
      <div class="hfacts">${esc(facts)}${film.genres ? `<i>${esc(film.genres)}</i>` : ""}</div>
    </div>`;
};

const about = (card, film) => {
  const rated = card._config.ratings === false ? [] : RATINGS.filter(([, key]) => Number(film[key]) > 0);
  const ratings = rated.map(([name, key, max]) => `<div class="rate"><b>${esc(card._num(Number(film[key]), { minimumFractionDigits: 1, maximumFractionDigits: 1 }))}</b><span>/${max}</span><div>${name}</div></div>`).join("");
  const video = /^[\w-]{11}$/.test(film.trailer_youtube_id ?? "") ? film.trailer_youtube_id : null;
  const thumb = video && card._picture(`https://i.ytimg.com/vi/${video}/hqdefault.jpg`);
  const page = /^\d+$/.test(film.id) ? `https://www.allocine.fr/film/fichefilm_gen_cfilm=${film.id}.html` : "";
  return `<section class="film">
      ${ratings ? `<div class="rates">${ratings}</div>` : ""}
      ${film.synopsis ? `<div><h3>${esc(card._t("synopsis"))}</h3><p>${esc(film.synopsis)}</p></div>` : ""}
      ${film.cast ? `<div><h3>${esc(card._t("cast"))}</h3><p>${esc(film.cast)}</p></div>` : ""}
      ${video ? `<div><h3>${esc(card._t("trailer"))}</h3><a class="trailer" href="https://www.youtube.com/watch?v=${video}" target="_blank" rel="noopener noreferrer" aria-label="${esc(card._t("trailer"))}">${thumb ? picture(thumb, "thumb") : ""}<span>${svgIcon(ICONS.play)}</span></a></div>` : ""}
      ${page ? `<a class="btn" href="${page}" target="_blank" rel="noopener noreferrer">${svgIcon(ICONS.open)}<span>${esc(card._t("film_page"))}</span></a>` : ""}
    </section>`;
};

const slot = (card, cinema, show, next, prices) => {
  const past = !card._toCome(show.at);
  const price = prices && Number(show.price) > 0 ? `<span>${esc(card._num(Number(show.price), { style: "currency", currency: "EUR" }))}</span>` : "";
  return `<a class="slot${show === next ? " hot" : ""}${past ? " past" : ""}" href="${esc(card._booking(cinema, show))}" target="_blank" rel="noopener noreferrer"><b>${esc(card._hour(show.at))}</b><span>${esc(show.version)}</span>${price}</a>`;
};

const showings = (card, film) => {
  const { day } = card._detail;
  const days = card._sheetDays(film.id);
  const total = days.reduce((n, d) => n + d.count, 0);
  const places = card._cinemas.map((cinema) => ({ cinema, shows: card._films(cinema, day).find((f) => f.id === film.id)?.shows ?? [] }));
  // Only one is the next one, whatever the cinema.
  const next = places.flatMap((p) => p.shows).filter((s) => card._toCome(s.at)).sort((a, b) => a.at - b.at)[0];
  const priced = places.some((p) => p.shows.some((s) => Number(s.price) > 0));
  const on = card._prices;
  const toggle = priced ? `<button class="switch" role="switch" aria-checked="${on}" data-action="prices">${esc(card._t("prices"))}<i></i></button>` : "";
  const tab = (d) => `<button class="day${d.day === day ? " on" : ""}" data-action="sheet-day" data-arg="${d.day}" aria-pressed="${d.day === day}"${d.count ? "" : " disabled"}>${esc(card._dayName(d.day, { weekday: "short" }))}<br>${esc(card._dayName(d.day, { day: "numeric", month: "short" }))}</button>`;
  const block = ({ cinema, shows }) => {
    const liked = card._liked(cinema.code);
    const label = esc(card._t(liked ? "unlike" : "like", { name: cinema.name }));
    const where = [card._distance(cinema), cinema.city].filter(Boolean).join(" · ");
    return `<div class="place" data-key="place-${esc(cinema.code)}">
        <div class="phead"><b>${esc(cinema.name)}</b><button class="like${liked ? " on" : ""}" data-action="like" data-arg="${esc(cinema.code)}" aria-pressed="${liked}" title="${label}" aria-label="${label}">${svgIcon(liked ? ICONS.heart : ICONS.heart_off)}</button><span>${esc(where)}</span></div>
        ${shows.length ? `<div class="slots">${shows.map((s) => slot(card, cinema, s, next, on)).join("")}</div>` : `<div class="muted">${esc(card._t("not_that_day"))}</div>`}
      </div>`;
  };
  return `<section class="shows">
      <div class="shead"><h2>${esc(card._t("showings"))} (${card._num(total)})</h2>${toggle}</div>
      <div class="daytabs">${days.map(tab).join("")}</div>
      ${places.map(block).join("")}
    </section>`;
};

export const sheetHtml = (card, film) => `<dialog class="sheet" data-key="sheet" tabindex="-1" aria-labelledby="sheet-title">
    ${hero(card, film)}
    <div class="sbody">${about(card, film)}${showings(card, film)}</div>
  </dialog>`;
