import { api, count } from "./dom.js";

// The two places to solve. Both start an order, say how it goes in the same words, and stop it.

/** Solves in the program that serves this page, on every core. */
const server = {
  start: (order) => api("job", { method: "POST", body: JSON.stringify(order) }),
  status: () => api("job"),
  stop: () => api("job", { method: "DELETE" }),
};

/** The server keeps the drafts of this many solves. */
const MOST_AT_ONCE = 32;

const post = (path, body) => api(path, { method: "POST", body: JSON.stringify(body) });

/** Has a worker solve one model. Rejects when `signal` aborts. */
async function solveIn(worker, step, signal) {
  signal.throwIfAborted();
  const { promise, resolve, reject } = Promise.withResolvers();
  const abort = () => reject(signal.reason);
  signal.addEventListener("abort", abort);
  worker.onmessage = ({ data }) => (data.answer ? resolve(data.answer) : reject(new Error(`LinSolve failed in the browser: ${data.error}`)));
  worker.onerror = () => reject(new Error("LinSolve does not start in this browser."));
  worker.postMessage({ mps: step.mps, secs: step.secs, gap: step.gap });
  try { return await promise; } finally { signal.removeEventListener("abort", abort); }
}

/** One run from its model to the saved plans. The server makes the model, and checks each answer. */
async function solveOne(order, signal) {
  // A worker of its own, as LinSolve keeps the memory that it has once used.
  const worker = new Worker("/worker.js", { type: "module" });
  let step = null;
  try {
    step = await post("models", order);
    while (!step.run) {
      const answer = await solveIn(worker, step, signal);
      step = await post(`models/${step.id}`, answer);
    }
  } finally {
    worker.terminate();
    if (step && !step.run) api(`models/${step.id}`, { method: "DELETE" }).catch(() => {});
  }
}

async function simulate(order, job, signal) {
  const { batch, layers } = await post("simulations", order);
  // Each solve takes one core. One is left for the page and the server.
  const width = Math.min(order.parallel ?? Math.max((navigator.hardwareConcurrency ?? 2) - 1, 1), layers.length, MOST_AT_ONCE);
  let next = 0, ended = 0, good = 0;
  const work = async () => {
    while (next < layers.length) {
      const layer = layers[next++];
      try {
        await solveOne({ layer, batch }, signal);
        good++;
      } catch (e) {
        signal.throwIfAborted();
        job.log += `A solve failed: ${e.message}\n`;
      }
      job.log += `${++ended} of ${layers.length} done\n`;
    }
  };
  await Promise.all(Array.from({ length: width }, work));
  if (!good) throw new Error(`None of the ${count(layers.length, "solve")} found a plan.`);
}

let job = { state: "idle" };
let stopping = new AbortController();
let began = 0;

/** Solves in this page, with LinSolve as WebAssembly. */
const browser = {
  async start(order) {
    const mine = { state: "running", kind: order.kind, seconds: 0, log: "" };
    job = mine;
    began = performance.now();
    stopping = new AbortController();
    const { signal } = stopping;
    const end = (state) => {
      mine.seconds = (performance.now() - began) / 1000;
      mine.state = state;
    };
    (order.kind === "simulate" ? simulate(order, mine, signal) : solveOne({}, signal)).then(
      () => end("done"),
      (e) => {
        if (!signal.aborted) mine.log += e.message;
        end(signal.aborted ? "stopped" : "failed");
      });
    return browser.status();
  },
  async status() {
    if (job.state === "running") job.seconds = (performance.now() - began) / 1000;
    return { ...job };
  },
  async stop() { stopping.abort(); },
};

export const SOLVERS = { server, browser };

// Closing the page would end the solve with it.
addEventListener("beforeunload", (e) => { if (job.state === "running") e.preventDefault(); });

const KEY = "solver";

/** Which of `SOLVERS` this browser uses. Not a setting in the file, as the command line has no choice. */
export function chosen() {
  try { return Object.hasOwn(SOLVERS, localStorage.getItem(KEY)) ? localStorage.getItem(KEY) : "server"; } catch { return "server"; }
}

export function choose(name) {
  try { localStorage.setItem(KEY, name); } catch { /* It lasts until the page closes. */ }
}
