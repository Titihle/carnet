import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { backupFileName, buildBackup, logsLostByReplace, mergeBackup, parseBackup, updatePrograms } from "./sauvegarde.js";
import { idsToPrune, listSnapshots, takeSnapshot } from "./instantanes.js";

const prog = (id, name, n = 1) => ({ id, name, sessions: Array.from({ length: n }, (_, i) => ({ name: `S${i}`, exercises: [] })) });
const log = (id, startedAt, programId = "a") => ({ id, startedAt, programId, exercises: [] });

describe("fichier de sauvegarde", () => {
  it("se relit à l'identique", () => {
    const b = parseBackup(buildBackup([prog("a", "Tennis")], [log("l1", 1)], 5));
    expect(b).toEqual({ programs: [prog("a", "Tennis")], logs: [log("l1", 1)], exportedAt: 5 });
  });
  it("refuse un contenu tronqué ou étranger", () => {
    const full = buildBackup([prog("a", "Tennis")], []);
    for (const t of ["", full.slice(0, -5), "{}", '{"app":"carnet","programs":[{}]}', '{"app":"carnet","programs":[],"logs":[{}]}'])
      expect(parseBackup(t)).toBeNull();
  });
  it("annonce le nombre de séances dans son nom", () => {
    expect(backupFileName([log("x", 1)], new Date(2026, 7, 8, 4, 5))).toBe("carnet-sauvegarde-20260808-0405-1seances.json");
  });
});

describe("import", () => {
  const local = { programs: [prog("a", "Tennis", 3)], logs: [log("l2", 20), log("l1", 10)] };
  it("compte les séances qu'un remplacement ferait perdre", () => {
    expect(logsLostByReplace(local.logs, [])).toBe(2);
    expect(logsLostByReplace(local.logs, [log("l1", 10)])).toBe(1);
  });
  it("fusionne sans rien remplacer et rattache les séances au programme local", () => {
    const m = mergeBackup(local, { programs: [prog("z", "tennis", 9), prog("d", "DOS")], logs: [log("l1", 10, "z"), log("l3", 15, "z")] });
    expect(m.programs).toEqual([prog("a", "Tennis", 3), prog("d", "DOS")]);
    expect(m.logs.map((l) => [l.id, l.programId])).toEqual([["l2", "a"], ["l3", "a"], ["l1", "a"]]);
    expect([m.addedPrograms, m.addedLogs]).toEqual([1, 1]);
  });
  it("met à jour les programmes en gardant leur identifiant", () => {
    expect(updatePrograms(local.programs, [prog("z", "Tennis", 9)])).toEqual([prog("a", "Tennis", 9)]);
  });
});

describe("copies automatiques", () => {
  it("garde toujours la copie la plus riche en séances", () => {
    const all = Array.from({ length: 40 }, (_, i) => ({ id: i + 1, at: i, reason: "jour", logs: i === 0 ? [1, 2] : [] }));
    const pruned = idsToPrune(all);
    expect(pruned).not.toContain(1);
    expect(all.length - pruned.length).toBe(15);
  });
  it("une par jour, sans écraser une copie plus complète ni enregistrer un carnet vide", async () => {
    const p = [prog("a", "Tennis")], day = new Date(2026, 0, 1, 9).getTime();
    await takeSnapshot({ programs: [], logs: [] }, "jour", day);
    expect(await listSnapshots()).toHaveLength(0);
    takeSnapshot({ programs: p, logs: [log("l1", 1)] }, "jour", day);
    takeSnapshot({ programs: p, logs: [log("l1", 1)] }, "suppression", day + 1);
    takeSnapshot({ programs: p, logs: [log("l1", 1), log("l2", 2)] }, "jour", day + 2);
    expect((await listSnapshots()).map((s) => s.logs.length)).toEqual([2]);
    await takeSnapshot({ programs: p, logs: [] }, "jour", day + 3);
    expect((await listSnapshots()).map((s) => s.logs.length)).toEqual([0, 2]);
  });
});
