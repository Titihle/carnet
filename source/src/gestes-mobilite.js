/* Gestes de mobilité et d'étirement : positions, puis catalogue.
   `gear` : objets autour du corps. Une boîte (centre, taille) ou une tige (deux
   extrémités, rayon) ; leur ordre reste le même pendant tout le geste. */
import { ARM, HIP, L, LEG, PROFILE, SHOULDER, add, both, pair, rad, reach, sub, tilt, unit, via } from "./squelette.js";
import { QUAD, quadruped } from "./gestes-renfo.js";

const UP = [0, 1, 0], FRONT = [0, 0, 1];
const box = (at, size, color) => ({ kind: "box", at, size, color });
const rod = (from, to, radius, color) => ({ kind: "rod", from, to, radius, color });
const wallRight = (face, z = 0) => box([face + 2, 60, z], [4, 120, 70], "wall");
const stool = (x, z, top) => box([x, top / 2, z], [32, top, 34], "wood");
const stick = (a, b) => rod(a, b, 1.2, "wood");

/* Buste face au spectateur, tourné de `deg` vers la droite de l'écran */
const turned = (deg) => ({ look: [Math.sin(rad(deg)), 0, Math.cos(rad(deg))], shoulders: [Math.cos(rad(deg)), 0, -Math.sin(rad(deg))] });
/* Debout, de profil : inclinaison du buste, mains sur les hanches par défaut */
const onHips = (pelvis, half = 13) => [[pelvis[0], pelvis[1] + 5, half], [pelvis[0], pelvis[1] + 5, -half]];
const flat = both([1, -0.1, 0]);

/* À quatre pattes. `turn` : rotation du buste, `arm` : direction du bras mobile */
const threadNeedle = (height, turn, arm, head) => {
  const [px, py] = QUAD.pelvis;
  const neck = [px - Math.sqrt(L.torso ** 2 - (py - height) ** 2), height, 0];
  const near = [0, Math.sin(rad(turn)), Math.cos(rad(turn))];
  const far = add(neck, near, -SHOULDER);
  return {
    ...quadruped, back: sub(neck, QUAD.pelvis), headUp: tilt(-90 + head),
    look: [-0.2, -Math.cos(rad(turn)), Math.sin(rad(turn))], shoulders: near,
    hands: [[-22, 4, 14], reach(far, [0, Math.sin(rad(arm)), Math.cos(rad(arm))], ARM - 0.5)],
    elbows: [[-0.4, 0.2, 1], [1, 0.4, 0]],
  };
};

/* Fente basse, une main au sol, l'autre bras s'ouvre vers le plafond */
const lungeOpen = (open) => {
  const pelvis = [0, 27, 0], back = tilt(64), neck = add(pelvis, back, L.torso);
  const turn = rad(78 * open), arm = rad(-90 + 180 * open);
  const near = [0, Math.sin(turn), Math.cos(turn)];
  return {
    pelvis, back, headUp: tilt(72), look: [0.35, -Math.cos(turn), Math.sin(turn)], shoulders: near, hips: PROFILE,
    hands: [reach(add(neck, near, SHOULDER), [0.05, Math.sin(arm), Math.cos(arm)], ARM - 0.2), [36, 4, -13]],
    elbows: both([-1, 0, 0]),
    feet: [[32, 5, HIP], [-55, 12, -HIP]], knees: both([0.2, 1, 0]), toes: [[1, -0.1, 0], [0.3, -1, 0]],
  };
};

/* Fente à genoux, de profil : avancée du bassin */
const kneelingLunge = (forward) => {
  const pelvis = [forward, 5 + Math.sqrt(L.thigh ** 2 - forward ** 2), 0];
  return {
    pelvis, back: tilt(-2), look: [1, 0, 0], shoulders: PROFILE, hips: PROFILE,
    hands: onHips(pelvis), elbows: both([-1, 0, 0]),
    feet: [[-L.shin, 5, HIP], [30, 5, -HIP]], knees: [[0, -1, 0], [0, 1, 0]], toes: [[-1, -0.1, 0], [1, -0.1, 0]],
  };
};

/* 90/90 : les genoux tombent d'un côté (-1) ou de l'autre (1), pieds fixes */
const ninety = (side, lean) => {
  const pelvis = [0, 9, 0], t = turned(62 * side), tip = rad(lean);
  const back = [t.look[0] * Math.sin(tip), Math.cos(tip), t.look[2] * Math.sin(tip)];
  const neck = add(pelvis, back, L.torso), hand = add(add(neck, t.look, 26), UP, -14 - lean * 0.12);
  const drop = rad(88 * side), pole = [Math.sin(drop), Math.cos(drop), 0];
  return {
    pelvis, back, ...t, headUp: add(back, UP), hips: turned(40 * side).shoulders,
    hands: [add(hand, t.shoulders, 5), add(hand, t.shoulders, -5)], elbows: both([0, -1, 0]),
    feet: [[30, 5, 28], [-30, 5, 28]], knees: both(pole),
    toes: [[0.6 - 0.3 * side, 0, 1], [-0.6 - 0.3 * side, 0, 1]],
  };
};

/* Sur le dos, sangle au pied : angle de la jambe tendue au-dessus du sol */
const strap = (angle) => {
  const pelvis = [0, 9, 0], dir = tilt(90 - angle), foot = add([0, 9, HIP], dir, LEG - 0.1);
  const sole = add(foot, dir, 3), hands = [[-12, 30, 12], [-12, 30, 0]];
  return {
    pelvis, back: [-1, 0, 0], look: UP, shoulders: PROFILE, hips: PROFILE,
    hands, elbows: [[1, -1, 0.6], [1, -1, -0.6]],
    feet: [foot, [30, 5, -HIP]], knees: both(UP), toes: [tilt(-angle), [1, -0.1, 0]],
    gear: hands.map((h) => rod(h, sole, 0.8, "band")),
  };
};

/* Avant-bras contre un montant : rotation du buste, hauteur du coude */
const pecWall = (turn, height) => {
  const elbow = [32, 95 + height, -2], rise = Math.asin(Math.max(-0.9, Math.min(0.9, height / L.upperArm)));
  const out = [Math.cos(rise) * Math.cos(rad(turn)), Math.sin(rise), -Math.cos(rise) * Math.sin(rad(turn))];
  const t = turned(-turn * 0.9), shoulder = add(elbow, out, -L.upperArm), neck = add(shoulder, t.shoulders, -SHOULDER);
  const pelvis = add(neck, UP, -L.torso), hand = add(elbow, UP, L.forearm);
  return {
    pelvis, back: UP, ...t, hips: turned(-turn * 0.6).shoulders,
    hands: [hand, add(add(pelvis, t.shoulders, -13), UP, 5)], elbows: [via(shoulder, elbow, hand), [-1, 0, -0.6]],
    feet: [[8, 5, 4], [-10, 5, 8]], knees: both(FRONT), toes: both([-0.3, -0.1, 1]),
    gear: [box([34, 62, -9.5], [12, 124, 8], "wall")],
  };
};

/* Bâton tenu large, bras tendus : 165 = devant les cuisses, 0 = au-dessus, négatif = derrière */
const dislocate = (angle) => {
  const pelvis = [0, 62, 0], neck = add(pelvis, UP, L.torso), grip = 34;
  const at = add(neck, tilt(angle), Math.sqrt((ARM - 0.1) ** 2 - (grip - SHOULDER) ** 2));
  return {
    pelvis, back: UP, look: [1, 0, 0], shoulders: PROFILE, hips: PROFILE,
    hands: pair(at, grip), elbows: both([0, 1, 0]), feet: pair([0, 5], 8), knees: both([1, 0, 0]), toes: flat,
    gear: [stick([at[0], at[1], 46], [at[0], at[1], -46])],
  };
};

/* Dos au mur, bras en chandelier qui glissent vers le haut */
const wallSlide = (k) => {
  const pelvis = [0, 61, 0], neck = add(pelvis, UP, L.torso);
  const hand = (s) => [s * (33 - 10 * k), neck[1] + 16 + 20 * k, -4];
  return {
    pelvis, back: UP, look: FRONT, shoulders: [1, 0, 0], hips: [1, 0, 0],
    hands: [hand(1), hand(-1)], elbows: [[1, -1, 0], [-1, -1, 0]],
    feet: [[8, 5, 5], [-8, 5, 5]], knees: both(FRONT), toes: both([0, -0.1, 1]),
    gear: [box([0, 66, -11], [100, 132, 4], "wall")],
  };
};

/* Couché sur le côté : l'avant-bras du dessous descend vers le sol, côté pieds */
const sleeper = (angle) => {
  const pelvis = [16, 13, 0], back = unit([-1, 0.12, 0]), neck = add(pelvis, back, L.torso);
  const low = add(neck, UP, -SHOULDER), elbow = add(low, unit([0, 0, 1]), L.upperArm);
  const hand = add(elbow, [Math.sin(rad(angle)), Math.cos(rad(angle)), 0], L.forearm);
  const stacked = (y) => [pelvis[0] + L.shin, y, L.thigh];
  return {
    pelvis, back, headUp: [-1, 0.05, 0], look: FRONT, shoulders: UP, hips: UP,
    hands: [add(hand, [-0.5, 3.5, 0]), hand], elbows: [[0.5, 1, 0.6], via(low, elbow, hand)],
    feet: [stacked(15), stacked(5)], knees: both([-1, 0, 1]), toes: both([0.3, 0, 1]),
  };
};

/* Coude au corps, l'avant-bras s'ouvre vers l'extérieur contre l'élastique */
const externalRotation = (angle) => {
  const pelvis = [0, 61, 0], neck = add(pelvis, UP, L.torso);
  const hand = add([SHOULDER, neck[1] - L.upperArm, 0], turned(angle).look, L.forearm);
  return {
    pelvis, back: UP, look: FRONT, shoulders: [1, 0, 0], hips: [1, 0, 0],
    hands: [hand, [-13, 66, 0]], elbows: [[0, -1, 0], [-1, 0, -0.4]],
    feet: [[9, 5, 0], [-9, 5, 0]], knees: both(FRONT), toes: [[0.2, -0.1, 1], [-0.2, -0.1, 1]],
    gear: [rod([-58, 0, 12], [-58, 110, 12], 2, "metal"), rod([-58, 77, 12], hand, 0.9, "band")],
  };
};

/* À genoux, mains posées sur un siège : la poitrine descend */
const latStretch = (torso) => {
  const pelvis = [-12, 33.7, 0];
  return {
    pelvis, back: tilt(torso), look: tilt(torso + 80), shoulders: PROFILE, hips: PROFILE,
    hands: pair([57, 44], 9), elbows: both([0, -1, 0]),
    feet: pair([-37, 5], HIP), knees: both([1, -1, 0]), toes: both([-1, -0.1, 0]),
    gear: [box([64, 20, 0], [36, 40, 40], "wood")],
  };
};

/* À quatre pattes : direction de la cuisse mobile, le bassin ne bouge pas */
const hipCircle = (thigh) => {
  const hip = add(QUAD.pelvis, PROFILE, HIP), knee = add(hip, unit(thigh), L.thigh), ankle = add(knee, unit([1, 0, 0.1]), L.shin);
  return {
    ...quadruped, look: [-0.4, -1, 0],
    feet: [ankle, quadruped.feet[1]], knees: [via(hip, knee, ankle), quadruped.knees[1]],
  };
};

/* Grenouille : genoux écartés, le bassin recule */
const frog = (backward) => {
  const apart = 30, pelvis = [16 + backward, 5 + Math.sqrt(L.thigh ** 2 - (apart - HIP) ** 2 - backward ** 2), 0];
  return {
    pelvis, back: [-1, 0.17, 0], look: [-0.5, -1, 0], shoulders: PROFILE, hips: PROFILE,
    hands: pair([-37, 4], 13), elbows: both([1, -0.5, 0]),
    feet: pair([45, 5], apart), knees: [[-0.2, -0.3, 1], [-0.2, -0.3, -1]], toes: [[0.6, 0, 1], [0.6, 0, -1]],
  };
};

/* Couch stretch : tibia arrière contre le mur, le buste se redresse */
const couch = (forward, torso, hands) => {
  const pelvis = [forward, 5 + Math.sqrt(28.9 ** 2 - forward ** 2), 0];
  return {
    pelvis, back: tilt(torso), look: tilt(torso + 80), shoulders: PROFILE, hips: PROFILE,
    hands: pair(hands, 12), elbows: both([-1, 0, 0]),
    feet: [[-3, 33.8, HIP], [40, 5, -HIP]], knees: [[0.4, -1, 0], [0, 1, 0]], toes: [[-0.1, 1, 0], [1, -0.1, 0]],
    gear: [box([-11, 40, 0], [6, 80, 70], "wall")],
  };
};

/* Pigeon : le buste descend au-dessus de la jambe repliée */
const pigeon = (torso, hands) => {
  const pelvis = [0, 12, 0], hip = [0, 12, HIP], knee = add(hip, unit([20, -6, 20]), L.thigh);
  const ankle = add(knee, unit([2, -1, -29]), L.shin);
  return {
    pelvis, back: tilt(torso), look: tilt(torso + 80), shoulders: PROFILE, hips: PROFILE,
    hands: pair(hands, 15), elbows: both([-0.6, 0.3, 0]),
    feet: [ankle, [-57, 5, -HIP]], knees: [via(hip, knee, ankle), [0, -1, 0]], toes: [[0.6, 0, -1], [-1, -0.05, 0]],
  };
};

/* Squat complet, coudes à l'intérieur des genoux */
const deepSquat = (hip, torso, hand) => {
  const pelvis = [...hip, 0], neck = add(pelvis, tilt(torso), L.torso);
  return {
    pelvis, back: tilt(torso), headUp: tilt(torso * 0.4), look: [1, 0, 0], shoulders: PROFILE, hips: PROFILE,
    hands: pair(add(neck, [...hand, 0]), 2), elbows: [[0, -1, 0.5], [0, -1, -0.5]],
    feet: pair([0, 5], 13), knees: [[1, 0, 0.6], [1, 0, -0.6]], toes: [[1, -0.1, 0.5], [1, -0.1, -0.5]],
  };
};

/* Talon posé sur un siège, jambe tendue, buste qui s'incline */
const hamstringChair = (torso, hands) => {
  const pelvis = [0, 60, 0], heel = [Math.sqrt((LEG - 0.1) ** 2 - 15 ** 2), 45, HIP];
  return {
    pelvis, back: tilt(torso), look: tilt(torso + 80), shoulders: PROFILE, hips: PROFILE,
    hands: pair(hands, 5), elbows: both([-0.5, 0, 0]),
    feet: [heel, [0, 5, -HIP]], knees: both([1, 0.3, 0]), toes: [[0.2, 1, 0], [1, -0.1, 0]],
    gear: [stool(60, HIP, 40)],
  };
};

/* Rouleau sous les omoplates : angle du buste, courbure, inclinaison de la tête */
const roller = (angle, arch, head) => {
  const pelvis = [0, 9, 0], back = tilt(-90 + angle), neck = add(pelvis, back, L.torso);
  const headUp = tilt(-90 + head), look = tilt(head), skull = add(neck, headUp, L.head);
  const hold = add(add(skull, look, -5), headUp, 2);
  return {
    pelvis, back, arch: [0, arch, 0], headUp, look, shoulders: PROFILE, hips: PROFILE,
    hands: pair(hold, 6), elbows: [[-0.6, 0.6, 1], [-0.6, 0.6, -1]],
    feet: pair([32, 5], 8), knees: both(UP), toes: flat,
    gear: [rod([-25, 6, 20], [-25, 6, -20], 6, "band")],
  };
};

/* Bâton derrière les épaules, le buste tourne. `seated` : sur un siège ou à genoux */
const stickTurn = (seated) => (turn) => {
  const pelvis = [0, seated ? 39 : 18, 0], t = turned(turn), neck = add(pelvis, UP, L.torso);
  const bar = add(neck, t.look, -9), leg = (s) => {
    const hip = [s * HIP, pelvis[1], 0];
    const knee = add(hip, unit(seated ? [0, 0, 1] : [s * 2, -13, 26]), L.thigh);
    return { hip, knee, ankle: add(knee, unit(seated ? [0, -1, 0] : [0, 0, -1]), L.shin) };
  };
  const legs = [leg(1), leg(-1)];
  return {
    pelvis, back: UP, ...t, hips: [1, 0, 0],
    hands: [add(bar, t.shoulders, 28), add(bar, t.shoulders, -28)], elbows: both([0, -1, 0]),
    feet: legs.map((l) => l.ankle), knees: legs.map((l) => via(l.hip, l.knee, l.ankle)),
    toes: both(seated ? [0, -0.1, 1] : [0, -0.1, -1]),
    gear: [stick(add(bar, t.shoulders, 44), add(bar, t.shoulders, -44)), ...(seated ? [stool(0, -4, 31)] : [])],
  };
};

/* Un genou au sol, bras tendus devant : le buste tourne vers la jambe avant */
const halfKneelTurn = (turn) => {
  const pelvis = [0, 34, 0], t = turned(turn), hand = add(add(pelvis, UP, L.torso - 2), t.look, 37);
  return {
    pelvis, back: UP, ...t, hips: [1, 0, 0],
    hands: [add(hand, t.shoulders, 2.5), add(hand, t.shoulders, -2.5)], elbows: both([0, -1, 0]),
    feet: [[7, 5, 29], [-7, 5, -29]], knees: [[0, 1, 0.3], [0, -1, 0.3]], toes: [[0, -0.1, 1], [0, -0.1, -1]],
  };
};

/* Debout de face, un bras levé, le buste s'incline sur le côté */
const sideBend = (angle, raise) => {
  const pelvis = [-angle * 0.18, 61, 0], back = tilt(angle), neck = add(pelvis, back, L.torso);
  const across = [Math.cos(rad(angle)), -Math.sin(rad(angle)), 0];
  return {
    pelvis, back, headUp: tilt(angle * 1.1), look: FRONT, shoulders: across, hips: [1, 0, 0],
    hands: [[pelvis[0] + 13, 65, 2], add(add(neck, across, -SHOULDER), tilt(raise), ARM - 0.2)],
    elbows: [[1, 0, -0.3], [-1, 0.3, 0]],
    feet: [[9, 5, 0], [-9, 5, 0]], knees: both(FRONT), toes: both([0, -0.1, 1]),
  };
};

/* Assis au sol, une jambe croisée par-dessus l'autre, le buste tourne vers elle */
const seatedTwist = (turn, frontHand, backHand) => ({
  pelvis: [0, 9, 0], back: UP, ...turned(turn), hips: [1, 0, 0],
  hands: [backHand, frontHand], elbows: [[0.4, 0, -1], [0.3, -1, 0.3]],
  feet: [[-16, 5, 26], [-6, 6, 57.6]], knees: [[0.15, 1, 0], UP], toes: [[-0.2, -0.1, 1], [0, 1, 0.2]],
});

/* Face au mur : le genou avant avance, talon au sol */
const kneeToWall = (hip) => {
  const pelvis = [...hip, 0];
  return {
    pelvis, back: tilt(9), look: [1, 0, 0], shoulders: PROFILE, hips: PROFILE,
    hands: pair([18, 84], 12), elbows: both([0, -1, 0]),
    feet: [[0, 5, HIP], [-36, 8, -HIP]], knees: both([1, 0.2, 0]), toes: [[1, -0.1, 0], [1, -0.45, 0]],
    gear: [wallRight(22)],
  };
};

/* Mains au mur : avancée du bassin et longueur de la jambe arrière (58 = tendue) */
const calf = (x, length) => {
  const pelvis = [x, 5 + Math.sqrt(length ** 2 - (x + 38) ** 2), 0];
  return {
    pelvis, back: tilt(14), look: [1, 0, 0], shoulders: PROFILE, hips: PROFILE,
    hands: pair([30, 84], 12), elbows: both([0, -1, 0]),
    feet: [[-38, 5, HIP], [6, 5, -HIP]], knees: both([1, 0.1, 0]), toes: flat,
    gear: [wallRight(34)],
  };
};

/* Bâton le long du dos : bassin et inclinaison du buste */
const hingeStick = (hip, torso) => {
  const pelvis = [...hip, 0], back = tilt(torso), behind = tilt(torso - 90), line = add(pelvis, behind, 9.8);
  return {
    pelvis, back, look: tilt(torso + 90), shoulders: PROFILE, hips: PROFILE,
    hands: [add(line, back, 45), add(line, back, 9)], elbows: [[0, 1, 1], [0, 0.3, -1]],
    feet: pair([0, 5], 7), knees: both([1, 0, 0]), toes: flat,
    gear: [stick(add(line, back, -9), add(line, back, 62))],
  };
};

/* Debout, talon ramené vers la fesse */
const quadStretch = (fold, hand) => {
  const pelvis = [0, 62.8, 0], hip = [0, 62.8, HIP], knee = add(hip, unit([0.04, -1, 0]), L.thigh);
  const ankle = add(knee, tilt(180 + fold), L.shin);
  return {
    pelvis, back: UP, look: [1, 0, 0], shoulders: PROFILE, hips: PROFILE,
    hands: [[...hand, 11], [30, 88, -12]], elbows: [[-1, 0, 0.4], [0, -1, 0]],
    feet: [ankle, [0, 5, -HIP]], knees: [fold > 1 ? via(hip, knee, ankle) : [1, 0, 0], [1, 0, 0]],
    toes: [tilt(90 + fold * 1.1), [1, -0.1, 0]],
    gear: [wallRight(34)],
  };
};

/* En équilibre sur un pied */
const balance = (lift) => {
  const pelvis = [6 * lift, 61, 0];
  return {
    pelvis, back: UP, look: FRONT, shoulders: [1, 0, 0], hips: [1, 0, 0],
    hands: [[pelvis[0] + 20 + 8 * lift, 63 + 5 * lift, 3], [pelvis[0] - 20 - 8 * lift, 63 + 5 * lift, 3]],
    elbows: [[1, 0, -1], [-1, 0, -1]],
    feet: [[7, 5, 0], [-7, 5 + 11 * lift, -7 * lift]], knees: both(FRONT), toes: [[0.1, -0.1, 1], [-0.1, -0.1 - 0.4 * lift, 1]],
  };
};

/* Assis, la tête s'incline à peine vers une épaule */
const neckTilt = (angle, hand) => {
  const pelvis = [0, 39, 0];
  return {
    pelvis, back: UP, headUp: tilt(angle), look: FRONT, shoulders: [1, 0, 0], hips: [1, 0, 0],
    hands: [hand, [-9, 47, 22]], elbows: [[1, 0.2, 0], [-1, 0, -0.3]],
    feet: [[7, 10, 29], [-7, 10, 29]], knees: both(UP), toes: both([0, -0.1, 1]),
    gear: [stool(0, -4, 31)],
  };
};

/* De dos : une main descend derrière la nuque, l'autre remonte dans le dos */
const handsBehind = (high, low, pole) => ({
  pelvis: [0, 61, 0], back: UP, look: [0, 0, -1], shoulders: [1, 0, 0], hips: [1, 0, 0],
  hands: [high, low], elbows: [pole, [-1, -0.4, 0]],
  feet: [[8, 5, 0], [-8, 5, 0]], knees: both([0, 0, -1]), toes: both([0, -0.1, -1]),
});

/* `view` et `trace` : voir gestes-renfo.js */
export const MOBILITE = {
  threadNeedle: {
    title: "Enfilage de l'aiguille",
    names: ["enfilage de l aiguille", "thread the needle"],
    build: threadNeedle, view: [-0.5, 0.45, 1], trace: ["hand1"],
    steps: [
      { at: [18, 68, -3, -14], move: 2600, hold: 900, text: "À quatre pattes, glisse un bras sous le corps, épaule et tempe vers le sol." },
      { at: [45, -48, -252, 0], move: 2600, hold: 700, text: "Ressors le bras et ouvre-le vers le plafond. Le regard suit." },
    ],
    tip: "Les hanches restent au-dessus des genoux : c'est le haut du dos qui tourne.",
  },
  lungeOpen: {
    title: "Fente basse avec ouverture",
    names: ["fente basse avec ouverture", "world s greatest stretch"],
    build: lungeOpen, view: [0.9, 0.4, 0.9], trace: ["hand0"],
    steps: [
      { at: [0], move: 2000, hold: 600, text: "Grande fente avant, les deux mains au sol, jambe arrière tendue." },
      { at: [1], move: 2200, hold: 900, text: "Tourne le buste vers la jambe avant et lève le bras vers le plafond." },
    ],
    tip: "La main au sol reste du côté de la jambe arrière. Suis l'autre main du regard.",
  },
  psoas: {
    title: "Étirement du psoas",
    names: ["etirement du psoas"],
    build: kneelingLunge, view: [0.3, 0.2, 1], trace: ["pelvis"],
    steps: [
      { at: [0], move: 1500, hold: 700, text: "Un genou au sol, fesses serrées, pubis vers l'avant." },
      { at: [11], move: 1800, hold: 2500, text: "Avance légèrement le bassin, buste droit. Tiens." },
    ],
    tip: "Ne cambre pas le bas du dos : tu dois sentir l'avant de la hanche arrière.",
  },
  ninety: {
    title: "90/90 hanches",
    names: ["90 90 hanches", "90 90"],
    build: ninety, view: [0.4, 2.2, 1], trace: ["knee0", "knee1"],
    steps: [
      { at: [0, 5], move: 1500, hold: 600, text: "Assis au sol, pieds écartés, genoux pliés." },
      { at: [1, 5], move: 1800, hold: 500, text: "Couche les deux genoux du même côté, chacun plié à 90°." },
      { at: [1, 38], move: 1600, hold: 2000, text: "Penche-toi au-dessus de la jambe avant, dos droit. Tiens." },
      { at: [1, 5], move: 1300, hold: 300, text: "Redresse-toi." },
      { at: [-1, 5], move: 2200, hold: 700, text: "Fais balayer les genoux de l'autre côté." },
    ],
    tip: "Avance dans la limite où les deux fesses restent près du sol.",
  },
  ninetyActive: {
    title: "90/90, transitions sans les mains",
    names: ["90 90 avec transitions actives"],
    build: ninety, view: [0.4, 2.2, 1], trace: ["knee0", "knee1"],
    steps: [
      { at: [1, 5], move: 2200, hold: 600, text: "Assis, les deux genoux d'un côté, buste droit, mains devant toi." },
      { at: [-1, 5], move: 2200, hold: 600, text: "Passe les genoux de l'autre côté sans t'aider des mains." },
    ],
    tip: "Les talons servent de pivot et ne glissent pas.",
  },
  strap: {
    title: "Ischio-jambiers avec sangle",
    names: ["ischio jambiers avec sangle", "ischio jambiers actifs avec sangle"],
    build: strap, view: [0.3, 0.35, 1], trace: ["foot0"],
    steps: [
      { at: [35], move: 1600, hold: 500, text: "Sur le dos, sangle autour d'un pied, l'autre jambe pliée." },
      { at: [80], move: 2200, hold: 2200, text: "Monte la jambe tendue jusqu'à sentir l'arrière de la cuisse. Tiens." },
    ],
    tip: "Le bas du dos et le bassin restent posés au sol.",
  },
  pecWall: {
    title: "Étirement des pectoraux au mur",
    names: ["etirement des pectoraux au mur", "pectoraux"],
    build: pecWall, view: [-0.5, 0.8, 1], trace: ["neck"],
    steps: [
      { at: [0, 0], move: 1500, hold: 700, text: "Avant-bras contre un montant, coude à hauteur d'épaule." },
      { at: [38, 0], move: 2000, hold: 2500, text: "Tourne doucement le buste à l'opposé du bras. Tiens." },
    ],
    tip: "L'épaule reste basse. Aucune douleur à l'avant de l'épaule.",
  },
  pecWall3: {
    title: "Étirement pectoral, 3 hauteurs",
    names: ["etirement pectoral au mur 3 hauteurs"],
    build: pecWall, view: [-0.5, 0.8, 1], trace: ["elbow0"],
    steps: [
      { at: [36, -12], move: 1800, hold: 1500, text: "Coude sous l'épaule, buste tourné à l'opposé. Tiens." },
      { at: [36, 0], move: 1500, hold: 1500, text: "Coude à hauteur d'épaule. Tiens." },
      { at: [36, 11], move: 1500, hold: 1500, text: "Coude au-dessus de l'épaule. Tiens." },
    ],
    tip: "L'avant-bras reste à plat contre le montant à chaque hauteur.",
  },
  dislocate: {
    title: "Dislocations au bâton",
    names: ["dislocations a l elastique ou au baton", "dislocations"],
    build: dislocate, view: [1, 0.35, 0.75], trace: ["hand0"],
    steps: [
      { at: [160], move: 2600, hold: 400, text: "Bâton ou élastique devant les cuisses, prise très large." },
      { at: [0], move: 1800, hold: 200, text: "Monte-le au-dessus de la tête, bras tendus." },
      { at: [-125], move: 1800, hold: 400, text: "Passe-le derrière toi, puis reviens par le même chemin." },
    ],
    tip: "Si les coudes plient, écarte davantage les mains.",
  },
  wallSlide: {
    title: "Glissés au mur",
    names: ["glisses au mur", "wall slides"],
    build: wallSlide, view: [0.45, 0.15, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [0], move: 2000, hold: 500, text: "Dos au mur, bras en chandelier, coudes et poignets contre le mur." },
      { at: [1], move: 2000, hold: 500, text: "Fais glisser les bras vers le haut sans les décoller." },
    ],
    tip: "Le bas du dos reste contre le mur : monte moins haut s'il se décolle.",
  },
  sleeper: {
    title: "Sleeper stretch",
    names: ["sleeper stretch"],
    build: sleeper, view: [0.35, 0.7, 1], trace: ["hand1"],
    steps: [
      { at: [0], move: 1800, hold: 600, text: "Couché sur le côté du bras à étirer, épaule et coude à 90°." },
      { at: [52], move: 2400, hold: 2500, text: "L'autre main pousse doucement l'avant-bras vers le sol. Tiens." },
    ],
    tip: "Très progressif. Arrête si l'avant de l'épaule fait mal.",
  },
  externalRotation: {
    title: "Rotation externe à l'élastique",
    names: ["rotations externes a l elastique", "l fly"],
    build: externalRotation, view: [0.3, 0.55, 1], trace: ["hand0"],
    steps: [
      { at: [-52], move: 2400, hold: 300, text: "Coude collé au corps, plié à 90°, main devant le ventre." },
      { at: [48], move: 1500, hold: 500, text: "Ouvre l'avant-bras vers l'extérieur, puis reviens lentement." },
    ],
    tip: "Le coude ne quitte pas le corps et le buste ne tourne pas.",
  },
  latStretch: {
    title: "Étirement des grands dorsaux",
    names: ["etirement des grands dorsaux"],
    build: latStretch, view: [0.2, 0.25, 1], trace: ["neck"],
    steps: [
      { at: [74], move: 1600, hold: 600, text: "À genoux devant un siège, bras tendus posés dessus." },
      { at: [97], move: 2000, hold: 2500, text: "Laisse la poitrine descendre vers le sol. Tiens." },
    ],
    tip: "Les hanches restent au-dessus des genoux, sans creuser le bas du dos.",
  },
  hipCircle: {
    title: "Cercles de hanche à quatre pattes",
    names: ["cercles de hanche en quadrupedie"],
    build: hipCircle, view: [0.25, 0.5, 1], trace: ["knee0"],
    steps: [
      { at: [[0, -1, 0]], move: 1300, hold: 200, text: "À quatre pattes, mains sous les épaules." },
      { at: [[-0.75, -0.45, 0.35]], move: 1200, hold: 50, text: "Amène un genou vers l'avant." },
      { at: [[-0.1, 0.05, 1]], move: 1200, hold: 50, text: "Ouvre-le sur le côté, à hauteur de hanche." },
      { at: [[0.75, -0.1, 0.5]], move: 1200, hold: 50, text: "Emmène-le vers l'arrière, puis referme le cercle." },
    ],
    tip: "Seule la cuisse bouge : le bassin et le dos restent stables.",
  },
  frog: {
    title: "Étirement grenouille",
    names: ["etirement grenouille", "grenouille"],
    build: frog, view: [-0.9, 0.7, 0.8], trace: ["pelvis"],
    steps: [
      { at: [-8], move: 1800, hold: 400, text: "Genoux très écartés, tibias parallèles, en appui sur les avant-bras." },
      { at: [11], move: 1800, hold: 1800, text: "Recule doucement les fesses vers les talons. Tiens." },
    ],
    tip: "Dos long. Réduis l'écart si l'intérieur des genoux tire.",
  },
  couch: {
    title: "Couch stretch",
    names: ["couch stretch"],
    build: couch, view: [0.3, 0.2, 1], trace: ["neck"],
    steps: [
      { at: [14, 55, [46, 18]], move: 1800, hold: 700, text: "Genou arrière au pied du mur, tibia contre le mur, buste penché." },
      { at: [10, 2, [28, 37]], move: 2200, hold: 2500, text: "Redresse peu à peu le buste, fesses serrées. Tiens." },
    ],
    tip: "Serre les fesses avant de te redresser, pour ne pas cambrer.",
  },
  pigeon: {
    title: "Pigeon",
    names: ["pigeon"],
    build: pigeon, view: [0.7, 0.5, 1], trace: ["neck"],
    steps: [
      { at: [35, [32, 6]], move: 1800, hold: 700, text: "Une jambe repliée devant toi, l'autre tendue derrière." },
      { at: [80, [64, 5]], move: 2200, hold: 2500, text: "Descends le buste vers l'avant. Tiens." },
    ],
    tip: "Mets un coussin sous la fesse de la jambe avant si la hanche tire trop.",
  },
  deepSquat: {
    title: "Squat profond tenu",
    names: ["squat profond tenu", "squat profond"],
    build: deepSquat, view: [1, 0.25, 0.8], trace: ["pelvis"],
    steps: [
      { at: [[0, 61], 3, [20, -14]], move: 1600, hold: 500, text: "Debout, pieds un peu plus larges que les épaules." },
      { at: [[-15, 21], 27, [15, -15]], move: 2000, hold: 2500, text: "Descends en squat complet. Les coudes poussent les genoux vers l'extérieur." },
    ],
    tip: "Les talons restent au sol. Tiens-toi à un montant s'ils décollent.",
  },
  hamstringChair: {
    title: "Ischio-jambiers, talon sur une chaise",
    names: ["etirement final des ischio jambiers"],
    build: hamstringChair, view: [0.25, 0.2, 1], trace: ["neck"],
    steps: [
      { at: [4, [16, 63]], move: 1600, hold: 600, text: "Debout, un talon posé sur une chaise, jambe tendue." },
      { at: [52, [36, 58]], move: 2000, hold: 2500, text: "Penche le buste, dos droit, fesses vers l'arrière. Tiens." },
    ],
    tip: "Le dos ne s'arrondit pas : penche-toi moins bas si besoin.",
  },
  roller: {
    title: "Extension thoracique sur rouleau",
    names: ["extension thoracique sur rouleau"],
    build: roller, view: [0.2, 0.25, 1], trace: ["head"],
    steps: [
      { at: [34, -1, 42], move: 1600, hold: 500, text: "Rouleau sous les omoplates, mains derrière la tête, bassin au sol." },
      { at: [22, 6, -8], move: 2000, hold: 1200, text: "Ouvre doucement le haut du dos par-dessus le rouleau." },
    ],
    tip: "Les mains portent la tête. Le rouleau ne descend jamais sous les côtes.",
  },
  kneelTurn: {
    title: "Rotation à genoux avec bâton",
    names: ["rotation a genoux avec baton"],
    build: stickTurn(false), view: [0.35, 0.45, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [52], move: 1900, hold: 500, text: "Fesses sur les talons, bâton derrière les épaules : tourne d'un côté." },
      { at: [-52], move: 2200, hold: 500, text: "Puis de l'autre, sans bouger le bassin." },
    ],
    tip: "Grandis-toi avant de tourner : le mouvement vient du haut du dos.",
  },
  seatedTurn: {
    title: "Test : rotation du buste assis",
    names: ["test 2 rotation du buste assis"],
    build: stickTurn(true), view: [0.35, 0.45, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [50], move: 1900, hold: 700, text: "Assis, genoux serrés, bâton sur les épaules : tourne d'un côté et repère un point." },
      { at: [-50], move: 2200, hold: 700, text: "Fais pareil de l'autre côté et compare." },
    ],
    tip: "Les genoux restent face à toi, sinon la mesure est faussée.",
  },
  halfKneelTurn: {
    title: "Rotation en fente",
    names: ["rotation en fente"],
    build: halfKneelTurn, view: [-0.5, 0.45, 1], trace: ["hand0"],
    steps: [
      { at: [0], move: 1600, hold: 400, text: "Un genou au sol, bras tendus devant toi." },
      { at: [58], move: 1800, hold: 2000, text: "Tourne le buste du côté de la jambe avant et marque 2 secondes." },
    ],
    tip: "Le bassin et le genou avant restent face devant.",
  },
  sideBend: {
    title: "Inclinaison latérale debout",
    names: ["inclinaison laterale debout"],
    build: sideBend, view: [0.15, 0.1, 1], trace: ["hand1"],
    steps: [
      { at: [0, -4], move: 1600, hold: 500, text: "Debout, un bras tendu au-dessus de la tête." },
      { at: [26, 42], move: 2000, hold: 2500, text: "Penche le buste du côté opposé au bras levé. Tiens." },
    ],
    tip: "Les hanches restent face devant et les deux pieds ancrés au sol.",
  },
  seatedTwist: {
    title: "Torsion assise",
    names: ["torsion assise"],
    build: seatedTwist, view: [-0.3, 0.6, 1], trace: ["hand1"],
    steps: [
      { at: [0, [-4, 38, 20], [15, 9, -8]], move: 1600, hold: 600, text: "Assis, une jambe croisée par-dessus l'autre, dos grandi." },
      { at: [55, [13, 44, 20], [13, 8, -15]], move: 2200, hold: 2500, text: "Coude contre le genou, tourne le buste à chaque expiration." },
    ],
    tip: "Allonge la colonne avant de tourner, ne t'écrase pas.",
  },
  kneeToWall: {
    title: "Genou au mur",
    names: ["genou au mur", "test 1 dorsiflexion de cheville au mur"],
    build: kneeToWall, view: [0.1, 0.15, 1], trace: ["knee0"],
    steps: [
      { at: [[-14, 54.4]], move: 1400, hold: 400, text: "Face au mur, pied avant à plat, mains au mur." },
      { at: [[-5.5, 48]], move: 1400, hold: 700, text: "Avance le genou jusqu'à toucher le mur." },
    ],
    tip: "Le talon reste collé au sol : c'est lui qui fixe la bonne distance.",
  },
  calfStraight: {
    title: "Mollet, jambe tendue",
    names: ["etirement du mollet jambe tendue"],
    build: calf, view: [0.1, 0.15, 1], trace: ["pelvis"],
    steps: [
      { at: [-15.5, 57.9], move: 1500, hold: 500, text: "Mains au mur, une jambe derrière, pointe droit devant." },
      { at: [-6, 57.9], move: 1800, hold: 2500, text: "Avance le bassin, jambe arrière tendue, talon au sol. Tiens." },
    ],
    tip: "Si le talon décolle, rapproche un peu le pied arrière.",
  },
  calfBent: {
    title: "Mollet, genou fléchi",
    names: ["etirement du mollet genou flechi"],
    build: calf, view: [0.1, 0.15, 1], trace: ["knee0"],
    steps: [
      { at: [-15.5, 57.9], move: 1500, hold: 500, text: "Même départ : mains au mur, une jambe derrière." },
      { at: [-13, 55], move: 1800, hold: 2500, text: "Plie légèrement le genou arrière, talon au sol. Tiens." },
    ],
    tip: "L'étirement descend plus bas, vers le tendon d'Achille.",
  },
  hingeStick: {
    title: "Charnière de hanche au bâton",
    names: ["charniere de hanche au baton"],
    build: hingeStick, view: [0.45, 0.2, 1], trace: ["pelvis", "neck"],
    steps: [
      { at: [[0, 62.4], 2], move: 1500, hold: 600, text: "Bâton contre la nuque, le haut du dos et le sacrum." },
      { at: [[-17, 58.5], 66], move: 2000, hold: 800, text: "Pousse les fesses en arrière, genoux à peine pliés." },
    ],
    tip: "Le bâton garde ses trois points de contact du début à la fin.",
  },
  quadStretch: {
    title: "Étirement des quadriceps debout",
    names: ["etirement des quadriceps debout"],
    build: quadStretch, view: [0.35, 0.15, 1], trace: ["foot0"],
    steps: [
      { at: [4, [-2, 60]], move: 1600, hold: 500, text: "Debout, une main au mur pour l'équilibre." },
      { at: [152, [-16, 65]], move: 1800, hold: 2500, text: "Attrape ton pied et ramène le talon vers la fesse. Tiens." },
    ],
    tip: "Genoux serrés l'un contre l'autre, sans cambrer.",
  },
  balance: {
    title: "Équilibre sur un pied",
    names: ["equilibre unipodal"],
    build: balance, view: [0.35, 0.15, 1], trace: ["foot1"],
    steps: [
      { at: [0], move: 1200, hold: 500, text: "Debout, pieds sous les hanches." },
      { at: [1], move: 1300, hold: 3000, text: "Décolle légèrement un pied et tiens." },
    ],
    tip: "Ferme les yeux seulement si tu es stable, près d'un mur.",
  },
  neckTilt: {
    title: "Décompression cervicale douce",
    names: ["decompression cervicale douce"],
    build: neckTilt, view: [0.15, 0.15, 1], trace: ["head"],
    steps: [
      { at: [0, [9, 47, 22]], move: 2400, hold: 700, text: "Assis bien droit, menton légèrement rentré." },
      { at: [16, [9, 98, 2]], move: 3000, hold: 2500, text: "Incline très lentement la tête. La main se pose dessus sans tirer." },
    ],
    tip: "Arrête tout de suite en cas de fourmillement ou de douleur dans le bras.",
  },
  handsBehind: {
    title: "Test : mains dans le dos",
    names: ["test 3 rotation interne d epaule"],
    build: handsBehind, view: [0.35, 0.2, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [[16, 134, 2], [-14, 66, 9], [1, 0, 0]], move: 2000, hold: 500, text: "Lève un bras, place l'autre main dans le bas du dos." },
      { at: [[3, 91, 11.5], [-1, 80, 11.5], [0.6, 1, 0]], move: 2000, hold: 1500, text: "Cherche à joindre les doigts entre les omoplates." },
    ],
    tip: "Mesure l'écart entre les majeurs, puis change de côté.",
  },
};
