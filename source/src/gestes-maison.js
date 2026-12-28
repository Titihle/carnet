/* Gestes avec banc, kettlebell et haltères : positions, puis catalogue. */
import { ARM, HIP, L, LEG, PROFILE, SHOULDER, add, both, pair, rad, sub, tilt, unit, via } from "./squelette.js";

const UP = [0, 1, 0], DOWN = [0, -1, 0], FRONT = [0, 0, 1], RIGHT = [1, 0, 0];
const FACING = { look: FRONT, shoulders: RIGHT, hips: RIGHT }; // face au spectateur
export const TOP = 30; // hauteur du banc
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mirrorZ = ([x, y, z]) => [[x, y, z], [x, y, -z]];
const mirrorX = ([x, y, z]) => [[x, y, z], [-x, y, z]];
const middle = ([a, b]) => mix(a, b, 0.5);

/* ---------- Matériel ---------- */
export const box = (at, size, color) => ({ kind: "box", at, size, color });
export const rod = (from, to, radius, color) => ({ kind: "rod", from, to, radius, color });
export const dumbbell = (at, axis) => ({ kind: "dumbbell", at, axis });
export const kettlebell = (at, down = DOWN) => ({ kind: "kettlebell", at, axis: unit(down) });
/* Banc : milieu, longueur en x et en z */
export const bench = (x, z, lengthX, lengthZ) => {
  const long = lengthX > lengthZ, end = (k) => (long ? [x + k * (lengthX / 2 - 8), z] : [x, z + k * (lengthZ / 2 - 8)]);
  const leg = (k) => box([end(k)[0], (TOP - 5) / 2, end(k)[1]], long ? [4, TOP - 5, lengthZ - 4] : [lengthX - 4, TOP - 5, 4], "metal");
  return [box([x, TOP - 2.5, z], [lengthX, 5, lengthZ], "wood"), leg(1), leg(-1)];
};

/* ---------- Allongé sur le banc, tête à gauche ---------- */
const NECK = [-31, 40.5, 0];
export const onBench = {
  pelvis: [5, 39, 0], back: sub(NECK, [5, 39, 0]), headUp: [-1, 0, 0], look: UP, shoulders: PROFILE, hips: PROFILE,
  feet: pair([31, 5], 13), knees: [[0.3, 1, 0.3], [0.3, 1, -0.3]], toes: both([1, -0.1, 0]),
};
export const flatBench = bench(-20, 0, 74, 21);
const pressing = (hands, elbows, axis) => ({
  ...onBench, hands, elbows, gear: [...flatBench, ...hands.map((h) => dumbbell(h, axis))],
});
const benchPress = (hand) => pressing(mirrorZ(hand), mirrorZ([0.8, -0.8, 0.8]), PROFILE);
const squeezePress = (hand) => pressing(mirrorZ(hand), mirrorZ([0.8, -0.4, 0.8]), RIGHT);
const fly = (open) => {
  const a = rad(open), hand = add([NECK[0], NECK[1], SHOULDER], [0.12, Math.cos(a), Math.sin(a)], 36.5);
  return pressing(mirrorZ(hand), mirrorZ([0, -Math.sin(a), Math.cos(a)]), RIGHT);
};
/* Bras verticaux et fixes, seul l'avant-bras tourne */
const skullCrusher = (bend) => {
  const elbow = add([NECK[0], NECK[1], SHOULDER], UP, L.upperArm), hand = add(elbow, tilt(-bend), L.forearm);
  return pressing(mirrorZ(hand), mirrorZ(via([NECK[0], NECK[1], SHOULDER], elbow, hand)), tilt(90 - bend));
};
const kbBenchPress = (hand) => ({
  ...onBench, hands: [hand, [0, 51, -15]], elbows: [[0.8, -0.8, 0.8], [0, 0.2, -1]],
  gear: [...flatBench, kettlebell(hand, [0, -0.55, 1])],
});
const pullover = (angle) => {
  const dir = tilt(-angle), hand = add(NECK, dir, 35);
  return {
    ...onBench, hands: mirrorZ([hand[0], hand[1], 3]), elbows: mirrorZ([0, 0, 1]),
    gear: [...flatBench, dumbbell(add(hand, dir, -4), dir)],
  };
};
const benchLegRaise = (angle) => {
  const foot = add([5, 39, 0], tilt(90 - angle), LEG - 0.1);
  return {
    ...onBench, hands: mirrorZ([-52, 33, 11]), elbows: mirrorZ([0, 1, 0.5]),
    feet: pair(foot, HIP), knees: both([-0.2, 1, 0]), toes: both(tilt(60 - angle)), gear: flatBench,
  };
};
const legCurl = (angle) => {
  const pelvis = [8, 39, 0], hip = [8, 39, 0], knee = add(hip, [1, 0, 0], L.thigh), foot = add(knee, tilt(angle), L.shin);
  return {
    pelvis, back: [-1, 0.03, 0], headUp: [-1, 0.25, 0], look: [-0.5, -1, 0], shoulders: PROFILE, hips: PROFILE,
    hands: mirrorZ([-42, 28, 13]), elbows: mirrorZ([0.5, -0.4, 1]),
    feet: pair(foot, 6), knees: both(via(hip, knee, foot)), toes: both(tilt(angle + 10)),
    gear: [...bench(-10, 0, 90, 21), dumbbell(add(foot, tilt(angle), 5), tilt(angle))],
  };
};

/* ---------- Pompes, planche, dips ---------- */
/* Corps droit des épaules aux pieds : hauteur des épaules, des pieds et des mains */
export const pushup = (shoulder, feet, floor, handX) => {
  const foot = [58, feet, 0], reachX = 93.9, neck = [58 - Math.sqrt(reachX ** 2 - (shoulder - feet) ** 2), shoulder, 0];
  const back = unit(sub(neck, foot)), pelvis = add(neck, back, -L.torso);
  return {
    pelvis, back, look: [back[1] - 0.4, -1, 0], shoulders: PROFILE, hips: PROFILE,
    hands: mirrorZ([handX, floor, 19]), elbows: mirrorZ([1, 0.2, 0.9]),
    feet: pair(foot, 5), knees: both([0, -1, 0]), toes: both([-0.15, -1, 0]),
  };
};
const declinePushup = (h) => ({ ...pushup(h, TOP + 10, 4, -36), gear: bench(62, 0, 24, 70) });
const floorPushup = (h) => pushup(h, 12, 4, -34);
const inclinePushup = (h) => ({ ...pushup(h, 12, TOP + 4, -23), gear: bench(-28, 0, 24, 70) });
/* La kettlebell passe d'un côté à l'autre : main 0, main 1 (0 au sol, 1 sur la poignée), côté */
const plankDrag = (near, far, side) => {
  const plank = floorPushup(39), handle = [-25, 20, side];
  return {
    ...plank, hands: [mix([-34, 4, 15], handle, near), mix([-34, 4, -15], handle, far)],
    elbows: mirrorZ([1, 0.2, 0.6]), feet: pair([58, 12], 15), gear: [kettlebell(handle)],
  };
};
const benchDip = (height) => {
  const foot = [52, 5], pelvis = [foot[0] - Math.sqrt(57.8 ** 2 - (height - foot[1]) ** 2), height, 0];
  return {
    pelvis, back: tilt(-9), look: RIGHT, shoulders: PROFILE, hips: PROFILE,
    hands: pair([-14, TOP + 3], 15), elbows: mirrorZ([-1, 0.1, 0.1]),
    feet: pair(foot, HIP), knees: both(UP), toes: both([0.4, 1, 0]), gear: bench(-26, 0, 24, 74),
  };
};

/* ---------- Tirages ---------- */
/* Genou et main du même côté sur le banc, tête à gauche */
const oneArmRow = (hand) => ({
  pelvis: [16, 62.3, 0], back: [-35, 7, 0], headUp: [-1, 0.15, 0], look: [-0.4, -1, 0], shoulders: PROFILE, hips: PROFILE,
  hands: [hand, [-30, TOP + 3, -13]], elbows: [[0.7, 1, 0], [1, 0, 0]],
  feet: [[21, 5, 14], [46, TOP + 5, -9]], knees: [[-1, 0, 0], [-0.2, -1, 0]], toes: [[-1, -0.1, 0], [1, -0.1, 0]],
  gear: [...bench(8, -14, 98, 20), dumbbell(hand, RIGHT)],
});
/* Kettlebell reposée au sol à chaque répétition, main libre sur le banc */
const deadStopRow = (hand) => ({
  pelvis: [16, 46, 0], back: tilt(-70), headUp: tilt(-75), look: tilt(-155), shoulders: PROFILE, hips: PROFILE,
  hands: [hand, [-42, TOP + 3, -13]], elbows: [[0.8, 1, 0], [0.6, 0, -1]],
  feet: pair([12, 5], 12), knees: both([-1, 0.2, 0]), toes: both([-1, -0.1, 0]),
  gear: [...bench(-50, -14, 24, 60), kettlebell(hand)],
});
/* Buste penché, tête à droite : bassin, inclinaison, mains */
export const hinged = (hip, torso, hands, elbows, gear) => ({
  pelvis: [...hip, 0], back: tilt(torso), headUp: tilt(torso - 4), look: tilt(torso + 80), shoulders: PROFILE, hips: PROFILE,
  hands, elbows, feet: pair([0, 5], 10), knees: both(RIGHT), toes: both([1, -0.1, 0]), gear,
});
const bentRow = (hand) => hinged([-14, 56], 48, mirrorZ(hand), mirrorZ([-1, 0.6, 0.25]), mirrorZ(hand).map((h) => dumbbell(h, RIGHT)));
const twoHandRow = (hand) => hinged([-14, 56], 48, mirrorZ(hand), mirrorZ([-0.8, 0.5, 0.6]), [kettlebell([hand[0], hand[1], 0])]);
/* Bras tendus, des haltères sous les épaules jusqu'à la forme en Y */
const yRaise = (lift) => {
  const hip = [-16, 58], back = tilt(78), neck = add([...hip, 0], back, L.torso);
  const goal = add(back.map((v) => v * Math.cos(rad(35))), PROFILE, Math.sin(rad(35)));
  const hand = add([neck[0], neck[1], SHOULDER], unit(mix(DOWN, goal, lift)), 38);
  return hinged(hip, 78, mirrorZ(hand), mirrorZ([0, 0, 1]), mirrorZ(hand).map((h) => dumbbell(h, RIGHT)));
};

/* ---------- Debout ou assis, bras ---------- */
const sitting = {
  pelvis: [0, TOP + 9, 0], hips: PROFILE, feet: pair([28, 5], 9), knees: both([0.5, 1, 0]), toes: both([1, -0.1, 0]),
};
const upright = {
  pelvis: [0, 62.4, 0], hips: PROFILE, feet: pair([0, 5], 8), knees: both(RIGHT), toes: both([1, -0.1, 0]),
};
/* Flexion des avant-bras, coudes fixes. `turn` : 0 = pouce vers le haut, 1 = paume vers le haut */
const curl = (base, gear = []) => (first, second, turn) => {
  const neck = add(base.pelvis, UP, L.torso);
  const arm = (bend, side) => {
    const shoulder = [neck[0], neck[1], side * SHOULDER], elbow = add(shoulder, unit([0.02, -1, side * 0.1]), L.upperArm);
    const hand = add(elbow, tilt(178 - bend), L.forearm), supine = turn * Math.min(1, bend / 80);
    return { hand, elbow: via(shoulder, elbow, hand), weight: dumbbell(hand, unit(mix(tilt(88 - bend), PROFILE, supine))) };
  };
  const arms = [arm(first, 1), arm(second, -1)];
  return {
    ...base, back: UP, look: RIGHT, shoulders: PROFILE,
    hands: arms.map((a) => a.hand), elbows: arms.map((a) => a.elbow), gear: [...gear, ...arms.map((a) => a.weight)],
  };
};
const seat = bench(-2, 0, 24, 74);
/* Assis penché, coude contre l'intérieur de la cuisse, face au spectateur */
const concentrationCurl = (bend) => {
  const pelvis = [0, TOP + 9, 0], back = unit([0.05, 0.62, 0.7]), neck = add(pelvis, back, L.torso);
  const shoulder = add(neck, RIGHT, SHOULDER), elbow = add(shoulder, unit([0.05, -1, 0.1]), L.upperArm), a = rad(bend);
  const hand = add(elbow, unit([-0.45 * Math.sin(a), -Math.cos(a), 0.9 * Math.sin(a)]), L.forearm);
  return {
    pelvis, back, headUp: [0, 0.8, 0.6], ...FACING, look: [0.3, -0.7, 0.7],
    hands: [hand, [-19, 47, 20]], elbows: [via(shoulder, elbow, hand), [-1, 0.3, 0]],
    feet: mirrorX([27, 5, 27]), knees: mirrorX([0.5, 1, 0.3]), toes: mirrorX([0.35, -0.1, 1]),
    gear: [...bench(0, -4, 74, 24), dumbbell(hand, RIGHT)],
  };
};
/* Extension derrière la tête : angle des avant-bras */
const overheadTriceps = (bend) => {
  const neck = add(sitting.pelvis, UP, L.torso), dir = tilt(8 - bend);
  const arm = (side) => {
    const shoulder = [neck[0], neck[1], side * SHOULDER], elbow = add(shoulder, unit([0.14, 1, -side * 0.12]), L.upperArm);
    const hand = add(elbow, unit([dir[0], dir[1], -side * 0.35]), L.forearm);
    return { hand, elbow: via(shoulder, elbow, hand) };
  };
  const arms = [arm(1), arm(-1)], hands = arms.map((a) => a.hand);
  return {
    ...sitting, back: UP, look: RIGHT, shoulders: PROFILE, hands, elbows: arms.map((a) => a.elbow),
    gear: [...seat, kettlebell(middle(hands), dir)],
  };
};
/* Épaules montées vers les oreilles */
const shrug = (lift) => {
  const hands = mirrorX([18, 60.5 + lift, 0]);
  return {
    pelvis: [0, 62.4, 0], back: UP, ...FACING, shrug: lift, hands, elbows: mirrorX([0.3, 0, -1]),
    feet: mirrorX([8, 5, 0]), knees: both(FRONT), toes: both([0, -0.1, 1]), gear: hands.map((h) => dumbbell(h, FRONT)),
  };
};
const standFront = (width = 9) => ({
  pelvis: [0, 62.2, 0], back: UP, ...FACING, feet: mirrorX([width, 5, 0]), knees: both(FRONT), toes: mirrorX([0.2, -0.1, 1]),
});
const lateralRaise = (angle) => {
  const a = rad(angle), hands = mirrorX(add([SHOULDER, 98.2, 0], unit([Math.sin(a), -Math.cos(a), 0.12]), 37.5));
  return { ...standFront(), hands, elbows: mirrorX([Math.cos(a) * 0.3, Math.sin(a) * 0.2, -1]), gear: hands.map((h) => dumbbell(h, FRONT)) };
};
/* Penché, assis au bord du banc : les bras s'ouvrent sur les côtés */
const reverseFly = (open) => {
  const back = tilt(66), neck = add(sitting.pelvis, back, L.torso), a = rad(open);
  const hands = mirrorZ(add([neck[0], neck[1], SHOULDER], [0, -Math.cos(a), Math.sin(a)], 36));
  return {
    ...sitting, back, headUp: tilt(60), look: tilt(140), shoulders: PROFILE, hands,
    elbows: mirrorZ([-0.3, Math.sin(a), Math.cos(a)]), feet: pair([19, 5], 7), gear: [...seat, ...hands.map((h) => dumbbell(h, RIGHT))],
  };
};
const shoulderPress = (hand) => {
  const hands = mirrorX(hand);
  return {
    pelvis: [0, TOP + 9, 0], back: UP, ...FACING, hands, elbows: mirrorX([1, -1, 0.2]),
    feet: mirrorX([17, 5, 28]), knees: mirrorX([0.3, 1, 0.3]), toes: mirrorX([0.3, -0.1, 1]),
    gear: [...bench(0, -8, 24, 60), ...hands.map((h) => dumbbell(h, RIGHT))],
  };
};
const kbPress = (hand) => ({
  ...standFront(11), hands: [hand, [-24, 66, 8]], elbows: [[0.6, -1, 0.1], [-1, 0, -0.4]],
  gear: [kettlebell(hand, [1, -0.55, -0.15])],
});

/* ---------- Relevé turc (moitié) et moulin ---------- */
/* Bassin, angle du buste, bascule des épaules, main au sol et son coude */
const halfGetUp = (hip, torso, roll, support, elbow) => {
  const pelvis = [...hip, 0], back = tilt(torso), neck = add(pelvis, back, L.torso);
  const across = [0, Math.sin(rad(roll)), Math.cos(rad(roll))], hand = add(add(neck, across, SHOULDER), UP, ARM - 0.1);
  return {
    pelvis, back, headUp: tilt(torso * 0.85), look: [0.25, 1, 0.3], shoulders: across, hips: PROFILE,
    hands: [hand, support], elbows: [RIGHT, elbow],
    feet: [[33, 5, 12], [54, 5, -16]], knees: [[0, 1, 0.1], UP], toes: [[1, -0.1, 0], [0.4, 1, 0]],
    gear: [kettlebell(hand, [-0.4, -0.7, 0.8])],
  };
};
/* Face au spectateur, le buste descend sur le côté, le bras chargé reste vertical */
const windmill = (angle) => {
  const pelvis = [angle * 0.13, 56 - angle * 0.015, -angle * 0.05], a = rad(angle), back = [-Math.sin(a), Math.cos(a), 0.12];
  const neck = add(pelvis, unit(back), L.torso), across = unit([Math.cos(a), Math.sin(a), 0]);
  const top = add(neck, across, SHOULDER), low = add(neck, across, -SHOULDER), hand = add(top, UP, ARM - 0.1);
  return {
    pelvis, back, look: [0.2, 0.3 + angle / 60, 1], shoulders: across, hips: RIGHT,
    hands: [hand, add(low, unit([0.02, -1, 0.12]), 37.5)], elbows: [[0, 0, -1], [0, 0, -1]],
    feet: [[23, 5, 0], [-23, 5, 0]], knees: both(FRONT), toes: both([-0.7, -0.1, 0.7]),
    gear: [kettlebell(hand, [0.2, -0.6, -1])],
  };
};

/* ---------- Jambes ---------- */
/* Squat de profil. Les mains gardent leur place devant la poitrine */
const squat = (hip, torso, out, rise) => {
  const pelvis = [...hip, 0], neck = add(pelvis, tilt(torso), L.torso);
  return {
    pelvis, back: tilt(torso), headUp: tilt(torso * 0.5), look: RIGHT, shoulders: PROFILE, hips: PROFILE,
    hands: pair([neck[0] + out, neck[1] + rise], 4), elbows: mirrorZ([0, -1, 0.35]),
    feet: pair([0, 5], 12), knees: mirrorZ([1, 0, 0.4]), toes: mirrorZ([1, -0.1, 0.4]),
  };
};
const gobletSquat = (hip, torso) => {
  const p = squat(hip, torso, 14, -8);
  return { ...p, gear: [kettlebell(middle(p.hands))] };
};
const airSquat = (hip, torso, arms) => {
  const p = squat(hip, torso, 0, 0), neck = add(p.pelvis, p.back, L.torso);
  return { ...p, hands: pair(add(neck, tilt(180 - arms), 38.5), SHOULDER), elbows: both(DOWN) };
};
const sumoSquat = (height, behind) => {
  const pelvis = [0, height, -behind], back = unit([0, 1, behind / 26]), neck = add(pelvis, back, L.torso);
  const hands = mirrorX([3, neck[1] - 36.5, neck[2] + 3]);
  return {
    pelvis, back, headUp: UP, ...FACING, hands, elbows: mirrorX([1, 0, 0]),
    feet: mirrorX([33, 5, 0]), knees: mirrorX([1, 0.2, 0.7]), toes: mirrorX([0.7, -0.1, 0.7]), gear: [kettlebell(middle(hands))],
  };
};
const hang = (neck, half = 17) => pair([neck[0], neck[1] - 38], half);
const withDumbbells = (p, extra = []) => ({ ...p, gear: [...extra, ...p.hands.map((h) => dumbbell(h, RIGHT))] });
const bulgarian = (hip, torso) => {
  const pelvis = [...hip, 0], neck = add(pelvis, tilt(torso), L.torso);
  return withDumbbells({
    pelvis, back: tilt(torso), headUp: UP, look: RIGHT, shoulders: PROFILE, hips: PROFILE,
    hands: hang(neck), elbows: both([-1, 0, 0]),
    feet: [[25, 5, 7], [-38, TOP + 5, -7]], knees: [[1, 0.2, 0], [0.2, -1, 0]], toes: [[1, -0.1, 0], [-1, -0.1, 0]],
  }, bench(-46, 0, 24, 70));
};
/* Montée sur le banc, de 0 (au sol) à 1 (debout dessus) */
const stepUp = (k) => {
  const lean = 14 * Math.sin(Math.PI * Math.min(1, k + 0.12)), pelvis = [27 * k, 62.2 + TOP * k, 0];
  return withDumbbells({
    pelvis, back: tilt(lean), look: RIGHT, shoulders: PROFILE, hips: PROFILE,
    hands: hang(add(pelvis, tilt(lean), L.torso)), elbows: both([-1, 0, 0]),
    feet: [[27, TOP + 5, HIP], [27 * k, 5 + TOP * k, -HIP]], knees: both(RIGHT), toes: both([1, -0.1, 0]),
  }, bench(30, 0, 26, 74));
};
/* Omoplates sur le bord du banc : angle du buste sous l'horizontale */
const thrustBase = (drop) => {
  const neck = [-36, TOP + 9, 0], pelvis = add(neck, tilt(90 + drop), L.torso);
  return {
    neck, pelvis, back: sub(neck, pelvis), headUp: [-1, 0.5, 0], look: [0.6, 1, 0], shoulders: PROFILE, hips: PROFILE,
    knees: both(UP), toes: both([1, -0.1, 0]), gear: bench(-46, 0, 24, 90),
  };
};
const hipThrust = (drop) => {
  const p = thrustBase(drop), normal = tilt(drop), load = add(add(p.pelvis, normal, 13), p.back, 0.06);
  return {
    ...p, hands: pair(load, 11), elbows: mirrorZ([0, 0.3, 1]), feet: pair([31, 5], 10),
    gear: [...p.gear, dumbbell(load, PROFILE)],
  };
};
const singleHipThrust = (drop) => {
  const p = thrustBase(drop), knee = add([p.pelvis[0], p.pelvis[1], -HIP], tilt(-12), L.thigh), foot = add(knee, tilt(85), L.shin);
  return {
    ...p, hands: mirrorZ([-38, TOP + 3, 43]), elbows: mirrorZ([1, 0, 0.3]), feet: [[31, 5, HIP], foot],
    knees: [UP, via([p.pelvis[0], p.pelvis[1], -HIP], knee, foot)], toes: [[1, -0.1, 0], [0.7, 0.7, 0]],
  };
};
/* Pointe du pied au bord d'une marche : hauteur de la cheville */
const singleCalfRaise = (ankle) => {
  const toe = [9, 17], x = toe[0] - Math.sqrt(L.foot ** 2 - (ankle - toe[1]) ** 2), pelvis = [x, ankle + 57.6, 0];
  const hand = [pelvis[0], pelvis[1] - 1.5, 17];
  return {
    pelvis, back: UP, look: RIGHT, shoulders: PROFILE, hips: PROFILE,
    hands: [hand, [32, 98, -14]], elbows: [[-1, 0, 0], [0, -1, -0.3]],
    feet: [[x, ankle, HIP], [x - 20, ankle + 16, -HIP]], knees: both(RIGHT), toes: [[toe[0] - x, toe[1] - ankle, 0], [-0.7, -0.7, 0]],
    gear: [box([20, 7, 0], [26, 14, 50], "wood"), box([36, 60, 0], [4, 120, 70], "wall"), dumbbell(hand, RIGHT)],
  };
};
/* Swing : bassin, buste, angle des bras (180 = vers le bas, 90 = devant, 240 = entre les jambes) */
const swing = (hip, torso, arms) => {
  const pelvis = [...hip, 0], neck = add(pelvis, tilt(torso), L.torso), dir = tilt(arms), hand = add(neck, dir, 36.8);
  return {
    pelvis, back: tilt(torso), headUp: tilt(torso * 0.85), look: tilt(torso * 0.85 + 82), shoulders: PROFILE, hips: PROFILE,
    hands: pair(hand, 3), elbows: mirrorZ([0, 0, 1]), feet: pair([0, 5], 15), knees: mirrorZ([1, 0, 0.3]),
    toes: mirrorZ([1, -0.1, 0.2]), gear: [kettlebell(hand, dir)],
  };
};
/* Sur une jambe : le buste et la jambe libre basculent ensemble */
const singleLegRdl = (hip, angle) => {
  const pelvis = [...hip, 0], neck = add(pelvis, tilt(angle), L.torso), hand = [neck[0], neck[1] - 38.8, SHOULDER];
  return {
    pelvis, back: tilt(angle), look: tilt(angle + 85), shoulders: PROFILE, hips: PROFILE,
    hands: [hand, add([neck[0], neck[1], -SHOULDER], unit([0, -1, -0.5 - angle / 120]), 38)], elbows: both([-1, 0, 0]),
    feet: [add([pelvis[0], pelvis[1], HIP], tilt(184 + angle * 0.97), 57), [0, 5, -HIP]], knees: [[0.5, -1, 0], RIGHT],
    toes: [tilt(110 + angle * 0.9), [1, -0.1, 0]], gear: [kettlebell(hand)],
  };
};

export const MAISON = {
  benchPress: {
    title: "Développé couché aux haltères",
    names: ["bench press", "developpe couche halteres"],
    build: benchPress, view: [0.75, 0.55, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [[-29, 78, 14]], move: 1200, hold: 400, text: "Sur le banc, pieds au sol, omoplates serrées, haltères au-dessus de la poitrine." },
      { at: [[-18, 57, 26]], move: 1900, hold: 300, text: "Descends à hauteur de poitrine, coudes à environ 45° du buste." },
    ],
    tip: "Les avant-bras restent verticaux et les omoplates collées au banc.",
  },
  kbBenchPress: {
    title: "Développé couché à une kettlebell",
    names: ["single arm kettlebell bench press"],
    build: kbBenchPress, view: [0.75, 0.55, 1], trace: ["hand0"],
    steps: [
      { at: [[-29, 78, 14]], move: 1200, hold: 400, text: "Un bras tendu, la boule posée sur l'extérieur de l'avant-bras, poignet droit." },
      { at: [[-18, 57, 24]], move: 1900, hold: 300, text: "Descends lentement, coude à environ 45° du buste." },
    ],
    tip: "Serre les abdos : le bassin et les épaules ne tournent pas.",
  },
  squeezePress: {
    title: "Développé haltères serrés",
    names: ["squeeze press"],
    build: squeezePress, view: [0.75, 0.55, 1], trace: ["hand0"],
    steps: [
      { at: [[-29, 78, 5.7]], move: 1300, hold: 400, text: "Paumes face à face, haltères pressés l'un contre l'autre." },
      { at: [[-22, 56, 5.7]], move: 1900, hold: 300, text: "Descends jusqu'au sternum sans relâcher la pression." },
    ],
    tip: "Les haltères restent collés du début à la fin.",
  },
  fly: {
    title: "Écarté couché aux haltères",
    names: ["fly"],
    build: fly, view: [1, 0.45, 0.7], trace: ["hand0", "hand1"],
    steps: [
      { at: [8], move: 1500, hold: 400, text: "Haltères au-dessus de la poitrine, coudes légèrement fléchis." },
      { at: [84], move: 2100, hold: 400, text: "Ouvre les bras jusqu'à la hauteur du banc, puis referme." },
    ],
    tip: "L'angle des coudes ne change pas : seules les épaules bougent.",
  },
  skullCrusher: {
    title: "Extension des triceps couché",
    names: ["skull crusher"],
    build: skullCrusher, view: [0.5, 0.4, 1], trace: ["hand0"],
    steps: [
      { at: [5], move: 1300, hold: 400, text: "Bras tendus au-dessus de la poitrine, paumes face à face." },
      { at: [118], move: 1900, hold: 300, text: "Plie seulement les coudes : les haltères passent de chaque côté de la tête." },
    ],
    tip: "Le haut des bras reste vertical et immobile.",
  },
  pullover: {
    title: "Pull-over à l'haltère",
    names: ["pullover"],
    build: pullover, view: [0.4, 0.35, 1], trace: ["hand0"],
    steps: [
      { at: [4], move: 1500, hold: 400, text: "Un haltère tenu à deux mains au-dessus de la poitrine, bras presque tendus." },
      { at: [98], move: 2100, hold: 500, text: "Descends derrière la tête jusqu'à sentir l'étirement, puis ramène." },
    ],
    tip: "Les coudes ne plient pas davantage et le bas du dos ne se cambre pas.",
  },
  benchLegRaise: {
    title: "Relevés de jambes sur le banc",
    names: ["bench leg raise"],
    build: benchLegRaise, view: [0.4, 0.35, 1], trace: ["foot0"],
    steps: [
      { at: [4], move: 2200, hold: 200, text: "Mains accrochées au banc derrière la tête, jambes tendues." },
      { at: [86], move: 1500, hold: 400, text: "Monte les jambes à la verticale, puis redescends lentement." },
    ],
    tip: "Le bas du dos reste plaqué. S'il se décolle, descends moins bas.",
  },
  legCurl: {
    title: "Leg curl couché, haltère entre les pieds",
    names: ["leg curl"],
    build: legCurl, view: [0.4, 0.35, 1], trace: ["foot0"],
    steps: [
      { at: [92], move: 2200, hold: 300, text: "À plat ventre, genoux au bord du banc, l'haltère serré entre les pieds." },
      { at: [-8], move: 1500, hold: 700, text: "Plie les genoux pour amener l'haltère vers les fesses." },
    ],
    tip: "Les hanches restent collées au banc. Commence léger.",
  },
  declinePushup: {
    title: "Pompes pieds sur le banc",
    names: ["decline push up"],
    build: declinePushup, view: [0.35, 0.3, 1], trace: ["neck"],
    steps: [
      { at: [40], move: 1200, hold: 400, text: "Pieds sur le banc, mains au sol un peu plus larges que les épaules." },
      { at: [15], move: 1700, hold: 300, text: "Descends la poitrine près du sol, corps droit." },
    ],
    tip: "Le bassin ne tombe pas : tête, dos et jambes restent alignés.",
  },
  pushup: {
    title: "Pompes au sol",
    names: ["push up", "push ups", "pompes"],
    build: floorPushup, view: [0.35, 0.3, 1], trace: ["neck"],
    steps: [
      { at: [40], move: 1200, hold: 400, text: "Mains un peu plus larges que les épaules, corps droit." },
      { at: [14], move: 1700, hold: 300, text: "Descends la poitrine près du sol, puis pousse." },
    ],
    tip: "Serre les abdos et les fessiers pour garder le corps droit.",
  },
  inclinePushup: {
    title: "Pompes mains sur le banc",
    names: ["incline push up"],
    build: inclinePushup, view: [0.35, 0.3, 1], trace: ["neck"],
    steps: [
      { at: [70], move: 1200, hold: 400, text: "Mains sur le bord du banc, corps droit." },
      { at: [46], move: 1700, hold: 300, text: "Descends la poitrine vers le banc, puis pousse." },
    ],
    tip: "C'est la version la plus facile : elle termine la série.",
  },
  plankDrag: {
    title: "Planche, kettlebell tirée sous le corps",
    names: ["plank kettlebell drag"],
    build: plankDrag, view: [-0.35, 0.6, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [0, 1, 15], move: 1100, hold: 300, text: "En planche, attrape la kettlebell avec la main du côté opposé." },
      { at: [0, 1, -15], move: 1400, hold: 300, text: "Fais-la glisser sous la poitrine jusqu'à l'autre côté." },
      { at: [1, 0, -15], move: 1100, hold: 300, text: "Repose cette main, puis attrape avec l'autre." },
      { at: [1, 0, 15], move: 1400, hold: 300, text: "Ramène-la de l'autre côté." },
    ],
    tip: "Pieds écartés : les hanches restent face au sol.",
  },
  benchDip: {
    title: "Dips sur le banc",
    names: ["bench dip"],
    build: benchDip, view: [0.45, 0.25, 1], trace: ["pelvis"],
    steps: [
      { at: [35], move: 1200, hold: 400, text: "Mains au bord du banc, jambes tendues devant, talons au sol." },
      { at: [22], move: 1700, hold: 300, text: "Plie les coudes vers l'arrière jusqu'à environ 90°." },
    ],
    tip: "Épaules basses et dos près du banc. Arrête si l'avant de l'épaule tire.",
  },
  oneArmRow: {
    title: "Tirage haltère à un bras",
    names: ["single arm dumbbell row", "single arm row", "one arm dumbbell row", "tirage haltere a un bras", "tirage haltere"],
    build: oneArmRow, view: [-0.25, 0.3, 1], trace: ["hand0"],
    steps: [
      { at: [[-20, 31, 14]], move: 1800, hold: 400, text: "Genou et main du même côté sur le banc, dos plat, bras tendu." },
      { at: [[1, 56, 16]], move: 1300, hold: 800, text: "Tire l'haltère vers la hanche, coude près du corps." },
    ],
    tip: "Serre l'omoplate en haut, sans tourner le buste.",
  },
  bentRow: {
    title: "Rowing buste penché aux haltères",
    names: ["bent over dumbbell row", "bent over row"],
    build: bentRow, view: [0.5, 0.25, 1], trace: ["hand0"],
    steps: [
      { at: [[13, 42.5, 14]], move: 1800, hold: 400, text: "Buste penché, dos plat, genoux légèrement fléchis, bras tendus." },
      { at: [[0, 60, 16]], move: 1300, hold: 800, text: "Tire les deux haltères vers le nombril, coudes serrés." },
    ],
    tip: "Le buste garde la même inclinaison du début à la fin.",
  },
  deadStopRow: {
    title: "Rowing kettlebell avec arrêt au sol",
    names: ["kettlebell dead stop row"],
    build: deadStopRow, view: [-0.25, 0.3, 1], trace: ["hand0"],
    steps: [
      { at: [[-18, 20, 13]], move: 1700, hold: 700, text: "Une main sur le banc, dos plat. La kettlebell repose complètement au sol." },
      { at: [[1, 45, 15]], move: 1200, hold: 700, text: "Tire-la vers la hanche, coude près du corps." },
    ],
    tip: "Repars de zéro à chaque répétition, sans élan.",
  },
  twoHandRow: {
    title: "Rowing kettlebell à deux mains",
    names: ["two hand kettlebell row"],
    build: twoHandRow, view: [0.5, 0.25, 1], trace: ["hand0"],
    steps: [
      { at: [[13, 43, 3]], move: 1700, hold: 400, text: "Buste penché, dos plat, kettlebell tenue à deux mains, bras tendus." },
      { at: [[7, 64, 3]], move: 1200, hold: 700, text: "Tire-la vers le bas du sternum." },
    ],
    tip: "Les coudes remontent le long du corps, le dos ne s'arrondit pas.",
  },
  yRaise: {
    title: "Élévation en Y, buste penché",
    names: ["bent over y raise"],
    build: yRaise, view: [0.9, 0.55, 0.8], trace: ["hand0", "hand1"],
    steps: [
      { at: [0], move: 1900, hold: 400, text: "Buste presque à l'horizontale, bras pendants, pouces vers l'avant." },
      { at: [1], move: 1500, hold: 900, text: "Monte les bras tendus en diagonale pour former un Y." },
    ],
    tip: "Très léger : ce sont les omoplates qui travaillent, pas l'élan.",
  },
  alternatingCurl: {
    title: "Curl alterné aux haltères",
    names: ["alternating dumbbell curl"],
    build: curl(upright), view: [0.9, 0.2, 0.9], trace: ["hand0", "hand1"],
    steps: [
      { at: [135, 0, 1], move: 1400, hold: 400, text: "Monte un haltère en tournant la paume vers le haut." },
      { at: [0, 0, 1], move: 1600, hold: 200, text: "Redescends en contrôlant." },
      { at: [0, 135, 1], move: 1400, hold: 400, text: "Puis l'autre bras." },
      { at: [0, 0, 1], move: 1600, hold: 200, text: "Redescends, et recommence." },
    ],
    tip: "Les coudes restent le long du corps et le buste ne balance pas.",
  },
  hammerCurl: {
    title: "Curl marteau",
    names: ["hammer curl"],
    build: curl(upright), view: [0.9, 0.2, 0.9], trace: ["hand0", "hand1"],
    steps: [
      { at: [0, 0, 0], move: 1700, hold: 300, text: "Bras le long du corps, paumes face à face." },
      { at: [130, 130, 0], move: 1300, hold: 500, text: "Monte les deux haltères sans tourner les poignets, pouces vers le haut." },
    ],
    tip: "Seuls les avant-bras bougent.",
  },
  seatedCurl: {
    title: "Curl assis aux haltères",
    names: ["seated dumbbell curl", "seated curl"],
    build: curl(sitting, seat), view: [0.9, 0.2, 0.9], trace: ["hand0", "hand1"],
    steps: [
      { at: [0, 0, 1], move: 1700, hold: 300, text: "Assis, dos droit, bras tendus le long du corps." },
      { at: [135, 135, 1], move: 1300, hold: 500, text: "Monte les haltères en tournant les paumes vers le haut." },
    ],
    tip: "Les coudes restent immobiles.",
  },
  curl21: {
    title: "Curl 21",
    names: ["curl 21s"],
    build: curl(upright), view: [0.9, 0.2, 0.9], trace: ["hand0", "hand1"],
    steps: [
      { at: [0, 0, 1], move: 1500, hold: 300, text: "Départ bras tendus." },
      { at: [90, 90, 1], move: 1200, hold: 500, text: "7 répétitions de la moitié basse : jusqu'à 90°." },
      { at: [138, 138, 1], move: 1100, hold: 500, text: "7 de la moitié haute : de 90° aux épaules." },
      { at: [0, 0, 1], move: 1700, hold: 300, text: "Enfin 7 complètes : redescends tout en bas…" },
      { at: [138, 138, 1], move: 1500, hold: 400, text: "… puis remonte tout en haut." },
    ],
    tip: "Les 21 répétitions s'enchaînent sans pause : prends léger.",
  },
  concentrationCurl: {
    title: "Curl concentré",
    names: ["concentration curl"],
    build: concentrationCurl, view: [0.25, 0.25, 1], trace: ["hand0"],
    steps: [
      { at: [4], move: 1900, hold: 300, text: "Assis, penché en avant, coude calé contre l'intérieur de la cuisse." },
      { at: [135], move: 1300, hold: 700, text: "Monte l'haltère vers l'épaule sans décoller le coude." },
    ],
    tip: "Le haut du bras ne bouge pas.",
  },
  overheadTriceps: {
    title: "Extension des triceps au-dessus de la tête",
    // Le second nom est celui d'un programme collé où la fin manque
    names: ["kettlebell overhead triceps extension", "kettlebell overhead triceps ex"],
    build: overheadTriceps, view: [0.5, 0.2, 1], trace: ["hand0"],
    steps: [
      { at: [6], move: 1400, hold: 400, text: "Kettlebell tenue à deux mains par les cornes, bras tendus au-dessus de la tête." },
      { at: [128], move: 1900, hold: 300, text: "Plie seulement les coudes : la kettlebell descend derrière la nuque." },
    ],
    tip: "Les coudes restent serrés et pointés vers l'avant et le haut.",
  },
  shrug: {
    title: "Haussement d'épaules",
    names: ["haussements d epaules halteres ou barre", "shrug"],
    build: shrug, view: [0.3, 0.12, 1], trace: ["hand0", "hand1"], small: 5,
    steps: [
      { at: [0], move: 1900, hold: 300, text: "Debout, haltères le long du corps, bras tendus." },
      { at: [7], move: 1000, hold: 1000, text: "Monte les épaules vers les oreilles. Tiens 1 seconde." },
    ],
    tip: "Tout droit vers le haut, sans rouler les épaules ni plier les coudes.",
  },
  lateralRaise: {
    title: "Élévation latérale",
    names: ["lateral raise"],
    build: lateralRaise, view: [0.35, 0.15, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [10], move: 1800, hold: 300, text: "Debout, haltères le long du corps, coudes à peine fléchis." },
      { at: [88], move: 1400, hold: 500, text: "Monte les bras sur les côtés jusqu'à l'horizontale." },
    ],
    tip: "Pas plus haut que les épaules, et sans élan.",
  },
  reverseFly: {
    title: "Oiseau, buste penché",
    names: ["bent over reverse fly"],
    build: reverseFly, view: [1, 0.45, 0.6], trace: ["hand0", "hand1"],
    steps: [
      { at: [6], move: 1800, hold: 300, text: "Assis au bord du banc, buste penché, bras pendants." },
      { at: [84], move: 1400, hold: 600, text: "Ouvre les bras sur les côtés en serrant les omoplates." },
    ],
    tip: "Le buste ne se relève pas.",
  },
  shoulderPress: {
    title: "Développé épaules assis",
    names: ["overhead press", "seated dumbbell shoulder press"],
    build: shoulderPress, view: [0.35, 0.15, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [[31, 91, 5]], move: 1800, hold: 400, text: "Assis, dos droit, haltères à hauteur d'oreilles, paumes vers l'avant." },
      { at: [[13, 112.5, 3]], move: 1400, hold: 500, text: "Pousse au-dessus de la tête : les haltères se rapprochent." },
    ],
    tip: "Serre les abdos pour ne pas cambrer.",
  },
  kbPress: {
    title: "Développé kettlebell à un bras",
    names: ["single arm kettlebell press"],
    build: kbPress, view: [0.45, 0.15, 1], trace: ["hand0"],
    steps: [
      { at: [[11, 96, 13]], move: 1800, hold: 500, text: "Poing sous le menton, avant-bras vertical, coude près du corps." },
      { at: [[14, 136.5, 0]], move: 1400, hold: 600, text: "Pousse à la verticale jusqu'au bras tendu près de l'oreille." },
    ],
    tip: "Abdos et fessiers serrés : le buste ne penche pas.",
  },
  halfGetUp: {
    title: "Demi-relevé turc",
    names: ["half turkish get up"],
    build: halfGetUp, view: [0.5, 0.4, 1], trace: ["neck", "pelvis"],
    steps: [
      { at: [[0, 9], -90, 0, [-52, 4, -46], [0, 0.3, -1]], move: 1600, hold: 600, text: "Sur le dos, kettlebell à bout de bras, genou du même côté plié." },
      { at: [[0, 9], -52, 32, [-24, 4, -28], [-1, -0.6, -0.4]], move: 1700, hold: 700, text: "Roule sur le coude opposé, le bras chargé reste vertical." },
      { at: [[0, 9], -36, 25, [-37, 4, -27], [0, 0.2, -1]], move: 1500, hold: 700, text: "Pousse sur la main pour tendre le bras." },
      { at: [[3, 25], -62, 30, [-37, 4, -27], [0, 0.2, -1]], move: 1400, hold: 900, text: "Décolle les hanches, puis redescends par les mêmes étapes." },
    ],
    tip: "Garde les yeux sur la kettlebell. Si ta nuque tire, regarde devant toi.",
  },
  windmill: {
    title: "Moulin à la kettlebell",
    names: ["kettlebell windmill"],
    build: windmill, view: [0.15, 0.15, 1], trace: ["hand1", "pelvis"],
    steps: [
      { at: [0], move: 2000, hold: 500, text: "Kettlebell bras tendu en l'air, pieds écartés, pointes tournées du côté opposé." },
      { at: [76], move: 2400, hold: 600, text: "Pousse la hanche sous la kettlebell, la main libre glisse le long de la jambe." },
    ],
    tip: "Le bras chargé reste vertical. Descends seulement tant que le dos reste plat.",
  },
  gobletSquat: {
    title: "Goblet squat",
    names: ["kettlebell goblet squat", "goblet squat"],
    build: gobletSquat, view: [0.9, 0.2, 0.9], trace: ["pelvis"],
    steps: [
      { at: [[0, 61.2], 3], move: 1400, hold: 400, text: "Charge tenue contre la poitrine, pieds un peu plus larges que les épaules." },
      { at: [[-14, 29], 24], move: 2000, hold: 500, text: "Descends entre les jambes, buste droit, talons au sol." },
    ],
    tip: "Les genoux suivent la direction des pieds.",
  },
  airSquat: {
    title: "Squat au poids du corps",
    names: ["air squat", "air squats", "squat au poids du corps"],
    build: airSquat, view: [0.9, 0.2, 0.9], trace: ["pelvis"],
    steps: [
      { at: [[0, 61.2], 3, 8], move: 1200, hold: 300, text: "Debout, pieds largeur d'épaules." },
      { at: [[-15, 31], 34, 92], move: 1500, hold: 300, text: "Descends en reculant les fesses, bras devant pour l'équilibre." },
    ],
    tip: "Arrête la série dès que le buste s'affaisse ou que les talons décollent.",
  },
  sumoSquat: {
    title: "Squat sumo à la kettlebell",
    names: ["kettlebell sumo squat"],
    build: sumoSquat, view: [0.4, 0.2, 1], trace: ["pelvis"],
    steps: [
      { at: [55.5, 1], move: 1400, hold: 400, text: "Pieds larges, pointes ouvertes à 45°, kettlebell entre les jambes." },
      { at: [35, 6], move: 1900, hold: 500, text: "Descends jusqu'à ce que les cuisses soient parallèles au sol." },
    ],
    tip: "Genoux dans l'axe des pieds, buste droit.",
  },
  bulgarianSquat: {
    title: "Fente bulgare",
    names: ["bulgarian split squat", "fente bulgare"],
    build: bulgarian, view: [0.45, 0.2, 1], trace: ["pelvis"],
    steps: [
      { at: [[1, 57], 5], move: 1400, hold: 400, text: "Pied arrière sur le banc, pied avant loin devant." },
      { at: [[-3, 34], 12], move: 1900, hold: 500, text: "Descends à la verticale jusqu'à la cuisse avant parallèle au sol." },
    ],
    tip: "Pousse dans le talon avant. Le genou suit la direction du pied.",
  },
  stepUp: {
    title: "Montée sur banc",
    names: ["step up"],
    build: stepUp, view: [0.45, 0.2, 1], trace: ["pelvis"],
    steps: [
      { at: [0], move: 1900, hold: 400, text: "Pose tout le pied sur le banc, un haltère dans chaque main." },
      { at: [1], move: 1700, hold: 600, text: "Monte en poussant dans le talon, puis redescends en contrôlant." },
    ],
    tip: "La jambe arrière ne donne pas d'élan.",
  },
  hipThrust: {
    title: "Hip thrust",
    names: ["hip thrust", "barbell hip thrust"],
    build: hipThrust, view: [0.4, 0.3, 1], trace: ["pelvis"],
    steps: [
      { at: [40], move: 1700, hold: 300, text: "Omoplates au bord du banc, pieds au sol, charge sur le bassin." },
      { at: [0], move: 1200, hold: 1500, text: "Monte les hanches jusqu'à l'alignement épaules-genoux. Tiens 2 secondes." },
    ],
    tip: "Serre les fessiers en haut, menton rentré, sans cambrer.",
  },
  singleHipThrust: {
    title: "Hip thrust sur une jambe",
    names: ["single leg hip thrust"],
    build: singleHipThrust, view: [0.4, 0.3, 1], trace: ["pelvis"],
    steps: [
      { at: [36], move: 1700, hold: 300, text: "Omoplates au bord du banc, un pied au sol, l'autre genou vers la poitrine." },
      { at: [0], move: 1200, hold: 1500, text: "Monte les hanches jusqu'à l'alignement épaules-genou. Tiens 2 secondes." },
    ],
    tip: "Le bassin reste droit : il ne penche pas du côté de la jambe levée.",
  },
  singleCalfRaise: {
    title: "Mollet sur une jambe",
    names: ["single leg calf raise"],
    build: singleCalfRaise, view: [0.45, 0.12, 1], trace: ["foot0", "pelvis"], small: 6,
    steps: [
      { at: [12], move: 2400, hold: 400, text: "Avant du pied au bord d'une marche. Le talon descend sous le bord." },
      { at: [25], move: 1200, hold: 1000, text: "Monte sur la pointe. Tiens 1 seconde." },
    ],
    tip: "Une main sur un appui : l'équilibre ne doit pas limiter le mollet.",
  },
  kbSwing: {
    title: "Swing à la kettlebell",
    names: ["swings", "kettlebell swing", "kettlebell swings"],
    build: swing, view: [0.45, 0.15, 1], trace: ["hand0", "pelvis"],
    steps: [
      { at: [[-17, 53], 66, 236], move: 800, hold: 100, text: "Recule les hanches, dos plat : la kettlebell passe entre les jambes." },
      { at: [[1, 61], -2, 92], move: 800, hold: 150, text: "Tends les hanches d'un coup : elle monte à hauteur des épaules." },
    ],
    tip: "Ce n'est pas un squat : les bras guident, les hanches lancent.",
  },
  singleLegRdl: {
    title: "Soulevé de terre roumain sur une jambe",
    names: ["single leg kettlebell romanian deadlift", "souleve de terre unijambiste", "single leg rdl"],
    build: singleLegRdl, view: [0.45, 0.2, 1], trace: ["hand0", "foot0"],
    steps: [
      { at: [[1, 62.3], 2], move: 1700, hold: 500, text: "Debout sur une jambe, charge dans la main opposée." },
      { at: [[-11, 59], 82], move: 2200, hold: 600, text: "Le buste descend pendant que la jambe libre monte derrière." },
    ],
    tip: "Les hanches restent face au sol et le dos plat.",
  },
};
