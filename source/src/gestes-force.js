/* Force, puissance et gainage du programme Tennis : positions, puis catalogue. */
import { ARM, HIP, L, LEG, PROFILE, SHOULDER, add, both, pair, rad, sub, tilt, unit, via } from "./squelette.js";
import { walk } from "./gestes-echauffement.js";
import { bench, box, dumbbell, flatBench, hinged, kettlebell, onBench, pushup, rod, TOP } from "./gestes-maison.js";
import { plank, sidePlank } from "./gestes-renfo.js";
import { jump, pull, sprint, turned, woodChop } from "./gestes-tennis.js";

const UP = [0, 1, 0], DOWN = [0, -1, 0], FRONT = [0, 0, 1], RIGHT = [1, 0, 0];
const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i], t)) : a + (b - a) * t);
const mirrorX = ([x, y, z]) => [[x, y, z], [-x, y, z]];
const mirrorZ = ([x, y, z]) => [[x, y, z], [x, y, -z]];
const ball = (at) => ({ kind: "ball", at });
const disc = (at, axis) => ({ kind: "disc", at, axis });
const weights = (hands, axis = RIGHT) => hands.map((h) => dumbbell(h, axis));
/* Barre longue, vue de profil : milieu [x, y] et rayon des disques */
const barbell = ([x, y], radius = 14) => [rod([x, y, -62], [x, y, 62], 1.3, "metal"), ...[1, -1].map((k) => rod([x, y, 46 * k], [x, y, 51 * k], radius, "metal"))];
/* Pieds de profil, talons décollés de `lift`, pointes au sol */
const onToes = (lift, half = 9) => {
  const x = L.foot - Math.sqrt(L.foot ** 2 - lift ** 2);
  return { feet: pair([x, 5 + lift], half), toes: both([L.foot - x, -0.6 - lift, 0]) };
};
const sideways = (hip, torso, lift = 0, half = 9) => ({
  pelvis: [...hip, 0], back: tilt(torso), headUp: tilt(torso * 0.5), look: RIGHT, shoulders: PROFILE, hips: PROFILE,
  knees: both(RIGHT), ...onToes(lift, half),
});

/* ---------- Barre ---------- */
const barbellBench = (hand) => {
  const hands = mirrorZ(hand);
  return { ...onBench, hands, elbows: mirrorZ([0.8, -0.8, 0.8]), gear: [...flatBench, ...barbell(hand)] };
};
const barbellRow = (hand) => hinged([-14, 56], 48, mirrorZ(hand), mirrorZ([-1, 0.6, 0.35]), barbell(hand, 13));
/* Barre aux épaules puis au-dessus de la tête. `front` : coudes vers l'avant */
const barbellPress = (hip, torso, hand, lift) => ({
  ...sideways(hip, torso, lift), headUp: UP, hands: mirrorZ([...hand, 18]), elbows: mirrorZ([0.6, -1, 0.3]), gear: barbell(hand),
});
const frontSquat = (hip, torso) => {
  const neck = add([...hip, 0], tilt(torso), L.torso), bar = add(neck, tilt(torso + 78), 9.5);
  return {
    ...sideways(hip, torso, 0, 12), hands: mirrorZ([bar[0], bar[1], 16]), elbows: mirrorZ([1, -0.1, 0]), knees: mirrorZ([1, 0, 0.35]),
    toes: mirrorZ([1, -0.1, 0.35]), gear: barbell(bar),
  };
};
/* Épaulé : barre du sol aux épaules. `rack` : 0 = bras tendus, 1 = coudes passés devant */
const powerClean = (hip, torso, hand, lift, rack, shrug) => ({
  ...sideways(hip, torso, lift, 9), shrug, hands: mirrorZ([...hand, 19]), elbows: mirrorZ([-1 + 2 * rack, 0.2 - 0.3 * rack, 0.4]), gear: barbell(hand, 16),
});

/* ---------- Haltères, banc ---------- */
/* Dossier relevé à environ 35° */
const inclinePress = (hand) => {
  const pelvis = [8, TOP + 9, 0], back = tilt(-62), hands = mirrorZ(hand), under = add(add(pelvis, back, 20), tilt(-145), 11);
  return {
    pelvis, back, headUp: back, look: tilt(35), shoulders: PROFILE, hips: PROFILE, hands, elbows: mirrorZ([0.6, -1, 0.9]),
    feet: pair([39, 5], 13), knees: mirrorZ([0.3, 1, 0.3]), toes: both([1, -0.1, 0]),
    gear: [box([10, TOP - 2.5, 0], [24, 5, 22], "wood"), { kind: "box", at: under, size: [5, 56, 22], color: "wood", axis: back },
      box([10, 12.5, 0], [4, 25, 18], "metal"), rod(under, [under[0], 2, 0], 2, "metal"), rod([under[0], 2, 0], [14, 2, 0], 2, "metal"), ...weights(hands, PROFILE)],
  };
};
/* 0 = haltères devant les épaules, paumes vers soi ; 1 = bras tendus, paumes vers l'avant */
const arnoldPress = (hand, turn) => {
  const hands = mirrorX(hand), a = rad(180 * turn);
  return {
    pelvis: [0, TOP + 9, 0], back: UP, look: FRONT, shoulders: RIGHT, hips: RIGHT, hands, elbows: mirrorX([turn, -1, 0.5 - 0.4 * turn]),
    feet: mirrorX([17, 5, 28]), knees: mirrorX([0.3, 1, 0.3]), toes: mirrorX([0.3, -0.1, 1]),
    gear: [...bench(0, -8, 24, 60), ...hands.map((h, i) => dumbbell(h, [Math.cos(a), 0, (i ? -1 : 1) * Math.sin(a)]))],
  };
};
/* Assis, avant des pieds sur une cale, haltères sur les cuisses */
const seatedCalf = (lift) => {
  const [f, t] = [[27, 9 + lift], [Math.sqrt(L.foot ** 2 - (lift - 0.5) ** 2), 0.5 - lift]];
  const hands = pair([21, f[1] + 36], 9);
  return {
    pelvis: [0, TOP + 9, 0], back: tilt(2), look: RIGHT, shoulders: PROFILE, hips: PROFILE, hands, elbows: both([-1, -0.4, 0]),
    feet: pair(f, 9), knees: both([0.4, 1, 0]), toes: both([...t, 0]),
    gear: [...bench(-2, 0, 24, 60), box([39, 3, 0], [14, 6, 40], "wood"), ...weights(hands, UP)],
  };
};
const renegadeRow = (first, second) => {
  const start = [-32, 11, 16], top = [-10, 37, 18], hand = (k, side) => { const h = mix(start, top, k); return [h[0], h[1], h[2] * side]; };
  const hands = [hand(first, 1), hand(second, -1)];
  return { ...pushup(47, 12, 11, -32), hands, elbows: [[1, 0.8, 0.3], [1, 0.8, -0.3]], feet: pair([58, 12], 14), gear: weights(hands) };
};
const suitcaseCarry = (phase) => {
  const p = walk(5, [1, -0.1, 0])(phase), hand = [2, 61, 17];
  return { ...p, hands: [hand, p.hands[1]], gear: [dumbbell(hand, RIGHT)] };
};

/* Relevé turc complet : une position par étape, reliées dans l'ordre */
const GET_UP = [
  { pelvis: [0, 9, 0], torso: -90, roll: 0, support: [-52, 4, -46], elbow: [0, 0.3, -1], feet: [[33, 5, 12], [54, 5, -16]], knee: UP, toe: [0.4, 1, 0] },
  { pelvis: [0, 9, 0], torso: -52, roll: 32, support: [-24, 4, -28], elbow: [-1, -0.6, -0.4], feet: [[33, 5, 12], [54, 5, -16]], knee: UP, toe: [0.4, 1, 0] },
  { pelvis: [0, 9, 0], torso: -36, roll: 25, support: [-37, 4, -27], elbow: [0, 0.2, -1], feet: [[33, 5, 12], [54, 5, -16]], knee: UP, toe: [0.4, 1, 0] },
  { pelvis: [3, 25, 0], torso: -62, roll: 30, support: [-37, 4, -27], elbow: [0, 0.2, -1], feet: [[33, 5, 12], [54, 5, -16]], knee: UP, toe: [0.4, 1, 0] },
  { pelvis: [-4, 33, 0], torso: -46, roll: 32, support: [-37, 4, -27], elbow: [0, 0.2, -1], feet: [[31, 5, 12], [-25, 9, -14]], knee: [0.6, -1, 0], toe: [-1, -0.1, 0] },
  { pelvis: [2, 35, 0], torso: 0, roll: 0, support: [3, 35, -24], elbow: [-1, 0, -0.6], feet: [[31, 5, 10], [-26, 12, -8]], knee: [0.6, -1, 0], toe: [-0.4, -1, 0] },
  { pelvis: [31, 62.2, 0], torso: 0, roll: 0, support: [32, 62, -18], elbow: [-1, 0, -0.4], feet: [[31, 5, 8], [31, 5, -8]], knee: RIGHT, toe: [1, -0.1, 0] },
];
const near = (from, to, max) => { const d = sub(to, from), n = Math.hypot(...d); return n > max ? add(from, d, max / n) : to; };
const getUp = (step) => {
  const i = Math.min(GET_UP.length - 2, Math.floor(step)), t = step - i;
  const p = Object.fromEntries(Object.entries(GET_UP[i]).map(([k, v]) => [k, mix(v, GET_UP[i + 1][k], t)]));
  const back = tilt(p.torso), neck = add(p.pelvis, back, L.torso), across = [0, Math.sin(rad(p.roll)), Math.cos(rad(p.roll))];
  const hand = add(add(neck, across, SHOULDER), UP, ARM - 0.1);
  return {
    pelvis: p.pelvis, back, headUp: tilt(p.torso * 0.85), look: [0.25 + 0.6 * Math.max(0, step - 4) / 2, 1 - 0.4 * Math.max(0, step - 4), 0.3], shoulders: across, hips: PROFILE,
    hands: [hand, near(add(neck, across, -SHOULDER), p.support, ARM - 0.1)], elbows: [RIGHT, p.elbow],
    feet: p.feet.map((f, k) => [f[0], f[1] + (k && step > 3 ? 5 * Math.sin(Math.PI * t) : 0), f[2]]).map((f, k) => near([p.pelvis[0], p.pelvis[1], k ? -HIP : HIP], f, LEG - 0.1)),
    knees: [[0.5, 1, 0.1], p.knee], toes: [[1, -0.1, 0], p.toe], gear: [kettlebell(hand, [-0.4, -0.7, 0.8])],
  };
};

/* ---------- Tronc ---------- */
/* Jambe levée depuis la hanche, l'autre reste au sol */
const plankLegLift = (first, second) => {
  const p = plank(23.5), leg = (k, z) => {
    const down = sub([p.feet[0][0], 12, 0], p.pelvis), a = Math.atan2(down[1], down[0]) + rad(9 * k);
    return add([p.pelvis[0], p.pelvis[1], z], [Math.cos(a), Math.sin(a), 0], LEG - 0.1);
  };
  return { ...p, feet: [leg(first, HIP), leg(second, -HIP)] };
};
/* Même position, contraction maximale : le bassin s'enroule */
const rkcPlank = (squeeze) => {
  const p = plank(22.5 + 3 * squeeze);
  return { ...p, arch: [0, 1.6 * squeeze, 0], hands: mirrorZ([-33, 4, SHOULDER - 8 * squeeze]), feet: pair([p.feet[0][0], 12], HIP - 2.5 * squeeze) };
};
const weightedPlank = (height) => ({ ...plank(height), gear: [rod([4, height + 8.5, 0], [4, height + 12, 0], 13, "metal")] });
/* Un partenaire pousse les hanches, d'un côté puis de l'autre */
const plankNudge = (push) => {
  const p = plank(23.5), z = 3 * push, arm = (side) => {
    const palm = [p.pelvis[0], 27, z + side * (12 + 16 * Math.max(0, 1 + side * push))];
    return [rod(palm, add(palm, [6, 20, side * 38]), 2.8, "skin"), rod(add(palm, [0, -4, 0]), add(palm, [0, 4, 0]), 3.2, "skin")];
  };
  return { ...p, pelvis: [p.pelvis[0], p.pelvis[1], z], back: sub([-14, 23.5, 0], [p.pelvis[0], p.pelvis[1], z]), gear: [...arm(1), ...arm(-1)] };
};
const sidePlankLegLift = (k) => {
  const p = sidePlank(26), hip = add(p.pelvis, unit(p.hips), HIP), low = sub(p.feet[0], hip), a = Math.atan2(low[1], low[0]) + rad(6 + 26 * k);
  return { ...p, feet: [add(hip, [Math.cos(a), Math.sin(a), 0], LEG - 0.1), p.feet[1]] };
};
/* Face à la poulie basse : le bras libre tire le coude vers les côtes */
const sidePlankRow = (k) => {
  const p = sidePlank(26), neck = add(p.pelvis, unit(p.back), L.torso), top = add(neck, unit(p.shoulders), SHOULDER);
  const hand = mix(add(top, [2, -10, 36.5]), add(top, [18, -9, 14]), k);
  return { ...p, hands: [hand, p.hands[1]], elbows: [[0.7, 0.4, -1], p.elbows[1]], gear: [rod([-18, 0, 92], [-18, 80, 92], 2, "metal"), rod([-18, 10, 92], hand, 0.9, "band")] };
};
/* À genoux, la roulette avance : inclinaison des cuisses et du buste */
const abWheel = (thigh, torso) => {
  const knee = [24, 5, 0], pelvis = add(knee, tilt(-thigh), L.thigh), back = tilt(-torso), neck = add(pelvis, back, L.torso);
  const hand = [neck[0] - Math.sqrt(38.4 ** 2 - (neck[1] - 10) ** 2 - 25), 10], foot = [52.5, 7, 0];
  return {
    pelvis, back, look: tilt(-torso - 80), shoulders: PROFILE, hips: PROFILE, hands: pair(hand, 7), elbows: mirrorZ([0.3, 0, 1]),
    feet: pair(foot, HIP), knees: both(via(pelvis, knee, foot)), toes: both([1, -0.25, 0]),
    gear: [rod([...hand, -2.5], [...hand, 2.5], 9, "iron"), rod([...hand, -11], [...hand, 11], 1.5, "metal")],
  };
};
/* Tibias sur le ballon, qui roule quand les genoux viennent sous les hanches */
const ballTuck = (k) => {
  const neck = [-31, 43.5, 0], a = rad(2 + 42 * k), pelvis = add(neck, [Math.cos(a), Math.sin(a), 0], L.torso);
  return {
    pelvis, back: sub(neck, pelvis), look: [-0.4, -1, 0], shoulders: PROFILE, hips: PROFILE, hands: pair([-33, 4.6], SHOULDER), elbows: both([1, 0, 0]),
    feet: pair([62 - 27 * k, 44 - k], HIP), knees: both([-1, -1, 0]), toes: both([1, -0.3 + 0.2 * k, 0]),
    gear: [{ kind: "swiss", at: [50 - 28 * k, 20, 0] }],
  };
};
/* Sur le dos, jambes à la verticale qui basculent d'un côté à l'autre */
const wipers = (angle) => {
  const pelvis = [10, 9, 0], a = rad(angle), hips = [0, -Math.sin(a * 0.6), Math.cos(a * 0.6)], dir = unit([0.12, Math.cos(a), Math.sin(a)]);
  return {
    pelvis, back: [-1, 0, 0], look: UP, shoulders: PROFILE, hips, hands: mirrorZ([-24, 4.5, SHOULDER + 38]), elbows: both(DOWN),
    feet: [1, -1].map((k) => add(add(pelvis, hips, k * HIP), dir, LEG - 0.2)), knees: both([-1, 0, 0]), toes: both([-0.6, dir[1], dir[2]]),
  };
};
/* Du bas d'un côté vers le haut de l'autre */
const lift = (hand, turn, height) => {
  const p = woodChop(hand, turn, height);
  return { ...p, gear: [rod([-62, 0, 6], [-62, 135, 6], 2, "metal"), rod([-62, 9, 6], hand, 0.9, "band")] };
};

/* ---------- Pompes et tractions ---------- */
/* Les mains quittent le sol et se touchent */
const clapPushup = (height, clap) => ({ ...pushup(height, 12, 4, -34), hands: mirrorZ(mix([-34, 4, 19], [-33, height - 24, 4], clap)) });
const ballPushup = (height) => ({ ...pushup(height, 12, 14, -33), hands: mirrorZ([-33, 15, 7]), elbows: mirrorZ([1, 0.2, 0.5]), gear: [ball([-33, 8, 0])] });
const weightedPull = (...at) => {
  const p = pull(19, [-0.1, -1, 0.7])(...at), belt = add(p.pelvis, [9, 0, 0]), plate = add(p.pelvis, [10, -30, 0]);
  return { ...p, gear: [...p.gear, rod(add(belt, FRONT, 5), plate, 0.8, "iron"), rod(add(belt, FRONT, -5), plate, 0.8, "iron"), rod(add(plate, RIGHT, -1.5), add(plate, RIGHT, 1.5), 11, "metal")] };
};

/* ---------- Lancers et sauts ---------- */
const overheadSlam = (hip, torso, hold, up, fly) => ({
  ...sideways(hip, torso, up), hands: pair(hold, 8), elbows: mirrorZ([0.7, -0.6, 0.6]), gear: [ball(mix([...hold, 0], [28, 8, 0], fly))],
});
/* Face au spectateur : `side` de -1 à 1, 0 = ballon au-dessus de la tête */
const rotationalSlam = (side, fly) => {
  const k = Math.abs(side), t = turned(48 * side), pelvis = [5 * side, 62 - 17 * k, -9 * k], back = unit([0.3 * side, 1, 0.5 * k]), neck = add(pelvis, back, L.torso);
  const hold = add(neck, mix([0, 37, 5], add(t.look.map((v) => v * 24), DOWN, 27), k));
  return {
    pelvis, back, ...t, hips: turned(20 * side).shoulders, hands: [add(hold, t.shoulders, 7), add(hold, t.shoulders, -7)], elbows: mirrorX([1, -0.4, 0.2]),
    feet: mirrorX([17, 5, 0]), knees: mirrorX([0.4, 0, 1]), toes: mirrorX([0.3, -0.1, 1]), gear: [ball(mix(hold, [36 * side, 8, 20], fly))],
  };
};
/* Lancer par-dessus la tête, vers l'arrière (à gauche) */
const scoopToss = (hip, torso, hold, up, fly) => ({
  ...sideways(hip, torso, up, 14), headUp: tilt(torso * 0.8), hands: pair(hold, 7), elbows: mirrorZ([0.5, -0.4, 0.7]),
  gear: [ball(mix([...hold, 0], [-78, 150, 0], fly))],
});
const STEP = 22;
const depthJump = jump([box([-48, STEP / 2, 0], [36, STEP, 46], "wood")]);
const dumbbellJump = (stand, torso, air, point) => {
  const p = jump()(0, stand, torso, 180, air, point), neck = add(p.pelvis, p.back, L.torso), hands = pair([neck[0], neck[1] - 37.8], 17);
  return { ...p, hands, elbows: both([-1, 0, 0]), gear: weights(hands) };
};
/* Une seule jambe pousse et reçoit ; `both2` : 1 quand l'autre pied se pose */
const singleBoxJump = (x, stand, torso, arms, air, point, joined) => {
  const p = jump([box([50, STEP / 2, 0], [40, STEP, 46], "wood")])(x, stand, torso, arms, air, point);
  return { ...p, feet: [[x, 5 + air, 5], mix([x - 17, 20 + air, -7], [x, 5 + air, -8], joined)], toes: [p.toes[0], mix([0.5, -0.9, 0], [1, -0.1, 0], joined)] };
};
/* Élastique à la taille, tenu derrière par un partenaire (non dessiné) */
const bandSprint = (phase) => {
  const p = sprint(phase), waist = add(p.pelvis, [-7, 6, 0]);
  return { ...p, gear: [7, -7].map((z) => rod(add(waist, FRONT, z), [-88, 62, z * 0.6], 1, "band")) };
};

const RACK = [[0, 62.2], 0, [11, 96], 0], LOCKED = [1, 135.5];
export const FORCE = {
  overheadSlam: {
    title: "Slam de médecine-ball", names: ["mb overhead slams", "overhead slam", "medicine ball slam"],
    build: overheadSlam, view: [0.4, 0.15, 1], trace: ["hand0"],
    steps: [
      { from: [[-10, 52], 28, [24, 58], 0, 0], at: [[-10, 52], 28, [24, 58], 0, 0], move: 400, hold: 300, text: "Ballon devant toi, hanches en arrière, dos plat." },
      { at: [[7, 66.5], -4, [10, 137], 6, 0], move: 800, hold: 150, text: "Monte le ballon au-dessus de la tête en te grandissant sur la pointe des pieds." },
      { at: [[-18, 47], 48, [23, 41], 0, 1], move: 420, hold: 600, text: "Projette-le au sol devant toi de toutes tes forces, en pliant les hanches." },
    ],
    tip: "Attention au rebond : garde le visage hors de l'axe du ballon.",
  },
  rotationalSlam: {
    title: "Slam de médecine-ball en rotation", names: ["mb rotational slams", "rotational slam"],
    build: rotationalSlam, view: [0.2, 0.25, 1], trace: ["hand0"],
    steps: [
      { at: [0, 0], move: 800, hold: 200, text: "Ballon au-dessus de la tête, bras tendus." },
      { at: [1, 1], move: 450, hold: 500, text: "Plie les jambes, tourne-toi et projette le ballon au sol, à côté de toi." },
      { at: [0, 0], move: 800, hold: 200, text: "Reprends le ballon et remonte-le." },
      { at: [-1, 1], move: 450, hold: 500, text: "Recommence de l'autre côté." },
    ],
    tip: "Les hanches tournent avec le buste.",
  },
  scoopToss: {
    title: "Lancer de médecine-ball vers l'arrière", names: ["med ball scoop toss", "backward overhead throw"],
    build: scoopToss, view: [0.15, 0.1, 1], trace: ["hand0"],
    steps: [
      { from: [[-16, 45], 50, [9, 32], 0, 0], at: [[-16, 45], 50, [9, 32], 0, 0], move: 500, hold: 400, text: "Ballon entre les jambes, bras tendus, hanches en arrière, dos plat." },
      { at: [[7, 67], -10, [-6, 139], 7, 0], move: 500, hold: 40, text: "Étends d'un coup hanches, genoux et chevilles, bras tendus vers le haut." },
      { at: [[7, 67], -14, [-14, 137], 7, 1], move: 420, hold: 500, text: "Lâche le ballon au-dessus de la tête, vers l'arrière." },
    ],
    tip: "Vérifie que personne n'est derrière toi. La poussée vient des jambes, pas du dos.",
  },
  depthJump: {
    title: "Saut en contrebas", names: ["depth jumps", "depth jump"],
    build: depthJump, view: [0.3, 0.12, 1], trace: ["pelvis"],
    steps: [
      { from: [-38, 57.5, 2, 176, STEP, 0], at: [-38, 57.5, 2, 176, STEP, 0], move: 300, hold: 500, text: "Debout sur une box basse. Avance un pied et laisse-toi tomber, sans sauter." },
      { at: [0, 47, 26, 222, 0, 0], move: 420, hold: 1, text: "Dès que les pieds touchent le sol, repousse-le aussitôt." },
      { at: [0, 57.5, 1, 10, 28, 1.4], move: 330, hold: 60, text: "Saute le plus haut possible, bras vers le plafond." },
      { at: [0, 43, 30, 150, 0, 0], move: 360, hold: 700, text: "Atterris en douceur, genoux dans l'axe des pieds." },
    ],
    tip: "Si tu restes longtemps au sol, la box est trop haute.",
  },
  singleLegBoxJump: {
    title: "Saut sur box, une jambe", names: ["single leg box jumps", "single leg box jump"],
    build: singleBoxJump, view: [0.3, 0.2, 1], trace: ["pelvis"],
    steps: [
      { from: [0, 57, 3, 172, 0, 0, 0], at: [0, 47, 28, 222, 0, 0, 0], move: 800, hold: 200, text: "Sur une jambe, plie légèrement hanche et genou, bras derrière." },
      { at: [26, 54, 12, 60, 27, 0.8, 0], move: 340, hold: 1, text: "Pousse fort et lance les bras vers l'avant." },
      { at: [48, 44, 32, 110, STEP, 0, 0], move: 340, hold: 400, text: "Atterris en douceur sur la même jambe." },
      { at: [48, 57, 2, 172, STEP, 0, 1], move: 800, hold: 700, text: "Pose l'autre pied et redresse-toi. Redescends en marchant." },
    ],
    tip: "Le genou reste dans l'axe du pied. Commence par une box très basse.",
  },
  dumbbellJump: {
    title: "Squat sauté avec haltères", names: ["jump squats", "dumbbell jump squat"],
    build: dumbbellJump, view: [0.45, 0.15, 1], trace: ["pelvis"],
    steps: [
      { at: [40, 34, 0, 0], move: 900, hold: 150, text: "Haltères le long du corps : descends en quart de squat à demi-squat, dos plat." },
      { at: [57.5, 2, 17, 1.2], move: 330, hold: 60, text: "Saute le plus haut possible, bras fermes." },
      { at: [44, 28, 0, 0], move: 330, hold: 300, text: "Amortis en pliant hanches et genoux." },
      { at: [57.3, 2, 0, 0], move: 600, hold: 300, text: "Redresse-toi avant de recommencer." },
    ],
    tip: "Charges légères : si le saut devient lent, allège.",
  },
  bandSprint: {
    title: "Sprint résisté à l'élastique", names: ["band resisted sprints", "partner band sprint"],
    build: bandSprint, view: [0.3, 0.1, 1], trace: ["foot0"], linear: true,
    steps: [
      { from: [0], at: [1], move: 480, hold: 1, text: "Élastique à la taille, tenu par un partenaire derrière toi. Pousse fort dans le sol." },
      { at: [2], move: 480, hold: 1, text: "Monte le genou devant, bras opposés aux jambes." },
    ],
    tip: "Montré sur place. Le partenaire avance avec toi et garde l'élastique tendu.",
  },
  barbellBench: {
    title: "Développé couché à la barre", names: ["barbell bench press", "bb bench press"],
    build: barbellBench, view: [0.55, 0.5, 1], trace: ["hand0"],
    steps: [
      { at: [[-30, 78, 20]], move: 1200, hold: 400, text: "Pieds au sol, omoplates serrées, mains un peu plus larges que les épaules." },
      { at: [[-21, 54, 20]], move: 1900, hold: 300, text: "Descends la barre avec contrôle jusqu'au niveau de la poitrine." },
    ],
    tip: "Barre lourde : fais-toi assurer, ou règle les sécurités du rack.",
  },
  barbellRow: {
    title: "Rowing buste penché à la barre", names: ["bent over barbell row", "barbell row"],
    build: barbellRow, view: [0.5, 0.25, 1], trace: ["hand0"],
    steps: [
      { at: [[14, 42.5, 17]], move: 1800, hold: 400, text: "Buste penché, dos plat, genoux légèrement fléchis, bras tendus." },
      { at: [[4, 60, 18]], move: 1200, hold: 600, text: "Tire la barre vers le nombril, omoplates serrées." },
    ],
    tip: "Le buste garde la même inclinaison : si tu te redresses, allège.",
  },
  barbellPress: {
    title: "Développé militaire debout", names: ["standing barbell overhead press", "barbell overhead press"],
    build: barbellPress, view: [0.6, 0.12, 1], trace: ["hand0"],
    steps: [
      { at: RACK, move: 1700, hold: 400, text: "Barre sur le haut de la poitrine, fessiers et abdos serrés." },
      { at: [[0, 62.2], -5, [12, 117], 0], move: 600, hold: 1, text: "Pousse la barre droit vers le haut, visage légèrement en arrière." },
      { at: [[0, 62.2], 0, LOCKED, 0], move: 600, hold: 500, text: "Termine bras tendus, barre au-dessus des oreilles." },
      { at: [[0, 62.2], -5, [12, 117], 0], move: 900, hold: 1, text: "Redescends par le même chemin." },
    ],
    tip: "Ne cambre pas le bas du dos pour finir la répétition.",
  },
  pushPress: {
    title: "Push press à la barre", names: ["barbell push press", "push press"],
    build: barbellPress, view: [0.6, 0.12, 1], trace: ["hand0", "pelvis"],
    steps: [
      { at: RACK, move: 1500, hold: 400, text: "Barre sur le haut de la poitrine, pieds largeur de hanches." },
      { at: [[-3, 54], 2, [10, 88], 0], move: 450, hold: 1, text: "Fléchis les genoux de quelques centimètres, buste droit." },
      { at: [[4, 65.5], -5, [15, 117], 4], move: 260, hold: 1, text: "Pousse fort dans le sol : les jambes lancent la barre." },
      { at: [[0, 62.2], 0, LOCKED, 0], move: 300, hold: 600, text: "Termine bras tendus, barre au-dessus des oreilles." },
      { at: [[0, 62.2], -5, [12, 117], 0], move: 700, hold: 1, text: "Redescends la barre aux épaules avec contrôle." },
    ],
    tip: "La flexion est courte et verticale : le buste ne penche pas.",
  },
  frontSquat: {
    title: "Front squat (barre devant)", names: ["bb front squat", "barbell front squat", "front squat"],
    build: frontSquat, view: [1, 0.2, 0.9], trace: ["pelvis"],
    steps: [
      { at: [[0, 61.5], 2], move: 1300, hold: 500, text: "Barre sur l'avant des épaules, coudes hauts, bras parallèles au sol." },
      { at: [[-15, 33], 24], move: 1800, hold: 500, text: "Descends cuisses parallèles au sol, buste le plus droit possible." },
    ],
    tip: "Si les coudes tombent, la barre part vers l'avant : garde-les hauts.",
  },
  powerClean: {
    title: "Power clean (épaulé)", names: ["power cleans", "power clean"],
    build: powerClean, view: [0.45, 0.15, 1], trace: ["hand0"],
    steps: [
      { from: [[-19, 35], 52, [9, 18.5], 0, 0, 0], at: [[-19, 35], 52, [9, 18.5], 0, 0, 0], move: 500, hold: 600, text: "Barre contre les tibias, dos plat, hanches plus hautes que les genoux." },
      { at: [[-15, 54], 40, [8.5, 44], 0, 0, 0], move: 900, hold: 1, text: "Pousse dans le sol : la barre monte près des jambes, le dos garde son angle." },
      { at: [[6, 67.5], -3, [9, 72], 7, 0.12, 4], move: 300, hold: 40, text: "Après les genoux, étends d'un coup hanches, genoux et chevilles, puis hausse les épaules." },
      { at: [[-9, 50], 8, [6, 84], 0, 1, 0], move: 330, hold: 400, text: "Passe sous la barre, coudes vers l'avant, et reçois-la sur les épaules en quart de squat." },
      { at: [[0, 62.2], 0, [9.5, 97.5], 0, 1, 0], move: 700, hold: 600, text: "Redresse-toi complètement." },
    ],
    tip: "Geste technique : apprends-le avec une barre légère et un coach. Sinon, fais des swings.",
  },
  inclinePress: {
    title: "Développé incliné aux haltères", names: ["incline bench press", "incline dumbbell press", "incline dumbbell bench press"],
    build: inclinePress, view: [0.55, 0.3, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [[-26, 92, 13]], move: 1200, hold: 400, text: "Dossier relevé, pieds au sol, haltères au-dessus du haut de la poitrine." },
      { at: [[-18, 68, 25]], move: 1900, hold: 300, text: "Descends de chaque côté de la poitrine, avant-bras verticaux." },
    ],
    tip: "Le dos et la tête restent contre le dossier.",
  },
  arnoldPress: {
    title: "Développé Arnold", names: ["seated arnold press", "arnold press"],
    build: arnoldPress, view: [0.5, 0.15, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [[10, 80, 15], 0], move: 2000, hold: 400, text: "Assis, haltères devant les épaules, paumes vers toi." },
      { at: [[23, 92, 7], 0.6], move: 700, hold: 1, text: "Ouvre les coudes et tourne les paumes pendant la montée." },
      { at: [[15, 112.5, 1], 1], move: 800, hold: 500, text: "Termine bras tendus, paumes vers l'avant." },
    ],
    tip: "Redescends en tournant dans l'autre sens, sans à-coup dans l'épaule.",
  },
  seatedCalf: {
    title: "Mollets assis", names: ["seated calf raises", "seated calf raise"],
    build: seatedCalf, view: [0.55, 0.15, 1], trace: ["foot0"], small: 4,
    steps: [
      { at: [-3], move: 1900, hold: 400, text: "Avant des pieds sur une cale, charge sur les cuisses : laisse descendre les talons." },
      { at: [6.5], move: 1200, hold: 1000, text: "Monte les talons le plus haut possible et tiens 1 seconde." },
    ],
    tip: "Les talons ne touchent jamais le sol.",
  },
  renegadeRow: {
    title: "Renegade row", names: ["renegade row", "renegade rows"],
    build: renegadeRow, view: [0.3, 0.35, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [0, 0], move: 900, hold: 400, text: "En planche, mains sur les haltères, pieds écartés." },
      { at: [1, 0], move: 1000, hold: 900, text: "Tire un haltère vers la hanche, bassin face au sol." },
      { at: [0, 0], move: 900, hold: 300, text: "Repose-le lentement." },
      { at: [0, 1], move: 1000, hold: 900, text: "Puis l'autre côté." },
    ],
    tip: "Si les hanches tournent, écarte plus les pieds ou allège.",
  },
  suitcaseCarry: {
    title: "Marche avec un haltère d'un côté", names: ["suitcase carry"],
    build: suitcaseCarry, view: [0.8, 0.1, 1], trace: ["foot0"], linear: true,
    steps: [
      { from: [0], at: [0.5], move: 800, hold: 1, text: "Un haltère lourd dans une main : marche droit, sans te pencher." },
      { at: [1], move: 800, hold: 1, text: "Épaules à la même hauteur, petits pas réguliers." },
    ],
    tip: "Montré sur place. Change de main à chaque trajet.",
  },
  getUp: {
    title: "Relevé turc complet", names: ["turkish get up"],
    build: getUp, view: [0.45, 0.3, 1], trace: ["neck", "pelvis"],
    steps: [
      { from: [0], at: [0], move: 300, hold: 700, text: "Sur le dos, kettlebell à bout de bras, genou du même côté plié." },
      { at: [1], move: 1500, hold: 500, text: "Roule sur le coude opposé." },
      { at: [2], move: 1200, hold: 500, text: "Pousse sur la main pour tendre le bras." },
      { at: [3], move: 1100, hold: 600, text: "Décolle les hanches." },
      { at: [4], move: 1500, hold: 600, text: "Ramène la jambe tendue sous toi et pose le genou." },
      { at: [5], move: 1300, hold: 600, text: "Lâche le sol et redresse le buste, un genou à terre." },
      { at: [6], move: 1400, hold: 900, text: "Lève-toi. Redescends par les mêmes étapes, dans l'ordre inverse." },
    ],
    tip: "Le bras chargé reste vertical. Apprends d'abord le geste sans charge.",
  },
  plankLegLift: {
    title: "Planche, jambe levée", names: ["planche ventrale avec levee de jambe alternee", "plank leg lift"],
    build: plankLegLift, view: [0.3, 0.3, 1], trace: ["foot0", "foot1"],
    steps: [
      { at: [0, 0], move: 700, hold: 400, text: "En planche sur les coudes, corps droit." },
      { at: [1, 0], move: 900, hold: 700, text: "Lève une jambe tendue de quelques centimètres." },
      { at: [0, 0], move: 700, hold: 300, text: "Repose-la sans bruit." },
      { at: [0, 1], move: 900, hold: 700, text: "Puis l'autre." },
    ],
    tip: "Le bassin ne tourne pas et le bas du dos ne se creuse pas.",
  },
  sidePlankLegLift: {
    title: "Planche latérale, jambe levée", names: ["planche laterale avec levee jambe superieure", "side plank leg lift"],
    build: sidePlankLegLift, view: [0.15, 0.3, 1], trace: ["foot0"],
    steps: [
      { at: [0], move: 1200, hold: 500, text: "Sur un coude placé sous l'épaule, corps droit de la tête aux chevilles." },
      { at: [1], move: 1200, hold: 900, text: "Lève la jambe du dessus, tendue, un peu plus haut que la hanche." },
    ],
    tip: "Les hanches restent hautes. Ne laisse pas les pieds se toucher entre deux répétitions.",
  },
  rkcPlank: {
    title: "Planche RKC (tension maximale)", names: ["rkc plank"],
    build: rkcPlank, view: [0.4, 0.3, 1], trace: ["hand0"], small: 4,
    steps: [
      { at: [0], move: 1000, hold: 600, text: "En planche sur les coudes, pieds rapprochés." },
      { at: [1], move: 1000, hold: 3500, text: "Serre poings, cuisses et fessiers, bassin enroulé : tire les poings et les pointes de pieds l'un vers l'autre." },
    ],
    tip: "10 à 20 secondes suffisent. Continue de respirer par petites bouffées.",
  },
  weightedPlank: {
    title: "Planche lestée", names: ["planche ventrale lestee", "weighted plank"],
    build: weightedPlank, view: [0.3, 0.35, 1], trace: ["pelvis"], small: 5,
    steps: [
      { at: [15.5], move: 1200, hold: 400, text: "Allongé sur le ventre, fais poser un disque léger sur ton dos." },
      { at: [23.5], move: 1200, hold: 3000, text: "Monte sur les coudes et les pointes, corps droit. Tiens." },
    ],
    tip: "Demande à quelqu'un de poser et de retirer le disque.",
  },
  plankNudge: {
    title: "Planche avec poussées d'un partenaire", names: ["planche avec perturbations", "partner nudges"],
    build: plankNudge, view: [0.35, 0.55, 1], trace: [],
    steps: [
      { at: [0], move: 700, hold: 700, text: "En planche sur les coudes, corps droit." },
      { at: [-1], move: 600, hold: 500, text: "Le partenaire pousse doucement les hanches, d'un côté." },
      { at: [0], move: 600, hold: 500, text: "Reviens au centre sans te tordre." },
      { at: [1], move: 600, hold: 500, text: "Puis de l'autre côté, sans prévenir." },
    ],
    tip: "Les poussées restent légères : le but est de ne presque pas bouger.",
  },
  sidePlankRow: {
    title: "Planche latérale avec tirage", names: ["planche laterale avec tirage cable elastique", "side plank row"],
    build: sidePlankRow, view: [1, 0.45, 0.75], trace: ["hand0"],
    steps: [
      { at: [0], move: 1700, hold: 400, text: "Face à la poulie basse ou à l'élastique, en planche latérale, bras tendu." },
      { at: [1], move: 1200, hold: 1000, text: "Tire le coude vers les côtes et tiens 1 seconde." },
    ],
    tip: "Le corps reste aligné : l'élastique ne doit pas te faire tourner.",
  },
  abWheel: {
    title: "Roulette abdominale à genoux", names: ["ab wheel rollout", "ab wheel"],
    build: abWheel, view: [0.2, 0.2, 1], trace: ["hand0"],
    steps: [
      { at: [32, 64], move: 1700, hold: 400, text: "À genoux, roulette sous les épaules, hanches avancées, abdos et fessiers serrés." },
      { at: [56, 74], move: 2300, hold: 400, text: "Avance lentement, corps droit des genoux aux épaules, puis reviens." },
    ],
    tip: "Arrête-toi avant que le bas du dos se creuse.",
  },
  ballTuck: {
    title: "Genoux poitrine sur ballon", names: ["sb jackknife", "stability ball jackknife", "stability ball knee tuck"],
    build: ballTuck, view: [0.2, 0.2, 1], trace: ["foot0"],
    steps: [
      { at: [0], move: 1500, hold: 400, text: "Mains sous les épaules, tibias sur le ballon, corps droit." },
      { at: [1], move: 1300, hold: 700, text: "Ramène les genoux sous les hanches : le ballon roule vers toi." },
    ],
    tip: "Les épaules restent au-dessus des mains.",
  },
  wipers: {
    title: "Essuie-glaces au sol", names: ["windshield wipers"],
    build: wipers, view: [1, 0.45, 0.35], trace: ["foot0"],
    steps: [
      { at: [50], move: 1900, hold: 300, text: "Sur le dos, jambes à la verticale : descends-les lentement d'un côté." },
      { at: [-50], move: 2300, hold: 300, text: "Remonte et passe de l'autre côté, sans élan." },
    ],
    tip: "Les épaules restent au sol. Plie les genoux si c'est trop dur.",
  },
  lift: {
    title: "Lift (rotation du bas vers le haut)", names: ["cable band lift", "cable lift"],
    build: lift, view: [0.25, 0.2, 1], trace: ["hand0"],
    steps: [
      { at: [[-25, 66, 22], -45, 53], move: 1900, hold: 400, text: "Poulie ou élastique en bas, d'un côté. Bras tendus, buste tourné vers l'attache." },
      { at: [[23, 112, 17], 42, 61], move: 1100, hold: 500, text: "Monte en diagonale jusqu'au-dessus de l'épaule opposée." },
    ],
    tip: "La rotation vient du tronc et des hanches, pas des bras.",
  },
  clapPushup: {
    title: "Pompes claquées", names: ["clapping push ups", "clapping push up", "plyometric push up"],
    build: clapPushup, view: [0.4, 0.3, 1], trace: ["neck"],
    steps: [
      { at: [40, 0], move: 500, hold: 300, text: "Position de pompe, corps droit." },
      { at: [17, 0], move: 800, hold: 80, text: "Descends la poitrine près du sol." },
      { at: [51, 1], move: 330, hold: 40, text: "Pousse assez fort pour décoller les mains et les claquer." },
      { at: [30, 0], move: 260, hold: 200, text: "Reprends appui coudes souples pour amortir." },
    ],
    tip: "Si le bassin s'affaisse, fais des pompes explosives sans claquer.",
  },
  ballPushup: {
    title: "Pompes mains sur médecine-ball", names: ["medicine ball push ups", "medicine ball push up"],
    build: ballPushup, view: [0.35, 0.3, 1], trace: ["neck"],
    steps: [
      { at: [51], move: 1200, hold: 400, text: "Les deux mains sur le ballon, corps droit, jambes tendues." },
      { at: [29], move: 1700, hold: 300, text: "Descends la poitrine vers le ballon, coudes près des côtes." },
    ],
    tip: "Écarte les pieds pour gagner en stabilité.",
  },
  weightedPull: {
    title: "Traction lestée", names: ["weighted pull ups", "weighted pull up"],
    build: weightedPull, view: [0.75, 0.05, 1], trace: ["neck"],
    steps: [
      { at: [38, 2, 0], move: 2200, hold: 400, text: "Disque à la ceinture, suspendu bras tendus, mains un peu plus larges que les épaules." },
      { at: [11, 12, -10], move: 1500, hold: 400, text: "Tire les coudes vers le bas jusqu'à amener le haut de la poitrine vers la barre." },
    ],
    tip: "Descends lentement : le disque ne doit pas se balancer.",
  },
};
