// ---------------------------------------------------------------------------
// Visual editors (ha-form)
// ---------------------------------------------------------------------------
import { DEFAULT_LIMIT } from "./full-card.js";
import { lang, t } from "./helpers.js";

// Options on by default (left out of the YAML while on).
export const ON_BY_DEFAULT = ["show_title", "show_subtitle", "posters", "ratings", "hide_past", "illustration", "animations", "zoom"];
export const DEFAULTS = { illustration_theme: "auto", limit: DEFAULT_LIMIT };
// The options whose name is said with a text of the card.
const LABELS = { title: "ed_title" };
export const LANGUAGES = [
  ["en", "English"], ["fr", "Français"], ["de", "Deutsch"], ["es", "Español"], ["sr", "Српски"], ["sr-Latn", "Srpski (latinica)"],
  ["it", "Italiano"], ["nl", "Nederlands"], ["pt", "Português (Portugal)"], ["pl", "Polski"], ["ro", "Română"], ["da", "Dansk"],
  ["sv", "Svenska"], ["bg", "Български"], ["ru", "Русский"], ["uk", "Українська"], ["hu", "Magyar"], ["sk", "Slovenčina"],
  ["cs", "Čeština"], ["sl", "Slovenščina"], ["lv", "Latviešu"], ["el", "Ελληνικά"],
];

export class CinemaCardEditor extends HTMLElement {
  static get mini() {
    return false;
  }

  setConfig(config) {
    this._config = { ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  // The cinemas followed: the sensor that counts their films, and their code.
  _cinemas() {
    const { entities = {}, devices = {} } = this._hass;
    return Object.values(entities)
      .filter((e) => e.platform === "cinema_showtimes" && e.translation_key === "movies")
      .map((e) => {
        const device = devices[e.device_id];
        const code = device?.identifiers?.find(([domain]) => domain === "cinema_showtimes")?.[1];
        return { id: e.entity_id, code, name: device?.name_by_user || device?.name || e.entity_id };
      });
  }

  _schema() {
    const tr = (k) => t(this._hass, this._config, k);
    const toggles = ON_BY_DEFAULT.filter((name) => name !== "zoom" || this.constructor.mini);
    const cinemas = this._cinemas();
    return [
      { name: "title", selector: { text: {} } },
      { name: "entities", selector: { select: { mode: "dropdown", multiple: true, options: cinemas.map(({ id, name }) => ({ value: id, label: name })) } } },
      {
        type: "grid",
        name: "",
        schema: [
          { name: "default_cinema", selector: { select: { mode: "dropdown", options: cinemas.filter((c) => c.code).map(({ code, name }) => ({ value: code, label: name })) } } },
          { name: "limit", selector: { number: { min: 1, max: 20, step: 1, mode: "box" } } },
          { name: "illustration_theme", selector: { select: { mode: "dropdown", options: ["auto", "day", "night"].map((v) => ({ value: v, label: tr(`theme_${v}`) })) } } },
        ],
      },
      { type: "grid", name: "", schema: toggles.map((name) => ({ name, selector: { boolean: {} } })) },
      { name: "language", selector: { select: { mode: "dropdown", options: [{ value: "", label: tr("lang_auto") }, ...LANGUAGES.map(([value, label]) => ({ value, label }))] } } },
    ];
  }

  _changed(ev) {
    ev.stopPropagation();
    const config = { ...ev.detail.value };
    for (const [k, v] of Object.entries(config)) {
      // A minimal YAML: no empty values, no options left at their default.
      if (
        v === "" ||
        v === undefined ||
        v === null ||
        (Array.isArray(v) && !v.length) ||
        (ON_BY_DEFAULT.includes(k) && v === true) ||
        (k in DEFAULTS && DEFAULTS[k] === v)
      )
        delete config[k];
    }
    this._config = config;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true }));
  }

  _render() {
    if (!this._hass || !this._config) return;
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.addEventListener("value-changed", (ev) => this._changed(ev));
      this.appendChild(this._form);
    }
    const data = { ...DEFAULTS, ...this._config, entities: [this._config.entities ?? []].flat() };
    for (const k of ON_BY_DEFAULT) if (data[k] === undefined) data[k] = true;
    this._form.hass = this._hass;
    // hass is pushed on every state change while the editor is open: data and schema are set again only when they
    // changed, so that the form does not redraw each time.
    const dataKey = JSON.stringify(data);
    if (dataKey !== this._dataKey) {
      this._dataKey = dataKey;
      this._form.data = data;
    }
    // The schema carries translated option labels: it is set again when they change too, e.g. once the language's
    // translations have loaded after a first render in English (scripts/i18n-split.mjs), with a new label function so
    // that the field names are translated again as well.
    const schema = this._schema();
    const schemaKey = JSON.stringify([lang(this._hass, this._config), schema]);
    if (schemaKey !== this._schemaKey) {
      this._schemaKey = schemaKey;
      this._form.computeLabel = (s) => t(this._hass, this._config, LABELS[s.name] || s.name);
      this._form.schema = schema;
    }
  }
}

export class CinemaMiniCardEditor extends CinemaCardEditor {
  static get mini() {
    return true;
  }
}
