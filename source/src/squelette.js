/* Gestes animés : un mannequin articulé en 3D, décrit par quelques étapes.

   Une position donne le bassin, la direction du dos et l'endroit où se trouvent
   mains et pieds ; coudes et genoux en sont déduits, si bien que les membres
   gardent toujours leur longueur. Repère : x vers la droite, y vers le haut,
   z vers le spectateur, sol à y = 0. Un corps debout mesure environ 125. */

export const L = { torso: 36, head: 15, upperArm: 20, forearm: 19, thigh: 29, shin: 29, foot: 9 };
export const ARM = L.upperArm + L.forearm, LEG = L.thigh + L.shin;
export const SHOULDER = 12, HIP = 6; // demi-largeurs

/* ---------- Vecteurs ---------- */
export const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
export const sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
export const unit = (a) => a.map((v) => v / (Math.hypot(...a) || 1));
export const rad = (d) => (d * Math.PI) / 180;
/* Direction dans le plan de profil : 0 = vers le haut, positif = vers la droite */
export const tilt = (deg) => [Math.sin(rad(deg)), Math.cos(rad(deg)), 0];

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
  // Épaules haussées, ou décalées par le mouvement des omoplates
  const girdle = add(add(neck, back, p.shrug ?? 0), p.girdle ?? [0, 0, 0]);
  const at = (center, axis, half, i) => add(center, unit(axis), i ? -half : half);
  return {
    pelvis: p.pelvis,
    neck,
    // Dos creusé ou enroulé : la colonne passe par ce point de contrôle
    bend: add(add(p.pelvis, back, L.torso / 2), p.arch ?? [0, 0, 0], 2),
    head: add(neck, unit(p.headUp ?? back), L.head),
    look: unit(p.look),
    tip: p.tip, tip2: p.tip2, // points suivis par une flèche, hors du corps
    arms: p.hands.map((h, i) => limb(at(girdle, p.shoulders, SHOULDER, i), h, L.upperArm, L.forearm, p.elbows[i])),
    legs: p.feet.map((f, i) => {
      const leg = limb(at(p.pelvis, p.hips, HIP, i), f, L.thigh, L.shin, p.knees[i]);
      return { ...leg, toe: add(leg.end, unit(p.toes[i]), L.foot) };
    }),
  };
}

/* Raccourcis pour décrire une position */
export const PROFILE = [0, 0, 1]; // de profil, l'axe des épaules et des hanches va vers le spectateur
export const both = (v) => [v, v];
export const pair = ([x, y], half) => [[x, y, half], [x, y, -half]];
/* Côté vers lequel plier pour que l'articulation passe par `mid` */
export const via = (from, mid, end) => sub(mid, add(from, end).map((v) => v / 2));
/* Point atteint depuis `from` dans une direction, sans descendre sous `floor` */
export function reach(from, dir, length, floor = 4) {
  const d = unit(dir);
  return add(from, d, d[1] < 0 ? Math.min(length, Math.max(0.5, (from[1] - floor) / -d[1])) : length);
}
