const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const url = (x) => (/^https:\/\//i.test(x) ? esc(x) : "");
const paris = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Paris",
  dateStyle: "short",
  timeStyle: "short",
});
const codes = (h) =>
  Object.values(h?.states || {}).filter(
    (e) =>
      e.attributes.cinema_code &&
      e.attributes.days &&
      !h.entities?.[e.entity_id]?.hidden &&
      !h.entities?.[e.entity_id]?.entity_category,
  );
function groups(f, code) {
  const fallback =
    "https://www.allocine.fr/seance/salle_gen_csalle=" +
    encodeURIComponent(code) +
    ".html";
  return [...new Set(f.times.map((t) => t[1]))]
    .map(
      (v) =>
        `<div class=row><label>${esc(v)}</label><div class=slots>${f.times
          .filter((t) => t[1] === v)
          .map(
            ([time, , link]) =>
              `<a class=slot target=_blank rel="noopener noreferrer" href="${url(link) || fallback}">${esc(time)}</a>`,
          )
          .join("")}</div></div>`,
    )
    .join("");
}
function poster(f) {
  return url(f.poster)
    ? `<img loading=lazy src="${url(f.poster)}" alt="">`
    : "";
}
const meta = (f) => [f.runtime, f.genres].filter(Boolean).map(esc).join(" · ");
const defaults = {
  limit: 4,
  posters: true,
  ratings: true,
  hide_past: true,
  illustration_theme: "auto",
};
class Cinema extends HTMLElement {
  static getConfigElement() {
    return document.createElement("cinema-showtimes-editor");
  }
  static getStubConfig() {
    return { ...defaults };
  }
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `<style>${css}</style><ha-card><section><main><aside></aside></main><dialog></dialog></section></ha-card>`;
    this.box = this.shadowRoot.querySelector("aside");
    this.dialog = this.shadowRoot.querySelector("dialog");
    this.shadowRoot.addEventListener("click", (e) => this.clickCard(e));
    this.away = (e) => {
      if (!e.composedPath().includes(this) && this.expanded) {
        this.expanded = false;
        this.draw(true);
      }
    };
    this.observer = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      if (this.visible) this.draw();
      else {
        this.dialog.close();
        this.expanded = false;
      }
    });
  }
  connectedCallback() {
    this.observer.observe(this);
    document.addEventListener("click", this.away, true);
    this.timer = setInterval(() => this.draw(), 15000);
  }
  disconnectedCallback() {
    clearInterval(this.timer);
    this.observer.disconnect();
    this.dialog.close();
    document.removeEventListener("click", this.away, true);
  }
  setConfig(config) {
    this.config = { ...defaults, ...config };
    this.code = config.default_cinema;
    this.date = null;
    this.all = false;
    this.draw(true);
  }
  set hass(h) {
    this.h = h;
    this.draw();
  }
  getCardSize() {
    return this.mini && !this.expanded ? 3 : 12;
  }
  draw(force = false) {
    if (force) this.signature = null;
    if (!this.visible || !this.h || !this.config) return;
    const h = this.h,
      cfg = this.config;
    const now = paris.format(new Date()),
      today = now.slice(0, 10),
      clock = now.slice(-5);
    const dark = !!h.themes?.darkMode;
    const signature = [
      h.language,
      now,
      dark,
      this.expanded,
      this.code,
      this.date,
      this.all,
    ];
    if (!force && this.states === h.states && signature.join() === this.frame)
      return;
    const sources = cfg.entities?.length
      ? cfg.entities.map((k) => h.states[k]).filter((e) => e?.attributes.days)
      : codes(h);
    const key = signature
      .concat(sources.map((e) => e.entity_id + e.last_updated))
      .join();
    if (!force && this.signature === key) return;
    this.signature = key;
    this.states = h.states;
    this.frame = signature.join();
    this.lang = h.language || "en";
    const fr = this.lang.startsWith("fr");
    this.t = (a, b) => (fr ? b : a);
    const t = this.t;
    this.shadowRoot.querySelector("section").classList.toggle("dark", dark);
    this.cinemas = sources.map((e) => e.attributes);
    if (!this.cinemas.length) {
      this.previous = null;
      this.box.innerHTML =
        '<div style="padding:18px">🎬 ' +
        t(
          "No cinema available. Add Cinema Showtimes in Devices & services.",
          "Aucun cinéma disponible. Ajoutez Cinema Showtimes dans Appareils et services.",
        ) +
        "</div>";
      return;
    }
    const a =
      this.cinemas.find((e) => e.cinema_code === this.code) || this.cinemas[0];
    this.code = a.cinema_code;
    const dates = Object.keys(a.days)
      .filter((x) => x >= today)
      .sort();
    const films = (x, d) =>
      (x.days[d] || [])
        .map((f) => ({
          ...f,
          times: f.times.filter(
            (s) => !cfg.hide_past || d > today || s[0] >= clock,
          ),
        }))
        .filter((f) => f.times.length)
        .sort((a, b) => a.times[0][0].localeCompare(b.times[0][0]));
    if (
      !dates.includes(this.date) ||
      (this.mini && !this.expanded && !films(a, this.date).length)
    )
      this.date = dates.find((d) => films(a, d).length) || dates[0];
    this.films = films(a, this.date);
    this.byCinema = this.cinemas.map((x) => [x, films(x, this.date)]);
    const shows = this.films
      .flatMap((f) => f.times.map(([time, ver]) => ({ f, time, ver })))
      .sort((a, b) => a.time.localeCompare(b.time));
    const time = shows.find(
      (s) => this.date !== today || s.time >= clock,
    )?.time;
    const diff = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
    const day = (d) =>
      d
        ? new Date(d + "T12:00:00Z").toLocaleDateString(this.lang, {
            weekday: "short",
            day: "numeric",
            month: "short",
            timeZone: "Europe/Paris",
          })
        : "";
    const wait = !time
      ? t("No shows", "Aucune séance")
      : this.date !== today
        ? day(this.date)
        : diff(time) < diff(clock)
          ? t("Today", "Aujourd’hui")
          : t("In ", "Dans ") + (diff(time) - diff(clock)) + " min";
    const mini = this.mini && !this.expanded;
    const night =
      cfg.illustration_theme === "night" ||
      (cfg.illustration_theme !== "day" && dark);
    const title = cfg.title || a.cinema_name;
    let head = headers[2 * Number(night) + Number(!!this.mini)]
      .replace("{{name}}", () => esc(title))
      .replace(
        "{{sub}}",
        this.films.length +
          t(" movies · ", " films · ") +
          shows.length +
          t(" shows", " séances"),
      )
      .replace("{{time}}", esc(time || "—"))
      .replace("{{wait}}", esc(wait))
      .replace("PROCHAINE", t("NEXT", "PROCHAINE"))
      .replace(
        "Déplier la carte",
        mini ? t("Expand", "Déplier") : t("Collapse", "Replier"),
      );
    let body = "";
    if (mini) {
      body = shows.length
        ? `<div class=mini>${shows
            .slice(0, 3)
            .map(
              ({ f, time, ver }) =>
                `<button data-film="${esc(f.id)}">${cfg.posters ? poster(f) : ""}<span><b>${esc(time)}</b> <small>${esc(ver)}</small><br>${esc(f.title)}</span></button>`,
            )
            .join("")}</div>`
        : "";
    } else {
      body = '<div style="padding:12px">';
      if (this.cinemas.length > 1)
        body +=
          "<nav>" +
          this.cinemas
            .map(
              (x) =>
                `<button class="${x === a ? "on" : ""}" data-code="${esc(x.cinema_code)}">${esc(x.cinema_name)}</button>`,
            )
            .join("") +
          "</nav>";
      body +=
        "<summary>" +
        dates
          .map(
            (d) =>
              `<button class="${this.date === d ? "on" : ""}" data-day="${esc(d)}">${esc(day(d))}</button>`,
          )
          .join("") +
        "</summary>";
      if (!shows.length)
        body +=
          "<p>" + t("No sessions listed.", "Aucune séance annoncée.") + "</p>";
      const limit = Number(cfg.limit) || 4;
      body += this.films
        .slice(0, this.all ? undefined : limit)
        .map(
          (f) =>
            `<article>${cfg.posters ? `<button style="border:0;padding:0;align-self:start" aria-label="${esc(f.title)}" data-film="${esc(f.id)}">${poster(f)}</button>` : ""}<div style="flex:1;min-width:0"><em class="${f.times[0][0] === time ? "soon" : ""}">${esc(f.times[0][0])}</em><button class=title data-film="${esc(f.id)}">${esc(f.title)} ›</button><small>${meta(f)}</small>${groups(f, this.code)}</div></article>`,
        )
        .join("");
      if (this.films.length > limit)
        body += `<footer><button data-action=all>${this.all ? t("Show less", "Voir moins") : t("More movies", "Autres films") + " (" + (this.films.length - limit) + ")"}</button></footer>`;
      body += "</div>";
    }
    const html = head + body;
    if (
      html !== this.previous ||
      !this.box.firstElementChild?.querySelector("svg")
    ) {
      const scroll = this.box.querySelector("nav")?.scrollLeft || 0;
      this.box.innerHTML = html;
      this.previous = html;
      const nav = this.box.querySelector("nav");
      if (nav) nav.scrollLeft = scroll;
    }
  }
  clickCard(e) {
    if (e.target === this.dialog) {
      this.dialog.close();
      return;
    }
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.action === "close") {
      this.dialog.close();
      return;
    }
    if (d.film) {
      this.details(this.films.find((f) => f.id === d.film));
      return;
    }
    if (d.action === "expand") this.expanded = !this.expanded;
    if (d.action === "all") this.all = !this.all;
    if (d.code || d.day) {
      this.all = false;
      this.date = d.day || this.date;
      this.code = d.code || this.code;
    }
    this.draw(true);
  }
  details(f) {
    if (!f) return;
    const t = this.t,
      dlg = this.dialog;
    const scores = [
      ["AlloCiné", "allocine", 5],
      ["IMDb", "imdb", 10],
      ["SensCritique", "senscritique", 10],
      ["Letterboxd", "letterboxd", 5],
    ]
      .map(([label, key, max]) =>
        f[key + "_rating"]
          ? `<div>${label}<br><strong>★ ${esc(f[key + "_rating"])}</strong> /${max}</div>`
          : "",
      )
      .join("");
    const sessions = this.byCinema
      .map(([x, films]) => {
        const film = films.find((y) => y.id === f.id);
        return film
          ? `<h4>${esc(x.cinema_name)}</h4>${groups(film, x.cinema_code)}`
          : "";
      })
      .join("");
    dlg.innerHTML = `<div class=hero><button data-action=close aria-label="${t("Close", "Fermer")}">×</button></div><div class=dialog-body><div class=heading>${poster(f)}<div><h2>${esc(f.title)}</h2><small>${meta(f)}</small></div></div><p>${[f.director, f.countries, f.release_date].filter(Boolean).map(esc).join(" · ")}</p>${this.config.ratings ? "<div class=ratings>" + scores + "</div>" : ""}<h4>Synopsis</h4><p>${esc(f.synopsis)}</p><div class=links>${/^[\w-]{11}$/.test(f.trailer_youtube_id || "") ? `<a target=_blank rel=noopener href="https://www.youtube.com/watch?v=${f.trailer_youtube_id}">▷ ${t("Trailer", "Bande-annonce")}</a>` : ""}<a target=_blank rel=noopener href="https://www.allocine.fr/film/fichefilm_gen_cfilm=${encodeURIComponent(f.id)}.html">AlloCiné ↗</a></div><hr><b>${t("Showtimes", "Séances")} · ${esc(this.date)}</b>${sessions}</div>`;
    const img = f.still_path || f.poster;
    if (url(img))
      dlg.firstElementChild.style.backgroundImage =
        'url("' + encodeURI(img) + '")';
    dlg.style.setProperty(
      "--top",
      Math.max(
        8,
        Math.min(this.getBoundingClientRect().top, innerHeight * 0.15),
      ) + "px",
    );
    dlg.showModal();
    dlg.scrollTop = 0;
  }
}
class Mini extends Cinema {
  mini = true;
}
class Editor extends HTMLElement {
  setConfig(c) {
    this.cfg = { ...defaults, ...c };
    this.render();
  }
  set hass(h) {
    this.h = h;
    if (!this.form) this.render();
    if (this.form) this.form.hass = h;
  }
  render() {
    if (!this.cfg || !this.h) return;
    const fr = this.h.language?.startsWith("fr");
    const t = (a, b) => (fr ? b : a);
    const names = {
      title: t("Title", "Titre"),
      default_cinema: t("Default cinema", "Cinéma par défaut"),
      limit: t("Visible movies", "Films visibles"),
      posters: t("Posters", "Affiches"),
      ratings: t("Ratings", "Notes"),
      hide_past: t("Hide past shows", "Masquer les séances passées"),
      illustration_theme: t("Illustration", "Illustration"),
      entities: t("Cinemas (empty = all)", "Cinémas (vide = tous)"),
    };
    const select = (options, multiple = false) => ({
      select: { options, multiple, mode: "dropdown" },
    });
    const cinemas = codes(this.h);
    if (!this.form) {
      const form = (this.form = document.createElement("ha-form"));
      form.computeLabel = (s) => names[s.name];
      form.addEventListener("value-changed", (e) => {
        this.cfg = { ...this.cfg, ...e.detail.value };
        this.dispatchEvent(
          new CustomEvent("config-changed", {
            detail: { config: this.cfg },
            bubbles: true,
            composed: true,
          }),
        );
      });
      this.append(form);
    }
    this.form.hass = this.h;
    this.form.schema = [
      { name: "title", selector: { text: {} } },
      {
        name: "entities",
        selector: select(
          cinemas.map((e) => ({
            label: e.attributes.cinema_name,
            value: e.entity_id,
          })),
          true,
        ),
      },
      {
        name: "default_cinema",
        selector: select(
          cinemas.map((e) => ({
            label: e.attributes.cinema_name,
            value: e.attributes.cinema_code,
          })),
        ),
      },
      {
        name: "limit",
        selector: { number: { min: 1, max: 20, step: 1, mode: "box" } },
      },
      ...["posters", "ratings", "hide_past"].map((name) => ({
        name,
        selector: { boolean: {} },
      })),
      {
        name: "illustration_theme",
        selector: select(
          ["auto", "day", "night"].map((value, i) => ({
            value,
            label: t(
              ["Automatic", "Day", "Night"][i],
              ["Automatique", "Jour", "Nuit"][i],
            ),
          })),
        ),
      },
    ];
    this.form.data = this.cfg;
  }
}
function pickerDefine(name, ctor) {
  if (!customElements.get(name)) customElements.define(name, ctor);
}
pickerDefine("cinema-showtimes-editor", Editor);
window.customCards ??= [];
for (const [type, ctor, name] of [
  ["cinema-showtimes-card", Cinema, "Cinema Showtimes"],
  ["cinema-showtimes-mini-card", Mini, "Cinema Showtimes Mini"],
]) {
  pickerDefine(type, ctor);
  if (!window.customCards.some((x) => x.type === type))
    window.customCards.push({
      type,
      name,
      preview: true,
      description: "AlloCiné · " + name,
    });
}
