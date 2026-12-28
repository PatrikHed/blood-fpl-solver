import { api } from "./dom.js";

/** What the page knows about the server. `settings` holds only what differs from `defaults`. */
export const store = { fields: [], defaults: {}, settings: {}, sources: [], has_team: false, game: { next: 1, last: 38, players: [] }, players: new Map() };

export async function load() {
  Object.assign(store, await api("state"));
}

export async function loadGame() {
  store.game = await api("game");
  store.players = new Map(store.game.players.map((p) => [p.id, p]));
}

export const same = (a, b) => canonical(a) === canonical(b);

const canonical = (x) => JSON.stringify(x, (_, v) =>
  v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);

export const value = (key) => (key in store.settings ? store.settings[key] : store.defaults[key]);

let queue = Promise.resolve();

/** Saves settings, one change after the other. Those back at their default are taken out of the file. */
export function save(changes) {
  const saving = queue.then(async () => {
    const next = { ...store.settings };
    for (const [key, v] of Object.entries(changes)) {
      if (v === undefined || same(v, store.defaults[key])) delete next[key];
      else next[key] = v;
    }
    await api("settings", { method: "PUT", body: JSON.stringify(next) });
    store.settings = next;
  });
  queue = saving.catch(() => {});
  return saving;
}

/** Resolves once all changes so far are saved or refused. */
export const settled = () => queue;
