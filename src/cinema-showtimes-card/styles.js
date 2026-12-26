// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

export const COMMON_STYLE = `
  :host([hide-title]) .titles .name, :host([hide-subtitle]) .titles > .stats { display: none; }
  :host { --cc-ok: var(--success-color, #43a047); --cc-warn: var(--warning-color, #ffa600); --cc-alert: var(--error-color, #db4437);
          --cc-info: var(--primary-color, #03a9f4); --cc-idle: var(--disabled-color, #9e9e9e);
          --cc-tile: var(--secondary-background-color, #f1f1f1); --cc-edge: color-mix(in srgb, var(--primary-text-color, #212121) 30%, transparent);
          display: block; min-width: 0; }
  ha-card { overflow: hidden; position: relative; container-type: inline-size; }
  /* A size container has no width of its own content: in a parent sized by its content the card would fall to a
     few pixels. This empty grid gives it a natural width of 400 px without any minimum. */
  :host::before { content: ""; display: grid; grid-template-columns: minmax(0, 400px); height: 0; }
  .icon { width: 20px; height: 20px; fill: currentColor; flex: none; display: block; }
  ha-icon { --mdc-icon-size: 20px; flex: none; }
  button { all: unset; box-sizing: border-box; cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
  /* --c is a state's colour, --ct the same made readable as a text. */
  .s-ok { --c: var(--cc-ok); } .s-warn { --c: var(--cc-warn); } .s-alert { --c: var(--cc-alert); } .s-info { --c: var(--cc-info); }
  .s-na { --c: var(--cc-idle); }
  .s-ok, .s-warn, .s-alert, .s-info, .s-na { --ct: color-mix(in srgb, var(--c) 55%, var(--primary-text-color, #212121)); }
  .ctx { color: var(--ct); }
  .warning { padding: 16px; --c: var(--cc-warn); color: color-mix(in srgb, var(--c) 40%, var(--primary-text-color, #212121)); }
`;

// The width of an element's whole text in its own font, in fractional pixels (scrollWidth is rounded).
export let textCtx;
export const textWidth = (el) => {
  const cs = getComputedStyle(el);
  textCtx ??= document.createElement("canvas").getContext?.("2d");
  if (!textCtx) return el.scrollWidth;
  textCtx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
  return Math.max(el.scrollWidth, textCtx.measureText(el.textContent.trim()).width + pad);
};

// The status pill (a dot and its label), beside the title or under the subtitle (see _fitPill).
export const PILL_STYLE = `
  .bst { flex: none; display: inline-flex; align-items: center; gap: 5px; padding: 1px 8px; border-radius: 12px; font-size: 11px; font-weight: 500;
         line-height: 16px; white-space: nowrap; box-sizing: border-box; max-width: 100%; overflow: hidden;
         background: color-mix(in srgb, var(--c) 15%, transparent); color: color-mix(in srgb, var(--c) 40%, var(--primary-text-color, #212121)); }
  .banner .bst { background: rgba(255,255,255,.82); color: #10273b; }
  .banner.night .bst { background: rgba(8,18,38,.6); color: #ffffff; }
  .bst .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--c); flex: none; }
  .bst .txt { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
  @container (max-width: 200px) { .bst { padding: 4px; } .bst .txt { display: none; } }
`;

// The illustrated header, the same on both cards: 90 px, the title on the wall at its left, the scene at its right down to
// a 10 px ground edge to edge. The scene is anchored to the right edge: a narrower card shows less of it.
export const BANNER_STYLE = `
  .banner { position: relative; height: 90px; overflow: hidden; --strip-h: 10px; --scene-w: 232px; --shift: 0px; --fade: 12px;
            --sky-text: #10273b; --sky-muted: #24384a; }
  .banner.night { --sky-text: #ffffff; --sky-muted: #d5dde6; }
  .banner .scene-box { position: absolute; right: 0; top: 0; height: 80px; width: var(--scene-w); overflow: hidden;
                       -webkit-mask-image: linear-gradient(90deg, transparent, #000 var(--fade, 0px)); mask-image: linear-gradient(90deg, transparent, #000 var(--fade, 0px)); }
  .banner .scene-art, .banner .scene { position: absolute; right: calc(-1 * var(--shift)); top: 0; width: 250px; height: 80px; }
  .strip { position: absolute; left: 0; right: 0; bottom: 0; height: var(--strip-h); }
  /* The red carpet, in front of the doors. */
  .strip::after { content: ""; position: absolute; top: 0; bottom: 0; right: calc(70px - var(--shift)); width: 58px; box-sizing: border-box; background: #a3242f; border: solid #d9a441; border-width: 0 2px; }
  .head { position: absolute; z-index: 1; left: 0; top: 0; bottom: var(--strip-h); box-sizing: border-box; right: calc(var(--scene-w) + 2px);
          display: flex; align-items: center; gap: 10px; padding: 6px 0 6px 12px; min-width: 0; color: var(--sky-text); }
  .badge { width: 40px; height: 40px; flex: none; border-radius: 50%; display: grid; place-items: center; color: #9a5b00; background: rgba(255,255,255,.86); }
  .night .badge { color: #ffc04d; background: rgba(8,18,38,.72); }
  .badge.s-na { color: var(--secondary-text-color); }
  .badge .icon { width: 24px; height: 24px; }
  .titles { flex: 1 1 0; min-width: 0; overflow: hidden; display: flex; flex-direction: column; }
  /* The title row: the name, then the status pill right after it, when the whole name and the pill's whole label
     fit there (measured, see _fitPill); otherwise the pill takes a line of its own under the subtitle, which keeps
     one line, and when that does not fit above the strip (or on the narrowest cards) only its dot stays. */
  .trow { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .trow > .name { flex: 0 1 auto; min-width: 2ch; }
${PILL_STYLE}  .titles.below .trow { display: contents; }
  .titles.below .bst { order: 2; align-self: flex-start; margin-top: 2px; }
  .titles.below .stats { order: 1; max-height: 16px; }
  .titles.dot-only .bst { padding: 4px; } .titles.dot-only .bst .txt { display: none; }
  .name { font-size: 16px; font-weight: 500; line-height: 1.25; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  /* The statistics on two lines at most: a part that does not fit goes to a third line, clipped away; the "·" that
     starts a line sits in the negative margin, clipped too. */
  .stats { display: flex; flex-wrap: wrap; max-height: 32px; overflow: hidden; margin-left: -10px; font-size: 12px; line-height: 16px; color: var(--sky-muted); }
  .stats span { box-sizing: border-box; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .stats span::before { content: "·"; display: inline-block; width: 10px; text-align: center; }
  /* The sign stays in sight: the tree goes first, then the houses. */
  @container (min-width: 520px) { .banner { --scene-w: 250px; } }
  @container (max-width: 399px) { .banner { --scene-w: 170px; --shift: 16px; } }
  @container (max-width: 339px) { .banner { --scene-w: 124px; --shift: 37px; } }
  @container (max-width: 279px) { .banner .scene-box, .strip::after { display: none; } .banner { --scene-w: 0px; } .banner:has(> .t1) { --scene-w: 32px; } .banner:has(> .t2) { --scene-w: 64px; } }

  /* Two buttons stacked rather than a title of two letters. */
  @container (max-width: 209px) { .tools { flex-direction: column; } .banner:has(> .t2) { --scene-w: 32px; } }

  /* ── Animations (each one a divisor of 6 s) ── */
  .clouds { animation: cc-drift 6s ease-in-out infinite; }
  .bulbs path { animation: cc-blink 1.5s steps(1, end) infinite; } .bulbs .b1 { animation-delay: -.75s; }
  @keyframes cc-drift { 50% { transform: translateX(7px); } }
  @keyframes cc-blink { 50% { opacity: .3; } }
  @media (prefers-reduced-motion: reduce) { .scene * { animation: none !important; } }

  /* ── Classic header (illustration: false) ── */
  .header { display: flex; align-items: center; gap: 10px; padding: 12px 14px 0; }
  .header .stats { color: var(--secondary-text-color); }
  .header .badge { color: var(--ct); background: color-mix(in srgb, var(--c) 16%, transparent); }

  /* ── Round buttons, at the header's top right corner, frosted over the scene ── */
  .tools { position: absolute; z-index: 2; top: 6px; right: 6px; display: flex; gap: 6px; }
  .tool { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; color: #33506b; background: rgba(255,255,255,.6);
          box-shadow: inset 0 0 0 1px rgba(255,255,255,.7); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); }
  .tool:hover { background: rgba(255,255,255,.8); }
  .night .tool { color: #ffffff; background: rgba(8,18,38,.45); box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); }
  .night .tool:hover { background: rgba(8,18,38,.65); }
  .tool .icon { width: 16px; height: 16px; }
  .header > .tools { position: static; align-self: flex-start; }
  .header .tool { color: var(--secondary-text-color); background: none; box-shadow: inset 0 0 0 1px var(--divider-color, rgba(127,127,127,.3)); backdrop-filter: none; }
`;

// The films: tabs, pills, tiles and times.
export const CARD_STYLE = `
  a { color: inherit; text-decoration: none; -webkit-tap-highlight-color: transparent; }
  a:focus-visible { outline: 2px solid var(--primary-color, #03a9f4); outline-offset: 2px; }
  .tab.on, .pill.on, .day.on { --ct: color-mix(in srgb, var(--cc-info) 55%, var(--primary-text-color, #212121)); color: var(--ct); }
  .hot { --hot: color-mix(in srgb, var(--cc-warn) 45%, var(--primary-text-color, #212121)); color: var(--hot); }
  .content { padding: 12px; display: flex; flex-direction: column; gap: 8px; }
  .tabs { display: flex; gap: 18px; padding: 0 4px; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid var(--divider-color, rgba(127,127,127,.2)); }
  .tabs::-webkit-scrollbar { display: none; }
  .tab { flex: none; padding: 6px 0 9px; font-size: 14px; line-height: 18px; color: var(--secondary-text-color); }
  .tab.on { font-weight: 500; box-shadow: inset 0 -2px 0 var(--cc-info); }
  .pills { display: flex; flex-wrap: wrap; gap: 6px; }
  .pill { flex: 1 1 auto; min-height: 34px; padding: 4px 10px; border-radius: 17px; text-align: center; font-size: 13px; font-weight: 500; line-height: 16px; color: var(--secondary-text-color); border: 1px solid var(--cc-edge); }
  .pill.on { border-color: var(--cc-info); background: color-mix(in srgb, var(--cc-info) 10%, transparent); }
  .pill:hover, .more:hover, .time:hover, .slot:hover { background: color-mix(in srgb, var(--primary-text-color, #212121) 7%, transparent); }
  .tile { display: flex; gap: 12px; padding: 10px; border-radius: 10px; background: var(--cc-tile); min-width: 0; }
  .col { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
  .art { flex: none; align-self: flex-start; border-radius: 6px; }
  .poster { display: block; width: 58px; height: 84px; border-radius: 6px; object-fit: cover; }
  .blank { display: grid; place-items: center; color: var(--secondary-text-color); background: color-mix(in srgb, var(--primary-text-color, #212121) 9%, transparent); }
  .fhead { display: flex; align-items: flex-start; gap: 8px; }
  .ftitle { flex: 1 1 0; min-width: 0; }
  .nm { display: block; font-size: 14px; font-weight: 500; line-height: 18px; overflow-wrap: anywhere; color: var(--primary-text-color); }
  .nm .icon { display: inline-block; width: 16px; height: 16px; margin-left: 2px; vertical-align: -3px; opacity: .7; }
  .sm { display: block; font-size: 12px; line-height: 16px; color: var(--secondary-text-color); }
  .when { flex: none; padding: 1px 8px; border-radius: 12px; font-size: 11px; font-weight: 500; line-height: 16px; white-space: nowrap; color: var(--secondary-text-color); background: color-mix(in srgb, var(--primary-text-color, #212121) 9%, transparent); }
  .when.hot, .time.hot, .slot.hot { background: color-mix(in srgb, var(--cc-warn) 18%, transparent); color: var(--hot); }
  .vrow { display: flex; align-items: center; gap: 6px; }
  .vrow > span { flex: none; width: 46px; font-size: 11px; font-weight: 500; line-height: 13px; overflow-wrap: anywhere; color: var(--secondary-text-color); }
  .vrow > div { flex: 1 1 0; min-width: 0; display: flex; flex-wrap: wrap; gap: 6px; }
  .time { box-sizing: border-box; min-width: 50px; min-height: 28px; padding: 5px 8px; border-radius: 14px; text-align: center; white-space: nowrap; font-size: 13px; font-weight: 500; line-height: 16px; font-variant-numeric: tabular-nums;
          color: var(--primary-text-color); border: 1px solid var(--cc-edge); }
  .time.hot, .slot.hot { border-color: var(--hot); }
  .past { opacity: .55; }
  .more { min-height: 36px; border-radius: 18px; text-align: center; font-size: 13px; font-weight: 500; border: 1px solid var(--cc-edge); }
  .none { padding: 18px 4px; text-align: center; font-size: 13px; color: var(--secondary-text-color); }
  .soons { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; padding: 10px 12px; }
  .soon { display: flex; align-items: center; gap: 8px; min-width: 0; border-radius: 6px; }
  .stamp { flex: none; width: 40px; height: 58px; border-radius: 5px; object-fit: cover; }
  .soon .col { gap: 0; } .at { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 5px; }
  .at b { font-size: 16px; line-height: 20px; font-variant-numeric: tabular-nums; } .at small { font-size: 11px; font-weight: 500; color: var(--secondary-text-color); }
  .what { font-size: 12px; line-height: 14px; color: var(--secondary-text-color); overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow-wrap: anywhere; }
  /* One per line where three posters do not fit. */
  @container (max-width: 379px) { .soons { grid-template-columns: minmax(0, 1fr); } .what { -webkit-line-clamp: 1; } .stamp { width: 28px; height: 40px; } }
  @container (max-width: 299px) { .tile > .art { display: none; } }
`;

// The sheet of a film: a dialog, above the whole page. The only popup of the cards on the whole screen.
export const SHEET_STYLE = `
  .sheet { box-sizing: border-box; width: 100vw; height: 100vh; height: 100dvh; max-width: none; max-height: none; margin: 0; padding: 0; border: 0; outline: none; overflow: hidden auto; overscroll-behavior: contain; container-type: inline-size;
           background: var(--card-background-color, #fff); color: var(--primary-text-color); font-size: 14px; line-height: 21px; }
  .sheet h2, .sheet h3, .sheet p { margin: 0; }
  .sheet h3 { margin-bottom: 6px; font-size: 15px; font-weight: 500; }
  .sheet p { overflow-wrap: anywhere; }
  .hero { position: relative; box-sizing: border-box; min-height: 300px; padding: 28px; display: flex; flex-direction: column; justify-content: space-between; gap: 16px; overflow: hidden; color: #ffffff; background: #14263f; }
  .hero .back { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(6,14,26,.86), rgba(6,14,26,.66) 34%, rgba(6,14,26,.15) 70%), linear-gradient(0deg, rgba(6,14,26,.72), rgba(6,14,26,0) 55%); }
  .sheet .close { position: fixed; z-index: 2; top: calc(12px + env(safe-area-inset-top, 0px)); right: 12px; width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; color: #ffffff; background: rgba(8,18,38,.62); border: 1px solid rgba(255,255,255,.35); }
  .sheet .close:hover { background: rgba(8,18,38,.85); }
  .htop { position: relative; display: flex; gap: 18px; padding-right: 44px; }
  .hposter { flex: none; box-sizing: border-box; width: 128px; aspect-ratio: 2 / 3; border-radius: 8px; object-fit: cover; border: 1px solid rgba(255,255,255,.35); }
  .htitles { min-width: 0; display: flex; flex-direction: column; gap: 5px; overflow-wrap: anywhere; }
  .htitles h2 { font-size: 34px; font-weight: 700; line-height: 1.15; } .orig { font-size: 15px; font-style: italic; color: #dbe4ee; }
  .hfacts { position: relative; line-height: 20px; } .hfacts i { display: block; }
  .sbody { display: flex; flex-wrap: wrap; gap: 28px 48px; padding: 28px 28px calc(28px + env(safe-area-inset-bottom, 0px)); }
  .film, .shows { flex: 1 1 340px; min-width: 0; display: flex; flex-direction: column; gap: 16px; }
  .rates { display: flex; flex-wrap: wrap; gap: 8px; }
  .rate { flex: 1 1 88px; padding: 8px 4px; border-radius: 10px; text-align: center; font-size: 12px; line-height: 18px; color: var(--secondary-text-color); background: var(--cc-tile); }
  .rate b { font-size: 16px; color: var(--primary-text-color); }
  .trailer { position: relative; display: block; max-width: 420px; aspect-ratio: 16 / 9; border-radius: 10px; overflow: hidden; background: #14263f; }
  .thumb { width: 100%; height: 100%; object-fit: cover; }
  .trailer > span { position: absolute; inset: 0; width: 56px; height: 56px; margin: auto; box-sizing: border-box; border-radius: 50%; display: grid; place-items: center; color: #ffffff; background: rgba(8,18,38,.62); border: 1px solid rgba(255,255,255,.5); }
  .trailer .icon { width: 28px; height: 28px; }
  .btn { align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; padding: 9px 14px; border-radius: 18px; font-size: 13px; font-weight: 500; line-height: 16px; border: 1px solid var(--cc-edge); }
  .btn .icon { width: 16px; height: 16px; }
  .shead { display: flex; align-items: center; gap: 12px; } .shead h2 { flex: 1 1 0; min-width: 0; font-size: 20px; font-weight: 500; line-height: 26px; }
  .switch { min-height: 44px; display: flex; align-items: center; gap: 8px; }
  .switch i { box-sizing: border-box; width: 40px; height: 22px; border-radius: 11px; padding: 3px; border: 1px solid var(--secondary-text-color); }
  .switch i::before { content: ""; display: block; width: 14px; height: 14px; border-radius: 50%; background: var(--secondary-text-color); }
  .switch[aria-checked="true"] i { border-color: var(--cc-info); } .switch[aria-checked="true"] i::before { margin-left: auto; background: var(--cc-info); }
  .daytabs { display: flex; gap: 4px; border-bottom: 1px solid var(--divider-color, rgba(127,127,127,.2)); }
  .day { flex: 1 1 0; min-width: 0; padding: 8px 0; text-align: center; font-size: 13px; line-height: 18px; }
  .day.on { font-weight: 700; box-shadow: inset 0 -2px 0 var(--cc-info); } .day[disabled] { cursor: default; opacity: .5; }
  .place { display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 10px; background: var(--cc-tile); }
  .phead { display: flex; align-items: center; gap: 4px; } .phead b { font-size: 15px; font-weight: 500; overflow-wrap: anywhere; }
  .phead > span { flex: 1 1 0; min-width: 0; text-align: right; font-size: 12px; line-height: 16px; }
  .phead > span, .muted { color: var(--secondary-text-color); } .muted { font-size: 13px; }
  .like { flex: none; width: 44px; height: 44px; margin: -12px 0; display: grid; place-items: center; color: var(--secondary-text-color); } .like.on { color: var(--cc-alert); }
  .slots { display: flex; flex-wrap: wrap; gap: 8px; }
  .slot { box-sizing: border-box; min-width: 76px; min-height: 48px; padding: 7px 8px; border-radius: 10px; text-align: center; font-size: 12px; line-height: 15px; border: 1px solid var(--cc-edge); }
  .slot b { display: block; font-size: 15px; line-height: 18px; font-variant-numeric: tabular-nums; } .slot span { display: block; }
  /* On a phone the showings come first. */
  @container (max-width: 759px) {
    .hero { min-height: 250px; padding: 16px; } .hposter { width: 92px; } .htitles h2 { font-size: 22px; } .sbody { padding: 16px 16px calc(16px + env(safe-area-inset-bottom, 0px)); } .film { order: 2; }
    .shade { background: linear-gradient(180deg, rgba(6,14,26,.9), rgba(6,14,26,.72) 38%, rgba(6,14,26,.4) 62%, rgba(6,14,26,.85)); }
  }
`;
