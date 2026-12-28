/* Gestes signalés comme douteux ou demandés. Ils restent sur l'appareil jusqu'à
   ce que l'utilisateur les copie pour les transmettre à Claude. */
import { K, readKey, writeKey } from "./stockage.js";

const same = (a, b) => a.type === b.type && a.exercise.toLowerCase() === b.exercise.toLowerCase();

export const listReports = () => readKey(K.reports).value ?? [];

/* Un seul signalement par exercice et par type : le dernier remplace le précédent. */
export function addReport(report) {
  const entry = { ...report, version: __VERSION__, at: Date.now() };
  return writeKey(K.reports, [...listReports().filter((r) => !same(r, entry)), entry]);
}

export const clearReports = () => writeKey(K.reports, []);

export function reportsText(reports) {
  const lines = (type, title) => {
    const list = reports.filter((r) => r.type === type);
    return list.length
      ? [title, ...list.map((r) => `- ${r.exercise}${r.reason ? ` : ${r.reason}` : ""}${r.note ? ` (${r.note})` : ""} [v${r.version}]`)]
      : [];
  };
  return ["Carnet, gestes à améliorer", ...lines("doubt", "Gestes douteux :"), ...lines("request", "Gestes à ajouter :")].join("\n");
}
