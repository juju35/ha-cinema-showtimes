// ---------------------------------------------------------------------------
// The cards on the page, redrawn once their language is in (scripts/i18n-split.mjs), and the listings they share
// ---------------------------------------------------------------------------
export const store = { cards: new Set(), feed: { data: null, error: false, tries: 0, listeners: new Set(), stop: null }, favorites: null, broken: new Map() };

// A picture that did not load is not asked again by the cards for an hour: they are built anew at every change of view.
export const isBroken = (src) => Date.now() - (store.broken.get(src) ?? 0) < 3600000;

// After a refusal (Home Assistant still starting), asked again: soon, then every minute.
const RETRY = [5000, 10000, 30000, 60000];
const FAVORITES = "cinema_showtimes";

const tell = () => {
  for (const fn of [...store.feed.listeners]) fn();
};

// Subscribes to the listings, again until it is taken, and at each new connection (`resubscribe: false`: Home Assistant's
// own attempt after a restart is made once, often before the integration is there).
const start = (connection) => {
  const { feed } = store;
  let wait;
  let timer;
  const receive = (data) => {
    if (feed.stop !== stop) return;
    // The same listings come again at every change of view: nothing to draw.
    const same = !feed.error && JSON.stringify(data) === JSON.stringify(feed.data);
    Object.assign(feed, { data, error: false, tries: 0 });
    if (!same) tell();
  };
  const again = () => {
    if (feed.stop !== stop) return;
    clearTimeout(timer);
    start(connection);
  };
  const ready = () => {
    // The old connection took the subscription with it
    wait = null;
    connection.removeEventListener?.("ready", ready);
    again();
  };
  const stop = () => {
    clearTimeout(timer);
    connection.removeEventListener?.("ready", ready);
    wait?.then((off) => off()).catch(() => {});
  };
  feed.stop = stop;
  connection.addEventListener?.("ready", ready);
  wait = connection.subscribeMessage(receive, { type: "cinema_showtimes/subscribe" }, { resubscribe: false });
  wait.catch(() => {
    if (feed.stop !== stop) return;
    connection.removeEventListener?.("ready", ready);
    if (!feed.error) {
      feed.error = true;
      tell();
    }
    timer = setTimeout(again, RETRY[Math.min(feed.tries++, RETRY.length - 1)]);
  });
};

// The cinemas the user marked as favourites: kept by Home Assistant for this user, on all their devices.
const readFavorites = async (hass) => {
  store.favorites = new Set();
  try {
    const { value } = await hass.callWS({ type: "frontend/get_user_data", key: FAVORITES });
    if (Array.isArray(value?.favorites)) store.favorites = new Set(value.favorites);
    tell();
  } catch (_err) {
    /* none known */
  }
};

// One cinema added or taken out: shown at once, saved over the list read again just before (another device, or the
// family panel, may have changed it), one change after the other. A list that cannot be read is never written over.
let saving = Promise.resolve();
let pending = 0;
// What Home Assistant holds, as last known: shown again once every change is answered.
let kept = [];
export const toggleFavorite = (hass, code) => {
  const shown = [...(store.favorites ?? [])];
  const on = !shown.includes(code);
  const change = (codes) => [...codes.filter((c) => c !== code), ...(on ? [code] : [])];
  const show = (codes) => {
    store.favorites = new Set(codes);
    tell();
  };
  if (!pending) kept = shown;
  pending += 1;
  show(change(shown));
  saving = saving.then(async () => {
    try {
      const { value } = await hass.callWS({ type: "frontend/get_user_data", key: FAVORITES });
      const favorites = change(Array.isArray(value?.favorites) ? value.favorites : []);
      await hass.callWS({ type: "frontend/set_user_data", key: FAVORITES, value: { ...value, favorites } });
      kept = favorites;
    } catch (_err) {
      /* refused: what is kept stays */
    }
    pending -= 1;
    if (!pending) show(kept);
  });
  return saving;
};

// The listings, followed once for all the cards. What was received stays when no card shows it any more: Home Assistant
// builds the cards again at every change of view, and a card filled late would move the page.
export const follow = (hass, listener) => {
  const { feed } = store;
  feed.listeners.add(listener);
  if (!feed.stop && hass.connection?.subscribeMessage) start(hass.connection);
  if (!store.favorites && hass.callWS) readFavorites(hass);
  return () => {
    feed.listeners.delete(listener);
    if (feed.listeners.size) return;
    feed.stop?.();
    feed.stop = null;
    feed.tries = 0;
  };
};
