/* Échauffements : cardio sur place, mobilité des articulations, activation. */
import { ARM, HIP, L, LEG, PROFILE, SHOULDER, add, both, pair, rad, sub, tilt, unit, via } from "./squelette.js";
import { box, dumbbell, kettlebell, pushup, rod } from "./gestes-maison.js";

const UP = [0, 1, 0], DOWN = [0, -1, 0], FRONT = [0, 0, 1], RIGHT = [1, 0, 0];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mirrorX = ([x, y, z]) => [[x, y, z], [-x, y, z]];
const mirrorZ = ([x, y, z]) => [[x, y, z], [x, y, -z]];
const turn = (t) => [Math.sin(t * 2 * Math.PI), Math.cos(t * 2 * Math.PI)];
/* Debout, face au spectateur ou de profil ; mains le long du corps */
const facing = {
  pelvis: [0, 62.2, 0], back: UP, look: FRONT, shoulders: RIGHT, hips: RIGHT,
  hands: mirrorX([18, 61, 3]), elbows: mirrorX([0.6, 0, -1]),
  feet: mirrorX([9, 5, 0]), knees: both(FRONT), toes: mirrorX([0.2, -0.1, 1]),
};
const sideways = {
  pelvis: [0, 62.2, 0], back: UP, look: RIGHT, shoulders: PROFILE, hips: PROFILE,
  hands: mirrorZ([3, 61, 16]), elbows: both([-1, 0, 0]),
  feet: pair([0, 5], 8), knees: both(RIGHT), toes: both([1, -0.1, 0]),
};
/* Un seul mouvement continu, montré en boucle à partir de `start` */
const loop = (ms, texts, start = 0) => texts.map((text, i) => ({ from: [start + i / texts.length], at: [start + (i + 1) / texts.length], move: ms / texts.length, hold: 1, text }));

/* Course sur place : levée de cuisse et flexion du genou au plus haut */
const jog = (thigh, bend) => (phase) => {
  const [s] = turn(phase), pelvis = [0, 62.4 + 2 * Math.abs(s), 0], neck = add(pelvis, tilt(3), L.torso);
  const leg = (k, z) => {
    const hip = [0, pelvis[1], z], knee = add(hip, tilt(180 - thigh * k), L.thigh), shin = thigh * k - bend * k;
    return { foot: add(knee, tilt(180 - shin), L.shin - 0.1), pole: k > 0.02 ? via(hip, knee, add(knee, tilt(180 - shin), L.shin)) : RIGHT, toe: tilt(95 - shin * 0.9) };
  };
  const legs = [leg(Math.max(0, s), HIP), leg(Math.max(0, -s), -HIP)];
  const hand = (k, z) => add(neck, [13 + 9 * k, -19 + 8 * k, z]);
  return {
    ...sideways, pelvis, back: tilt(3), hands: [hand(-s, 14), hand(s, -14)], elbows: both([-1, -0.6, 0]),
    feet: legs.map((l) => l.foot), knees: legs.map((l) => l.pole), toes: legs.map((l) => l.toe),
  };
};
const jumpingJack = (open) => {
  const width = 7 + 19 * open, hop = 5 * Math.sin(Math.PI * open), a = rad(12 + 152 * open);
  const pelvis = [0, 5 + hop + Math.sqrt((LEG - 0.4) ** 2 - (width - HIP) ** 2), 0], neck = add(pelvis, UP, L.torso);
  return {
    ...facing, pelvis, hands: mirrorX([SHOULDER, 0, 0]).map(([x], i) => add(neck, add([x, 0, 0], unit([(i ? -1 : 1) * Math.sin(a), -Math.cos(a), 0.12]), 37.8))),
    elbows: both([0, -0.2, 1]), feet: mirrorX([width, 5 + hop, 0]), toes: mirrorX([0.3, -0.1 - hop * 0.08, 1]),
  };
};
const armCircles = (phase, size) => {
  const [s, c] = turn(phase);
  return { ...facing, hands: mirrorX(add([SHOULDER, 98.2, 0], unit([1, size * c, size * s]), 38.8)), elbows: both([0, -1, -0.3]) };
};
const shoulderRolls = (phase) => {
  const [s, c] = turn(phase);
  return { ...sideways, girdle: [-4 * s, 2.5 - 4 * c, 0], hands: mirrorZ([3 - 3 * s, 63 - 4 * c, 15]) };
};
/* Poignets : les mains tournent, bras tendus devant */
const wristCircles = (phase) => {
  const [s, c] = turn(phase), hands = mirrorX([13, 93, 36]), tips = hands.map((h, i) => add(h, unit([(i ? -1 : 1) * 0.8 * s, 0.8 * c, 1]), 10));
  return { ...facing, hands, elbows: both(DOWN), tip: tips[0], tip2: tips[1], gear: hands.map((h, i) => rod(h, tips[i], 2.6, "skin")) };
};
const ankleCircles = (phase) => {
  const [s, c] = turn(phase);
  return {
    ...facing, pelvis: [-4, 62.2, 0], hands: [[34, 76, 6], [-34, 76, 6]], elbows: both([0, -0.6, -1]),
    feet: [[11, 19, 24], [-6, 5, 0]], toes: [unit([0.75 * s, 0.75 * c + 0.1, 1]), [-0.1, -0.1, 1]],
  };
};
/* Mains sur les hanches : le bassin fait un cercle, les épaules bougent peu */
const hipRotations = (phase) => {
  const [s, c] = turn(phase), pelvis = [8 * s, 58.5, 8 * c], back = sub([1.5 * s, 95, -1], pelvis);
  return {
    ...facing, pelvis, back, headUp: UP, hands: mirrorX([13, 4, 5]).map((h) => add(pelvis, h)), elbows: mirrorX([1, 0, -0.5]),
    feet: mirrorX([15, 5, 0]),
  };
};
/* La kettlebell tourne autour de la tête, tenue à deux mains */
const halo = (phase) => {
  const [s, c] = turn(phase), hold = [-17 * s, 113.2 - 7.5 * c - 7.7 * (2 * c * c - 1), 18.5 * c];
  return {
    ...facing, hands: mirrorX([4, 0, 0]).map((h) => add(hold, h)), elbows: mirrorX([1, -0.3 * c, 0.4]), tip: hold,
    gear: [kettlebell(add(hold, [0, 1, 0]))],
  };
};
/* Bras tendus : seules les omoplates bougent, le buste descend puis remonte */
const scapularPushup = (height) => ({ ...pushup(height, 12, 4, -34), girdle: [0, 41 - height, 0] });
const scapularPullup = (lift) => ({
  ...facing, pelvis: [0, 66 + lift, 0], girdle: [0, 4 - lift, 0], hands: mirrorX([20, 144, 0]), elbows: mirrorX([1, -0.5, 0]),
  feet: mirrorX([5, 13 + lift, -18]), toes: both([0, -1, 0.5]),
  gear: [rod([-38, 144, 0], [38, 144, 0], 1.6, "metal")],
});
const goodMorning = (hip, torso) => {
  const pelvis = [...hip, 0], back = tilt(torso), behind = add(add(add(pelvis, back, L.torso), back, 14), tilt(torso + 90), -9);
  return {
    ...sideways, pelvis, back, look: tilt(torso + 80), hands: mirrorZ([behind[0], behind[1], 5]), elbows: mirrorZ([-0.2, 0.1, 1]),
  };
};
const bandPullApart = (open) => {
  const a = rad(open), hands = mirrorX(add([SHOULDER, 96, 0], [Math.sin(a), 0, Math.cos(a)], 38));
  return { ...facing, hands, elbows: both([0, -1, -0.2]), gear: [rod(hands[0], hands[1], 0.9, "band")] };
};
/* Pas de côté contre l'élastique : un pied s'écarte, l'autre le rejoint, puis retour */
const bandWalk = (step) => {
  const part = (n) => Math.min(1, Math.max(0, step - n)), arc = (n) => 4 * Math.sin(Math.PI * part(n));
  const right = 5 + 20 * (part(0) - part(3)), left = -25 + 20 * (part(1) - part(2));
  const pelvis = [(right + left) / 2, 52, -6], back = unit([0, 1, 0.32]), neck = add(pelvis, back, L.torso);
  const feet = [[right, 5 + arc(0) + arc(3), 0], [left, 5 + arc(1) + arc(2), 0]];
  return {
    ...facing, pelvis, back, headUp: [0, 1, 0.1], hands: mirrorX([5, 0, 0]).map((h) => add(neck, [h[0], -13, 21])), elbows: mirrorX([1, -0.8, 0]),
    feet, knees: mirrorX([0.25, 0, 1]), toes: both([0, -0.1, 1]),
    gear: [rod(add(feet[0], [3, 3, 4]), add(feet[1], [-3, 3, 4]), 1, "band"), rod(add(feet[0], [3, 3, -4]), add(feet[1], [-3, 3, -4]), 1, "band")],
  };
};
const trunkTurn = (angle) => {
  const a = rad(angle), across = [Math.cos(a), 0, -Math.sin(a)], look = [Math.sin(a), 0, Math.cos(a)];
  return {
    ...facing, look, shoulders: across, hips: unit(mix(RIGHT, across, 0.25)), hands: [1, -1].map((k) => add([0, 96.5, 0], across, k * (SHOULDER + ARM - 0.4))),
    elbows: both(DOWN), feet: mirrorX([13, 5, 0]), pelvis: [0, 61.5, 0],
  };
};
/* Buste penché, une main en appui : l'autre bras pend et se balance */
const pendulum = (phase) => {
  const [s, c] = turn(phase), pelvis = [-14, 58, 0], back = tilt(72), neck = add(pelvis, back, L.torso);
  const hand = add([neck[0], neck[1], SHOULDER], unit([0.2 * s, -1, 0.2 * c]), 38.6);
  return {
    ...sideways, pelvis, back, headUp: tilt(78), look: tilt(150), hands: [hand, [neck[0] + 20, 46, -13]], elbows: [[-1, 0, 0], [-1, 0, -0.4]],
    feet: pair([0, 5], 11), gear: [box([neck[0] + 28, 41, -10], [26, 4, 44], "wood"), box([neck[0] + 28, 19.5, -10], [4, 39, 36], "metal")],
  };
};
/* Marche sur place, hauteur des talons et direction des pieds imposées */
export const walk = (ankle, toe) => (phase) => {
  const foot = (p) => { const [s, c] = turn(p); return [11 * c, ankle + 5 * Math.max(0, s)]; };
  const [a, b] = [foot(phase), foot(phase + 0.5)], z = (f, side) => [...f, side * HIP];
  return {
    ...sideways, pelvis: [0, ankle + 56, 0], hands: [[3 + b[0] * 0.7, 62 + ankle - 5, 15], [3 + a[0] * 0.7, 62 + ankle - 5, -15]],
    feet: [z(a, 1), z(b, -1)], toes: both(toe),
  };
};
/* Assis, avant-bras posé sur la cuisse */
const forearmOnThigh = (rest) => {
  const pelvis = [0, 39, 0], hand = [31, 47.5, 11];
  return {
    pelvis, back: tilt(14), headUp: tilt(20), look: [1, -0.5, 0.2], shoulders: PROFILE, hips: PROFILE,
    hands: [hand, [20, 48, -10]], elbows: [[-1, -0.3, 0.2], [-1, 0, -0.5]],
    feet: pair([28, 5], 10), knees: both([0.5, 1, 0]), toes: both([1, -0.1, 0]), ...rest(hand),
  };
};
const seat = box([-3, 14.5, 0], [26, 29, 40], "wood");
const wristExtension = (angle) => forearmOnThigh((hand) => {
  const tip = add(hand, tilt(90 - angle), 8);
  return { tip, gear: [seat, rod(hand, tip, 2.6, "skin"), dumbbell(tip, PROFILE)] };
});
const pronation = (angle) => forearmOnThigh((hand) => {
  const grip = add(hand, RIGHT, 5), axis = [0, Math.cos(rad(angle)), Math.sin(rad(angle))];
  return { tip: add(grip, axis, 12), gear: [seat, rod(hand, grip, 2.8, "skin"), rod(grip, add(grip, axis, 12), 1.3, "metal"), { kind: "rod", from: add(grip, axis, 9), to: add(grip, axis, 14), radius: 5, color: "metal" }] };
});

const SMALL = { small: 4 };
export const ECHAUFFEMENT = {
  highKnees: {
    title: "Montées de genoux", names: ["high knees"],
    build: jog(88, 92), view: [0.45, 0.1, 1], trace: ["knee0"], linear: true,
    steps: loop(900, ["Cours sur place : monte un genou jusqu'à ce que la cuisse soit à l'horizontale.", "Change de jambe aussitôt, bras opposé vers l'avant."], -0.25),
    tip: "Buste droit, appuis légers sur l'avant du pied.",
  },
  buttKicks: {
    title: "Talons-fesses", names: ["butt kicks"],
    build: jog(8, 118), view: [0.45, 0.1, 1], trace: ["foot0"], linear: true,
    steps: loop(900, ["Cours sur place : ramène un talon vers la fesse.", "Change de jambe aussitôt."], -0.25),
    tip: "Les genoux restent pointés vers le sol.",
  },
  jumpingJack: {
    title: "Jumping jacks", names: ["jumping jack"],
    build: jumpingJack, view: [0.15, 0.1, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [1], move: 450, hold: 80, text: "Saute en écartant les pieds, bras levés au-dessus de la tête." },
      { at: [0], move: 450, hold: 80, text: "Saute de nouveau pour resserrer les pieds, bras le long du corps." },
    ],
    tip: "Réception souple, genoux légèrement fléchis.",
  },
  armCircles: {
    title: "Cercles de bras", names: ["arm circles"],
    build: armCircles, view: [0.45, 0.15, 1], trace: ["hand0", "hand1"], linear: true,
    steps: [
      { from: [0, 0.15], at: [1, 0.3], move: 1300, hold: 1, text: "Bras tendus sur les côtés, à hauteur d'épaule : petits cercles." },
      { at: [2, 0.65], move: 1600, hold: 1, text: "Agrandis les cercles peu à peu." },
      { at: [1, 0.65], move: 1600, hold: 1, text: "Change de sens." },
      { at: [0, 0.15], move: 1300, hold: 1, text: "Puis réduis les cercles." },
    ],
    tip: "Le mouvement part de l'épaule, sans la hausser.",
  },
  shoulderRolls: {
    title: "Rotations d'épaules", names: ["shoulder rolls"],
    build: shoulderRolls, view: [0.55, 0.1, 1], trace: ["shoulder0"], linear: true, closeUp: true, ...SMALL,
    steps: loop(2400, ["Monte les épaules vers les oreilles, puis roule-les vers l'arrière.", "Redescends-les, puis ramène-les vers l'avant. Change ensuite de sens."]),
    tip: "Bras relâchés, tête immobile.",
  },
  wristCircles: {
    title: "Rotations de poignets", names: ["wrist circles"],
    build: wristCircles, view: [0.75, 0.3, 1], trace: ["tip", "tip2"], linear: true, closeUp: true, ...SMALL,
    steps: loop(2200, ["Bras tendus devant toi : fais des cercles avec les mains.", "Termine le cercle. Après 10 à 15 s, change de sens."]),
    tip: "Seuls les poignets bougent.",
  },
  hipRotations: {
    title: "Cercles de hanches debout", names: ["hip rotations"],
    build: hipRotations, view: [0.3, 0.45, 1], trace: ["pelvis"], linear: true,
    steps: loop(2800, ["Mains sur les hanches : fais un cercle avec le bassin.", "Termine le cercle. Après 10 cercles, change de sens."]),
    tip: "Les pieds ne bougent pas, les épaules très peu.",
  },
  ankleCircles: {
    title: "Cercles de chevilles", names: ["ankle circles"],
    build: ankleCircles, view: [0.7, 0.3, 1], trace: ["toe0"], linear: true, ...SMALL,
    steps: loop(2200, ["Un pied décollé du sol : dessine un cercle avec la pointe.", "Termine le cercle. Change de sens, puis de pied."]),
    tip: "Seule la cheville tourne. Tiens-toi à un mur si besoin.",
  },
  halo: {
    title: "Halo à la kettlebell", names: ["kettlebell halo", "halo kettlebell", "halo"],
    build: halo, view: [0.55, 0.4, 1], trace: ["tip"], linear: true,
    steps: loop(4400, ["Kettlebell tenue par les côtés de la poignée : passe-la par-dessus une épaule.", "Fais-la passer derrière la tête.", "Ramène-la par-dessus l'autre épaule.", "Reviens devant la poitrine, puis change de sens."]),
    tip: "C'est la charge qui tourne autour de la tête, pas la tête qui l'évite.",
  },
  scapularPushup: {
    title: "Pompes scapulaires", names: ["scapular push ups", "scapular push up"],
    build: scapularPushup, view: [-0.2, 0.2, 1], trace: ["neck"], ...SMALL,
    steps: [
      { at: [36.5], move: 1300, hold: 700, text: "En planche, bras tendus : laisse le buste descendre en serrant les omoplates." },
      { at: [45.5], move: 1300, hold: 700, text: "Repousse le sol pour écarter les omoplates." },
    ],
    tip: "Les coudes ne plient pas : l'amplitude est petite.",
  },
  scapularPullup: {
    title: "Tractions scapulaires", names: ["scapular pull ups", "scapular pull up"],
    build: scapularPullup, view: [0.3, 0.05, 1], trace: ["neck"], ...SMALL,
    steps: [
      { at: [0], move: 1300, hold: 700, text: "Suspendu bras tendus, épaules relâchées vers les oreilles." },
      { at: [8], move: 1300, hold: 700, text: "Sans plier les coudes, tire les omoplates vers le bas : le corps monte un peu." },
    ],
    tip: "Contrôle la descente, sans te balancer.",
  },
  goodMorning: {
    title: "Good morning sans charge", names: ["good morning", "good mornings"],
    build: goodMorning, view: [0.35, 0.1, 1], trace: ["neck"],
    steps: [
      { at: [[-1, 62.3], 2], move: 1300, hold: 400, text: "Debout, mains derrière la tête, genoux à peine fléchis." },
      { at: [[-17, 58.5], 56], move: 1900, hold: 500, text: "Pousse les fesses en arrière et incline le buste, dos plat." },
    ],
    tip: "Ne tire pas sur la nuque : les mains sont juste posées.",
  },
  bandPullApart: {
    title: "Écartés à l'élastique", names: ["band pull apart", "band pull aparts"],
    build: bandPullApart, view: [0.35, 0.35, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [4], move: 1700, hold: 400, text: "Bras tendus devant toi à hauteur de poitrine, élastique à peine tendu." },
      { at: [72], move: 1200, hold: 600, text: "Écarte les bras jusqu'à ce que l'élastique touche presque la poitrine." },
    ],
    tip: "Les épaules restent basses, loin des oreilles.",
  },
  bandWalk: {
    title: "Marche latérale avec élastique", names: ["monster walk", "lateral band walk"],
    build: bandWalk, view: [0.15, 0.2, 1], trace: ["foot0", "foot1"],
    steps: [
      { from: [0], at: [1], move: 700, hold: 200, text: "Élastique aux chevilles, genoux fléchis : écarte un pied." },
      { at: [2], move: 900, hold: 200, text: "Ramène l'autre lentement, en gardant l'élastique tendu." },
      { at: [3], move: 700, hold: 200, text: "Repars dans l'autre sens." },
      { at: [4], move: 900, hold: 200, text: "Freine toujours le pied qui suit." },
    ],
    tip: "Pointes de pieds vers l'avant, bassin à la même hauteur.",
  },
  trunkTurn: {
    title: "Rotations du buste, bras écartés", names: ["rotations du buste"],
    build: trunkTurn, view: [0.25, 0.4, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [48], move: 1300, hold: 150, text: "Bras écartés : tourne le buste d'un côté." },
      { at: [-48], move: 1500, hold: 150, text: "Puis de l'autre, sans à-coups." },
    ],
    tip: "Le bassin suit à peine. La tête tourne avec les épaules.",
  },
  pendulum: {
    title: "Balancés pendulaires", names: ["pendulum"],
    build: pendulum, view: [-0.35, 0.3, 1], trace: ["hand0"], linear: true, small: 6,
    steps: loop(2600, ["Une main en appui, buste penché : laisse pendre l'autre bras.", "Bouge le corps pour que le bras décrive un petit cercle."]),
    tip: "Le bras reste relâché : l'épaule ne travaille pas.",
  },
  toeWalk: {
    title: "Marche sur la pointe des pieds", names: ["toe walks"],
    build: walk(11.5, [0.62, -0.78, 0]), view: [0.35, 0.05, 1], trace: ["foot0"], linear: true,
    steps: loop(1700, ["Talons hauts, avance à petits pas.", "Garde les talons à la même hauteur."]),
    tip: "Montré sur place. Grandis-toi à chaque pas.",
  },
  heelWalk: {
    title: "Marche sur les talons", names: ["heel walks"],
    build: walk(5.5, [0.85, 0.52, 0]), view: [0.35, 0.05, 1], trace: ["foot0"], linear: true,
    steps: loop(1700, ["Pointes de pieds relevées, avance à petits pas.", "Garde les pointes hautes à chaque appui."]),
    tip: "Montré sur place. Jambes presque tendues, sans te pencher en arrière.",
  },
  wristExtension: {
    title: "Extension du poignet", names: ["wrist extension", "extensions de poignet"],
    build: wristExtension, view: [0.5, 0.25, 1], trace: ["tip"], closeUp: true, ...SMALL,
    steps: [
      { at: [-45], move: 2200, hold: 300, text: "Avant-bras sur la cuisse, paume vers le sol : laisse descendre la main." },
      { at: [40], move: 1300, hold: 500, text: "Remonte le dos de la main vers toi, avant-bras immobile." },
    ],
    tip: "Charge légère, descente lente.",
  },
  pronation: {
    title: "Pronation et supination", names: ["pronation supination"],
    build: pronation, view: [1, 0.35, 0.8], trace: ["tip"], closeUp: true, ...SMALL,
    steps: [
      { at: [82], move: 1900, hold: 400, text: "Haltère tenu par une extrémité : tourne la paume vers le haut." },
      { at: [-82], move: 2400, hold: 400, text: "Puis tourne-la lentement vers le sol." },
    ],
    tip: "Le coude ne bouge pas, seul l'avant-bras tourne.",
  },
};
