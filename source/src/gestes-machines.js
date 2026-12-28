/* Machines de musculation : siège, coussins, leviers chargés de disques, poulie. */
import { ARM, HIP, L, LEG, PROFILE, SHOULDER, add, both, pair, rad, tilt, unit, via } from "./squelette.js";
import { box, rod } from "./gestes-maison.js";

const UP = [0, 1, 0], DOWN = [0, -1, 0], FRONT = [0, 0, 1], RIGHT = [1, 0, 0];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mirrorX = ([x, y, z]) => [[x, y, z], [-x, y, z]];
const mirrorZ = ([x, y, z]) => [[x, y, z], [x, y, -z]];
/* Coussin incliné : son axe long suit `axis` */
const pad = (at, size, axis) => ({ kind: "box", at, size, color: "iron", axis });
const disc = (at, axis) => ({ kind: "disc", at, axis });
/* Bras de levier : du pivot à la poignée, un disque en chemin */
const lever = (pivot, hand, grip, load = 0.45) => [
  rod(pivot, hand, 1.5, "metal"), rod(add(hand, grip, -6), add(hand, grip, 6), 1.7, "metal"), disc(mix(pivot, hand, load), PROFILE),
];

/* ---------- Assis de profil, tourné vers la droite ---------- */
const SEAT = 39;
const seated = (lean = 0) => ({
  pelvis: [0, SEAT, 0], back: tilt(lean), headUp: tilt(lean * 0.5), look: RIGHT, shoulders: PROFILE, hips: PROFILE,
  feet: pair([28, 5], 9), knees: both([0.5, 1, 0]), toes: both([1, -0.1, 0]),
});
const chair = [pad([-1, 28, 0], [26, 5, 26]), box([-1, 13, 0], [7, 25, 7], "metal")];
const backrest = (top) => pad([-14, (top + 32) / 2, 0], [5, top - 32, 24]);
/* Coussin contre la poitrine, sur son pied */
const chestPad = [pad([15.5, 65, 0], [5, 26, 20]), rod([18, 62, 0], [24, 3, 0], 2.2, "metal"), rod([-8, 3, 0], [52, 3, 0], 2.2, "metal")];

const machinePress = (hand) => {
  const hands = mirrorX(hand), p = [0, SEAT, 0];
  return {
    pelvis: p, back: UP, look: FRONT, shoulders: RIGHT, hips: RIGHT, hands, elbows: mirrorX([1, -1, 0.1]),
    feet: mirrorX([16, 5, 28]), knees: mirrorX([0.3, 1, 0.3]), toes: mirrorX([0.3, -0.1, 1]),
    gear: [
      pad([0, 28, -1], [26, 5, 26]), box([0, 13, -1], [7, 25, 7], "metal"), pad([0, 58, -14], [24, 56, 5]),
      ...hands.flatMap((h, i) => {
        const side = i ? -1 : 1, pivot = [side * 33, 78, -34], elbow = [side * 33, h[1] + 1, h[2]];
        return [rod(pivot, elbow, 1.6, "metal"), rod(elbow, add(h, RIGHT, -side * 5), 1.7, "metal"), rod([side * 33, 3, -34], pivot, 2, "metal"), disc(add(mix(pivot, elbow, 0.45), RIGHT, side * 4), RIGHT)];
      }),
    ],
  };
};
/* Bras tirés du haut vers les côtés du buste */
const pulldown = (hand, lean) => {
  const hands = mirrorZ(hand);
  return {
    ...seated(lean), hands, elbows: mirrorZ([-0.35, -1, 0.5]),
    gear: [...chair, pad([19, 49, 0], [12, 7, 40]), rod([30, 3, 0], [30, 49, 0], 2, "metal"), rod([30, 49, 0], [19, 49, 0], 2, "metal"),
      ...hands.flatMap((h) => lever([62, 92, Math.sign(h[2]) * 30], h, PROFILE, 0.35)),
      ...[30, -30].map((z) => rod([62, 3, z], [62, 92, z], 2, "metal"))],
  };
};
const horizontalRow = (hand) => {
  const hands = mirrorZ(hand);
  return {
    ...seated(3), hands, elbows: mirrorZ([-1, -0.5, 0.35]),
    gear: [...chair, ...chestPad, ...hands.flatMap((h) => lever([50, 8, Math.sign(h[2]) * 24], h, UP)), ...[24, -24].map((z) => rod([50, 3, z], [50, 3, 0], 2, "metal"))],
  };
};
/* Un bras à la fois, l'autre main sur la poignée fixe */
const lowRow = (hand) => ({
  ...seated(3), hands: [hand, [27, 72, -13]], elbows: [[-1, -0.6, 0.25], [0, -1, -0.4]],
  gear: [...chair, ...chestPad, ...lever([48, 112, 24], hand, UP, 0.3), rod([48, 3, 24], [48, 112, 24], 2, "metal"), rod([48, 3, 24], [48, 3, 0], 2, "metal"),
    rod([18, 68, 0], [27, 68, 0], 1.6, "metal"), rod([27, 68, 0], [27, 72, -18], 1.6, "metal")],
});
/* Pull-over : coudes sur les coussins, le bras entier tourne autour de l'épaule */
const machinePullover = (angle) => {
  const neck = [0, SEAT + L.torso, 0];
  const arm = (side) => {
    const shoulder = add(neck, PROFILE, side * SHOULDER), elbow = add(shoulder, unit(add(tilt(angle), PROFILE, side * 0.08)), L.upperArm);
    const hand = add(elbow, unit(add(tilt(angle - 72), PROFILE, -side * 0.22)), L.forearm);
    return { hand, elbow, pole: via(shoulder, elbow, hand) };
  };
  const arms = [arm(1), arm(-1)];
  return {
    ...seated(), hands: arms.map((a) => a.hand), elbows: arms.map((a) => a.pole),
    gear: [...chair, backrest(76),
      rod(add(arms[0].hand, PROFILE, 4), add(arms[1].hand, PROFILE, -4), 1.7, "metal"),
      ...arms.flatMap((a, i) => {
        const z = i ? -27 : 27, under = add(a.elbow, tilt(angle + 90), 5);
        return [rod([0, 75, z], [under[0], under[1], z], 1.7, "metal"), rod([under[0], under[1], z], [under[0], under[1], z * 0.33], 3, "iron"), rod([0, 3, z], [0, 75, z], 2, "metal")];
      })],
  };
};
const facePull = (hand, open) => {
  const pelvis = [0, 61.6, 0], hands = mirrorZ(hand), knot = [hand[0] + 9 - 3 * open, hand[1] + 1, 0], pulley = [82, 118, 0];
  return {
    pelvis, back: tilt(-3), headUp: UP, look: RIGHT, shoulders: PROFILE, hips: PROFILE,
    hands, elbows: mirrorZ([-0.35, -0.15 - 0.3 * (1 - open), 1]), feet: [[9, 5, 9], [-8, 5, -9]], knees: both(RIGHT), toes: both([1, -0.1, 0]),
    gear: [rod([84, 3, 0], [84, 126, 0], 2.4, "metal"), rod(pulley, knot, 0.8, "iron"), ...hands.map((h) => rod(knot, h, 1.4, "wood")), rod([70, 3, 0], [98, 3, 0], 2.4, "metal")],
  };
};
/* Élévation latérale guidée : les coussins appuient sur l'extérieur des bras */
const machineLateralRaise = (angle) => {
  const a = rad(angle), neck = [0, SEAT + L.torso, 0];
  const arm = (side) => {
    const shoulder = add(neck, RIGHT, side * SHOULDER), out = [side * Math.sin(a), -Math.cos(a), 0], over = [side * Math.cos(a), Math.sin(a), 0];
    const elbow = add(shoulder, out, L.upperArm), hand = add(elbow, unit(add(out.map((v) => v * 0.8), FRONT, 0.6)), L.forearm);
    return { hand, pole: via(shoulder, elbow, hand), pad: add(add(elbow, out, 1), over, 6), pivot: [side * SHOULDER, neck[1], -20] };
  };
  const arms = [arm(1), arm(-1)];
  return {
    pelvis: [0, SEAT, 0], back: UP, look: FRONT, shoulders: RIGHT, hips: RIGHT, hands: arms.map((r) => r.hand), elbows: arms.map((r) => r.pole),
    feet: mirrorX([16, 5, 28]), knees: mirrorX([0.3, 1, 0.3]), toes: mirrorX([0.3, -0.1, 1]),
    gear: [pad([0, 28, -1], [26, 5, 26]), box([0, 13, -1], [7, 25, 7], "metal"), rod([-14, 75, -21], [14, 75, -21], 2, "metal"), rod([0, 3, -21], [0, 75, -21], 2.4, "metal"),
      ...arms.flatMap((r) => [rod(r.pivot, [r.pad[0], r.pad[1], -20], 1.6, "metal"), rod([r.pad[0], r.pad[1], -20], add(r.pad, FRONT, 5), 3, "iron"), disc(add(mix(r.pivot, [r.pad[0], r.pad[1], -20], 0.6), FRONT, -4), FRONT)])],
  };
};
/* Banc à 45° : jambes calées, le buste tourne autour des hanches */
const backExtension = (torso) => {
  const line = tilt(45), out = tilt(135), foot = [-34, 14, 0], pelvis = add(foot, line, LEG - 0.1), back = tilt(torso), neck = add(pelvis, back, L.torso);
  const chest = add(add(neck, back, -8), tilt(torso + 90), 11), low = add(add(pelvis, line, -15), out, 10);
  return {
    pelvis, back, headUp: tilt(torso - 3), look: tilt(torso + 80), shoulders: PROFILE, hips: PROFILE,
    hands: [add(chest, PROFILE, -6), add(add(chest, PROFILE, 6), tilt(torso + 90), 4)], elbows: [[0.4, -0.6, 1], [0.4, -0.6, -1]],
    feet: pair(foot, HIP), knees: both(out), toes: both(out),
    gear: [pad(low, [5, 20, 26], line), rod(low, [low[0], 3, 0], 2.4, "metal"), rod([-46, 3, 0], [low[0] + 10, 3, 0], 2.4, "metal"),
      pad(add(foot, line, -6), [24, 2.5, 26], line), rod(add(foot, line, -6), [-40, 3, 0], 2, "metal"),
      ...[1, -1].map((k) => rod(add(add(add(foot, line, 5), out, -7), PROFILE, k * 13), add(add(add(foot, line, 5), out, -7), PROFILE, k), 3, "iron"))],
  };
};

export const MACHINES = {
  machinePress: {
    title: "Développé épaules à la machine", names: ["iso lateral shoulder press", "machine shoulder press"],
    build: machinePress, view: [0.65, 0.2, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [[22, 84, 8]], move: 2600, hold: 400, text: "Dos plaqué au dossier, poignées entre les épaules et les oreilles. Redescends en 2 à 3 secondes." },
      { at: [[17, 111, 4]], move: 1300, hold: 400, text: "Pousse vers le haut jusqu'à tendre les bras, sans claquer les coudes." },
    ],
    tip: "Le bas du dos reste contre le dossier. Règle le siège pour que les poignées partent à hauteur d'épaule.",
  },
  machinePulldown: {
    title: "Tirage vertical à la machine", names: ["iso lateral front lat pulldown", "iso lateral lat pulldown"],
    build: pulldown, view: [0.55, 0.15, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [[17, 106, 19], -6], move: 2600, hold: 400, text: "Cuisses calées, bras tendus vers le haut. Laisse remonter en 2 à 3 secondes." },
      { at: [[13, 76, 22], -13], move: 1300, hold: 500, text: "Baisse les omoplates, puis amène les coudes vers les côtés du corps." },
    ],
    tip: "Poitrine haute, léger recul du buste : il ne se balance pas.",
  },
  horizontalRow: {
    title: "Tirage horizontal, poitrine en appui", names: ["horizontal row", "iso lateral row"],
    build: horizontalRow, view: [-0.35, 0.3, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [[37, 69, 15]], move: 2400, hold: 400, text: "Poitrine contre le coussin, bras tendus : laisse les omoplates s'écarter." },
      { at: [[6, 59, 20]], move: 1200, hold: 500, text: "Tire les poignées vers le bas des côtes, coudes près du corps." },
    ],
    tip: "La poitrine ne quitte pas le coussin.",
  },
  lowRow: {
    title: "Tirage bas à un bras", names: ["iso lateral low row"],
    build: lowRow, view: [-0.35, 0.3, 1], trace: ["hand0"],
    steps: [
      { at: [[34, 57, 16]], move: 2400, hold: 400, text: "Poitrine contre le coussin, une main sur la poignée fixe, l'autre bras tendu vers l'avant et le bas." },
      { at: [[3, 52, 20]], move: 1200, hold: 1000, text: "Tire le coude vers l'arrière, le long du corps, vers la hanche. Serre l'omoplate 1 seconde." },
    ],
    tip: "Le buste ne pivote pas. Règle le siège : poignées à hauteur des hanches.",
  },
  machinePullover: {
    title: "Pull-over à la machine", names: ["pull over", "machine pullover"],
    build: machinePullover, view: [0.45, 0.2, 1], trace: ["elbow0"],
    steps: [
      { at: [8], move: 2600, hold: 400, text: "Dos contre le dossier, bras sur les coussins : laisse-les monter jusqu'à l'étirement." },
      { at: [158], move: 1500, hold: 500, text: "Pousse avec les bras, pas avec les mains, jusqu'à amener la barre au ventre." },
    ],
    tip: "Ventre gainé : le bas du dos ne se creuse pas quand les bras montent.",
  },
  facePull: {
    title: "Face pull à la poulie", names: ["face pull", "face pulls", "face pull a la poulie haute ou a l elastique"],
    build: facePull, view: [0.25, 0.3, 1], trace: ["hand0", "hand1"],
    steps: [
      { at: [[35, 105, 5], 0], move: 2200, hold: 400, text: "Corde à la poulie haute, bras tendus devant le visage." },
      { at: [[9, 112, 24], 1], move: 1400, hold: 600, text: "Tire vers le visage en écartant les mains, coudes ouverts, pouces vers l'arrière." },
    ],
    tip: "Charge légère : le buste ne recule pas.",
  },
  machineLateralRaise: {
    title: "Élévation latérale à la machine", names: ["plate loaded lat raise", "machine lateral raise"],
    build: machineLateralRaise, view: [0.35, 0.2, 1], trace: ["elbow0", "elbow1"],
    steps: [
      { at: [14], move: 3000, hold: 300, text: "Assis, bras contre les coussins. Redescends en 3 secondes." },
      { at: [90], move: 1300, hold: 400, text: "Pousse les coussins vers le haut jusqu'à l'horizontale des bras." },
    ],
    tip: "Épaules basses : elles ne montent pas vers les oreilles.",
  },
  backExtension: {
    title: "Extension lombaire au banc à 45°", names: ["extensions lombaires au banc a 45", "back extension", "45 degree back extension"],
    build: backExtension, view: [0.1, 0.15, 1], trace: ["neck"],
    steps: [
      { at: [100], move: 2200, hold: 400, text: "Bassin libre au-dessus du coussin : descends le buste, dos droit." },
      { at: [45], move: 1500, hold: 500, text: "Remonte jusqu'à aligner le buste et les jambes, en serrant les fessiers." },
    ],
    tip: "Arrête-toi à l'alignement, sans te cambrer.",
  },
};
