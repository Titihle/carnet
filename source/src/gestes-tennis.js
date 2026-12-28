/* Force, sauts, lancers et déplacements : positions, puis catalogue. */
import { HIP, L, LEG, PROFILE, SHOULDER, add, both, pair, rad, sub, tilt, unit } from "./squelette.js";
import { box, dumbbell, rod } from "./gestes-maison.js";

const UP = [0, 1, 0], DOWN = [0, -1, 0], FRONT = [0, 0, 1], RIGHT = [1, 0, 0];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mirrorZ = ([x, y, z]) => [[x, y, z], [x, y, -z]];
const mirrorX = ([x, y, z]) => [[x, y, z], [-x, y, z]];
const clamp = (v) => Math.min(1, Math.max(0, v));
const ball = (at) => ({ kind: "ball", at });
/* Buste face au spectateur, tourné de `deg` vers la droite de l'écran */
export const turned = (deg) => ({ look: [Math.sin(rad(deg)), 0, Math.cos(rad(deg))], shoulders: [Math.cos(rad(deg)), 0, -Math.sin(rad(deg))] });
const wall = (x) => box([x, 60, 0], [4, 120, 80], "wall");

/* ---------- Force ---------- */
/* Fentes marchées : `s` de 0 (debout) à 4 (deux pas plus loin) */
const STRIDE = 55;
const walkingLunge = (s) => {
  const front = STRIDE * (clamp(s) + clamp(s - 3)), back = STRIDE * (clamp(s - 1) + clamp(s - 2));
  const k = Math.max(0, 1 - Math.abs(s - 1), 1 - Math.abs(s - 3));
  const pelvis = [(front + back) / 2, 62.2 - 26 * k, 0], neck = add(pelvis, tilt(5 * k), L.torso);
  const foot = (own, other, z) => {
    const behind = clamp((other - own) / STRIDE);
    return [[own - 4 * behind, 5 + 7 * behind, z], [1 - 0.6 * behind, -0.1 - 0.9 * behind, 0]];
  };
  const [f0, t0] = foot(front, back, HIP), [f1, t1] = foot(back, front, -HIP), hands = pair([neck[0], neck[1] - 38], 17);
  return {
    pelvis, back: tilt(5 * k), look: RIGHT, shoulders: PROFILE, hips: PROFILE,
    hands, elbows: both([-1, 0, 0]), feet: [f0, f1], knees: both([1, -0.3, 0]), toes: [t0, t1], gear: hands.map((h) => dumbbell(h, RIGHT)),
  };
};
/* Montée de côté sur une marche, face au spectateur, de 0 à 1 */
const STEP = 26;
const lateralStepUp = (k) => {
  const pelvis = [24 * k, 62 + STEP * k, -5 * Math.sin(Math.PI * k)], back = unit([0, 1, 0.35 * Math.sin(Math.PI * clamp(k + 0.12))]);
  const neck = add(pelvis, back, L.torso), hands = [[neck[0] + 18, neck[1] - 37.5, neck[2]], [neck[0] - 18, neck[1] - 37.5, neck[2]]];
  return {
    pelvis, back, look: FRONT, shoulders: RIGHT, hips: RIGHT, hands, elbows: both([0, 0, -1]),
    feet: [[31, STEP + 5, 0], [-7 + 24 * k, 5 + STEP * k, 0]], knees: both([0.1, 0, 1]), toes: both([0, -0.1, 1]),
    gear: [box([32, STEP / 2, 2], [42, STEP, 34], "wood"), ...hands.map((h) => dumbbell(h, FRONT))],
  };
};
/* Tractions, de profil : hauteur des épaules sous la barre, écart des mains */
const BAR = 150;
export const pull = (half, elbow) => (drop, behind, lean) => {
  const neck = [-behind, BAR - drop, 0], back = tilt(lean), pelvis = add(neck, back, -L.torso);
  return {
    pelvis, back, headUp: tilt(-4), look: [1, 0.25, 0], shoulders: PROFILE, hips: PROFILE,
    hands: mirrorZ([0, BAR, half]), elbows: mirrorZ(elbow), feet: pair(add(pelvis, [-15, -52, 0]), HIP), knees: both(RIGHT),
    toes: both([-0.3, -1, 0]), gear: [rod([0, BAR, -42], [0, BAR, 42], 1.6, "metal")],
  };
};
/* Planche latérale, le bras libre passe sous le buste : 0 = vers le plafond, 1 = dessous */
const sidePlankReach = (k) => {
  const pelvis = [5.2, 25.7, 0], roll = rad(62 * k), back = unit([-35, 10, 0]), up = [back[1], -back[0], 0];
  const across = unit(add(up.map((v) => v * Math.cos(roll)), FRONT, Math.sin(roll)));
  const neck = add(pelvis, back, L.torso), top = add(neck, across, SHOULDER);
  const foot = (half, y) => {
    const hip = add(pelvis, up, half);
    return [hip[0] + Math.sqrt(LEG ** 2 - (hip[1] - y) ** 2), y, 0];
  };
  const dir = unit(mix([0, 1, 0.05], [0.1, -0.75, -0.75], k)), out = unit(add(dir, [0, 0, 1], Math.sin(Math.PI * k) * 0.8));
  return {
    pelvis, back, look: [0, -Math.sin(roll), Math.cos(roll)], shoulders: across, hips: up,
    hands: [add(top, out, 34 + 4 * (1 - k)), [neck[0] - 1, 4, 19]], elbows: [[-1, 0, 0.3], DOWN],
    feet: [foot(HIP, 13), foot(-HIP, 5)], knees: both(FRONT), toes: both([0.2, 0, 1]),
  };
};
/* Barre calée au sol à un bout, poussée en diagonale d'une main */
const landminePress = (hand, lean) => {
  const pelvis = [0, 61.5, 0], pivot = [118, 3, 8], end = add(hand, unit(sub(hand, pivot)), 7);
  return {
    pelvis, back: tilt(lean), look: RIGHT, shoulders: PROFILE, hips: PROFILE,
    hands: [hand, [-3, 66, -19]], elbows: [[-0.2, -1, 0.2], [-1, 0, -0.5]],
    feet: [[-12, 5.5, 9], [12, 5, -9]], knees: both(RIGHT), toes: both([1, -0.1, 0]),
    gear: [rod(pivot, end, 1.4, "metal"), { kind: "disc", at: add(hand, unit(sub(hand, pivot)), -10), axis: sub(hand, pivot) }],
  };
};
/* Buste penché, élastique sous les pieds : direction des bras (avant, côté, haut) et pli des coudes */
const ytw = (reach3, bend) => {
  const pelvis = [-16, 58, 0], back = tilt(76), neck = add(pelvis, back, L.torso);
  const hands = mirrorZ(add([neck[0], neck[1], SHOULDER], unit(reach3), 38.3 - 12 * bend));
  return {
    pelvis, back, headUp: tilt(70), look: tilt(150), shoulders: PROFILE, hips: PROFILE,
    hands, elbows: mirrorZ([-1, 0.2, 0.4]), feet: pair([0, 5], 10), knees: both(RIGHT), toes: both([1, -0.1, 0]),
    gear: hands.map((h, i) => rod([4, 2, i ? -10 : 10], h, 0.8, "band")),
  };
};
/* Barre hexagonale : bassin, buste */
const trapBar = (hip, torso) => {
  const pelvis = [...hip, 0], neck = add(pelvis, tilt(torso), L.torso), hand = [neck[0] * 0.55 + 1, neck[1] - Math.sqrt(38.7 ** 2 - (neck[0] * 0.45 - 1) ** 2), 19];
  const [x, y] = hand;
  return {
    pelvis, back: tilt(torso), headUp: tilt(torso * 0.6), look: RIGHT, shoulders: PROFILE, hips: PROFILE,
    hands: mirrorZ(hand), elbows: both([-1, 0, 0]), feet: pair([0, 5], 8), knees: both(RIGHT), toes: both([1, -0.1, 0]),
    gear: [
      ...[1, -1].flatMap((k) => [
        rod([x - 17, y, 19 * k], [x + 17, y, 19 * k], 1.3, "metal"),
        rod([x - 17, y, 19 * k], [x, y, 34 * k], 1.3, "metal"), rod([x + 17, y, 19 * k], [x, y, 34 * k], 1.3, "metal"),
        rod([x, y, 34 * k], [x, y, 52 * k], 1.3, "metal"), { kind: "disc", at: [x, y, 44 * k], axis: FRONT },
      ]),
      rod([x - 17, y, 19], [x - 17, y, -19], 1.3, "metal"), rod([x + 17, y, 19], [x + 17, y, -19], 1.3, "metal"),
    ],
  };
};
/* Mollets debout : hauteur des talons */
const calfRaise = (lift) => {
  const x = L.foot - Math.sqrt(L.foot ** 2 - lift ** 2), pelvis = [x, 62.6 + lift, 0], hands = pair([x, 61.5 + lift], 17);
  return {
    pelvis, back: UP, look: RIGHT, shoulders: PROFILE, hips: PROFILE, hands, elbows: both([-1, 0, 0]),
    feet: pair([x, 5 + lift], 7), knees: both(RIGHT), toes: both([L.foot - x, -0.6 - lift, 0]), gear: hands.map((h) => dumbbell(h, RIGHT)),
  };
};
/* Rotation du haut d'un côté vers le bas de l'autre, bras tendus */
export const woodChop = (hand, turn, height) => {
  const t = turned(turn), pelvis = [turn * 0.05, height, -2], hands = [add(hand, t.shoulders, 2.5), add(hand, t.shoulders, -2.5)];
  return {
    pelvis, back: unit([turn * 0.0015, 1, 0.16]), ...t, hips: turned(turn * 0.6).shoulders, hands, elbows: both(DOWN),
    feet: mirrorX([18, 5, 0]), knees: mirrorX([0.3, 0, 1]), toes: mirrorX([0.3, -0.1, 1]),
    gear: [rod([-62, 0, 6], [-62, 135, 6], 2, "metal"), rod([-62, 130, 6], hand, 0.9, "band")],
  };
};

/* ---------- Lancers ---------- */
/* Face au spectateur, mur à droite. `fly` : trajet de la balle vers le mur */
const rotationalThrow = (turn, out, fly) => {
  const t = turned(turn), pelvis = [turn * 0.07, 57, 0], neck = add(pelvis, UP, L.torso);
  const hold = add(add(neck, t.look, out), UP, -18), hands = [add(hold, t.shoulders, 7), add(hold, t.shoulders, -7)];
  const pivot = clamp((turn - 10) / 60);
  return {
    pelvis, back: UP, ...t, hips: turned(turn * 0.7).shoulders, hands, elbows: [add(t.shoulders, DOWN), add(t.shoulders.map((v) => -v), DOWN)],
    feet: [[21, 5, 0], [-21, 5 + 5 * pivot, 0]], knees: both([turn * 0.012, 0, 1]),
    toes: [[0.4, -0.1, 1], [-0.2 + 1.4 * pivot, -0.1 - 0.7 * pivot, 1 - 0.5 * pivot]],
    gear: [wall(98), ball(mix(add(hold, t.look, 2), [87, 84, 0], fly))],
  };
};
/* De profil, vers un mur : bassin, buste, mains, trajet de la balle */
const throwForward = (hip, torso, hold, elbows, fly, target) => {
  const pelvis = [...hip, 0];
  return {
    pelvis, back: tilt(torso), headUp: tilt(torso * 0.5), look: RIGHT, shoulders: PROFILE, hips: PROFILE,
    hands: pair(hold, 7), elbows: mirrorZ([...elbows, 0.5]), feet: [[-14, 5, HIP], [14, 5, -HIP]], knees: both(RIGHT),
    toes: both([1, -0.1, 0]), gear: [wall(108), ball(mix([...hold, 0], [97, target, 0], fly))],
  };
};
const overheadThrow = (hip, torso, hold, fly) => throwForward(hip, torso, hold, [1, 0.6], fly, 86);
const chestThrow = (hip, torso, hold, fly) => throwForward(hip, torso, hold, [-0.4, -1], fly, 92);

/* ---------- Sauts et déplacements ---------- */
/* De profil : place, hauteur du bassin au-dessus des chevilles, buste, bras, hauteur des pieds, pointes */
export const jump = (gear) => (x, stand, torso, arms, air, point) => {
  const pelvis = [x - (57.5 - stand) * 0.5, 5 + air + stand, 0], neck = add(pelvis, tilt(torso), L.torso);
  return {
    pelvis, back: tilt(torso), headUp: tilt(torso * 0.5), look: RIGHT, shoulders: PROFILE, hips: PROFILE,
    hands: pair(add(neck, tilt(arms), 35), 14), elbows: both(tilt(arms + 90)),
    feet: pair([x, 5 + air], 9), knees: both(RIGHT), toes: both([1, -0.1 - point, 0]), ...(gear && { gear }),
  };
};
const BOX = 32;
/* Bond de patineur : -1 (jambe gauche de l'écran) à 1. L'autre jambe passe derrière */
const skater = (side) => {
  const air = 1 - side * side, x = 38 * side, pelvis = [x - 3 * side, 45 + 23 * air, -6], back = unit([-0.12 * side, 1, 0.5 - 0.25 * air]);
  const neck = add(pelvis, back, L.torso);
  const foot = (own) => { // 1 : pied d'appui, 0 : pied derrière
    const s = own === 0 ? 1 : -1, k = clamp((side * s + 1) / 2); // k : 1 quand ce pied porte
    return mix([x - 23 * side * (1 - air) + s * 16 * air, 17 + 6 * air, -26 + 16 * air], [x + s * 10 * air, 5 + 14 * air, 0], k);
  };
  return {
    pelvis, back, look: FRONT, shoulders: unit([1, 0, -0.35 * side]), hips: RIGHT,
    hands: [add(neck, [14 - 22 * Math.max(0, side), -22, 14 + 6 * side]), add(neck, [-14 + 22 * Math.max(0, -side), -22, 14 - 6 * side])],
    elbows: [[1, -0.3, -0.6], [-1, -0.3, -0.6]], feet: [foot(0), foot(1)], knees: both(FRONT),
    toes: [0, 1].map((i) => { const k = clamp((side * (i ? -1 : 1) + 1) / 2); return [0, -0.1 - 0.8 * (1 - k), 1]; }),
  };
};
/* Fente sautée : -1 (une jambe devant) à 1 (l'autre), les pieds se croisent en l'air */
const jumpLunge = (side) => {
  const air = 1 - side * side, pelvis = [0, 37 + 38 * air, 0], neck = add(pelvis, tilt(5), L.torso);
  const foot = (s, z) => {
    const back = clamp(-side * s);
    return [[(side * s > 0 ? 28 : 31) * side * s, 5 + 7 * back + 16 * air, z], [1 - 0.6 * back, -0.1 - 0.9 * back - 0.5 * air, 0]];
  };
  const [f0, t0] = foot(1, HIP), [f1, t1] = foot(-1, -HIP);
  const hand = (s, z) => [neck[0] + 6 - 16 * side * s, neck[1] - 26 + 5 * air, z];
  return {
    pelvis, back: tilt(5), look: RIGHT, shoulders: PROFILE, hips: PROFILE,
    hands: [hand(1, 15), hand(-1, -15)], elbows: both([-1, -0.4, 0]), feet: [f0, f1], knees: both([1, 0, 0]), toes: [t0, t1],
  };
};
/* Course sur place : phase de 0 à 2, un pas par unité */
export const sprint = (phase) => {
  const pelvis = [0, 62 + 2 * Math.sin(phase * 2 * Math.PI), 0], back = tilt(16), neck = add(pelvis, back, L.torso);
  const leg = (p, z) => {
    const a = p * Math.PI, thigh = 22 + 48 * Math.cos(a), bend = 62 + 62 * Math.sin(a - 0.5); // le genou plie quand la jambe revient
    const shin = thigh - Math.max(8, Math.min(118, bend));
    const knee = add([pelvis[0], pelvis[1], z], tilt(180 - thigh), L.thigh), foot = add(knee, tilt(180 - shin), L.shin);
    return { foot, pole: sub(knee, mix([pelvis[0], pelvis[1], z], foot, 0.5)), toe: tilt(180 - shin - 85) };
  };
  const legs = [leg(phase, HIP), leg(phase + 1, -HIP)];
  const hand = (p, z) => { const s = Math.cos(p * Math.PI); return add([neck[0], neck[1], z], [10 - 19 * s, -23 - 5 * s + Math.max(0, -s) * 8, 0]); };
  return {
    pelvis, back, headUp: tilt(8), look: RIGHT, shoulders: PROFILE, hips: PROFILE,
    hands: [hand(phase, 13), hand(phase + 1, -13)], elbows: both([-1, -0.6, 0]),
    feet: legs.map((l) => l.foot), knees: legs.map((l) => l.pole), toes: legs.map((l) => l.toe),
  };
};
/* Appuis face au spectateur : place, écart de chaque pied, hauteur du bassin et des pieds */
const footwork = (x, left, right, stand, air) => {
  const pelvis = [x, 5 + stand + air, -5], back = unit([0, 1, 0.35]), neck = add(pelvis, back, L.torso);
  return {
    pelvis, back, headUp: [0, 1, 0.15], look: FRONT, shoulders: RIGHT, hips: RIGHT,
    hands: mirrorX([7, 0, 0]).map((h) => add(neck, [h[0], -20, 20])), elbows: mirrorX([1, -0.6, -0.2]),
    feet: [[x + right, 5 + air, 0], [x - left, 5 + air, 0]], knees: mirrorX([0.3, 0, 1]), toes: mirrorX([0.3, -0.1 - air * 0.06, 1]),
  };
};

export const TENNIS = {
  walkingLunge: {
    title: "Fentes marchées",
    names: ["fentes marchees", "walking lunges", "walking lunge"],
    build: walkingLunge, view: [0.35, 0.2, 1], trace: ["pelvis"],
    steps: [
      { from: [0], at: [1], move: 1500, hold: 500, text: "Fais un grand pas et descends, genou arrière proche du sol." },
      { at: [2], move: 1300, hold: 200, text: "Pousse dans le talon avant et ramène l'autre pied." },
      { at: [3], move: 1500, hold: 500, text: "Enchaîne avec l'autre jambe devant." },
      { at: [4], move: 1300, hold: 500, text: "Remonte, et continue d'avancer." },
    ],
    tip: "Le buste reste droit et le genou avant au-dessus du pied.",
  },
  lateralStepUp: {
    title: "Montée latérale sur box",
    names: ["montee sur box laterale", "lateral step up"],
    build: lateralStepUp, view: [0.3, 0.2, 1], trace: ["pelvis"],
    steps: [
      { at: [0], move: 3000, hold: 400, text: "De côté, un pied entier sur la box. Descends lentement, en 3 secondes." },
      { at: [1], move: 1400, hold: 500, text: "Monte en poussant seulement sur la jambe du dessus." },
    ],
    tip: "Le genou ne rentre pas vers l'intérieur.",
  },
  pullUp: {
    title: "Traction, paumes vers l'avant",
    names: ["tractions strictes", "pull ups", "pull up", "strict pull ups"],
    build: pull(19, [-0.1, -1, 0.7]), view: [0.75, 0.05, 1], trace: ["neck"],
    steps: [
      { at: [38, 2, 0], move: 2000, hold: 400, text: "Suspendu bras tendus, paumes vers l'avant, mains largeur d'épaules." },
      { at: [11, 12, -10], move: 1400, hold: 400, text: "Tire les coudes vers le bas jusqu'à passer le menton au-dessus de la barre." },
    ],
    tip: "Sans élan, et redescends jusqu'aux bras tendus.",
  },
  chinUp: {
    title: "Traction, paumes vers toi",
    names: ["tractions supination", "chin ups", "chin up"],
    build: pull(12, [1, -1, 0]), view: [0.75, 0.05, 1], trace: ["neck"],
    steps: [
      { at: [38.5, 2, 0], move: 3000, hold: 400, text: "Suspendu bras tendus, paumes vers toi. Redescends en 3 secondes." },
      { at: [11, 12, -10], move: 1000, hold: 400, text: "Monte jusqu'à passer le menton au-dessus de la barre, coudes devant toi." },
    ],
    tip: "Les épaules restent basses, loin des oreilles.",
  },
  sidePlankReach: {
    title: "Planche latérale, bras passé dessous",
    names: ["side plank avec rotation", "gainage lateral avec passage de bras", "side plank reach through"],
    build: sidePlankReach, view: [0.15, 0.35, 1], trace: ["hand0"],
    steps: [
      { at: [0], move: 1700, hold: 500, text: "Planche latérale sur l'avant-bras, bras libre vers le plafond." },
      { at: [1], move: 1700, hold: 500, text: "Passe le bras sous le buste, la poitrine tourne vers le sol." },
    ],
    tip: "Le bassin reste haut pendant toute la rotation.",
  },
  landminePress: {
    title: "Développé landmine",
    names: ["developpe landmine", "landmine press"],
    build: landminePress, view: [-0.15, 0.2, 1], trace: ["hand0"],
    steps: [
      { at: [[12, 95, 11], 6], move: 1800, hold: 400, text: "Bout de la barre à l'épaule, coude près du corps." },
      { at: [[41, 114.5, 10], 12], move: 1300, hold: 500, text: "Pousse en diagonale vers le haut et l'avant." },
    ],
    tip: "Abdos serrés : le dos ne se cambre pas.",
  },
  ytw: {
    title: "Série Y-T-W",
    names: ["serie y t w", "serie y t w a l elastique", "y t w"],
    build: ytw, view: [0.9, 0.6, 0.8], trace: ["hand0", "hand1"],
    steps: [
      { at: [[0, -1, 0.1], 0], move: 1300, hold: 300, text: "Buste penché, bras pendants, élastique sous les pieds." },
      { at: [[0.8, 0.12, 0.55], 0], move: 1300, hold: 800, text: "Y : bras tendus en diagonale vers l'avant." },
      { at: [[0, 0.03, 1], 0], move: 1300, hold: 800, text: "T : bras ouverts sur les côtés." },
      { at: [[0.35, 0.2, 1], 1], move: 1300, hold: 800, text: "W : coudes pliés, tirés vers les hanches." },
    ],
    tip: "Charge très légère : serre les omoplates sans hausser les épaules.",
  },
  trapBarDeadlift: {
    title: "Soulevé de terre à la barre hexagonale",
    names: ["trap bar deadlift"],
    build: trapBar, view: [0.8, 0.3, 1], trace: ["pelvis"],
    steps: [
      { at: [[-18, 38], 42], move: 1900, hold: 400, text: "Au centre de la barre, hanches basses, dos plat, bras tendus." },
      { at: [[0, 62.2], 0], move: 1500, hold: 700, text: "Pousse le sol avec les pieds jusqu'à être debout, fessiers serrés." },
    ],
    tip: "Le dos garde sa forme : ce sont les jambes et les hanches qui montent la barre.",
  },
  calfRaise: {
    title: "Mollets debout",
    names: ["mollets debout", "calf raises", "calf raise", "standing calf raise"],
    build: calfRaise, view: [0.5, 0.12, 1], trace: ["foot0", "pelvis"], small: 5,
    steps: [
      { at: [0], move: 1900, hold: 300, text: "Debout, pieds largeur de hanches, un haltère dans chaque main." },
      { at: [7], move: 1000, hold: 2000, text: "Monte sur la pointe des pieds. Tiens 2 secondes." },
    ],
    tip: "Redescends lentement, genoux tendus.",
  },
  woodChop: {
    title: "Wood chop (rotation en diagonale)",
    names: ["cable band chop", "wood chop", "wood chop a la poulie ou a l elastique"],
    build: woodChop, view: [0.25, 0.2, 1], trace: ["hand0"],
    steps: [
      { at: [[-24, 113, 18], -42, 60], move: 1900, hold: 400, text: "Poulie ou élastique en haut, d'un côté. Bras tendus, buste tourné vers l'attache." },
      { at: [[27, 65, 24], 45, 53], move: 1100, hold: 500, text: "Tire en diagonale jusqu'à la hanche opposée, les hanches pivotent." },
    ],
    tip: "La rotation vient du tronc et des hanches, pas des bras.",
  },
  rotationalThrow: {
    title: "Lancer rotationnel de médecine-ball",
    names: ["mb rotational throws", "lancer de medecine ball rotationnel", "rotational med ball throw", "lancer rotationnel", "lancers rotationnels"],
    build: rotationalThrow, view: [0.1, 0.25, 1], trace: ["hand1"],
    steps: [
      { at: [-48, 24, 0], move: 1500, hold: 300, text: "De profil au mur, tourne le buste et charge la jambe arrière." },
      { at: [70, 33, 0], move: 450, hold: 50, text: "Pivote sur le pied arrière et lance vers le mur." },
      { at: [70, 33, 1], move: 300, hold: 500, text: "La balle part. Laisse les bras finir le geste." },
      { at: [40, 24, 0], move: 700, hold: 200, text: "Récupère la balle au rebond, puis recommence." },
    ],
    tip: "La force part du pied arrière et des hanches, les bras suivent.",
  },
  overheadThrow: {
    title: "Lancer de médecine-ball au-dessus de la tête",
    names: ["lancer medecine ball au dessus de la tete", "overhead med ball throw"],
    build: overheadThrow, view: [0.15, 0.2, 1], trace: ["hand0"],
    steps: [
      { at: [[-4, 60], -5, [-17, 113], 0], move: 1300, hold: 300, text: "Un pied devant, balle derrière la tête, nuque neutre." },
      { at: [[4, 59.5], 18, [44, 114], 0], move: 400, hold: 50, text: "Serre les abdos et lance vers l'avant." },
      { at: [[4, 59.5], 20, [46, 105], 1], move: 300, hold: 500, text: "La balle part vers le mur, le buste suit." },
      { at: [[0, 60], 4, [22, 104], 0], move: 800, hold: 200, text: "Récupère-la au rebond, puis recommence." },
    ],
    tip: "Pas d'extension du cou ni du bas du dos vers l'arrière.",
  },
  chestThrow: {
    title: "Lancer poitrine contre un mur",
    names: ["mb chest pass", "lancer poitrine", "chest pass"],
    build: chestThrow, view: [0.15, 0.2, 1], trace: ["hand0"],
    steps: [
      { at: [[-3, 59], 2, [13, 86], 0], move: 1000, hold: 300, text: "Face au mur, balle contre la poitrine, genoux souples." },
      { at: [[3, 59.5], 10, [46, 94], 0], move: 350, hold: 50, text: "Tends les bras d'un coup, droit devant." },
      { at: [[3, 59.5], 10, [46, 92], 1], move: 300, hold: 300, text: "La balle part vers le mur." },
      { at: [[0, 59.5], 5, [30, 90], 0], move: 600, hold: 150, text: "Récupère-la au rebond, puis enchaîne." },
    ],
    tip: "Le plus vite possible : arrête dès que la vitesse baisse.",
  },
  boxJump: {
    title: "Saut sur box",
    names: ["saut sur box", "box jump", "box jumps"],
    build: jump([box([52, BOX / 2, 0], [40, BOX, 50], "wood")]), view: [0.3, 0.2, 1], trace: ["pelvis"],
    steps: [
      { from: [0, 57, 2, 172, 0, 0], at: [0, 38, 42, 232, 0, 0], move: 900, hold: 200, text: "Recule les hanches, bras derrière." },
      { at: [24, 47, 14, 65, 40, 0.5], move: 380, hold: 1, text: "Saute en lançant les bras vers l'avant." },
      { at: [50, 34, 40, 105, BOX, 0], move: 380, hold: 500, text: "Atterris sur tout le pied, sans bruit, genoux pliés." },
      { at: [50, 57, 2, 172, BOX, 0], move: 900, hold: 800, text: "Redresse-toi. Redescends en marchant, jamais en sautant." },
    ],
    tip: "Les genoux ne rentrent pas vers l'intérieur à la réception.",
  },
  verticalJump: {
    title: "Saut vertical",
    names: ["saut vertical", "sauts verticaux", "vertical jump"],
    build: jump(), view: [0.4, 0.15, 1], trace: ["pelvis"],
    steps: [
      { at: [0, 36, 42, 232, 0, 0], move: 700, hold: 150, text: "Descends vite, hanches en arrière, bras derrière." },
      { at: [0, 57.5, 2, 12, 32, 1.4], move: 400, hold: 60, text: "Saute le plus haut possible, bras vers le plafond." },
      { at: [0, 42, 32, 150, 0, 0], move: 400, hold: 300, text: "Atterris en douceur, genoux pliés." },
      { at: [0, 57, 2, 175, 0, 0], move: 700, hold: 400, text: "Redresse-toi et replace-toi." },
    ],
    tip: "Une réception silencieuse est une réception amortie.",
  },
  broadJump: {
    title: "Saut en longueur sans élan",
    names: ["broad jumps", "saut en longueur sans elan", "broad jump", "standing long jump"],
    build: jump(), view: [0.2, 0.2, 1], trace: ["pelvis"],
    steps: [
      { from: [0, 57, 2, 172, 0, 0], at: [0, 36, 45, 235, 0, 0], move: 900, hold: 200, text: "Pieds derrière la ligne, hanches en arrière, bras derrière." },
      { at: [50, 52, 18, 50, 26, 0.8], move: 400, hold: 1, text: "Saute vers l'avant en lançant les bras." },
      { at: [104, 32, 42, 110, 0, 0], move: 400, hold: 900, text: "Atterris sur les deux pieds, genoux pliés, et tiens." },
    ],
    tip: "Mesure de la ligne de départ au talon le plus en arrière.",
  },
  skaterJump: {
    title: "Bonds latéraux du patineur",
    names: ["bonds lateraux", "skater jumps", "skater jump", "lateral bounds"],
    build: skater, view: [0.15, 0.2, 1], trace: ["pelvis"],
    steps: [
      { at: [1], move: 800, hold: 1000, text: "Saute de côté et atterris sur un pied. Tiens 1 seconde." },
      { at: [-1], move: 800, hold: 1000, text: "Repars de l'autre côté." },
    ],
    tip: "Amortis avec la hanche et le genou, qui reste au-dessus du pied.",
  },
  jumpLunge: {
    title: "Fentes sautées alternées",
    names: ["jump lunges", "fentes sautees alternees", "fentes sautees", "jumping split lunge", "jumping lunges"],
    build: jumpLunge, view: [0.4, 0.2, 1], trace: ["pelvis"],
    steps: [
      { at: [1], move: 750, hold: 350, text: "En fente, saute et change de jambe en l'air." },
      { at: [-1], move: 750, hold: 350, text: "Atterris en souplesse dans la fente opposée, puis repars." },
    ],
    tip: "Le buste reste droit et le genou arrière ne tape pas le sol.",
  },
  sprint: {
    title: "Accélération",
    names: ["acceleration", "accelerations", "accelerations 10 15 m", "sprint", "sprints"],
    build: sprint, view: [0.3, 0.1, 1], trace: ["foot0"], linear: true,
    steps: [
      { from: [0], at: [1], move: 420, hold: 1, text: "Buste penché vers l'avant, pousse fort derrière toi." },
      { at: [2], move: 420, hold: 1, text: "Le genou monte devant, les bras balancent à l'opposé des jambes." },
    ],
    tip: "Montré sur place. Récupère complètement entre deux sprints.",
  },
  splitStep: {
    title: "Split step",
    names: ["split step"],
    build: footwork, view: [0.25, 0.2, 1], trace: ["pelvis"], small: 6,
    steps: [
      { at: [0, 12, 12, 54, 0], move: 500, hold: 300, text: "Debout, pieds largeur de hanches, prêt à partir." },
      { at: [0, 17, 17, 54, 9], move: 280, hold: 40, text: "Petit saut d'appel, juste avant la frappe adverse." },
      { at: [0, 26, 26, 43, 0], move: 280, hold: 900, text: "Atterris jambes écartées et fléchies, sur le milieu du pied, prêt à pousser." },
    ],
    tip: "Le saut est bas : c'est la réception qui te lance.",
  },
  shuffle: {
    title: "Pas chassés",
    names: ["pas chasses", "deplacements lateraux", "lateral shuffle"],
    build: footwork, view: [0.1, 0.2, 1], trace: ["pelvis"],
    steps: [
      { at: [-22, 8, 8, 47, 3], move: 380, hold: 1, text: "Pousse sur le pied extérieur : les pieds se rapprochent." },
      { at: [0, 24, 24, 45, 0], move: 380, hold: 60, text: "Écarte de nouveau, sans croiser les pieds." },
      { at: [22, 8, 8, 47, 3], move: 380, hold: 1, text: "Rapproche encore." },
      { at: [44, 24, 24, 45, 0], move: 380, hold: 250, text: "Freine sur le pied extérieur." },
      { at: [22, 8, 8, 47, 3], move: 380, hold: 1, text: "Reviens de la même façon." },
      { at: [0, 24, 24, 45, 0], move: 380, hold: 60, text: "Passe par le centre." },
      { at: [-22, 8, 8, 47, 3], move: 380, hold: 1, text: "Continue de l'autre côté." },
      { at: [-44, 24, 24, 45, 0], move: 380, hold: 250, text: "Freine, puis repars." },
    ],
    tip: "Reste bas : la tête garde la même hauteur.",
  },
};
