/** Creates an element. Keys starting with `on` are listeners, others attributes or properties. */
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (key === "value" || value === undefined || value === null || value === false) continue;
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (key.startsWith("--")) el.style.setProperty(key, value);
    else if (key in el && typeof value !== "string") el[key] = value;
    else el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  // Last, as a select only takes a value once it has its options.
  if (props?.value !== undefined) el.value = props.value ?? "";
  return el;
}

/** Asks the server. Throws an Error with words for the user when it refuses. */
export async function api(path, { method = "GET", body } = {}) {
  let answer;
  try {
    answer = await fetch(`/api/${path}`, { method, body });
  } catch {
    throw new Error("The solver does not answer. Is it still running in the terminal?");
  }
  if (answer.status === 204) return null;
  const data = await answer.json().catch(() => ({}));
  if (!answer.ok) throw new Error(data.message ?? `The solver answered ${answer.status}.`);
  return data;
}

/** A table in a box of its own that scrolls sideways. A heading in a list, `["Points"]`, is for a column of numbers. */
export function table(head, rows) {
  return h("div", { class: "scroll" },
    h("table", null,
      h("thead", null, h("tr", null, head.map((c) => typeof c === "string" ? h("th", null, c) : h("th", { class: "num" }, c[0])))),
      h("tbody", null, rows)));
}

/** A position as a letter over a line in its colour. */
export const position = (letter) => h("span", { class: `pos ${letter}` }, letter);

export const fixed = (x, digits = 1) => Number(x).toFixed(digits);

/** `1 player`, `2 players`. */
export const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
