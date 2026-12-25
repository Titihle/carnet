/* Contenu des fichiers de sauvegarde : création, lecture, comparaison, fusion. */

const pad = (n) => String(n).padStart(2, "0");
const lower = (s) => String(s ?? "").toLowerCase();

export const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;
export const countLabel = (programs, logs) =>
  `${plural(programs.length, "programme")} · ${plural(logs.length, "séance")} d'historique`;

export const buildBackup = (programs, logs, now = Date.now()) =>
  JSON.stringify({ app: "carnet", v: 1, exportedAt: now, programs, logs });

export function backupFileName(logs, date = new Date()) {
  const day = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  const time = `${pad(date.getHours())}${pad(date.getMinutes())}`;
  return `carnet-sauvegarde-${day}-${time}-${logs.length}seances.json`;
}

/* Renvoie { programs, logs, exportedAt }, ou null si ce n'est pas une sauvegarde complète. */
export function parseBackup(text) {
  let obj;
  try { obj = JSON.parse(text); } catch { return null; }
  if (obj?.app !== "carnet" || !Array.isArray(obj.programs)) return null;
  const logs = obj.logs ?? [];
  if (!Array.isArray(logs)) return null;
  if (!obj.programs.every((p) => p?.name && Array.isArray(p.sessions))) return null;
  if (!logs.every((l) => l?.id && Array.isArray(l.exercises))) return null;
  return { programs: obj.programs, logs, exportedAt: obj.exportedAt || null };
}

/* Séances de l'appareil absentes de la sauvegarde : perdues en cas de remplacement. */
export function logsLostByReplace(localLogs, incomingLogs) {
  const kept = new Set(incomingLogs.map((l) => l.id));
  return localLogs.filter((l) => !kept.has(l.id)).length;
}

/* Programmes seuls : met à jour par nom, ajoute les nouveaux. */
export function updatePrograms(local, incoming) {
  const byName = new Map(local.map((p) => [lower(p.name), p]));
  for (const np of incoming) {
    const ex = byName.get(lower(np.name));
    byName.set(lower(np.name), ex ? { ...np, id: ex.id } : np);
  }
  return [...byName.values()];
}

/* Fusion : ajoute ce qui manque, ne remplace et ne supprime rien. */
export function mergeBackup(local, incoming) {
  const programs = [...local.programs];
  const localId = new Map(); // identifiant dans la sauvegarde → identifiant sur l'appareil
  for (const np of incoming.programs) {
    const ex = programs.find((p) => lower(p.name) === lower(np.name));
    if (ex) localId.set(np.id, ex.id);
    else programs.push(np);
  }
  const known = new Set(local.logs.map((l) => l.id));
  const added = incoming.logs
    .filter((l) => !known.has(l.id))
    .map((l) => ({ ...l, programId: localId.get(l.programId) ?? l.programId }));
  return {
    programs,
    logs: [...local.logs, ...added].sort((a, b) => b.startedAt - a.startedAt),
    addedPrograms: programs.length - local.programs.length,
    addedLogs: added.length,
  };
}
