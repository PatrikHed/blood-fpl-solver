import { api, count, fixed, h, position, table } from "./dom.js";
import { load, save, store, value } from "./store.js";
import { setting } from "./settings.js";

const SHOWN = 20;

/** What a file says: its players with the most points, and remarks. */
function summary(source) {
  const top = Math.max(...source.best.slice(0, SHOWN).flatMap((p) => p.points), 1);
  return [
    h("p", null, `${source.format} format, gameweeks ${source.weeks[0]} to ${source.weeks.at(-1)}, ${count(source.players, "player")}.`,
      source.unknown > 0 && ` ${count(source.unknown, "player")} not in this season's game.`),
    source.notes.length > 0 && h("ul", { class: "notes" }, source.notes.map((n) => h("li", null, n))),
    table(["", "Player", "Club", ["Price"], ...source.weeks.map((w) => [`GW${w}`]), ["Total"]], source.best.slice(0, SHOWN).map((p) =>
      h("tr", null, h("td", null, position(p.position)), h("td", null, p.name), h("td", { class: "muted" }, p.club), h("td", { class: "num" }, fixed(p.price)),
        p.points.map((x, i) => h("td", { class: "heat", "--share": Math.max(x, 0) / top, title: `${fixed(p.minutes[i], 0)} minutes` }, fixed(x))),
        h("td", { class: "num" }, fixed(p.total))))),
    source.best.length > SHOWN && h("small", null, `The ${SHOWN} players with the most points of ${source.best.length}.`),
  ];
}

/** The name to save a file under. */
const nameFor = (file) => file.replace(/\.(csv|txt)$/i, "").replace(/[/\\:]/g, "-").replace(/^\.+/, "") || "projections";

export function projectionsPage(page) {
  const shown = h("div", { class: "stack" });
  const show = (...parts) => shown.replaceChildren(h("section", { class: "card" }, parts.flat()));
  const fail = (e) => show(h("p", { class: "error", role: "alert" }, e.message));

  async function preview(name, body) {
    show(h("p", { class: "muted" }, "Reading the file…"));
    let found;
    try { found = await api("check", { method: "POST", body }); } catch (e) { return fail(e); }
    const input = h("input", { type: "text", value: nameFor(name), "aria-label": "Name", oninput: () => label() });
    const button = h("button", { type: "submit", class: "primary" });
    const label = () => { button.textContent = store.sources.includes(input.value.trim()) ? "Replace and use" : "Import and use"; };
    label();
    const error = h("span", { class: "error", role: "alert" });
    const form = h("form", { class: "bar", onsubmit: async (e) => {
      e.preventDefault();
      const wanted = input.value.trim();
      button.disabled = true;
      try {
        await api(`sources/${encodeURIComponent(wanted)}`, { method: "PUT", body });
        await save({ datasource: wanted });
        await load();
        draw();
        await view(wanted);
      } catch (problem) {
        error.textContent = problem.message;
        button.disabled = false;
      }
    } }, h("label", { class: "bar" }, "Name", input), button, error);
    show(h("h2", null, "Preview"), form, summary(found));
  }

  async function view(name) {
    show(h("p", { class: "muted" }, "Reading the file…"));
    try { show(h("h2", null, name), summary(await api(`sources/${encodeURIComponent(name)}`))); } catch (e) { fail(e); }
  }

  const choose = h("input", { type: "file", accept: ".csv,.txt,text/csv", hidden: true, onchange: () => {
    if (choose.files[0]) preview(choose.files[0].name, choose.files[0]);
    choose.value = "";
  } });
  const drop = h("div", {
    class: "drop",
    ondragover: (e) => { e.preventDefault(); drop.classList.add("over"); },
    ondragleave: () => drop.classList.remove("over"),
    ondrop: (e) => {
      e.preventDefault();
      drop.classList.remove("over");
      const file = e.dataTransfer.files[0];
      if (file) preview(file.name, file);
    },
  }, h("strong", null, "Drop a CSV file here"), h("button", { type: "button", onclick: () => choose.click() }, "Choose a file"), choose);
  const pasted = h("textarea", { "aria-label": "CSV text", placeholder: "ID,Name,Pos,18_Pts,18_xMins,…", spellcheck: "false" });
  const paste = h("details", null, h("summary", null, "Paste text instead"), h("div", { class: "rows" }, pasted,
    h("div", null, h("button", { type: "button", onclick: () => pasted.value.trim() && preview("projections", pasted.value) }, "Preview"))));

  const files = h("section", { class: "card" });
  function draw() {
    const used = value("datasource");
    const use = async (name) => {
      try { await save({ datasource: name }); draw(); } catch (e) { fail(e); }
    };
    const erase = async (name) => {
      if (!confirm(`Delete data/${name}.csv?`)) return;
      try {
        await api(`sources/${encodeURIComponent(name)}`, { method: "DELETE" });
        await load();
        draw();
        shown.replaceChildren();
      } catch (e) { fail(e); }
    };
    const choice = (name, text) => h("label", { class: "bar" }, h("input", { type: "radio", name: "source", checked: used === name, onchange: () => use(name) }), text);
    files.replaceChildren(...[
      h("h2", null, "Files"),
      store.sources.length === 0 && h("p", { class: "muted" }, "There are no projections in data/ yet."),
      store.sources.map((name) => h("div", { class: "bar" }, choice(name, name),
        h("button", { class: "plain push", onclick: () => view(name), "aria-label": `Show ${name}` }, "Show"),
        h("button", { class: "plain danger", onclick: () => erase(name), "aria-label": `Delete ${name}` }, "Delete"))),
      store.sources.length > 1 && choice("mixed", "Mix several files"),
      used === "mixed" && setting(store.fields.find((f) => f.key === "data_weights")),
      used !== "mixed" && store.sources.length > 0 && !store.sources.includes(used) && h("p", { class: "error" }, `The settings ask for ${used}, which is not here. Choose a file.`),
    ].flat().filter(Boolean));
  }

  draw();
  page.replaceChildren(h("h1", null, "Projections"),
    h("div", { class: "columns" }, h("div", { class: "stack" }, h("section", { class: "card" }, drop, paste), files), shown));
  if (store.sources.includes(value("datasource"))) view(value("datasource"));
}
