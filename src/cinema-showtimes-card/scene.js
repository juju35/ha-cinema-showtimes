// ---------------------------------------------------------------------------
// The header's scene: the front of a cinema, whose sign tells the time of the next showing; by night its bulbs and its
// windows are lit
// ---------------------------------------------------------------------------
import { esc } from "./helpers.js";
import { CINEMA } from "./scene-art.js";

// What never moves ships as an image set in the style sheet; the clouds, the bulbs and the sign are drawn over it in a
// light inline SVG, without ids: several cards share a page safely. Every animation lasts a divisor of 6 s, so that a 6 s
// recording loops.
export const SCENE_W = 250;

const SKY = { day: "#bfe0f2", night: "#14213d" };
const paving = (joint, stone) => `linear-gradient(${joint}, ${joint}) 0 0 / 100% 1px no-repeat, repeating-linear-gradient(90deg, ${stone} 0 21px, ${joint} 21px 22px)`;
const PAVING = { day: paving("#949088", "#b9b4aa"), night: paving("#2f3543", "#3b4254") };

const sceneImage = (body) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SCENE_W}" height="80" viewBox="0 0 ${SCENE_W} 80">${body}</svg>`;
  return `url("data:image/svg+xml,${svg.replace(/"/g, "'").replace(/[%#<>]/g, encodeURIComponent)}")`;
};
const sheets = new Map();
// The style rules of the image, set apart from the header: they are long and change only with the night.
export const sceneStyle = (night) => {
  const key = night ? "night" : "day";
  if (!sheets.has(key))
    sheets.set(
      key,
      `  .banner { background: ${SKY[key]}; }
  .scene-art { background: ${sceneImage(CINEMA[key].still)} 0 0 / ${SCENE_W}px 80px no-repeat; }
  .strip { background: ${PAVING[key]}; }`,
    );
  return sheets.get(key);
};

/** Behind the cinema: the moon and the stars, the clouds. */
export const skySvg = (night) => {
  const { back, clouds } = CINEMA[night ? "night" : "day"];
  return `<svg class="scene sky" viewBox="0 0 ${SCENE_W} 80" aria-hidden="true" focusable="false">${back}<g class="clouds">${clouds}</g></svg>`;
};
/** Over it: the bulbs of the canopy, and what its sign says, smaller when it is long. */
export const sceneSvg = (night, sign) => {
  const text = sign ? `<text x="151" y="51.3" text-anchor="middle" font-family="Roboto,Arial,sans-serif" font-weight="700" font-size="${Math.min(9.5, 185 / sign.length).toFixed(1)}" letter-spacing=".3" fill="#8e1f2d">${esc(sign)}</text>` : "";
  const bulbs = ["b0", "b1"].map((c, i) => `<path class="${c}" d="M80 41H222M77 55.2H225" stroke="${CINEMA[night ? "night" : "day"].bulbs}" stroke-width="2" stroke-dasharray="0 10" stroke-dashoffset="${i * 5}" stroke-linecap="round" fill="none"/>`).join("");
  return `<svg class="scene" viewBox="0 0 ${SCENE_W} 80" aria-hidden="true" focusable="false"><g class="bulbs">${bulbs}</g>${text}</svg>`;
};
