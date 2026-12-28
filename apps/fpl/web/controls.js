/** The form control for each kind of setting. */
import { h, position, fixed } from "./dom.js";
import { store } from "./store.js";

const CHIPS = { wc: "Wildcard", fh: "Free Hit", bb: "Bench Boost", tc: "Triple Captain" };
const POSITIONS = { G: "Goalkeepers", D: "Defenders", M: "Midfielders", F: "Forwards" };

const CHOICES = {
  objective: { decay: "Later gameweeks count less", regular: "All gameweeks count the same" },
  team_data: { id: "Team ID", json: "Saved team (data/team.json)", json_string: "Team as JSON, below" },
  no_opposing_play: { false: "Allow", true: "Forbid", penalty: "Take points off" },
  opposing_play_group: { position: "Attackers against defenders", all: "Everyone" },
  iteration_criteria: {
    this_gw_transfer_in_out: "Transfers this gameweek",
    this_gw_transfer_in: "Players in this gameweek",
    this_gw_transfer_out: "Players out this gameweek",
    target_gws_transfer_in: "Players in, in chosen gameweeks",
    chip_gws: "Chip gameweeks",
    this_gw_lineup: "Line-up this gameweek",
  },
  solutions_file_player_type: { name: "Names", id: "IDs" },
};

const PART_LABELS = {
  ft_value_list: { 0: "None", 1: "1", 2: "2", 3: "3", 4: "4", 5: "5" },
  bench_weights: { 0: "Goalkeeper", 1: "First", 2: "Second", 3: "Third" },
};

/** The control for `field`, showing `value`. `change` gets the new value, or undefined for the default. */
export function control(field, value, change) {
  const make = KINDS[field.kind] ?? KINDS.json;
  return make({ field, value, change, label: field.label });
}

const number = (value, change, props = {}) =>
  h("input", {
    type: "number", step: "any", value, ...props,
    onchange: (e) => { if (!e.target.validity.badInput) change(e.target.value === "" ? null : Number(e.target.value)); },
  });

/** Controls that change their own shape are drawn again after each change. */
function redrawn(draw) {
  const box = h("div", { class: "rows" });
  const again = () => box.replaceChildren(...[draw(again)].flat());
  again();
  return box;
}

function weekButtons(chosen, change, label) {
  let weeks = [...chosen];
  const all = new Set(weeks);
  for (let gw = store.game.next; gw <= store.game.last; gw++) all.add(gw);
  return h("div", { class: "weeks", role: "group", "aria-label": label }, [...all].sort((a, b) => a - b).map((gw) =>
    h("button", {
      type: "button", "aria-pressed": String(weeks.includes(gw)), "aria-label": `Gameweek ${gw}`,
      onclick: (e) => {
        weeks = weeks.includes(gw) ? weeks.filter((x) => x !== gw) : [...weeks, gw].sort((a, b) => a - b);
        e.currentTarget.setAttribute("aria-pressed", String(weeks.includes(gw)));
        change(weeks);
      },
    }, gw)));
}

export const playerName = (id) => store.players.get(id)?.name ?? `Player ${id}`;

/** Letters that are not a plain one with an accent. */
const LETTERS = { ø: "o", ß: "ss", æ: "ae", œ: "oe", ł: "l", đ: "d", ð: "d", þ: "th", ı: "i" };

/** Text as people type it: `odegaard` for Ødegaard. */
const plain = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[øßæœłđðþı]/g, (c) => LETTERS[c]);

function matches(text) {
  const wanted = plain(text.trim());
  if (!wanted) return [];
  if (/^\d+$/.test(wanted)) {
    const id = Number(wanted);
    return [store.players.get(id) ?? { id, name: `Player ${id}`, club: "", position: "", price: 0 }];
  }
  const found = store.game.players.filter((p) => plain(`${p.name} ${p.club}`).includes(wanted));
  const starts = (p) => (plain(p.name).startsWith(wanted) ? 0 : 1);
  return found.sort((a, b) => starts(a) - starts(b) || b.price - a.price).slice(0, 8);
}

let finders = 0;

/** A text field that finds players by name, club or ID. */
function finder(pick, { label = "Add a player", placeholder = "Add a player" } = {}) {
  const id = `finder-${++finders}`;
  const list = h("ul", { id, role: "listbox", hidden: true });
  let found = [];
  let at = 0;
  const close = () => { list.hidden = true; input.setAttribute("aria-expanded", "false"); };
  const take = (p) => { input.value = ""; close(); pick(p.id); };
  const show = () => {
    list.replaceChildren(...found.map((p, i) =>
      h("li", { id: `${id}-${i}`, role: "option", "aria-selected": String(i === at), onmousedown: (e) => { e.preventDefault(); take(p); } },
        p.position && position(p.position), p.name, h("small", null, p.club && `${p.club} ${fixed(p.price)}`))));
    list.hidden = found.length === 0;
    input.setAttribute("aria-expanded", String(found.length > 0));
    if (found.length) input.setAttribute("aria-activedescendant", `${id}-${at}`);
    else input.removeAttribute("aria-activedescendant");
  };
  const input = h("input", {
    type: "text", role: "combobox", autocomplete: "off", "aria-label": label, "aria-controls": id, "aria-expanded": "false", placeholder,
    oninput: () => { found = matches(input.value); at = 0; show(); },
    onblur: close,
    onkeydown: (e) => {
      if (e.key === "Escape") return close();
      if (!found.length || list.hidden) return;
      if (e.key === "ArrowDown") at = (at + 1) % found.length;
      else if (e.key === "ArrowUp") at = (at + found.length - 1) % found.length;
      else if (e.key === "Enter") { e.preventDefault(); return take(found[at]); }
      else return;
      e.preventDefault();
      show();
    },
  });
  return h("div", { class: "finder" }, input, list);
}

const remove = (what, onclick) => h("button", { type: "button", class: "plain", "aria-label": `Remove ${what}`, onclick }, "×");

const tag = (id, extra, drop) => h("span", { class: "tag" }, playerName(id), extra, remove(playerName(id), drop));

/** One player where a row needs one: the choice, or the field to make it. */
const onePlayer = (id, change, label) =>
  id === undefined || id === null ? finder(change, { label, placeholder: label }) : tag(id, null, () => change(undefined));

/** Rows of values with a button for a new one. Only rows that are `whole` are saved. */
function rowList({ value, change }, { blank, whole, draw }) {
  let rows = structuredClone(value ?? []);
  const commit = () => change(rows.filter(whole));
  return redrawn((again) => [
    ...rows.map((row, i) => {
      const set = (next, redraw = false) => { rows[i] = next; if (whole(next)) commit(); if (redraw) again(); };
      return h("div", null, draw(row, set), remove("this row", () => { rows.splice(i, 1); commit(); again(); }));
    }),
    h("div", null, h("button", { type: "button", onclick: () => { rows.push(blank()); again(); } }, "Add")),
  ]);
}

const weekPairs = (c) => rowList(c, {
  blank: () => [store.game.next, 1],
  whole: (r) => r.every((x) => x !== null),
  draw: (r, set) => [
    "Gameweek", number(r[0], (x) => set([x, r[1]]), { min: 1, step: 1, "aria-label": "Gameweek" }),
    "Free transfers", number(r[1], (x) => set([r[0], x]), { min: 0, max: 5, step: 1, "aria-label": "Free transfers" }),
  ],
});

/** Number fields next to each other for the keys of a table. */
function parts({ field, value, change }, keys, props = {}) {
  const now = { ...value };
  return h("div", { class: "parts" }, keys.map(([key, label]) =>
    h("label", null, label, number(now[key], (x) => {
      if (x === null) delete now[key];
      else now[key] = x;
      change({ ...now });
    }, props))));
}

const area = ({ value, change, label }, read) =>
  h("textarea", { "aria-label": label, spellcheck: "false", value, onchange: (e) => read(e.target.value, change) });

const KINDS = {
  int: ({ field, value, change, label }) =>
    number(value, (x) => change(x === null && !field.optional ? undefined : x), { step: 1, min: 0, "aria-label": label, placeholder: field.optional ? "none" : null }),
  number: ({ field, value, change, label }) =>
    number(value, (x) => change(x === null && !field.optional ? undefined : x), { "aria-label": label, placeholder: field.optional ? "none" : null }),
  bool: ({ value, change, label }) => h("input", { type: "checkbox", checked: value, "aria-label": label, onchange: (e) => change(e.target.checked) }),
  text: ({ value, change, label }) => h("input", { type: "text", value, "aria-label": label, onchange: (e) => change(e.target.value) }),
  choice: ({ field, value, change, label }) => h("select", {
    "aria-label": label, value: String(value),
    onchange: (e) => change({ true: true, false: false }[e.target.value] ?? e.target.value),
  }, field.options.map((o) => h("option", { value: o }, CHOICES[field.key]?.[o] ?? o))),
  source: ({ value, change, label }) => {
    const names = [...new Set([...store.sources, "mixed", ...(value ? [value] : [])])];
    return h("select", { "aria-label": label, value, onchange: (e) => change(e.target.value || null) },
      h("option", { value: "" }, "The newest file"), names.map((n) => h("option", { value: n }, n === "mixed" ? "mixed (several files)" : store.sources.includes(n) ? n : `${n} (not in data/)`)));
  },
  weeks: ({ value, change, label }) => weekButtons(value, change, label),
  players: ({ value, change, label }) => {
    let ids = [...value];
    return redrawn((again) => {
      const set = (next) => { ids = next; change(ids); again(); };
      return h("div", { class: "tags" },
        ids.map((id) => tag(id, null, () => set(ids.filter((x) => x !== id)))),
        finder((id) => set([...new Set([...ids, id])]), { label: `${label}: add a player` }));
    });
  },
  player_weeks: ({ value, change, label }) => {
    let list = structuredClone(value);
    return redrawn((again) => {
      const set = (next, redraw = true) => { list = next; change(list); if (redraw) again(); };
      return h("div", { class: "tags" },
        list.map((item, i) => {
          const [id, gw] = Array.isArray(item) ? item : [item, null];
          return tag(id, number(gw, (x) => set(list.with(i, x === null ? id : [id, x]), false), {
            step: 1, min: 1, max: store.game.last, placeholder: `GW${store.game.next}`, "aria-label": `Gameweek for ${playerName(id)}`,
          }), () => set(list.filter((_, k) => k !== i)));
        }),
        finder((id) => set([...list, id]), { label: `${label}: add a player` }));
    });
  },
  counts: (c) => parts(c, c.field.options.map((o) => [o, CHIPS[o]]), { step: 1, min: 0 }),
  chip_weeks: ({ field, value, change }) => {
    const now = { ...value };
    return h("div", { class: "rows" }, field.options.map((chip) =>
      h("div", { class: "rows" }, h("small", null, CHIPS[chip]),
        weekButtons(now[chip] ?? [], (weeks) => { now[chip] = weeks; change({ ...now }); }, `${field.label}, ${CHIPS[chip]}`))));
  },
  prices: ({ field, value, change }) => {
    const now = { ...value };
    return h("div", { class: "parts" }, field.options.map((p) =>
      h("label", null, POSITIONS[p], h("input", { type: "text", value: now[p] ?? "", placeholder: "8,11.5", onchange: (e) => {
        now[p] = e.target.value.trim();
        change(Object.values(now).some(Boolean) ? { ...now } : undefined);
      } }))));
  },
  positions: ({ field, value, change }) => {
    let chosen = [...value];
    return h("div", { class: "bar" }, field.options.map((p) =>
      h("label", { class: "bar" }, h("input", { type: "checkbox", checked: chosen.includes(p), onchange: (e) => {
        chosen = field.options.filter((o) => (o === p ? e.target.checked : chosen.includes(o)));
        change(chosen);
      } }), POSITIONS[p])));
  },
  bookings: (c) => rowList(c, {
    blank: () => ({ gw: store.game.next }),
    whole: (r) => Boolean(r.gw && (r.transfer_in || r.transfer_out)),
    draw: (r, set) => [
      "Gameweek", number(r.gw, (gw) => set({ ...r, gw }), { step: 1, min: 1, max: store.game.last, "aria-label": "Gameweek" }),
      "Out", onePlayer(r.transfer_out, (id) => set({ ...r, transfer_out: id }, true), "Player out"),
      "In", onePlayer(r.transfer_in, (id) => set({ ...r, transfer_in: id }, true), "Player in"),
    ],
  }),
  week_pairs: weekPairs,
  price_changes: (c) => rowList(c, {
    blank: () => [null, 1],
    whole: (r) => r[0] !== null && r[1] !== null,
    draw: (r, set) => [
      onePlayer(r[0], (id) => set([id ?? null, r[1]], true), "Player"),
      "Steps of 0.1", number(r[1], (x) => set([r[0], x]), { step: 1, "aria-label": "Steps of 0.1" }),
    ],
  }),
  numbers: (c) => parts(c, c.field.options.map((o) => [o, PART_LABELS[c.field.key]?.[o] ?? o])),
  weights: (c) => {
    // The settings may name a file with or without its ending.
    const used = Object.keys(c.value);
    const names = [...used, ...store.sources.filter((n) => !used.includes(n) && !used.includes(`${n}.csv`))];
    return names.length ? parts(c, names.map((n) => [n, n]), { min: 0, placeholder: "0" }) : h("small", null, "There are no files yet.");
  },
  number_list: ({ value, change, label }) => h("input", { type: "text", value: value.join(", "), "aria-label": label, onchange: (e) => {
    const list = e.target.value.split(",").map((x) => x.trim()).filter(Boolean).map(Number);
    change(list.some(Number.isNaN) ? e.target.value : list);
  } }),
  json: (c) => area({ ...c, value: JSON.stringify(c.value, null, 2) }, (text, change) => {
    let next = text;
    try { next = text.trim() ? JSON.parse(text) : undefined; } catch { /* The server says what is wrong with it. */ }
    change(next);
  }),
  json_text: (c) => area(c, (text, change) => change(text.trim() || null)),
};
