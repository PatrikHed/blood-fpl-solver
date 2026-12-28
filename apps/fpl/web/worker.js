import { loadLinSolve } from "./linsolve.js";

const loading = loadLinSolve();
// A failure is told when there is something to solve.
loading.catch(() => {});

addEventListener("message", async ({ data: { mps, secs, gap } }) => {
  try {
    const { status, objective, bound, seconds, values } = (await loading).solveMps(mps, { timeLimit: secs, gap });
    const used = Object.fromEntries(Object.entries(values).filter(([, x]) => x !== 0));
    postMessage({ answer: { status, objective, bound, seconds, values: used } });
  } catch (e) {
    postMessage({ error: e.message });
  }
});
