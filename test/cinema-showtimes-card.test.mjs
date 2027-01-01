import assert from "node:assert/strict";
import { test } from "node:test";
import { mockData, mockHass, NOW } from "../scripts/screenshots/mock.mjs";
import { load } from "./load.mjs";

const mc = load(["byVersion", "dayOf", "daysOf", "filmsOn", "firstDay", "lengthOf", "plural", "store", "STRINGS", "CinemaCard", "CinemaMiniCard", "CinemaMiniCardEditor", "sceneSvg", "sceneStyle", "skySvg"]);
const plain = (x) => JSON.parse(JSON.stringify(x));
const zone = "Europe/Paris";
const tick = () => new Promise((r) => setImmediate(r));

// A card on the page, its listings received.
const card = async (Cls, config = {}, hass = mockHass(), now = NOW) => {
  mc.store.feed.stop?.();
  Object.assign(mc.store.feed, { data: null, error: false, tries: 0, stop: null });
  mc.store.feed.listeners.clear();
  mc.store.favorites = null;
  const el = new Cls();
  el.now = now;
  el._now = () => el.now;
  el._config = { type: "custom:x", ...config };
  el._hass = hass;
  el._update = () => el._collect();
  el._collect();
  el._loadData();
  await tick();
  await tick();
  el._collect();
  return el;
};
const text = (html) => html.replace(/<style>[\s\S]*?<\/style>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]+>/g, " ").replaceAll("&#39;", "'").replace(/\s+/g, " ");
const said = (el) => text(el._render());
const click = (el, action, arg = "") => el._click({ composedPath: () => [{ dataset: { action, arg } }], detail: 1 });
const has = (all, parts) => {
  for (const s of parts) assert.ok(all.includes(s), `${s} in ${all}`);
};
const titles = (el) => [...el._render().matchAll(/class="nm">([^<]+)</g)].map((m) => m[1].replaceAll("&#39;", "'"));
const at = (iso) => Date.parse(`2026-12-${iso}:00+01:00`);

test("the films of a day: by their next showing, those over last or left out", () => {
  const [cinema] = mockData().cinemas;
  const list = (now, more = {}) => plain(mc.filmsOn(cinema, "2026-12-26", { now, zone, ...more })).map((f) => f.title);
  assert.deepEqual(list(NOW).slice(0, 3), ["The Night of Tides", "The Foxes of Mars", "Last Train to Oslo"]);
  assert.deepEqual(list(at("26T21:20")), ["The Map Maker", "Last Train to Oslo", "Bread and Snow"]);
  const all = list(at("26T21:20"), { hidePast: false });
  assert.equal(all.length, 7);
  assert.equal(all[0], "The Map Maker");
});

test("a showing after midnight belongs to the evening before, then to today", () => {
  const [cinema] = mockData().cinemas;
  const late = (now, day) => plain(mc.filmsOn(cinema, day, { now, zone })).find((f) => f.title === "Bread and Snow")?.shows.length ?? 0;
  assert.equal(late(NOW, "2026-12-26"), 2);
  assert.equal(late(NOW, "2026-12-27"), 0);
  assert.equal(late(at("27T00:05"), "2026-12-27"), 1);
  assert.equal(late(at("27T00:20"), "2026-12-27"), 0);
  assert.deepEqual(plain(mc.daysOf(cinema, { now: at("27T00:05"), zone })), ["2026-12-27", "2026-12-28", "2026-12-29"]);
});

test("the day shown at first is the next one with a showing", () => {
  const [cinema] = mockData().cinemas;
  assert.equal(mc.firstDay(cinema, { now: NOW, zone }), "2026-12-26");
  assert.equal(mc.firstDay(cinema, { now: at("27T21:30"), zone }), "2026-12-28");
  assert.equal(mc.firstDay({ days: { "2026-12-26": [] } }, { now: NOW, zone }), "2026-12-26");
  assert.equal(mc.firstDay({ days: null }, { now: NOW, zone }), null);
});

test("a length", () => assert.deepEqual([124, 60, 45, null, 0].map(mc.lengthOf), ["2 h 04", "1 h 00", "45 min", null, null]));

test("the full card", async () => {
  const el = await card(mc.CinemaCard);
  const all = said(el);
  has(all, ["Rialto Harbour", "7 films", "12 showings", "In 18 min", "Today", "Tomorrow", "Mon 28", "18:30 → 20:34", "2 h 04 · Thriller, Fantasy", "In 33 min", "In 48 min", "20:30", "2 more films"].map((s) => (s === "Mon 28" ? "28" : s)));
  assert.doesNotMatch(all, /14:00/);
  assert.equal(titles(el).length, 5);
  assert.match(el._render(), /NEXT 18:30/);
  click(el, "all");
  assert.equal(titles(el).length, 7);
  has(said(el), ["Show fewer films"]);
});

test("past showings shown: greyed, and never the next one", async () => {
  for (const Cls of [mc.CinemaCard, mc.CinemaMiniCard]) {
    const el = await card(Cls, { hide_past: false });
    has(said(el), ["In 18 min"]);
    assert.match(el._render(), /NEXT 18:30/);
  }
  const html = (await card(mc.CinemaCard, { hide_past: false }))._render();
  assert.match(html, /class="time past"[^>]*>14:00</);
  assert.equal((html.match(/class="time hot"/g) || []).length, 1);
  const mini = said(await card(mc.CinemaMiniCard, { hide_past: false }));
  has(mini, ["18:30", "18:45", "19:00"]);
  assert.doesNotMatch(mini, /14:00|15:00|16:00/);
});

test("the mini card: three films, each once; on another day once today is over", async () => {
  const el = await card(mc.CinemaMiniCard);
  assert.equal((el._render().match(/class="soon"/g) || []).length, 3);
  has(said(el), ["The Night of Tides", "The Foxes of Mars", "Last Train to Oslo"]);
  assert.doesNotMatch(said(el), /Lighthouse/);
  const night = await card(mc.CinemaMiniCard, {}, mockHass(), at("27T00:30"));
  has(said(night), ["10:45"]);
  click(el, "zoom");
  has(said(el), ["Tomorrow", "2 more films"]);
});

test("another cinema, another day", async () => {
  const el = await card(mc.CinemaCard);
  click(el, "cinema", "X0002");
  has(said(el), ["Valley Studio", "20:00 → 22:04"]);
  click(el, "day", "2026-12-28");
  has(said(el), ["No showing on this day."]);
  click(el, "day", "2026-12-29");
  has(said(el), ["20:30"]);
  assert.match(el._render(), /data-arg="2026-12-29" aria-pressed="true"/);
});

test("the cinemas of the options: a list or a text, the first one shown", async () => {
  const only = await card(mc.CinemaCard, { entities: "sensor.cinema_2" });
  has(said(only), ["Valley Studio"]);
  assert.doesNotMatch(said(only), /Rialto/);
  has(said(await card(mc.CinemaCard, { entities: ["sensor.gone"] })), ["No cinema found"]);
  const first = await card(mc.CinemaCard, { default_cinema: "X0002" });
  assert.equal(first._data.cinema.code, "X0002");
});

test("the favourites come first and are kept by Home Assistant; a refusal puts the heart back", async () => {
  const calls = [];
  const el = await card(mc.CinemaCard, {}, mockHass({ favorites: ["X0002"], calls }));
  assert.deepEqual(plain(el._cinemas.map((c) => c.code)), ["X0002", "X0001"]);
  click(el, "like", "X0002");
  await tick();
  await tick();
  el._collect();
  assert.deepEqual(plain(el._cinemas.map((c) => c.code)), ["X0001", "X0002"]);
  assert.deepEqual(plain(calls.at(-1)), { type: "frontend/set_user_data", key: "cinema_showtimes", value: { favorites: [] } });
  const refused = await card(mc.CinemaCard, {}, mockHass({ fail: true }));
  click(refused, "like", "X0002");
  await tick();
  assert.equal(refused._liked("X0002"), false);
});

test("the favourites are saved over the list just read, never over one that cannot be", async () => {
  const hass = mockHass({ favorites: [] });
  const el = await card(mc.CinemaCard, {}, hass);
  let saved = { favorites: ["X0009"], other: 1 };
  let down = false;
  hass.callWS = async (msg) => {
    if (down) throw new Error("lost");
    if (msg.type === "frontend/set_user_data") saved = plain(msg.value);
    return { value: saved };
  };
  click(el, "like", "X0001");
  click(el, "like", "X0002");
  await tick();
  await tick();
  assert.deepEqual(saved, { favorites: ["X0009", "X0001", "X0002"], other: 1 });
  down = true;
  click(el, "like", "X0001");
  await tick();
  assert.equal(el._liked("X0001"), true);
  assert.equal(saved.favorites.length, 3);
  // Two at once, both refused: neither stays
  click(el, "like", "new1");
  click(el, "like", "new2");
  await tick();
  assert.deepEqual([...mc.store.favorites], saved.favorites);
});

test("the sheet of a film: every cinema, the days, one next showing", async () => {
  const el = await card(mc.CinemaCard);
  click(el, "film", "1");
  const sheet = () => el._render().split("<dialog")[1];
  has(text(`<${sheet()}`), ["The Night of Tides", "Directed by Maud Kerlan", "France, Ireland", "Dec 9, 2026", "2 h 04", "4.1 /5", "AlloCiné", "7.9 /10", "A lock keeper", "Showings (15)", "Rialto Harbour", "&lt; 1 km · Port-Exemple", "Valley Studio", "8 km · Le Vallon", "20:00"]);
  assert.equal((sheet().match(/class="slot hot"/g) || []).length, 1);
  click(el, "sheet-day", "2026-12-28");
  has(text(`<${sheet()}`), ["No showing that day", "20:45"]);
  click(el, "close");
  assert.doesNotMatch(el._render(), /<dialog/);
  const plainOne = await card(mc.CinemaCard, { ratings: false });
  click(plainOne, "film", "1");
  assert.doesNotMatch(said(plainOne), /AlloCiné/);
});

test("the sheet: what only some sources give is shown when it is there", async () => {
  const el = await card(mc.CinemaCard);
  click(el, "film", "1");
  const absent = said(el);
  for (const s of ["Cast", "Prices", "Trailer"]) assert.ok(!absent.includes(s), s);
  const film = mc.store.feed.data.cinemas[0].days["2026-12-26"][0];
  Object.assign(film, { cast: "Inès Morvan", original_title: "La nuit des marées", trailer_youtube_id: "abcdefghijk" });
  for (const s of film.shows) s.price = 11.5;
  el._collect();
  has(said(el), ["Inès Morvan", "La nuit des marées", "Trailer", "Prices", "€11.50"]);
  click(el, "prices");
  assert.doesNotMatch(said(el), /11\.50/);
  film.trailer_youtube_id = '"><script>';
  el._collect();
  assert.doesNotMatch(el._render(), /<script/);
});

test("a film no longer listed closes its sheet", async () => {
  const el = await card(mc.CinemaCard);
  click(el, "film", "4");
  assert.match(el._render(), /<dialog/);
  el.now = at("26T20:32");
  el._collect();
  assert.doesNotMatch(el._render(), /<dialog/);
});

test("texts are escaped and only secure addresses are used", async () => {
  const el = await card(mc.CinemaCard);
  const film = mc.store.feed.data.cinemas[0].days["2026-12-26"][0];
  Object.assign(film, { title: "<img onerror=x>", poster: "javascript:alert(1)", still_path: "http://plain.example/x.jpg" });
  film.shows[1].url = "javascript:alert(1)";
  click(el, "film", "1");
  const html = el._render();
  assert.doesNotMatch(html, /<img onerror|javascript:|http:\/\/plain/);
  assert.match(html, /salle_gen_csalle=X0001/);
});

test("the posters are asked in a small size, the original only when that one does not load", async () => {
  const el = await card(mc.CinemaCard);
  const film = mc.store.feed.data.cinemas[0].days["2026-12-26"][0];
  const [small, original] = ["r_310_x/", ""].map((size) => `https://fr.web.img4.acsta.net/${size}img/22/8f/a.jpg`);
  film.poster = original;
  click(el, "film", "1");
  const posters = () => [...el._render().matchAll(/<img class="(?:poster|hposter)" src="([^"]+a\.jpg)"/g)].map((m) => m[1]);
  assert.deepEqual(posters(), [small, small]);
  mc.store.broken.set(small, Date.now());
  assert.deepEqual(posters(), [original, original]);
  mc.store.broken.clear();
  film.poster = small;
  assert.deepEqual(posters(), [small, small]);
});

test("no answer, nothing on, nothing received yet, no integration", async () => {
  const state = (s) => card(mc.CinemaCard, {}, mockHass({ state: s })).then(said);
  has(await state("off"), ["Offline", "This cinema does not answer."]);
  has(await state("quiet"), ["No showing", "No showing on this day."]);
  has(await state("wait"), ["Loading"]);
  has(await state("error"), ["No cinema found"]);
  has(await state("none"), ["No cinema found"]);
  for (const s of ["off", "quiet", "wait", "error", "none"]) for (const Cls of [mc.CinemaCard, mc.CinemaMiniCard]) assert.doesNotMatch(await card(Cls, {}, mockHass({ state: s })).then(said), /undefined|NaN|null/);
});

test("a hundred updates of the house draw nothing", async () => {
  const el = await card(mc.CinemaCard);
  let drawn = 0;
  el._update = () => drawn++;
  el._sig = el._signature();
  for (let i = 0; i < 100; i++) {
    el.now = NOW + i * 160;
    el.hass = { ...el._hass, states: { x: { state: String(i) } } };
  }
  assert.equal(drawn, 0);
  el.now = NOW + 60000;
  el.hass = { ...el._hass };
  assert.equal(drawn, 1);
});

test("every language has the texts of the English one, and its placeholders", () => {
  const base = (keys) => new Set(keys.map((k) => k.replace(/_(zero|one|two|few|many|other)$/, "")));
  const marks = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  assert.equal(Object.keys(mc.STRINGS).length, 22);
  for (const [lang, strings] of Object.entries(mc.STRINGS)) {
    assert.deepEqual([...base(Object.keys(strings))].sort(), [...base(Object.keys(mc.STRINGS.en))].sort(), lang);
    for (const [key, value] of Object.entries(strings)) {
      const en = mc.STRINGS.en[key] ?? mc.STRINGS.en[key.replace(/_[a-z]+$/, "_other")];
      assert.ok(value.trim(), `${lang} ${key}`);
      assert.equal(marks(value), marks(en), `${lang} ${key}`);
    }
  }
});

test("the plural forms", () => {
  const films = (language, n) => mc.plural({ language }, {}, "films", n);
  assert.deepEqual([1, 2, 5].map((n) => films("pl", n)), ["1 film", "2 filmy", "5 filmów"]);
  assert.deepEqual([1, 3, 5].map((n) => films("sr", n)), ["1 филм", "3 филма", "5 филмова"]);
  assert.deepEqual([1, 2, 3, 5].map((n) => films("sl", n)), ["1 film", "2 filma", "3 filmi", "5 filmov"]);
  assert.equal(films("fr", 0), "0 film");
});

test("the visual editor: the cinemas by name, and a minimal YAML", () => {
  const editor = new mc.CinemaMiniCardEditor();
  editor.setConfig({ type: "custom:cinema-showtimes-mini-card" });
  editor._form = {};
  editor.hass = mockHass();
  const schema = plain(editor._form.schema);
  assert.deepEqual(schema[1].selector.select.options.map((o) => o.label), ["Rialto Harbour", "Valley Studio"]);
  assert.deepEqual(schema[2].schema[0].selector.select.options.map((o) => o.value), ["X0001", "X0002"]);
  assert.equal(editor._form.data.limit, 5);
  assert.ok(schema[3].schema.some((s) => s.name === "zoom"));
  // The form tells every option; only those that are not the default are written.
  const change = (value) => {
    editor._changed({ detail: { value }, stopPropagation() {} });
    return plain(editor._config);
  };
  const type = "custom:cinema-showtimes-mini-card";
  assert.deepEqual(change({ ...plain(editor._form.data), type }), { type });
  assert.deepEqual(change({ ...plain(editor._form.data), type, limit: 3, ratings: false }), { type, limit: 3, ratings: false });
});

test("the scene, by day and by night", () => {
  for (const night of [false, true]) {
    assert.match(mc.sceneSvg(night, "NEXT 18:30"), /NEXT 18:30/);
    assert.doesNotMatch(mc.sceneSvg(night, "") + mc.skySvg(night) + mc.sceneStyle(night), /undefined/);
  }
});
