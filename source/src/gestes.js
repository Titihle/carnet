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

/* Squat barre sur le haut du dos : bassin, inclinaison du buste */
const backSquat = (hip, torso) => {
  const pelvis = [...hip, 0], neck = add(pelvis, tilt(torso), L.torso);
  const bar = add(add(neck, tilt(torso - 90), 9), tilt(torso), -2);
  return {
    pelvis, back: tilt(torso), headUp: tilt(torso * 0.5), look: [1, 0, 0], shoulders: PROFILE, hips: PROFILE,
    hands: pair(bar, 25), elbows: both([-0.3, -1, 0]),
    feet: pair([0, 5], 11), knees: [[1, 0, 0.35], [1, 0, -0.35]], toes: [[1, -0.1, 0.35], [1, -0.1, -0.35]],
  };
};

/* Fente arrière, une jambe puis l'autre, de 0 (debout) à 1 (genou près du sol) */
const reverseLunge = (first, second) => {
  const k = Math.max(first, second);
  const pelvis = [-27 * k, 62.4 - 26.4 * k, 0], neck = add(pelvis, tilt(6 * k), L.torso);
  const foot = (t, z) => [-57 * t, 5 + 7 * t + 8 * Math.sin(Math.PI * t), z];
  const toe = (t) => [1 - 0.6 * t, -0.1 - 0.9 * t, 0];
  return {
    pelvis, back: tilt(6 * k), look: [1, 0, 0], shoulders: PROFILE, hips: PROFILE,
    hands: pair([neck[0], neck[1] - ARM + 1], 17), elbows: both([-1, 0, 0]),
    feet: [foot(first, HIP), foot(second, -HIP)], knees: both([1, -0.3, 0]), toes: [toe(first), toe(second)],
  };
};

/* Pallof press, de face : 0 = mains contre la poitrine, 1 = bras tendus */
const pallof = (press) => {
  const pelvis = [0, 60, 0], neck = add(pelvis, [0, 1, 0], L.torso), hand = add(neck, [0, -11, 13 + 21 * press]);
  return {
    pelvis, back: [0, 1, 0], look: [0, 0, 1], shoulders: [1, 0, 0], hips: [1, 0, 0],
    hands: [add(hand, [3, 0, 0]), add(hand, [-3, 0, 0])], elbows: [[1, -1, 0], [-1, -1, 0]],
    feet: [[14, 5, 0], [-14, 5, 0]], knees: both([0, 0, 1]), toes: [[0.2, -0.1, 1], [-0.2, -0.1, 1]],
  };
};

/* Planche sur les coudes : hauteur du bassin, les épaules et les coudes ne bougent pas */
const plank = (height) => {
  const neck = [-14, 23.5, 0];
  const pelvis = [neck[0] + Math.sqrt(L.torso ** 2 - (neck[1] - height) ** 2), height, 0];
  const foot = [pelvis[0] + Math.sqrt(LEG ** 2 - (height - 12) ** 2), 12];
  return {
    pelvis, back: sub(neck, pelvis), look: [-0.3, -1, 0], shoulders: PROFILE, hips: PROFILE,
    hands: pair([neck[0] - L.forearm, 4], SHOULDER), elbows: both([1, -1, 0]),
    feet: pair(foot, HIP), knees: both([0, -1, 0]), toes: both([-0.2, -1, 0]),
  };
};

/* Planche latérale sur le coude, corps face au spectateur : hauteur du bassin */
const sidePlank = (height) => {
  const neck = [-30, 35.5, 0];
  const pelvis = [neck[0] + Math.sqrt(L.torso ** 2 - (neck[1] - height) ** 2), height, 0];
  const back = unit(sub(neck, pelvis)), up = [back[1], -back[0], 0];
  const foot = (half, y) => {
    const hip = add(pelvis, up, half);
    return [hip[0] + Math.sqrt(LEG ** 2 - (hip[1] - y) ** 2), y, 0];
  };
  const low = add(neck, up, -SHOULDER);
  return {
    pelvis, back, look: [0, 0, 1], shoulders: up, hips: up,
    hands: [add(add(pelvis, up, HIP + 7), back, 6), [low[0], 4, L.forearm]], elbows: [up, [0, -1, 0]],
    feet: [foot(HIP, 13), foot(-HIP, 5)], knees: both([0, 0, 1]), toes: both([0.2, 0, 1]),
  };
};

/* À quatre pattes, tête à gauche */
const QUAD = { pelvis: [16, 34, 0], neck: [-18.85, 43, 0] };
const quadruped = {
  pelvis: QUAD.pelvis, back: sub(QUAD.neck, QUAD.pelvis), shoulders: PROFILE, hips: PROFILE,
  hands: pair([QUAD.neck[0], 4.05], SHOULDER), elbows: both([1, 0, 0]),
  feet: pair([45, 5], HIP), knees: both([0, -1, 0]), toes: both([1, -0.2, 0]),
};

/* Bird dog : un bras et la jambe opposée, puis l'inverse, de 0 à 1 (allongés) */
const birdDog = (first, second) => {
  const hand = (k, z) => add([QUAD.neck[0], QUAD.neck[1], z], tilt(180 + 92 * k), ARM - 0.05);
  const foot = (k, z) => mix([45, 5, z], [16 + LEG - 0.2, 36, z], k);
  return {
    ...quadruped, look: [-0.4, -1, 0],
    hands: [hand(first, SHOULDER), hand(second, -SHOULDER)], feet: [foot(second, HIP), foot(first, -HIP)],
  };
};

/* Chat-vache : courbure du dos (positive = dos rond) et inclinaison de la tête */
const catCow = (arch, head) => ({
  ...quadruped, arch: [0, arch, 0], headUp: tilt(-90 + head), look: tilt(-180 + head),
});

/* Pont fessier : angle du buste, épaules et pieds fixes */
const bridge = (angle) => {
  const neck = [0, 9, 0], pelvis = add(neck, tilt(90 - angle), L.torso);
  return {
    pelvis, back: sub(neck, pelvis), headUp: [-1, 0, 0], look: [0, 1, 0], shoulders: PROFILE, hips: PROFILE,
    hands: pair([37.7, 4], 20), elbows: both([0, 1, 0]),
    feet: pair([60, 5], 8), knees: both([0, 1, 0]), toes: both([1, -0.1, 0]),
  };
};

/* Russian twist, assis buste incliné : de -1 (un côté) à 1 (l'autre) */
const russianTwist = (turn) => {
  const pelvis = [0, 9, 0], back = tilt(-38), front = tilt(52), side = [0, 0, 1];
  const facing = (deg) => add(front.map((v) => v * Math.cos(rad(deg))), side, Math.sin(rad(deg)));
  const neck = add(pelvis, back, L.torso), across = facing(45 * turn + 90);
  const hand = add(add(neck, back, -16), facing(68 * turn), 25);
  return {
    pelvis, back, headUp: tilt(-20), look: facing(45 * turn), shoulders: across, hips: PROFILE,
    hands: [add(hand, across, 3), add(hand, across, -3)], elbows: both([0, -1, 0]),
    feet: pair([42, 12], HIP), knees: both([0, 1, 0]), toes: both([1, 0.5, 0]),
  };
};

/* Allongé, tête à gauche : angles du buste, des jambes et des bras au-dessus du
   sol. `belly` : -1 sur le ventre, 1 sur le dos. */
const lying = (belly) => (torso, legs, arms, arch) => {
  const pelvis = [0, 11, 0], back = tilt(-90 + torso), neck = add(pelvis, back, L.torso);
  const foot = add(pelvis, tilt(90 - legs), LEG - 0.1);
  return {
    pelvis, back, arch: [0, arch, 0], look: tilt(torso + (belly > 0 ? 0 : 180)), shoulders: PROFILE, hips: PROFILE,
    hands: pair(add(neck, tilt(-90 + arms), ARM - 0.1), SHOULDER), elbows: both([0, belly, 0]),
    feet: pair(foot, HIP), knees: both([0, belly, 0]), toes: both(tilt(90 - legs - belly * 25)),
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
  backSquat: {
    title: "Back squat (barre sur le dos)",
    names: ["back squat"],
    build: backSquat, view: [1, 0.2, 0.9], trace: ["pelvis"], prop: "barbell",
    steps: [
      { at: [[0, 61.5], 4], move: 1300, hold: 500, text: "Debout, barre posée sur le haut du dos, pieds largeur d'épaules." },
      { at: [[-15, 33], 36], move: 1800, hold: 500, text: "Fesses en arrière et vers le bas, genoux dans l'axe des pieds." },
    ],
    tip: "Les talons restent au sol et le dos reste droit.",
  },
  reverseLunge: {
    title: "Fente arrière",
    names: ["reverse lunges", "reverse lunge", "fente arriere", "fentes arriere"],
    build: reverseLunge, view: [0.45, 0.2, 1], trace: ["foot0", "foot1"], prop: "sideDumbbells",
    steps: [
      { at: [0, 0], move: 1300, hold: 300, text: "Debout, un haltère dans chaque main." },
      { at: [1, 0], move: 1500, hold: 500, text: "Recule un pied et descends, genou arrière près du sol." },
      { at: [0, 0], move: 1300, hold: 300, text: "Pousse dans le talon avant pour revenir debout." },
      { at: [0, 1], move: 1500, hold: 500, text: "Même chose avec l'autre jambe." },
    ],
    tip: "Le buste reste droit et le genou avant au-dessus du pied.",
  },
  pallofPress: {
    title: "Pallof press",
    names: ["pallof press", "pallof press a l elastique"],
    build: pallof, view: [1, 0.75, 0.75], trace: ["hand0"], prop: "band",
    steps: [
      { at: [0], move: 1300, hold: 600, text: "De profil au point d'attache, mains contre la poitrine." },
      { at: [1], move: 1500, hold: 1000, text: "Tends les bras droit devant toi, puis tiens." },
    ],
    tip: "L'élastique cherche à te faire tourner : résiste, le buste ne bouge pas.",
  },
  plank: {
    title: "Planche sur les coudes",
    names: ["planche ventrale"],
    build: plank, view: [0.3, 0.3, 1], trace: ["pelvis"],
    steps: [
      { at: [10], move: 1200, hold: 500, text: "À plat ventre, coudes sous les épaules, orteils au sol." },
      { at: [19.1], move: 1300, hold: 2500, text: "Monte le bassin : tête, dos et jambes sur une seule ligne. Tiens." },
    ],
    tip: "Serre les abdos et les fessiers : le bassin ne tombe pas et ne monte pas.",
  },
  sidePlank: {
    title: "Planche latérale",
    names: ["planche laterale"],
    build: sidePlank, view: [0.15, 0.35, 1], trace: ["pelvis"],
    steps: [
      { at: [14], move: 1200, hold: 500, text: "Sur le côté, coude sous l'épaule, pieds l'un sur l'autre." },
      { at: [25.7], move: 1300, hold: 2500, text: "Monte le bassin jusqu'à aligner tête, hanches et pieds. Tiens." },
    ],
    tip: "Le bassin ne redescend pas et le buste ne bascule pas en avant.",
  },
  birdDog: {
    title: "Bird dog",
    names: ["bird dog"],
    build: birdDog, view: [0.3, 0.35, 1], trace: ["hand0", "hand1", "foot0", "foot1"],
    steps: [
      { at: [0, 0], move: 1300, hold: 400, text: "À quatre pattes, mains sous les épaules, genoux sous les hanches." },
      { at: [1, 0], move: 1600, hold: 900, text: "Tends un bras devant et la jambe opposée derrière." },
      { at: [0, 0], move: 1300, hold: 400, text: "Reviens à quatre pattes en gardant l'équilibre." },
      { at: [0, 1], move: 1600, hold: 900, text: "Même chose avec l'autre bras et l'autre jambe." },
    ],
    tip: "Le dos reste plat et les hanches ne tournent pas.",
  },
  catCow: {
    title: "Chat-vache",
    names: ["chat vache", "cat cow"],
    build: catCow, view: [0.2, 0.2, 1], trace: ["bend", "head"],
    steps: [
      { at: [7, -50], move: 2000, hold: 600, text: "Chat : arrondis le dos vers le plafond, menton vers la poitrine." },
      { at: [-5, 40], move: 2000, hold: 600, text: "Vache : creuse le dos, ouvre la poitrine, regarde devant." },
    ],
    tip: "Bouge lentement, bras tendus : c'est la colonne qui travaille.",
  },
  gluteBridge: {
    title: "Pont fessier",
    names: ["glute bridge", "pont fessier"],
    build: bridge, view: [0.3, 0.3, 1], trace: ["pelvis"],
    steps: [
      { at: [0], move: 1300, hold: 400, text: "Sur le dos, genoux pliés, pieds à plat, bras le long du corps." },
      { at: [22.6], move: 1300, hold: 900, text: "Pousse dans les talons et monte le bassin : épaules, hanches et genoux alignés." },
    ],
    tip: "Serre les fessiers en haut, sans cambrer le bas du dos.",
  },
  russianTwist: {
    title: "Russian twist",
    names: ["russian twist", "russian twists"],
    build: russianTwist, view: [1, 0.45, 0.6], trace: ["hand0"],
    steps: [
      { at: [1], move: 1500, hold: 300, text: "Assis, buste incliné en arrière. Tourne le buste d'un côté." },
      { at: [-1], move: 1500, hold: 300, text: "Puis de l'autre, sans arrondir le dos." },
    ],
    tip: "Ce sont les épaules qui tournent, pas seulement les bras.",
  },
  hollowHold: {
    title: "Hollow hold (corps creux)",
    names: ["hollow hold"],
    build: lying(1), view: [0.3, 0.3, 1], trace: ["hand0", "foot0"],
    steps: [
      { at: [0, 0, 0, 0], move: 1300, hold: 500, text: "Sur le dos, bras tendus derrière la tête, jambes tendues." },
      { at: [20, 16, 32, -2], move: 1400, hold: 2500, text: "Décolle les épaules et les jambes. Tiens." },
    ],
    tip: "Le bas du dos reste collé au sol. Sinon, monte un peu plus les jambes.",
  },
  hollowRocks: {
    title: "Hollow rocks (balancements)",
    names: ["hollow rocks", "hollow rock"],
    build: lying(1), view: [0.3, 0.3, 1], trace: ["hand0", "foot0"],
    steps: [
      { at: [8, 28, 20, -2], move: 800, hold: 100, text: "En position creuse, bascule vers les épaules : les pieds montent." },
      { at: [32, 4, 44, -2], move: 800, hold: 100, text: "Puis bascule vers les fesses : les épaules montent." },
    ],
    tip: "Le corps se balance d'un bloc, sa forme ne change pas.",
  },
  archHold: {
    title: "Arch hold (superman)",
    names: ["arch hold", "superman"],
    build: lying(-1), view: [0.3, 0.3, 1], trace: ["hand0", "foot0"],
    steps: [
      { at: [0, 0, 0, 0], move: 1300, hold: 500, text: "À plat ventre, bras tendus devant, jambes tendues." },
      { at: [18, 14, 24, -2], move: 1400, hold: 2500, text: "Décolle la poitrine, les bras et les jambes. Tiens." },
    ],
    tip: "Regarde le sol pour garder la nuque longue, et serre les fessiers.",
  },
  hangingLegRaise: {
    title: "Relevés de jambes suspendu",
    names: ["hanging leg raises", "hanging leg raise", "releves de jambes suspendu"],
    build: kip, view: [0.5, 0.05, 1], trace: ["foot0"], prop: "bar",
    steps: [
      { at: [0, 0, 2, 0], move: 1600, hold: 400, text: "Suspendu à la barre, bras et jambes tendus." },
      { at: [-7, -12, 88, -2], move: 1400, hold: 500, text: "Monte les jambes tendues jusqu'à l'horizontale, sans élan." },
    ],
    tip: "Redescends lentement pour ne pas te balancer.",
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
