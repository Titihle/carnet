/* Dessin 3D d'un geste (three.js). Chargé seulement à l'ouverture d'un geste. */
import {
  Box3, BoxGeometry, CatmullRomCurve3, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight,
  Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, QuadraticBezierCurve3,
  Scene, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { duration, frame, skeleton, stepPose } from "./gestes.js";

const WOOD = "#d9b088", JOINT = "#b98a5e", SHIRT = "#1d4ed8", SHORTS = "#292524", METAL = "#57534e", ARROW = "#f59e0b";
const BAND_ANCHOR = -62; // attache de l'élastique, à gauche
const UP = new Vector3(0, 1, 0);
const vec = (p) => new Vector3(...p);
const add3 = (a, b) => vec(a).add(vec(b));
/* Point suivi par une flèche : « pelvis », « hand0 », « knee1 »… */
const LIMBS = { hand: ["arms", "end"], elbow: ["arms", "mid"], foot: ["legs", "end"], knee: ["legs", "mid"], shoulder: ["arms", "from"], toe: ["legs", "toe"] };
const point = (s, name) => {
  if (s[name]) return s[name];
  const [limbs, part] = LIMBS[name.slice(0, -1)];
  return s[limbs][Number(name.at(-1))][part];
};

/* Place un objet de hauteur 1, orienté vers y, entre deux points */
function stretch(mesh, a, b) {
  const dir = b.clone().sub(a), len = dir.length();
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.scale.y = len || 0.001;
  if (len) mesh.quaternion.setFromUnitVectors(UP, dir.divideScalar(len));
}

function mannequin(group) {
  const materials = {};
  const material = (c) => (materials[c] ??= new MeshStandardMaterial({ color: c, roughness: 0.75 }));
  const put = (geometry, color) => {
    const m = new Mesh(geometry, material(color));
    m.castShadow = true;
    group.add(m);
    return m;
  };
  const ball = (r, c) => put(new SphereGeometry(r, 20, 14), c);
  const bone = (ra, rb, c) => {
    const tube = put(new CylinderGeometry(rb, ra, 1, 18, 1), c);
    return (a, b) => stretch(tube, a, b);
  };
  const place = (m, p) => m.position.copy(p);

  const arms = [0, 1].map(() => ({
    upper: bone(4.4, 3.4, SHIRT), fore: bone(3.3, 2.6, WOOD),
    shoulder: ball(4.9, SHIRT), elbow: ball(3.5, JOINT), hand: ball(3.8, WOOD),
  }));
  const legs = [0, 1].map(() => ({
    thigh: bone(6.2, 4.6, SHORTS), shin: bone(4.3, 3.1, WOOD), foot: bone(3.4, 2.8, METAL),
    hip: ball(6.4, SHORTS), knee: ball(5, JOINT), ankle: ball(3.5, METAL), toe: ball(2.8, METAL),
  }));
  const N = 7;
  const spine = Array.from({ length: N }, (_, i) => ball(8 + i * 0.25, i < 2 ? SHORTS : SHIRT));
  const trunk = Array.from({ length: N - 1 }, (_, i) => bone(8 + i * 0.25, 8.25 + i * 0.25, i < 1 ? SHORTS : SHIRT));
  const shoulders = bone(5, 5, SHIRT), hips = bone(6.4, 6.4, SHORTS), throat = bone(3.6, 3.6, WOOD);
  const head = ball(8.6, WOOD), nose = ball(2, JOINT), hair = ball(9, SHORTS);

  return (s) => {
    const neck = vec(s.neck), skull = vec(s.head), look = vec(s.look);
    const curve = new QuadraticBezierCurve3(vec(s.pelvis), vec(s.bend), neck.clone().lerp(vec(s.pelvis), 0.12));
    const pts = curve.getPoints(N - 1);
    pts.forEach((p, i) => place(spine[i], p));
    trunk.forEach((t, i) => t(pts[i], pts[i + 1]));
    throat(neck, skull);
    place(head, skull);
    place(nose, skull.clone().addScaledVector(look, 9));
    place(hair, skull.clone().addScaledVector(look, -2.2).addScaledVector(skull.clone().sub(neck).normalize(), 1.4));
    s.arms.forEach((l, i) => {
      const [a, b, c] = [vec(l.from), vec(l.mid), vec(l.end)], m = arms[i];
      m.upper(a, b); m.fore(b, c); place(m.shoulder, a); place(m.elbow, b); place(m.hand, c);
    });
    s.legs.forEach((l, i) => {
      const [a, b, c, d] = [vec(l.from), vec(l.mid), vec(l.end), vec(l.toe)], m = legs[i];
      m.thigh(a, b); m.shin(b, c); m.foot(c, d);
      place(m.hip, a); place(m.knee, b); place(m.ankle, c); place(m.toe, d);
    });
    shoulders(vec(s.arms[0].from), vec(s.arms[1].from));
    hips(vec(s.legs[0].from), vec(s.legs[1].from));
  };
}

/* Accessoires, suivant les mains si besoin */
function props(kind, group, first) {
  const metal = new MeshStandardMaterial({ color: METAL, roughness: 0.4, metalness: 0.5 });
  const alongZ = (r, len) => {
    const m = new Mesh(new CylinderGeometry(r, r, len, 24), metal);
    m.rotation.x = Math.PI / 2;
    m.castShadow = true;
    return m;
  };
  if (kind === "bar") {
    const bar = alongZ(1.6, 80);
    bar.position.set(first.arms[0].end[0], first.arms[0].end[1], 0);
    group.add(bar);
  }
  if (kind === "barbell") {
    const g = new Group();
    g.add(alongZ(1.3, 120));
    for (const z of [-50, 50]) {
      const disc = alongZ(15, 5);
      disc.position.z = z;
      g.add(disc);
    }
    group.add(g);
    return (s) => g.position.copy(vec(s.arms[0].end)).lerp(vec(s.arms[1].end), 0.5);
  }
  if (kind === "band") {
    const { end } = first.arms[0], anchor = new Vector3(BAND_ANCHOR, end[1], 5);
    const post = new Mesh(new CylinderGeometry(2, 2, 110, 16), metal);
    post.position.set(BAND_ANCHOR, 55, 5);
    post.castShadow = true;
    const band = new Mesh(new CylinderGeometry(0.9, 0.9, 1, 10), new MeshStandardMaterial({ color: "#dc2626" }));
    group.add(post, band);
    return (s) => stretch(band, anchor, vec(s.arms[1].end));
  }
  if (!kind?.endsWith("umbbells")) return () => {};
  const pair = [0, 1].map(() => {
    const g = new Group();
    g.add(alongZ(1.3, 14));
    for (const z of [-6, 6]) {
      const disc = alongZ(5.5, 4.5);
      disc.position.z = z;
      g.add(disc);
    }
    if (kind === "sideDumbbells") g.rotation.y = Math.PI / 2;
    group.add(g);
    return g;
  });
  return (s) => pair.forEach((g, i) => g.position.set(...s.arms[i].end));
}

/* Objets décrits par la position elle-même : banc, mur, bâton, sangle, haltère… */
const GEAR = { wall: "#d6d3d1", wood: "#a8794f", metal: METAL, band: "#dc2626", ball: "#b91c1c", iron: "#292524", skin: WOOD, swiss: "#6b8fb5" };
const cylinder = (r, h) => new CylinderGeometry(r, r, h, 24);
/* Pièces d'un objet qui suit une main : géométrie et hauteur le long de son axe */
const PARTS = {
  dumbbell: () => [[cylinder(1.3, 14), 0], [cylinder(5.5, 4.5), 6], [cylinder(5.5, 4.5), -6]],
  // La poignée est dans la main, la boule à 12 dans le sens de l'axe
  kettlebell: () => [[new SphereGeometry(8, 24, 18), 12], [new TorusGeometry(4.6, 1.4, 10, 24), 3.4]],
  disc: () => [[cylinder(13, 5), 0]],
  swiss: () => [[new SphereGeometry(20, 32, 24), 0]],
  ball: () => [[new SphereGeometry(8, 24, 18), 0]],
};
function gear(first, group) {
  const items = (first.gear ?? []).map((o) => {
    const color = o.color ?? { ball: "ball", kettlebell: "iron", swiss: "swiss" }[o.kind] ?? "metal";
    const material = new MeshStandardMaterial({ color: GEAR[color], roughness: 0.7 });
    // Le mur reste transparent, pour ne jamais cacher le corps
    if (color === "wall") Object.assign(material, { transparent: true, opacity: 0.55, depthWrite: false });
    const item = new Group();
    const parts = PARTS[o.kind]?.() ?? [[o.kind === "box" ? new BoxGeometry(...o.size) : cylinder(o.radius, 1), 0]];
    for (const [geometry, y] of parts) {
      const m = new Mesh(geometry, material);
      m.position.y = y;
      m.castShadow = color !== "wall";
      item.add(m);
    }
    group.add(item);
    return item;
  });
  return (now) => now.gear?.forEach((o, i) => {
    if (o.kind === "rod") return stretch(items[i], vec(o.from), vec(o.to));
    items[i].position.set(...o.at);
    if (o.axis) items[i].quaternion.setFromUnitVectors(UP, vec(o.axis).normalize());
  });
}

/* Flèches le long du trajet des extrémités, pour chaque étape */
function arrows(g, group) {
  const material = new MeshBasicMaterial({ color: ARROW, transparent: true, opacity: 0.9, depthTest: false });
  return g.steps.map((_, i) => {
    const set = new Group();
    const path = Array.from({ length: 17 }, (_, k) => skeleton(stepPose(g, i, k / 16)));
    for (const name of g.trace) {
      const pts = path.map((s) => vec(point(s, name)));
      const curve = new CatmullRomCurve3(pts);
      if (curve.getLength() < (g.small ?? 10)) continue;
      set.add(new Mesh(new TubeGeometry(curve, 40, 0.8, 8), material));
      const tip = new Mesh(new ConeGeometry(3, 7, 16), material);
      const dir = curve.getTangent(1);
      tip.position.copy(pts.at(-1)).addScaledVector(dir, 5);
      tip.quaternion.setFromUnitVectors(UP, dir);
      set.add(tip);
    }
    group.add(set);
    return set;
  });
}

/* Tous les points par lesquels passe le corps : ils fixent le cadrage */
function extent(g) {
  const points = [];
  for (let ms = 0; ms < duration(g); ms += 100) {
    const { pose } = frame(g, ms), s = skeleton(pose);
    for (const o of pose.gear ?? []) {
      if (PARTS[o.kind]) points.push(add3(o.at, o.kind === "kettlebell" ? o.axis.map((v) => v * 10) : [0, 0, 0]));
      if (o.kind === "rod" && o.radius > 12) points.push(vec(o.from)); // disques d'une barre
      if (o.kind === "box" && o.color !== "wall")
        for (const k of [1, -1]) for (const j of [1, -1]) points.push(add3(o.at, [(k * o.size[0]) / 2 - k * 8, -o.size[1] / 2, (j * o.size[2]) / 2 - j * 8]));
    }
    const legs = g.closeUp ? [] : s.legs.flatMap((l) => [l.mid, l.toe]); // plan rapproché : buste et bras
    for (const p of [s.head, s.pelvis, ...s.arms.map((l) => l.end), ...legs]) points.push(vec(p));
  }
  if (g.prop === "band") points.push(new Vector3(BAND_ANCHOR, 85, 5));
  return points;
}

/* Monte la scène dans `canvas`. Renvoie draw(ms, avecFlèches) et dispose(). */
export function createScene(canvas, g) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;

  const scene = new Scene();
  scene.background = new Color("#f5f5f4");
  scene.add(new HemisphereLight("#ffffff", "#d6d3d1", 2.2));
  const points = extent(g), box = new Box3().setFromPoints(points);
  const center = box.getCenter(new Vector3()), radius = box.getSize(new Vector3()).length() / 2;
  const sun = new DirectionalLight("#ffffff", 2.2);
  sun.position.copy(center).add(new Vector3(60, 180, 90));
  sun.target.position.copy(center);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, far: 500 });
  scene.add(sun, sun.target);

  const floor = new Mesh(new CircleGeometry(radius * 1.7, 64), new MeshStandardMaterial({ color: "#cfcac5", roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(center.x, 0, center.z);
  floor.receiveShadow = true;
  scene.add(floor);

  const camera = new PerspectiveCamera(32, 1, 1, 2000);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI / 2 - 0.02; // jamais sous le sol
  controls.target.copy(center);

  const body = new Group();
  scene.add(body);
  const pose = mannequin(body);
  const moveProps = props(g.prop, body, skeleton(frame(g, 0).pose));
  const moveGear = gear(frame(g, 0).pose, body);
  const paths = arrows(g, scene);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const resetView = () => {
    resize();
    // Au plus près, tant que tous les points (et l'épaisseur du corps) restent visibles
    const back = vec(g.view).normalize();
    const right = new Vector3().crossVectors(UP, back).normalize(), top = new Vector3().crossVectors(back, right);
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const distance = Math.max(...points.map((p) => {
      const d = p.clone().sub(center);
      return d.dot(back) + Math.max((Math.abs(d.dot(top)) + 13) / tan, (Math.abs(d.dot(right)) + 13) / (tan * camera.aspect));
    }));
    camera.position.copy(center).addScaledVector(back, distance);
    controls.minDistance = distance * 0.4;
    controls.maxDistance = distance * 1.6;
    controls.update();
  };
  resetView();
  const watcher = new ResizeObserver(resize);
  watcher.observe(canvas);

  return {
    resetView,
    draw(ms, showArrows) {
      const now = frame(g, ms), s = skeleton(now.pose);
      pose(s);
      moveProps(s);
      moveGear(now.pose);
      paths.forEach((p, i) => { p.visible = showArrows && i === now.step; });
      renderer.render(scene, camera);
    },
    dispose() {
      watcher.disconnect();
      controls.dispose();
      scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
      renderer.dispose();
    },
  };
}
