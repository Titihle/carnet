import { beforeEach, expect, it, vi } from "vitest";
import { addReport, clearReports, listReports, reportsText } from "./signalements.js";

beforeEach(() => {
  const m = new Map();
  vi.stubGlobal("localStorage", { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) });
});

it("garde un signalement par exercice et les met en texte", () => {
  addReport({ type: "doubt", exercise: "Dead Bug", reason: "Mauvaise position" });
  addReport({ type: "doubt", exercise: "dead bug", reason: "Mouvement incomplet", note: "bras" });
  addReport({ type: "request", exercise: "Pigeon" });
  expect(listReports()).toHaveLength(2);
  expect(reportsText(listReports()).split("\n")).toEqual([
    "Carnet, gestes à améliorer", "Gestes douteux :", expect.stringMatching(/^- dead bug : Mouvement incomplet \(bras\) \[v/),
    "Gestes à ajouter :", expect.stringMatching(/^- Pigeon \[v/),
  ]);
  clearReports();
  expect(listReports()).toEqual([]);
});
