import { webkit } from "playwright";
import assert from "node:assert/strict";
const browser = await webkit.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 440, height: 1040 },
  });
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.setContent(
    "<style>body{margin:0}ha-card{display:block}</style><cinema-showtimes-card></cinema-showtimes-card><cinema-showtimes-mini-card></cinema-showtimes-mini-card>",
  );
  await page.addScriptTag({
    path: "custom_components/cinema_showtimes/frontend/cinema-showtimes.js",
  });
  await page.evaluate(() => {
    const states = {};
    for (const [i, name] of ["Cinéma Centre", "Cinéma Nord"].entries()) {
      let id = "sensor.test" + i;
      states[id] = {
        entity_id: id,
        last_updated: "1",
        attributes: {
          cinema_code: "P" + i,
          cinema_name: name,
          days: {
            "2099-12-27": Array.from({ length: 5 }, (_, k) => ({
              title: "Film " + k,
              id: String(k),
              times: [
                ["13:10", "VF", ""],
                ["15:00", "VOST", ""],
              ],
              synopsis: "Synopsis <b>test</b>",
              genres: "Animation",
            })),
          },
        },
      };
    }
    window.h = { states, language: "fr", themes: { darkMode: false } };
    for (const card of document.querySelectorAll(
      "cinema-showtimes-card,cinema-showtimes-mini-card",
    )) {
      card.setConfig({});
      card.hass = h;
    }
  });
  const card = page.locator("cinema-showtimes-card"),
    mini = page.locator("cinema-showtimes-mini-card");
  await card.locator("article").first().waitFor();
  assert.equal(await card.locator("article").count(), 4);
  await card.locator("footer button").click();
  assert.equal(await card.locator("article").count(), 5);
  await card.locator("nav button").last().click();
  assert.equal(await card.locator("nav .on").innerText(), "Cinéma Nord");
  await card.locator(".title").first().click();
  assert.equal(await card.locator("dialog h2").innerText(), "Film 0");
  assert.equal(await card.locator("dialog .row").count(), 4);
  await card.locator("[data-action=close]").click();
  assert.equal(await mini.locator(".mini button").count(), 3);
  await mini.locator(".mini button").first().click();
  await mini.locator("[data-action=close]").click();
  await mini.locator("[data-action=expand]").click();
  assert.equal(await mini.locator("article").count(), 4);
  await card.locator("nav button").first().click();
  assert.equal(await mini.locator("article").count(), 0);
  assert(
    await card.evaluate((c) => {
      const before = c.shadowRoot.querySelector("article");
      c.hass = { ...h };
      return before === c.shadowRoot.querySelector("article");
    }),
  );
  await page.setViewportSize({ width: 340, height: 950 });
  await page.evaluate(
    () =>
      (document.querySelector("cinema-showtimes-card").hass = {
        ...h,
        themes: { darkMode: true },
      }),
  );
  assert.equal(await card.locator("section.dark").count(), 1);
  assert.deepEqual(errors, []);
  console.log("WebKit OK");
} finally {
  await browser.close();
}
