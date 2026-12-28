import { api, count, fixed, h, position, table } from "./dom.js";
import { store } from "./store.js";

const signed = (name) => encodeURIComponent(name);

const CHIPS = { WC: "Wildcard", FH: "Free Hit", BB: "Bench Boost", TC: "Triple Captain" };

function player(p, week, bench) {
  const fresh = week.buys.some((b) => b.id === p.id);
  const badge = p.captain ? (week.chip === "TC" ? "3×" : "C") : p.vice ? "V" : null;
  const says = p.captain ? "Captain" : "Vice-captain";
  return h("li", { class: bench ? "bench" : null, title: `${p.name}, ${p.club}: ${fixed(p.points, 2)} points in ${fixed(p.minutes, 0)} minutes` },
    position(p.position),
    h("span", { class: `name${fresh ? " new" : ""}` }, p.name),
    badge ? h("span", { class: "badge", title: says, "aria-label": says }, badge) : h("span"),
    h("span", { class: "xp" }, fixed(p.points)));
}

const move = (m, way) => h("div", { class: way }, h("span", null, way === "in" ? "In" : "Out"), h("b", null, m.name), h("span", { class: "muted" }, fixed(m.price)));

function moves(week) {
  // A wildcard can change the whole squad. The list of players in it says the rest.
  return h("div", { class: "moves" },
    week.buys.length + week.sells.length === 0 ? h("span", { class: "muted" }, "No transfers") : [week.sells.map((m) => move(m, "out")), week.buys.map((m) => move(m, "in"))]);
}

const weekColumn = (w) => h("section", { class: "week", "aria-label": `Gameweek ${w.gw}` },
  h("header", null, h("h2", null, `GW${w.gw}`), w.chip && h("span", { class: "chip" }, CHIPS[w.chip] ?? w.chip), h("span", { class: "points" }, `${fixed(w.points)} pts`)),
  h("small", null, `${count(w.free, "free transfer")}, ${fixed(w.bank)} in the bank`, w.paid > 0 && `, ${count(w.paid, "hit")}`),
  moves(w),
  h("ul", { class: "squad" }, w.lineup.map((p) => player(p, w, false))),
  w.bench.length > 0 && [h("small", null, "Bench"), h("ul", { class: "squad" }, w.bench.map((p) => player(p, w, true)))]);

const certainty = (p) => (p.proved ? "proved optimal" : `at most ${fixed(p.gap * 100)}% from optimal`);

const names = (list) => (list.length ? list.map((m) => m.name).join(", ") : "–");

const plans = (run, chosen, go) => h("section", { class: "card" }, h("h2", null, "Solutions"),
  table(["", "In now", "Out now", "Chips", ["Points"], ["Score"]], run.plans.map((p, i) =>
    h("tr", { class: "pick", "aria-selected": String(i === chosen), onclick: () => go(i) },
      h("td", null, h("button", { class: "plain", "aria-label": `Show solution ${i + 1}` }, i + 1)),
      h("td", null, names(p.weeks[0].buys)),
      h("td", null, names(p.weeks[0].sells)),
      h("td", null, p.weeks.filter((w) => w.chip).map((w) => `${w.chip} ${w.gw}`).join(", ") || "–"),
      h("td", { class: "num" }, fixed(p.points, 2)),
      h("td", { class: "num" }, fixed(p.score, 2))))));

function welcome() {
  return h("section", { class: "card empty" }, h("h1", null, "No plans yet"),
    h("ol", { class: "steps" },
      h("li", null, h("a", { href: "#projections" }, "Import projections"), ` as a CSV file${store.sources.length ? " (done)" : ""}.`),
      h("li", null, "Say ", h("a", { href: "#team" }, "which team is yours"), "."),
      h("li", null, "Change ", h("a", { href: "#settings" }, "settings"), " if you like, such as the horizon and chips."),
      h("li", null, "Press Solve.")));
}

function runPicker(runs, chosen) {
  const option = (r) => h("option", { value: r.name }, `${r.created.slice(0, 16)}  ${r.source}, GW${r.weeks}, ${fixed(r.score)}`);
  const batches = Map.groupBy(runs, (r) => r.batch ?? "");
  return h("select", { "aria-label": "Run", value: chosen, onchange: (e) => { location.hash = `plan/${signed(e.target.value)}`; } },
    (batches.get("") ?? []).map(option),
    [...batches].filter(([b]) => b).map(([b, list]) => h("optgroup", { label: `Simulation ${b}` }, list.map(option))));
}

/** Shows run `name`, or the last one, and its solution `number`. */
export async function planPage(page, name, number = 0) {
  const runs = await api("runs");
  if (!runs.length) return page.replaceChildren(welcome());
  const row = runs.find((r) => r.name === name) ?? runs.find((r) => !r.batch) ?? runs[0];
  const run = await api(`runs/${signed(row.name)}`);
  const at = Math.min(Number(number) || 0, run.plans.length - 1);
  const p = run.plans[at];
  const hits = p.weeks.reduce((sum, w) => sum + w.paid, 0);
  const file = `/api/runs/${signed(row.name)}/${at}`;
  const drop = async () => {
    if (!confirm(`Delete the run of ${row.created} and its CSV files?`)) return;
    await api(`runs/${signed(row.name)}`, { method: "DELETE" });
    location.hash = "plan";
    await planPage(page);
  };
  page.replaceChildren(
    h("div", { class: "bar" },
      h("h1", null, `${fixed(p.points)} points`),
      h("span", { class: "muted" }, hits > 0 && `before ${count(hits, "hit")}, `, `GW${row.weeks}, score ${fixed(p.score, 2)}, ${certainty(p)} in ${fixed(p.seconds)} s`),
      h("span", { class: "push" }), runPicker(runs, row.name),
      h("a", { class: "button", href: `${file}/csv` }, "CSV"),
      h("a", { class: "button", href: `${file}/svg`, target: "_blank" }, "Timeline"),
      h("button", { class: "danger", onclick: drop }, "Delete")),
    ...(run.plans.length > 1 ? [plans(run, at, (i) => { location.hash = `plan/${signed(row.name)}/${i}`; })] : []),
    h("div", { class: "board", tabindex: "0", role: "region", "aria-label": "Gameweeks" }, p.weeks.map(weekColumn)));
}
