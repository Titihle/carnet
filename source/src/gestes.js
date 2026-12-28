/* Catalogue des gestes animés et déroulé de leurs étapes. */
import { ETIREMENTS } from "./gestes-etirements.js";
import { MAISON } from "./gestes-maison.js";
import { MOBILITE } from "./gestes-mobilite.js";
import { RENFORCEMENT } from "./gestes-renfo.js";
import { TENNIS } from "./gestes-tennis.js";
import { SOURCES } from "./sources.js";

export { skeleton } from "./squelette.js";
export const GESTES = { ...RENFORCEMENT, ...MOBILITE, ...MAISON, ...TENNIS, ...ETIREMENTS };
for (const [id, g] of Object.entries(GESTES)) g.source = SOURCES[id];

/* ---------- Déroulé ---------- */
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : a + (b - a) * t);
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export const duration = (g) => g.steps.reduce((n, s) => n + s.move + s.hold, 0);

/* Position au cours de l'étape `i`, `k` allant de 0 (départ) à 1 (arrivée). On
   interpole les réglages, puis `build` en tire la position : un membre tendu le
   reste donc aussi pendant le mouvement. `from` : départ différent de la fin de
   l'étape précédente, pour un geste qui se déplace. */
export function stepPose(g, i, k) {
  const from = g.steps[i].from ?? g.steps.at(i - 1).at;
  return g.build(...g.steps[i].at.map((v, j) => mix(from[j], v, g.linear ? k : ease(k))));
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
    .replace(/\([^)]*\)/g, " ").replace(/^\s*(db|kb|dumbbell)\s+/, "")
    .replace(/[^a-z0-9]+/g, " ").trim();

export function findGeste(name) {
  const n = normalize(name);
  return Object.values(GESTES).find((g) => g.names.includes(n) || normalize(g.title) === n) ?? null;
}

/* Lignes de programme qui regroupent plusieurs gestes sans les nommer un par un */
const GROUPES = {
  "finisher push up mechanical drop set": ["declinePushup", "pushup", "inclinePushup"],
  "finisher squat burnout": ["gobletSquat", "airSquat"],
  "finisher dumbbell curl 21s": ["curl21"],
  "squat lourd": ["backSquat", "gobletSquat"],
  "hip thrust ou trap bar deadlift": ["hipThrust", "trapBarDeadlift"],
  "contraste a squat lourd sauts verticaux": ["backSquat", "verticalJump"],
  "contraste b traction lestee lancer poitrine": ["pullUp", "chestThrow"],
  "accelerations 10 15 m avec split step": ["splitStep", "sprint"],
  "tests chiffres": ["verticalJump", "broadJump", "rotationalThrow"],
  "circuit explosif court": ["boxJump", "rotationalThrow", "sprint"],
};

/* Étirements groupés sur une ligne : le muscle cité dans les explications donne
   la position. */
const ETIREMENT = /^(stretching|etirements?)( (et )?(retour au calme|recuperation))?$/;
const MUSCLES = [
  [/pectoraux/, "pecWall"], [/dorsaux/, "latStretch"], [/triceps/, "tricepsStretch"], [/biceps/, "bicepsWall"],
  [/epaules|deltoides/, "crossArm"], [/trapezes|nuque/, "neckTilt"], [/avant bras|poignets/, "forearm"],
  [/quadriceps/, "quadStretch"], [/ischio|chaine posterieure/, "hamstringChair"], [/fessiers/, "figureFour"],
  [/hanches?|psoas/, "psoas"], [/adducteurs/, "frog"], [/mollets/, "calfStraight"], [/abdominaux/, "cobra"], [/obliques/, "sideBend"],
];
function stretches(notes) {
  const text = normalize(notes);
  return MUSCLES.map(([muscle, id]) => [text.search(muscle), id])
    .filter(([at]) => at >= 0).sort((a, b) => a[0] - b[0]).map(([, id]) => GESTES[id]);
}

/* « Superset : écarté + pull-over » : un geste par exercice de l'enchaînement,
   à condition de tous les connaître. */
export function findGestes(name, notes = "") {
  const one = findGeste(name);
  if (one) return [one];
  if (ETIREMENT.test(normalize(name))) return stretches(notes);
  const group = GROUPES[normalize(name)];
  if (group) return group.map((id) => GESTES[id]);
  const all = String(name).replace(/^\s*(finisher )?superset[^:]*:/i, "").split("+").map(findGeste);
  return all.every(Boolean) ? all : [];
}
