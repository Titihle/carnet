import { describe, expect, it } from "vitest";
import { duration, findGeste, findGestes, frame, GESTES, skeleton } from "./gestes.js";
import { SOURCES } from "./sources.js";

const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

describe("gestes animés", () => {
  it.each(Object.entries(GESTES))("%s : membres de longueur constante, mains et pieds en place, rien sous le sol", (_, g) => {
    for (let ms = 0; ms < duration(g); ms += 40) {
      const { pose } = frame(g, ms);
      const s = skeleton(pose);
      for (const [limbs, a, b, targets] of [[s.arms, 20, 19, pose.hands], [s.legs, 29, 29, pose.feet]])
        limbs.forEach((l, i) => {
          expect(dist(l.from, l.mid)).toBeCloseTo(a, 3);
          expect(dist(l.mid, l.end)).toBeCloseTo(b, 3);
          expect(dist(l.end, targets[i])).toBeLessThan(1);
        });
      for (const p of [s.head, s.pelvis, ...s.arms.flatMap((l) => [l.mid, l.end]), ...s.legs.flatMap((l) => [l.mid, l.end, l.toe])]) {
        expect(p.every(Number.isFinite)).toBe(true);
        expect(p[1]).toBeGreaterThan(2);
      }
    }
  });
  it("décompose un enchaînement seulement si tous ses gestes sont connus", () => {
    expect(findGestes("Rotation en fente + livre ouvert")).toEqual([GESTES.halfKneelTurn, GESTES.openBook]);
    expect(findGestes("90/90 + squat cosaque")).toEqual([GESTES.ninety, GESTES.cossackSquat]);
    expect(findGestes("Bird Dog")).toEqual([GESTES.birdDog]);
    expect(findGestes("Superset: Dumbbell Fly + Dumbbell Pullover")).toEqual([GESTES.fly, GESTES.pullover]);
    expect(findGestes("Superset force de maintien : goblet squat + tirage haltère")).toEqual([GESTES.gobletSquat, GESTES.oneArmRow]);
    expect(findGestes("Finisher: Squat Burnout")).toEqual([GESTES.gobletSquat, GESTES.airSquat]);
    expect(findGestes("Circuit explosif court")).toEqual([GESTES.boxJump, GESTES.rotationalThrow, GESTES.sprint]);
    expect(findGestes("Échauffement + kip swings")).toEqual([]);
  });
  it("montre les étirements cités dans les explications, dans l'ordre", () => {
    expect(findGestes("Stretching", "Deltoïdes (bras croisé devant la poitrine), nuque et trapèzes, fléchisseurs de hanches, abdominaux (position du cobra), obliques."))
      .toEqual(["crossArm", "neckTilt", "psoas", "cobra", "sideBend"].map((id) => GESTES[id]));
    expect(findGestes("Étirements & récupération", "Chaîne postérieure, hanches, épaules et avant-bras. Bien s'hydrater."))
      .toEqual(["hamstringChair", "psoas", "crossArm", "forearm"].map((id) => GESTES[id]));
    expect(findGestes("Échauffement", "Pectoraux")).toEqual([]);
  });
  it("montre les mouvements d'échauffement cités, parenthèses comprises", () => {
    const ids = (name, notes) => findGestes(name, notes).map((g) => Object.keys(GESTES).find((id) => GESTES[id] === g));
    expect(ids("Warm-up", "Cardio sur place (montées de genoux, jumping jacks), rotations d'épaules et de poignets, 2 × 10 « scapular push-ups »."))
      .toEqual(["highKnees", "jumpingJack", "shoulderRolls", "wristCircles", "scapularPushup"]);
    expect(ids("Warm-up", "Cercles de hanches, 2 × 10 « good mornings » (flexion de hanches dos plat), halos kettlebell."))
      .toEqual(["hipRotations", "goodMorning", "halo"]);
    // Debout, un haltère ne remplace pas l'élastique ; « aux chevilles » situe l'élastique
    expect(ids("Échauffement + activation fessiers", "Rotations externes avec haltère, marche latérale élastique aux chevilles")).toEqual(["bandWalk"]);
    expect(findGeste("Barbell Bench Press")).toBe(GESTES.barbellBench);
    expect(findGeste("DB Bench Press")).toBe(GESTES.benchPress);
    expect(findGeste("Haussements d'épaules (shrugs) haltères ou barre — EXERCICE COMPLÉMENTAIRE")).toBe(GESTES.shrug);
  });
  it("n'attribue une source qu'à des gestes qui existent", () => {
    expect(Object.keys(SOURCES).filter((id) => !GESTES[id])).toEqual([]);
  });
  // Sans temps d'arrêt, toucher une étape afficherait la suivante
  it("marque un arrêt à chaque étape", () => {
    for (const g of Object.values(GESTES)) for (const s of g.steps) expect(s.hold).toBeGreaterThan(0);
  });
  it("reconnaît les noms des programmes, mais pas les variantes", () => {
    expect(findGeste("DB Romanian Deadlift (RDL)")).toBe(GESTES.rdl);
    expect(findGeste("Dead Bug")).toBe(GESTES.deadBug);
    expect(findGeste("Kip swing (balancier)")).toBe(GESTES.kipSwing);
    expect(findGeste("Squat cosaque (cossack squat)")).toBe(GESTES.cossackSquat);
    expect(findGeste("Livre ouvert (open book)")).toBe(GESTES.openBook);
    expect(findGeste("BB Back Squat")).toBe(GESTES.backSquat);
    expect(findGeste("Glute Bridge (option : lesté sur hanches)")).toBe(GESTES.gluteBridge);
    expect(findGeste("Chat-vache (cat-cow)")).toBe(GESTES.catCow);
    expect(findGeste("Pallof press à l'élastique")).toBe(GESTES.pallofPress);
    for (const n of ["Pallof press avec pas latéraux", "Pont fessier une jambe", "Dead bug avec élastique", "Échauffement + kip swings", "90/90 + squat cosaque", "Rotation en fente + livre ouvert", ""])
      expect(findGeste(n)).toBeNull();
  });
});
