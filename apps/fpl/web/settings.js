import { h } from "./dom.js";
import { control } from "./controls.js";
import { save, same, store, value } from "./store.js";

const idOf = (group) => `group-${group.toLowerCase().replaceAll(" ", "-")}`;
const isChanged = (key) => key in store.settings && !same(store.settings[key], store.defaults[key]);

/** One setting with its explanation. It saves itself. */
export function setting(field, saved = () => {}) {
  const error = h("div", { class: "error", role: "alert" });
  const place = h("div", null);
  const reset = h("button", { type: "button", class: "plain", onclick: () => change(undefined, true) }, "Reset");
  const row = h("div", { class: "setting" },
    h("div", null, h("div", { class: "label" }, field.label), h("small", null, field.help, " ", h("code", null, field.key))),
    h("div", { class: "control" }, place, error, reset));
  const mark = () => { row.classList.toggle("changed", isChanged(field.key)); reset.hidden = !isChanged(field.key); };
  const draw = () => place.replaceChildren(control(field, value(field.key), change));
  async function change(next, redraw = next === undefined) {
    try {
      await save({ [field.key]: next });
      error.textContent = "";
      if (redraw) draw();
      saved();
    } catch (e) {
      error.textContent = `Not saved: ${e.message}`;
    }
    mark();
  }
  draw();
  mark();
  return row;
}

export function settingsPage(page) {
  const groups = [...new Set(store.fields.map((f) => f.group))];
  const sections = groups.map((name) => {
    const rows = store.fields.filter((f) => f.group === name).map((f) => ({ field: f, row: setting(f) }));
    return { name, rows, section: h("section", { class: "card group", id: idOf(name) }, h("h2", null, name), rows.map((r) => r.row)) };
  });
  const links = sections.map(({ name, section }) =>
    h("a", { href: "#settings", onclick: (e) => { e.preventDefault(); section.scrollIntoView(); } }, name));
  const none = h("p", { class: "muted", hidden: true }, "No settings match.");

  const filter = () => {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    sections.forEach(({ rows, section }, i) => {
      let any = false;
      for (const { field, row } of rows) {
        const text = `${field.label} ${field.help} ${field.key} ${field.group}`.toLowerCase();
        const fits = words.every((w) => text.includes(w)) && (!only.checked || isChanged(field.key));
        row.hidden = !fits;
        any ||= fits;
        shown += fits;
      }
      section.hidden = links[i].hidden = !any;
    });
    none.hidden = shown > 0;
  };
  const search = h("input", { type: "search", placeholder: "Find a setting", "aria-label": "Find a setting", oninput: filter });
  const only = h("input", { type: "checkbox", onchange: filter });

  page.replaceChildren(
    h("div", { class: "bar" }, h("h1", null, "Settings"), search, h("label", { class: "bar" }, only, "Only changed"),
      h("small", { class: "push" }, "Changes are saved at once, in ", h("code", null, "data/user_settings.json"), ".")),
    h("div", { class: "settings" }, h("nav", { class: "groups", "aria-label": "Groups of settings" }, links), h("div", { class: "stack" }, sections.map((s) => s.section), none)));
}
