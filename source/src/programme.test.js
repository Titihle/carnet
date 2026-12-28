import { describe, expect, it } from "vitest";
import { appendSessions, compareSessions, findProgram, parseProgram } from "./programme.js";

const rows = [
  ["Objectif", "Programme de 2 séances"],
  ["Conseils", "Priorité à la technique"],
  [""],
  ["Nom de la Séance", "BMU #1 — Fondations : gainage & kip"],
  ["ID", "Exercice", "Explications", "Nombre de répétitions", "Nombres de séries", "Temps de repos", "Charges"],
  ["1", "Hollow hold / Arch hold", "", "20-30 s chacune", "3", "45 s", "—"],
  ["2", "Tractions strictes", "Prise pronation", "5-8", "4", "90 s", "Poids du corps"],
  ["Nom de la Séance", "BMU #2 — Tirage"],
  ["1", "Rowing", "Dos plat", "10", "3", "90 s", "20 kg", "https://exemple.fr/v"],
];
const block = (sep) => rows.map((r) => r.join(sep)).join("\n");

describe("lecture du bloc collé", () => {
  const ref = parseProgram(block("\t"));
  it("lit le modèle", () => {
    expect(ref.sessions.map((s) => s.exercises.length)).toEqual([2, 1]);
    expect(ref).toMatchObject({ note: "Priorité à la technique", suggestedName: "BMU", warnings: [], withoutSets: 0 });
    expect(ref.sessions[1].exercises[0]).toMatchObject({ sets: 3, rest: "90 s", load: "20 kg", video: "https://exemple.fr/v" });
  });
  it.each([["2 espaces", "  "], ["4 espaces", "    "], ["8 espaces", " ".repeat(8)], ["espaces insécables", "\u00a0\u00a0\u00a0\u00a0"]])(
    "lit la même chose si les tabulations deviennent %s", (_, sep) => expect(parseProgram(block(sep))).toEqual(ref));
  it("lit un tableau à barres et ignore les délimiteurs de code", () => {
    const table = rows.map((r) => `| ${r.join(" | ")} |`).join("\n");
    expect(parseProgram(table).sessions).toEqual(ref.sessions);
    expect(parseProgram("```\n" + block("\t") + "\n```")).toEqual(ref);
  });
  it("signale les colonnes collées et les séries illisibles", () => {
    expect(parseProgram(block(" "))).toMatchObject({ sessions: [], glued: true });
    expect(parseProgram("Nom de la séance\tA\n1\tSquat\t\t10").withoutSets).toBe(1);
  });
});

it("signale un texte coupé pendant la copie", () => {
  expect(parseProgram(block("\t")).cutAt).toBe("");
  expect(parseProgram("Nom de la séance\tA\n1\tSquat\tDos droit\t10\t3\n2\tSuperset: Curl + Overhead Ex").cutAt).toBe("Superset: Curl + Overhead Ex");
});

describe("ajout à un programme existant", () => {
  const s = (name, reps = "10") => ({ name, exercises: [{ id: 1, name: "Squat", notes: "", reps, sets: 3, rest: "", load: "", video: null }] });
  it("ne recolle pas ce qui est déjà là, même avec des noms répétés", () => {
    const weeks = [s("J1"), s("J2"), s("J1", "12"), s("J2")];
    expect(compareSessions(weeks, weeks)).toEqual({ added: [], changed: [], same: 4 });
    expect(compareSessions(weeks, [...weeks, s("J1", "15")])).toMatchObject({ added: [s("J1", "15")], changed: [], same: 4 });
  });
  it("retrouve le programme qui contient déjà ces séances", () => {
    const programs = [{ name: "X", sessions: [s("A")] }, { name: "Y", sessions: [s("A"), s("B")] }];
    expect(findProgram(programs, [s("b", "12")]).name).toBe("Y");
    expect(findProgram(programs, [s("A"), s("C")])).toBeUndefined();
  });
  it("traite un tiret seul comme une cellule vide", () => {
    const dash = s("J1");
    dash.exercises[0].load = "—";
    expect(compareSessions([s("J1")], [dash]).same).toBe(1);
  });
  it("laisse choisir pour les séances modifiées", () => {
    const local = [s("A", "8"), s("B")];
    const cmp = compareSessions(local, [s("a"), s("B"), s("C")]);
    expect(cmp).toEqual({ added: [s("C")], changed: [{ index: 0, session: s("a") }], same: 1 });
    expect(appendSessions(local, cmp, "keep")).toEqual([s("A", "8"), s("B"), s("C")]);
    expect(appendSessions(local, cmp, "update")).toEqual([s("a"), s("B"), s("C")]);
    expect(appendSessions(local, cmp, "add")).toEqual([s("A", "8"), s("B"), s("a"), s("C")]);
  });
});
