// The page does not move, and nothing is drawn for nothing (Chromium; skipped without one, except in CI): scrolled to its
// end, it stays there when the card is drawn again, and a hundred updates of the house change no node. Without the browser's
// scroll anchoring, which hides a jump in Chromium, and with a <ha-card> that draws its slot a microtask late, as Home
// Assistant's.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { NOW, PICTURES, picture } from "../scripts/screenshots/mock.mjs";
import { source } from "./source.mjs";

const mock = `{\n${readFileSync(new URL("../scripts/screenshots/mock.mjs", import.meta.url), "utf8").replace(/^export /gm, "")}\nwindow.mockHass = mockHass; window.mockData = mockData;\n}`;
const HA_CARD = `customElements.define("ha-card", class extends HTMLElement { constructor() { super(); this.attachShadow({ mode: "open" });
  Promise.resolve().then(() => { this.shadowRoot.innerHTML = "<style>:host{display:block}</style><slot></slot>"; }); } });`;

// The posters of the mock are answered: one that does not load is replaced in the card, at a moment that depends on the network.
const servePictures = (page) => page.route(/^https:/, (route) => route.fulfill({ contentType: "image/svg+xml", body: picture(route.request().url().slice(PICTURES.length)) }));

let browser;
let skip = false;
before(async () => {
  try {
    const { chromium, webkit } = await import("playwright");
    // BROWSER=webkit: the same checks in Safari's engine
    browser = process.env.BROWSER === "webkit" ? await webkit.launch() : await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  } catch (err) {
    if (process.env.CI) throw err;
    skip = `Chromium not available: ${err.message.split("\n")[0]}`;
  }
});
after(() => browser?.close());

for (const type of ["cinema-showtimes-card", "cinema-showtimes-mini-card"])
  test(`${type}: redrawn in place, the page where it was`, async (t) => {
    if (skip) return t.skip(skip);
    const page = await browser.newPage({ viewport: { width: 480, height: 500 } });
    await servePictures(page);
    await page.clock.setFixedTime(new Date(NOW));
    await page.setContent("<!doctype html><body style='margin:0;font-family:Arial'><div style='height:900px'></div><div id='root'></div></body>");
    for (const content of [HA_CARD, mock, source]) await page.addScriptTag({ content });
    const r = await page.evaluate(async (type) => {
      const frame = async (n = 3) => {
        while (n--) await new Promise(requestAnimationFrame);
      };
      document.scrollingElement.style.overflowAnchor = "none";
      const hass = window.mockHass();
      const mount = async () => {
        const el = document.createElement(type);
        el.setConfig({ type: `custom:${type}` });
        el.hass = hass;
        document.getElementById("root").replaceChildren(el);
        return el;
      };
      let el = await mount();
      await frame();
      window.scrollTo(0, 1e6);
      await frame();
      const y = window.scrollY;
      const height = el.offsetHeight;
      const card = el.shadowRoot.querySelector("ha-card");
      let changes = 0;
      new MutationObserver((l) => {
        // The pill is measured at each draw, with a class on the titles: no change
        changes += l.filter((m) => !(m.type === "attributes" && m.target.classList.contains("titles"))).length;
      }).observe(el.shadowRoot, { childList: true, subtree: true, attributes: true, attributeOldValue: true, characterData: true });
      for (let i = 0; i < 100; i++) el.hass = { ...hass, states: { ...hass.states, "sensor.elsewhere": { state: String(i) } } };
      hass.connection.receive(window.mockData());
      await frame();
      const still = changes;
      // Another title in the place of the first film's: drawn, in the same card
      const data = structuredClone(window.mockData());
      const day = data.cinemas[0].days["2026-12-26"];
      day[0] = { ...day[0], title: "The Day of Tides" };
      hass.connection.receive(data);
      await frame();
      const out = { scrolled: y > 0, still, drawn: changes > 0, same: el.shadowRoot.querySelector("ha-card") === card, moved: window.scrollY - y, grown: el.offsetHeight - height };
      // Built again, as at a change of view: whole at once
      el = await mount();
      out.again = el.offsetHeight === 0 ? null : el.offsetHeight - height;
      await frame();
      out.settled = el.offsetHeight - height;
      return out;
    }, type);
    assert.deepEqual({ ...r, again: 0 }, { scrolled: true, still: 0, drawn: true, same: true, moved: 0, grown: 0, again: 0, settled: 0 });
    await page.close();
  });

test("a sheet open stays open, where it was scrolled, when the card is drawn again; Escape closes it", async (t) => {
  if (skip) return t.skip(skip);
  const page = await browser.newPage({ viewport: { width: 390, height: 500 } });
  await servePictures(page);
  await page.clock.setFixedTime(new Date(NOW));
  await page.setContent("<!doctype html><body style='margin:0;font-family:Arial'><div id='root'></div></body>");
  for (const content of [HA_CARD, mock, source]) await page.addScriptTag({ content });
  await page.evaluate(() => {
    const el = document.createElement("cinema-showtimes-card");
    el.setConfig({ type: "custom:cinema-showtimes-card" });
    window.hass = window.mockHass();
    el.hass = window.hass;
    document.getElementById("root").append(el);
  });
  await page.locator('[data-action="film"]').first().click();
  const seen = () =>
    page.evaluate(() => {
      const sheet = document.querySelector("cinema-showtimes-card").shadowRoot.querySelector("dialog");
      return sheet && { modal: sheet.matches(":modal"), top: sheet.scrollTop };
    });
  await page.evaluate(() => {
    document.querySelector("cinema-showtimes-card").shadowRoot.querySelector("dialog").scrollTop = 200;
    const data = structuredClone(window.mockData());
    data.cinemas[0].days["2026-12-26"][0].shows.pop();
    window.hass.connection.receive(data);
  });
  assert.deepEqual(await seen(), { modal: true, top: 200 });
  await page.keyboard.press("Escape");
  assert.equal(await seen(), null);
  await page.locator('[data-action="film"]').first().click();
  await page.locator('[data-action="close"]').click();
  assert.equal(await seen(), null);
  // Taken off the page while open: closed when it is back.
  await page.locator('[data-action="film"]').first().click();
  await page.evaluate(() => {
    const el = document.querySelector("cinema-showtimes-card");
    el.remove();
    document.getElementById("root").append(el);
  });
  assert.equal(await seen(), null);
  await page.close();
});

test("a poster that does not load is replaced, the card keeps its height", async (t) => {
  if (skip) return t.skip(skip);
  const page = await browser.newPage({ viewport: { width: 480, height: 900 } });
  await page.route(/^https:/, (route) => route.abort());
  await page.clock.setFixedTime(new Date(NOW));
  await page.setContent("<!doctype html><body style='margin:0;font-family:Arial'><div id='root'></div></body>");
  for (const content of [HA_CARD, mock, source]) await page.addScriptTag({ content });
  const before = await page.evaluate(() => {
    const el = document.createElement("cinema-showtimes-mini-card");
    el.setConfig({ type: "custom:cinema-showtimes-mini-card" });
    el.hass = window.mockHass();
    document.getElementById("root").append(el);
    return new Promise((ok) => setTimeout(() => ok(el.offsetHeight), 0));
  });
  await page.locator(".stamp.blank").nth(2).waitFor();
  const after = await page.evaluate(() => {
    const el = document.querySelector("cinema-showtimes-mini-card");
    return [el.offsetHeight, el.shadowRoot.querySelectorAll("img").length];
  });
  assert.deepEqual(after, [before, 0]);
  await page.close();
});

// What the pill needs to be measured must not show: a title as long as the row puts the pill on its own line, in the flow.
for (const type of ["cinema-showtimes-card", "cinema-showtimes-mini-card"])
  test(`${type}: with the classic header, the page stays where it was as the minutes go by`, async (t) => {
    if (skip) return t.skip(skip);
    const page = await browser.newPage({ viewport: { width: 480, height: 500 } });
    await servePictures(page);
    await page.clock.setFixedTime(new Date(NOW));
    await page.setContent("<!doctype html><body style='margin:0;font-family:Arial'><div style='height:900px'></div><div id='root'></div></body>");
    for (const content of [HA_CARD, mock, source]) await page.addScriptTag({ content });
    await page.evaluate(async (type) => {
      document.scrollingElement.style.overflowAnchor = "none";
      window.el = document.createElement(type);
      window.el.setConfig({ type: `custom:${type}`, illustration: false, title: "The longest name a cinema has ever had in this town" });
      window.hass = window.mockHass();
      window.el.hass = window.hass;
      document.getElementById("root").append(window.el);
      await new Promise((r) => setTimeout(r, 100));
      window.scrollTo(0, 1e6);
      await new Promise((r) => setTimeout(r, 50));
      window.before = [window.scrollY, window.el.offsetHeight];
    }, type);
    for (let i = 1; i <= 3; i++) {
      await page.clock.setFixedTime(new Date(NOW + i * 60000));
      await page.evaluate(() => {
        window.el.hass = { ...window.hass };
      });
    }
    const r = await page.evaluate(() => ({
      below: !!window.el.shadowRoot.querySelector(".titles.below"),
      text: window.el.shadowRoot.querySelector(".bst").textContent,
      same: [window.scrollY, window.el.offsetHeight].join() === window.before.join(),
      left: window.el.style.minHeight,
    }));
    assert.deepEqual(r, { below: true, text: "In 15 min", same: true, left: "" });
    await page.close();
  });

test("nothing is rendered for nothing: the same listings again, several posters that fail at once", async (t) => {
  if (skip) return t.skip(skip);
  const page = await browser.newPage({ viewport: { width: 480, height: 900 } });
  await servePictures(page);
  await page.clock.setFixedTime(new Date(NOW));
  await page.setContent("<!doctype html><body style='margin:0;font-family:Arial'><div id='root'></div></body>");
  for (const content of [HA_CARD, mock, source]) await page.addScriptTag({ content });
  const r = await page.evaluate(async () => {
    const frame = async (n = 3) => {
      while (n--) await new Promise(requestAnimationFrame);
    };
    const el = document.createElement("cinema-showtimes-card");
    el.setConfig({ type: "custom:cinema-showtimes-card" });
    const hass = window.mockHass();
    el.hass = hass;
    document.getElementById("root").append(el);
    await frame();
    let renders = 0;
    const render = el._render.bind(el);
    el._render = () => {
      renders++;
      return render();
    };
    for (let i = 0; i < 20; i++) hass.connection.receive(window.mockData());
    await frame();
    const again = renders;
    for (const img of el.shadowRoot.querySelectorAll("img")) img.dispatchEvent(new Event("error"));
    await frame();
    return { again, failed: renders - again, blank: el.shadowRoot.querySelectorAll(".poster.blank").length };
  });
  assert.deepEqual(r, { again: 0, failed: 1, blank: 5 });
  await page.close();
});
