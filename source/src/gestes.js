/* Catalogue des gestes animés et déroulé de leurs étapes. */
import { MOBILITE } from "./gestes-mobilite.js";
import { RENFORCEMENT } from "./gestes-renfo.js";
import { SOURCES } from "./sources.js";

export { skeleton } from "./squelette.js";
export const GESTES = { ...RENFORCEMENT, ...MOBILITE };
for (const [id, g] of Object.entries(GESTES)) g.source = SOURCES[id];

/* ---------- Déroulé ---------- */
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : a + (b - a) * t);
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export const duration = (g) => g.steps.reduce((n, s) => n + s.move + s.hold, 0);

/* Position au cours de l'étape `i`, `k` allant de 0 (départ) à 1 (arrivée). On
   interpole les réglages, puis `build` en tire la position : un membre tendu le
   reste donc aussi pendant le mouvement. */
export function stepPose(g, i, k) {
  const from = g.steps.at(i - 1).at;
  return g.build(...g.steps[i].at.map((v, j) => mix(from[j], v, ease(k))));
}

export function frame(g, ms) {
  let t = ms % duration(g);
  let i = 0;
  while (t >= g.steps[i].move + g.steps[i].hold) {
    t -= g.steps[i].move + g.steps[i].hold;
    i++;
  }
  return { step: i, pose: stepPose(g, i, Math.min(1, t / g.steps[i].move)) };
}

/* « DB Romanian Deadlift (RDL) » → « romanian deadlift ». Seule une correspondance
   exacte est acceptée : mieux vaut aucun geste que celui d'une variante. */
const normalize = (name) =>
  String(name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/\([^)]*\)/g, " ").replace(/^\s*(db|bb|kb|barbell|dumbbell)\s+/, "")
    .replace(/[^a-z0-9]+/g, " ").trim();

export function findGeste(name) {
  const n = normalize(name);
  return Object.values(GESTES).find((g) => g.names.includes(n)) ?? null;
}

/* « Rotation en fente + livre ouvert » : un geste par exercice de l'enchaînement,
   à condition de tous les connaître. */
export function findGestes(name) {
  const one = findGeste(name);
  if (one) return [one];
  const all = String(name).split("+").map(findGeste);
  return all.every(Boolean) ? all : [];
}
