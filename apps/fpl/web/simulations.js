import { api, count, fixed, h, position, table } from "./dom.js";

const LIMIT = 25;

const share = (n, all) => h("td", { class: "heat", "--share": n / all }, `${fixed((100 * n) / all, 0)}%`);

const section = (title, help, ...content) => h("section", { class: "card" }, h("h2", null, title), h("p", { class: "muted" }, help), content);

const tallies = (list, all, what) => (list.length
  ? table([what, ["Plans"], ["Share"]], list.slice(0, LIMIT).map((t) => h("tr", null, h("td", null, t.name.replaceAll(" -> ", " → ")), h("td", { class: "num" }, t.plans), share(t.plans, all))))
  : h("p", null, "None."));

const byWeek = (list, weeks, all, what) => (list.length
  ? table([what, ...weeks.map((w) => [`GW${w}`]), ["Times"]], list.slice(0, LIMIT).map((t) =>
    h("tr", null, h("td", null, t.name), t.split.map((n) => h("td", { class: "heat", "--share": n / all }, n || "")), h("td", { class: "num" }, t.plans))))
  : h("p", null, "None."));

function results(m) {
  return [
    section(`Moves in GW${m.now.gw}`, `What ${count(m.now.plans, "plan")} do now.`, tallies(m.now.moves, m.now.plans, "Out and in")),
    h("div", { class: "columns" },
      section("Squad", `How often a player is in it in GW${m.now.gw}.`, table(["", "Player", ["Squad"], ["Line-up"]], m.squad.slice(0, LIMIT).map((p) =>
        h("tr", null, h("td", null, position(p.position)), h("td", null, p.name), share(p.squads, m.plans), share(p.lineups, m.plans))))),
      h("div", { class: "stack" },
        section("In, by gameweek", "In how many plans a player comes.", byWeek(m.buys, m.weeks, m.plans, "Player")),
        section("Out, by gameweek", "In how many plans a player goes.", byWeek(m.sells, m.weeks, m.plans, "Player")))),
  ];
}

export async function simulationsPage(page, { start }, batch) {
  const runs = await api("runs");
  const batches = Map.groupBy(runs.filter((r) => r.batch), (r) => r.batch);
  const chosen = batches.has(batch) || batch === "all" ? batch : ([...batches.keys()][0] ?? (runs.length ? "all" : null));
  const size = h("input", { type: "number", min: 1, step: 1, value: 20, required: true });
  const parallel = h("input", { type: "number", min: 1, step: 1, placeholder: "auto" });
  const binaries = h("input", { type: "checkbox" });
  const shown = h("div", { class: "stack" });
  page.append(h("h1", null, "Simulations"),
    h("form", { class: "card", onsubmit: (e) => {
      e.preventDefault();
      start({ kind: "simulate", count: Number(size.value), parallel: parallel.value ? Number(parallel.value) : null, binaries: binaries.checked });
    } },
      h("p", null, "Solves many times, each time with random noise on the projections, and counts what the plans have in common. A transfer that most of them make is a safe one."),
      h("div", { class: "parts" }, h("label", null, "Solves", size), h("label", null, "At the same time", parallel)),
      h("label", { class: "bar" }, binaries, "Draw from the fixture files in the settings"),
      h("div", null, h("button", { type: "submit", class: "primary" }, "Simulate"))),
    chosen ? h("label", { class: "bar" }, "Results of", h("select", { value: chosen, onchange: (e) => { location.hash = `simulations/${encodeURIComponent(e.target.value)}`; } },
      [...batches].map(([b, list]) => h("option", { value: b }, `${list[0].created.slice(0, 16)}, ${count(list.length, "solve")}`)),
      h("option", { value: "all" }, `All ${count(runs.length, "run")}`))) : "",
    shown);
  if (chosen) shown.replaceChildren(...results(await api(`moves/${encodeURIComponent(chosen)}`)));
}
