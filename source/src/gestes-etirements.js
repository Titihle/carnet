/* Étirements de fin de séance qui complètent ceux du programme de mobilité. */
import { ARM, HIP, L, LEG, PROFILE, SHOULDER, add, both, pair, rad, sub, tilt, unit, via } from "./squelette.js";
import { box, rod } from "./gestes-maison.js";

const UP = [0, 1, 0], DOWN = [0, -1, 0], FRONT = [0, 0, 1], RIGHT = [1, 0, 0];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mirrorX = ([x, y, z]) => [[x, y, z], [-x, y, z]];
const standing = {
  pelvis: [0, 62.2, 0], back: UP, look: FRONT, shoulders: RIGHT, hips: RIGHT,
  feet: mirrorX([9, 5, 0]), knees: both(FRONT), toes: mirrorX([0.2, -0.1, 1]),
};

/* Bras tendu ramené en travers de la poitrine : 0 = devant, 1 = croisé */
const crossArm = (k) => {
  const angle = rad(75 - 133 * k * 0.93), hand = add([SHOULDER, 98.2, 0], unit([Math.sin(angle), -0.12, Math.cos(angle) + 0.55 * k]), 38);
  const held = mix([SHOULDER, 98.2, 0], hand, 0.48);
  return {
    ...standing, hands: [hand, mix([-20, 62, 6], add(held, [0, -1, 5]), k)], elbows: [DOWN, [-1, -0.8, 0.4]],
  };
};
/* Main derrière la nuque, l'autre main sur le coude : pression vers l'intérieur */
const tricepsStretch = (press) => {
  const shoulder = [SHOULDER, 98.2, 0], elbow = add(shoulder, unit([0.25 - 0.45 * press, 1, -0.1]), L.upperArm);
  const hand = add(elbow, unit(sub([-1, 100, -13], elbow)), L.forearm);
  return { ...standing, hands: [hand, add(elbow, [-2, 4, -1])], elbows: [via(shoulder, elbow, hand), [-1, 0.6, -0.3]] };
};
/* Paume au mur, bras tendu : le buste tourne à l'opposé */
const bicepsWall = (turn) => {
  const hand = [44, 93, -4], a = rad(turn), dir = [Math.cos(a), 0, -Math.sin(a)], across = [Math.cos(a * 0.75), 0, Math.sin(a * 0.75)];
  const neck = add(add(hand, dir, 0.1 - ARM), across, -SHOULDER), pelvis = add(neck, UP, -L.torso);
  return {
    pelvis, back: UP, look: [-across[2], 0, across[0]], shoulders: across, hips: unit(add(across, RIGHT)),
    hands: [hand, add(pelvis, [-20, 1, 4])], elbows: [DOWN, [-1, 0, -0.5]],
    feet: [[11, 5, 6], [-9, 5, 8]], knees: both(FRONT), toes: both([-0.3, -0.1, 1]),
    gear: [box([50, 60, -4], [6, 120, 34], "wall"), rod(hand, add(hand, [1, 1, -9]), 2.6, "skin")],
  };
};
/* Bras tendu devant, l'autre main tire les doigts : -1 = vers le bas, 1 = vers le haut */
const forearm = (way) => {
  const across = unit([-0.6, 0, 0.8]), neck = [0, 98.2, 0], hand = add(add(neck, across, SHOULDER), unit([35, -9, -9]), ARM - 0.2);
  const fingers = unit([1.05 - Math.abs(way), way, 0]), tips = add(hand, fingers, 9);
  return {
    ...standing, look: RIGHT, shoulders: across, hips: PROFILE, feet: pair([0, 5], 8), knees: both(RIGHT), toes: both([1, -0.1, 0]),
    hands: [hand, add(add(hand, fingers, 5), [4.5, 0, -1])], elbows: both(DOWN), gear: [rod(hand, tips, 2.6, "skin")],
  };
};
/* Sur le dos, cheville sur le genou opposé : 0 = pied au sol, 1 = cuisse tirée vers soi */
const figureFour = (pull) => {
  const hip = [0, 9, -HIP], knee = add(hip, tilt(35 - 57 * pull), L.thigh), foot = add(knee, tilt(149 - 62 * pull), L.shin);
  const behind = add(mix(hip, knee, 0.62), [3, -5, 0]);
  return {
    pelvis: [0, 9, 0], back: [-1, 0, 0], look: UP, shoulders: PROFILE, hips: PROFILE,
    hands: [mix([-8, 5, 26], add(behind, [0, 0, 7]), pull), mix([-8, 5, -26], add(behind, [0, 0, -6]), pull)], elbows: [[0, 0.2, 1], [0, 0.2, -1]],
    feet: [add(knee, [5, 6, 0]), foot], knees: [[0.4, 0.2, 1], via(hip, knee, foot)], toes: [[0.2, 0.3, -1], add(tilt(60 - 50 * pull), [0, 0, 0])],
  };
};
/* À plat ventre, le buste se redresse, bassin au sol */
const cobra = (lift) => {
  const pelvis = [8, 10.5, 0], back = tilt(-90 + lift), foot = [8 + LEG - 0.2, 6];
  return {
    pelvis, back, arch: [0, -lift * 0.1, 0], headUp: tilt(-88 + lift * 1.5), look: tilt(-178 + lift * 1.7), shoulders: PROFILE, hips: PROFILE,
    hands: pair([-20, 4], 16), elbows: both([1, 0.6, 0]), feet: pair(foot, HIP), knees: both(DOWN), toes: both([1, -0.1, 0]),
  };
};

export const ETIREMENTS = {
  crossArm: {
    title: "Épaule, bras croisé devant",
    names: ["etirement des epaules", "etirement des deltoides"],
    build: crossArm, closeUp: true, view: [0.35, 0.25, 1], trace: ["hand0"],
    steps: [
      { at: [0], move: 1600, hold: 400, text: "Debout, épaules basses, un bras tendu à hauteur d'épaule." },
      { at: [1], move: 1900, hold: 2500, text: "Ramène-le devant la poitrine avec l'autre main. Tiens." },
    ],
    tip: "Tire sur le bras, pas sur l'articulation du coude.",
  },
  tricepsStretch: {
    title: "Triceps, coude au-dessus de la tête",
    names: ["etirement des triceps"],
    build: tricepsStretch, closeUp: true, view: [-0.45, 0.2, -1], trace: ["elbow0"], small: 5,
    steps: [
      { at: [0], move: 1600, hold: 600, text: "Une main derrière la nuque, coude vers le plafond. L'autre main sur le coude." },
      { at: [1], move: 1900, hold: 2500, text: "Pousse doucement le coude vers la tête. Tiens." },
    ],
    tip: "La tête reste droite : ne la laisse pas partir en avant.",
  },
  bicepsWall: {
    title: "Biceps, paume au mur",
    names: ["etirement des biceps"],
    build: bicepsWall, closeUp: true, view: [-0.15, 0.45, 1], trace: ["neck"], small: 6,
    steps: [
      { at: [0], move: 1800, hold: 500, text: "Paume contre le mur, bras tendu à hauteur d'épaule." },
      { at: [58], move: 2200, hold: 2500, text: "Tourne lentement le buste à l'opposé du mur. Tiens." },
    ],
    tip: "Arrête la rotation au premier étirement net, sans fourmillement dans la main.",
  },
  forearm: {
    title: "Avant-bras et poignets",
    names: ["etirement des avant bras"],
    build: forearm, closeUp: true, view: [0.6, 0.3, 1], trace: ["hand1"],
    steps: [
      { at: [-0.95], move: 1700, hold: 2300, text: "Bras tendu, doigts vers le bas. L'autre main ramène le dos de la main vers toi." },
      { at: [0.95], move: 1700, hold: 2300, text: "Puis doigts vers le haut, paume vers l'avant. Tire-les doucement vers toi." },
    ],
    tip: "Le coude reste tendu, l'épaule basse. Change ensuite de bras.",
  },
  figureFour: {
    title: "Fessiers, figure 4 sur le dos",
    names: ["etirement des fessiers", "figure 4"],
    build: figureFour, view: [0.55, 0.5, 1], trace: ["knee1"],
    steps: [
      { at: [0], move: 1700, hold: 600, text: "Sur le dos, un pied au sol, l'autre cheville posée sur le genou." },
      { at: [1], move: 1900, hold: 2500, text: "Attrape l'arrière de la cuisse et ramène-la vers toi. Tiens." },
    ],
    tip: "La tête et les épaules restent au sol.",
  },
  cobra: {
    title: "Abdominaux, position du cobra",
    names: ["cobra", "etirement des abdominaux"],
    build: cobra, view: [0.2, 0.25, 1], trace: ["neck"],
    steps: [
      { at: [2], move: 1800, hold: 500, text: "À plat ventre, mains au sol à hauteur des épaules." },
      { at: [40], move: 2200, hold: 2500, text: "Pousse sur les mains pour redresser le buste, bassin au sol. Tiens." },
    ],
    tip: "Regarde devant toi, sans renverser la tête. Si le bassin décolle, tends moins les bras.",
  },
};
