import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const read = (f) => readFileSync("src/" + f, "utf8");
const dir = "custom_components/cinema_showtimes/frontend/";
mkdirSync(dir, { recursive: true });
writeFileSync(
  dir + "cinema-showtimes.js",
  "// Built from src/ with node build.mjs\n(()=>{\nconst headers=" +
    read("headers.json") +
    ";\nconst css=" +
    JSON.stringify(read("style.css")) +
    ";\n" +
    read("cards.js") +
    "\n})();\n",
);
