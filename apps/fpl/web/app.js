import { api, h } from "./dom.js";
import { load, loadGame, settled } from "./store.js";
import { planPage } from "./plan.js";
import { projectionsPage } from "./projections.js";
import { settingsPage } from "./settings.js";
import { simulationsPage } from "./simulations.js";
import { teamPage } from "./team.js";

const PAGES = { plan: planPage, projections: projectionsPage, team: teamPage, settings: settingsPage, simulations: (page, ...rest) => simulationsPage(page, { start }, ...rest) };

const $ = (id) => document.getElementById(id);
const page = $("page");

/** Says something across the top of the page. `log` is the output of a run that failed. */
function say(text, log = "") {
  $("message").hidden = !text;
  $("message").replaceChildren(h("div", null, text, log && h("pre", null, log)), h("button", { class: "plain", onclick: () => say("") }, "Close"));
}

async function show() {
  const [name, ...rest] = location.hash.slice(1).split("/").map(decodeURIComponent);
  const wanted = PAGES[name] ? name : "plan";
  for (const a of document.querySelectorAll("header nav a")) {
    if (a.hash === `#${wanted}`) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  // Each showing gets its own element, so that a slow page cannot draw over a later one.
  const place = h("div", { class: "stack" });
  page.replaceChildren(place);
  try { await PAGES[wanted](place, ...rest); } catch (e) { say(e.message); }
}

let watching = false;

/** Follows the job until it ends. */
async function watch(job) {
  if (watching) return;
  watching = true;
  try {
    while (job.state === "running") {
      $("solve").disabled = true;
      $("stop").hidden = false;
      const last = job.log.trim().split("\n").at(-1);
      $("job").textContent = `${job.kind === "simulate" ? "Simulating" : "Solving"}, ${Math.round(job.seconds)} s`;
      $("job").title = last;
      await new Promise((done) => setTimeout(done, 1000));
      job = await api("job");
    }
    if (job.state === "failed") say(job.kind === "simulate" ? "The simulation failed." : "There is no plan.", job.log);
    if (job.state === "stopped") $("job").textContent = "Stopped";
    if (job.state === "done") {
      $("job").textContent = `Done in ${Math.max(1, Math.round(job.seconds))} s`;
      const next = job.kind === "simulate" ? "#simulations" : "#plan";
      if (location.hash === next) show();
      else location.hash = next;
    }
  } catch (e) {
    say(e.message);
    $("job").textContent = "";
  } finally {
    if (job.state === "failed") $("job").textContent = "";
    $("solve").disabled = false;
    $("stop").hidden = true;
    watching = false;
  }
}

async function start(order) {
  say("");
  // A setting that has the focus is saved when it loses it. The solve has to come after.
  document.activeElement?.blur();
  try {
    await settled();
    watch(await api("job", { method: "POST", body: JSON.stringify(order) }));
  } catch (e) { say(e.message); }
}

$("solve").addEventListener("click", () => start({ kind: "solve" }));
$("stop").addEventListener("click", () => api("job", { method: "DELETE" }).catch((e) => say(e.message)));
addEventListener("hashchange", show);

try {
  await load();
  await loadGame().catch((e) => say(`Player names are missing: ${e.message}`));
  await show();
  const job = await api("job");
  if (job.state === "running") watch(job);
} catch (e) { say(e.message); }
