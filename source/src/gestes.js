/* Gestes animés : un mannequin articulé en 3D, décrit par quelques étapes.

   Une position donne le bassin, la direction du dos et l'endroit où se trouvent
   mains et pieds ; coudes et genoux en sont déduits, si bien que les membres
   gardent toujours leur longueur. Repère : x vers la droite, y vers le haut,
   z vers le spectateur, sol à y = 0. Un corps debout mesure environ 125. */

const L = { torso: 36, head: 15, upperArm: 20, forearm: 19, thigh: 29, shin: 29, foot: 9 };
const ARM = L.upperArm + L.forearm, LEG = L.thigh + L.shin;
const SHOULDER = 12, HIP = 6; // demi-largeurs

/* ---------- Vecteurs ---------- */
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
const unit = (a) => a.map((v) => v / (Math.hypot(...a) || 1));
const rad = (d) => (d * Math.PI) / 180;
/* Direction dans le plan de profil : 0 = vers le haut, positif = vers la droite */
const tilt = (deg) => [Math.sin(rad(deg)), Math.cos(rad(deg)), 0];

/* Membre à deux segments. `pole` : direction vers laquelle plie l'articulation. */
function limb(from, to, a, b, pole) {
  const gap = sub(to, from), dir = unit(gap);
  const d = Math.min(Math.max(Math.hypot(...gap), Math.abs(a - b) + 0.1), a + b - 0.002);
  const along = (a * a - b * b + d * d) / (2 * d);
  const side = unit(sub(pole, dir.map((v) => v * dot(pole, dir))));
  const mid = add(add(from, dir, along), side, Math.sqrt(Math.max(0, a * a - along * along)));
  return { from, mid, end: add(from, dir, d) };
}

/* Articulations à dessiner, déduites d'une position. */
export function skeleton(p) {
  const back = unit(p.back);
  const neck = add(p.pelvis, back, L.torso);
  const at = (center, axis, half, i) => add(center, unit(axis), i ? -half : half);
  return {
    pelvis: p.pelvis,
    neck,
    // Dos creusé ou enroulé : la colonne passe par ce point de contrôle
    bend: add(add(p.pelvis, back, L.torso / 2), p.arch ?? [0, 0, 0], 2),
    head: add(neck, unit(p.headUp ?? back), L.head),
    look: unit(p.look),
    arms: p.hands.map((h, i) => limb(at(neck, p.shoulders, SHOULDER, i), h, L.upperArm, L.forearm, p.elbows[i])),
    legs: p.feet.map((f, i) => {
      const leg = limb(at(p.pelvis, p.hips, HIP, i), f, L.thigh, L.shin, p.knees[i]);
      return { ...leg, toe: add(leg.end, unit(p.toes[i]), L.foot) };
    }),
  };
}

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

/* ---------- Positions ---------- */
const PROFILE = [0, 0, 1]; // de profil, l'axe des épaules et des hanches va vers le spectateur
const both = (v) => [v, v];
const pair = ([x, y], half) => [[x, y, half], [x, y, -half]];

/* Soulevé de terre roumain : bassin, inclinaison du buste et de la tête,
   angle des bras, qui pendent tendus */
const rdl = (hip, torso, head, arms) => ({
  pelvis: [...hip, 0], back: tilt(torso), headUp: tilt(head), look: tilt(head + 90),
  shoulders: PROFILE, hips: PROFILE,
  hands: pair(add(add([...hip, 0], tilt(torso), L.torso), tilt(180 - arms), ARM), SHOULDER), elbows: both([-1, 0, 0]),
  feet: pair([0, 5], 6), knees: both([1, 0, 0]), toes: both([1, -0.1, 0]),
});

/* Dead bug : extension d'un bras et de la jambe opposée, puis l'inverse, de 0
   (position de départ) à 1 (membre allongé) */
const deadBug = (first, second) => {
  const pelvis = [14, 9, 0], neck = add(pelvis, [-1, 0, 0], L.torso);
  const hand = (k, z) => add([neck[0], neck[1], z], tilt(-82 * k), ARM);
  const foot = (k, z) => add(add([pelvis[0], pelvis[1], z], tilt(82 * k), L.thigh), tilt(90), L.shin);
  return {
    pelvis, back: [-1, 0, 0], look: [0, 1, 0], shoulders: PROFILE, hips: PROFILE,
    hands: [hand(first, SHOULDER), hand(second, -SHOULDER)], elbows: both([1, 0, 0]),
    feet: [foot(second, HIP), foot(first, -HIP)], knees: both([-0.2, 1, 0]), toes: both([0.2, 1, 0]),
  };
};

/* Kip swing : angle des bras, du buste et des jambes, courbure du dos */
const BAR = [0, 150];
const kip = (arms, torso, legs, arch) => {
  const shoulder = add([...BAR, 0], tilt(180 - arms), ARM);
  const pelvis = add(shoulder, tilt(torso), -L.torso);
  const foot = add(pelvis, tilt(180 - legs), LEG);
  return {
    pelvis, back: tilt(torso), look: tilt(torso + 90), arch: tilt(torso + 90).map((v) => v * arch),
    shoulders: PROFILE, hips: PROFILE,
    hands: pair(BAR, SHOULDER), elbows: both([1, 0, 0]),
    feet: pair(foot, HIP), knees: both([1, 0, 0]), toes: both(tilt(160 - legs)),
  };
};

/* Squat cosaque : de -1 (tout d'un côté) à 1 (tout de l'autre). La hauteur du
   bassin découle de la jambe qui reste tendue. */
const cossack = (side) => {
  const depth = Math.abs(side), ankle = 5;
  const across = 36 + 18 * depth, behind = 10 * depth;
  const y = ankle + Math.sqrt(LEG * LEG - across * across - behind * behind);
  const pelvis = [18 * side, y, -behind], back = unit([0.1 * side, 1, 0.45 * depth]);
  const neck = add(pelvis, back, L.torso);
  const toe = (out, stretched) => mix([out * 0.5, 0, 0.85], [out * 0.25, 1, 0.1], Math.max(0, stretched));
  return {
    pelvis, back, headUp: [0, 1, 0.1], look: [0, 0, 1], shoulders: [1, 0, 0], hips: [1, 0, 0],
    hands: [add(neck, [3, -5, 32]), add(neck, [-3, -5, 32])], elbows: [[1, -1, 0], [-1, -1, 0]],
    feet: [[42, ankle, 0], [-42, ankle, 0]], knees: [[0.8, 0.3, 0.8], [-0.8, 0.3, 0.8]],
    toes: [toe(1, -side), toe(-1, side)],
  };
};

/* Livre ouvert, couché sur le côté : 0 = bras joints devant, 1 = bras ouvert derrière */
const openBook = (open) => {
  const pelvis = [16, 13, 0], back = unit([-1, 0.06, 0]);
  const neck = add(pelvis, back, L.torso);
  const chest = rad(60 * open), arm = rad(-24 + 224 * open);
  const up = [0, Math.cos(chest), -Math.sin(chest)];
  const top = add(neck, up, SHOULDER), low = add(neck, up, -SHOULDER);
  const stacked = (y) => [pelvis[0] + L.shin, y, L.thigh];
  return {
    pelvis, back, look: [0, Math.sin(chest * 1.2), Math.cos(chest * 1.2)],
    shoulders: up, hips: [0, 1, 0],
    hands: [add(top, [0, Math.sin(arm), Math.cos(arm)], ARM), [low[0], 4, low[2] + 38]], elbows: both([1, 0, 0]),
    feet: [stacked(15), stacked(5)], knees: both([-1, 0, 1]), toes: both([0.3, 0, 1]),
  };
};

/* `view` : d'où regarde la caméra. `trace` : extrémités dont le trajet est fléché. */
export const GESTES = {
  rdl: {
    title: "Soulevé de terre roumain",
    names: ["romanian deadlift", "rdl", "souleve de terre roumain"],
    build: rdl, view: [0.45, 0.2, 1], trace: ["pelvis", "hand0"], prop: "dumbbells",
    steps: [
      { at: [[0, 62.4], 2, 2, 9], move: 1300, hold: 700, text: "Debout, haltères contre les cuisses, genoux à peine fléchis." },
      { at: [[-17, 59], 84, 70, -16], move: 2000, hold: 700, text: "Recule les fesses, dos plat. Les haltères glissent le long des jambes." },
    ],
    tip: "Le mouvement vient des hanches : les genoux ne plient presque pas.",
  },
  deadBug: {
    title: "Dead bug",
    names: ["dead bug", "deadbug"],
    build: deadBug, view: [0.35, 0.55, 1], trace: ["hand0", "hand1", "foot0", "foot1"],
    steps: [
      { at: [0, 0], move: 1300, hold: 500, text: "Sur le dos, bras vers le plafond, genoux au-dessus des hanches." },
      { at: [1, 0], move: 1600, hold: 600, text: "Allonge un bras derrière la tête et la jambe opposée." },
      { at: [0, 0], move: 1300, hold: 500, text: "Reviens au centre sans creuser le dos." },
      { at: [0, 1], move: 1600, hold: 600, text: "Même chose avec l'autre bras et l'autre jambe." },
    ],
    tip: "Le bas du dos reste collé au sol pendant tout le mouvement.",
  },
  kipSwing: {
    title: "Kip swing (balancier)",
    names: ["kip swing", "kip swings", "balancier"],
    build: kip, view: [0.5, 0.05, 1], trace: ["foot0"], prop: "bar",
    steps: [
      { at: [11, 10, -30, 6], move: 900, hold: 150, text: "Position arquée : poitrine en avant, pieds derrière." },
      { at: [-13, -12, 28, -6], move: 900, hold: 150, text: "Position creuse : pieds devant, abdos serrés, épaules derrière la barre." },
    ],
    tip: "Bras tendus : l'élan part des épaules, pas des jambes.",
  },
  cossackSquat: {
    title: "Squat cosaque",
    names: ["squat cosaque", "cossack squat"],
    build: cossack, view: [0.35, 0.25, 1], trace: ["pelvis"],
    steps: [
      { at: [0], move: 1400, hold: 300, text: "Debout, pieds très écartés." },
      { at: [1], move: 1700, hold: 700, text: "Descends sur une jambe. L'autre reste tendue, pointe du pied relevée." },
      { at: [0], move: 1400, hold: 300, text: "Remonte en poussant dans le talon." },
      { at: [-1], move: 1700, hold: 700, text: "Puis descends de l'autre côté." },
    ],
    tip: "Le talon de la jambe pliée reste au sol.",
  },
  openBook: {
    title: "Livre ouvert",
    names: ["livre ouvert", "open book"],
    build: openBook, view: [0.1, 1.5, 1], trace: ["hand0"],
    steps: [
      { at: [0], move: 2200, hold: 600, text: "Couché sur le côté, genoux pliés l'un sur l'autre, bras tendus devant." },
      { at: [1], move: 2400, hold: 1200, text: "Ouvre le bras du dessus vers l'arrière. La poitrine et le regard suivent." },
    ],
    tip: "Les genoux restent collés : c'est le haut du dos qui tourne.",
  },
};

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
