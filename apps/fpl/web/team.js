import { api, count, fixed, h, position, table } from "./dom.js";
import { load, save, store, value } from "./store.js";

/** For a bookmark: copies the team's data. FPL only gives it to pages of its own. */
const BOOKMARK = `javascript:(async()=>{try{const g=async p=>(await fetch("/api/"+p+"/")).json();const me=await g("me");const text=JSON.stringify(await g("my-team/"+me.player.entry));try{await navigator.clipboard.writeText(text);alert("Your team is on the clipboard.")}catch{prompt("Copy this:",text)}}catch(e){alert("Are you logged in to FPL? "+e)}})()`;

const squad = (t) => [
  h("p", null, `${fixed(t.bank)} in the bank, ${count(t.free, "free transfer")}`, t.made > 0 && `, ${t.made} made this gameweek`, t.wildcard && ", on a Wildcard", "."),
  table(["", "Player", "Club", ["Price"], ["Sells for"]], [...t.players].sort((a, b) => "GDMF".indexOf(a.position) - "GDMF".indexOf(b.position)).map((p) =>
    h("tr", null, h("td", null, position(p.position)), h("td", null, p.name), h("td", { class: "muted" }, p.club),
      h("td", { class: "num" }, fixed(p.price)), h("td", { class: "num" }, fixed(p.sells_for))))),
];

export async function teamPage(page) {
  const shown = h("section", { class: "card" });
  const error = h("p", { class: "error", role: "alert" });
  const id = h("input", { type: "number", min: 1, step: 1, value: value("team_id"), required: true, "aria-label": "Team ID" });
  const text = h("textarea", { "aria-label": "Team as JSON", spellcheck: "false", placeholder: '{"picks": [{"element": 1, …' });
  const file = h("input", { type: "file", accept: ".json,application/json", "aria-label": "Team file", onchange: async () => { text.value = await file.files[0]?.text() ?? ""; } });

  async function use(changes, first = async () => {}) {
    error.textContent = "";
    try {
      await first();
      await save(changes);
      await load();
      await teamPage(page);
    } catch (e) { error.textContent = e.message; }
  }
  const from = value("preseason") ? "new" : value("team_data");
  const inUse = (kind) => from === kind && h("span", { class: "chip" }, "In use");
  const known = value("team_id");

  page.replaceChildren(h("h1", null, "Team"), error, h("div", { class: "columns" }, h("div", { class: "stack" },
    h("form", { class: "card", onsubmit: (e) => { e.preventDefault(); use({ team_data: "id", team_id: Number(id.value), preseason: false }); } },
      h("div", { class: "bar" }, h("h2", null, "By team ID"), inUse("id")),
      h("p", { class: "muted" }, "The number in the address of your Points page: /entry/", h("strong", null, "123456"), "/event/18. It shows your team as of the last deadline, without transfers you have made since."),
      h("div", { class: "bar" }, id, h("button", { type: "submit" }, "Use this team"))),
    h("form", { class: "card", onsubmit: (e) => { e.preventDefault(); use({ team_data: "json", preseason: false }, () => api("team", { method: "PUT", body: text.value })); } },
      h("div", { class: "bar" }, h("h2", null, "From your account"), inUse("json")),
      h("p", { class: "muted" }, "Has the transfers you have made this gameweek too."),
      h("ol", { class: "steps muted" },
        h("li", null, "Drag this to your bookmarks bar: ", h("a", { href: BOOKMARK, onclick: (e) => e.preventDefault() }, "Copy my FPL team")),
        h("li", null, "Log in at ", h("a", { href: "https://fantasy.premierleague.com/my-team", target: "_blank", rel: "noreferrer" }, "fantasy.premierleague.com"), " and press the bookmark there."),
        h("li", null, "Paste here, or choose a file.")),
      text, file,
      h("div", { class: "bar" }, h("button", { type: "submit" }, "Save and use"),
        store.has_team && from !== "json" && h("button", { type: "button", onclick: () => use({ team_data: "json", preseason: false }) }, "Use the saved one"))),
    h("section", { class: "card" },
      h("div", { class: "bar" }, h("h2", null, "New squad"), inUse("new")),
      h("p", { class: "muted" }, "Before the season, or to see the best squad for 100.0."),
      h("div", null, h("button", { type: "button", onclick: () => use({ preseason: from !== "new" }) }, from === "new" ? "Use my team again" : "Start from nothing")))),
  shown));

  if (from === "new") return shown.replaceChildren(h("p", { class: "muted" }, "The solver picks 15 players for 100.0."));
  if (from === "id" && !known) return shown.replaceChildren(h("p", { class: "muted" }, "Your squad shows here once you have said which team is yours."));
  shown.replaceChildren(h("p", { class: "muted" }, "Looking up the team…"));
  try { shown.replaceChildren(h("h2", null, "Squad"), ...squad(await api("team"))); } catch (e) { shown.replaceChildren(h("p", { class: "error", role: "alert" }, e.message)); }
}
