/* Lecture d'un programme collé (bloc de Claude ou onglet Excel) et ajout à un
   programme existant. */

/* Découpe le texte en lignes de cellules. Selon l'application d'où vient la copie,
   les tabulations peuvent être devenues des espaces ou les barres d'un tableau. */
function toRows(text) {
  const lines = String(text || "").replace(/\u00a0/g, " ").split(/\r?\n/).filter((l) => !/^\s*```/.test(l));
  if (lines.some((l) => l.includes("\t"))) return lines.map((l) => l.split("\t"));

  const isTable = (l) => /^\s*\|.*\|\s*$/.test(l);
  if (lines.some(isTable))
    return lines
      .filter((l) => !/^[\s|:-]+$/.test(l))
      .map((l) => (isTable(l) ? l.trim().slice(1, -1).split("|") : [l]));

  // Une tabulation vaut toujours le même nombre d'espaces : un intervalle double
  // ou triple signale donc des cellules vides, à conserver.
  const trimmed = lines.map((l) => l.trim());
  const gaps = trimmed.flatMap((l) => l.match(/ {2,}/g) || []).map((g) => g.length);
  const unit = gaps.length ? Math.min(...gaps) : 0;
  const regular = gaps.every((n) => n % unit === 0);
  return trimmed.map((l) => l.replace(/ {2,}/g, (g) => "\t".repeat(regular ? g.length / unit : 1)).split("\t"));
}

export function parseProgram(text) {
  const out = { objectif: "", note: "", sessions: [], warnings: [], withoutSets: 0, glued: false, cutAt: "" };
  let cur = null;
  const push = () => { if (cur && cur.exercises.length) out.sessions.push(cur); cur = null; };
  for (const row of toRows(text)) {
    const cells = row.map((c) => c.trim());
    const c0 = cells[0] || "";
    if (!cells.some(Boolean)) continue;
    if (/^objectif$/i.test(c0)) { out.objectif = cells[1] || ""; continue; }
    if (/^(note|conseil)/i.test(c0) && cells.length > 1) { out.note = cells[1] || ""; continue; }
    if (/^nom de la s/i.test(c0)) {
      push();
      if (cells.length === 1) out.glued = true;
      cur = { name: cells[1] || "Séance sans nom", exercises: [] };
      continue;
    }
    if (/^id$/i.test(c0)) continue; // ligne d'en-tête
    if (cur && /^\d+$/.test(c0)) {
      const sets = parseInt(cells[4], 10);
      if (!(sets > 0)) out.withoutSets++;
      cur.exercises.push({
        id: parseInt(c0, 10),
        name: cells[1] || `Exercice ${c0}`,
        notes: cells[2] || "",
        reps: cells[3] || "",
        sets: Math.max(1, sets || 1),
        rest: cells[5] || "",
        load: cells[6] || "",
        video: (cells[7] || "").startsWith("http") ? cells[7] : null,
      });
      continue;
    }
    if (c0) out.warnings.push(c0.slice(0, 40));
  }
  push();
  // Une copie coupée se voit à sa dernière ligne : un nom d'exercice, puis plus rien
  const last = out.sessions.at(-1)?.exercises.at(-1);
  if (last && !last.notes && !last.reps && !last.rest && !last.load) out.cutAt = last.name;
  // Nom suggéré : préfixe commun avant « # » (ex. « BMU #1 » → « BMU »)
  const prefixes = out.sessions.map((s) => (s.name.split("#")[0] || "").trim()).filter(Boolean);
  out.suggestedName = prefixes.length && prefixes.every((p) => p === prefixes[0]) ? prefixes[0] : "";
  return out;
}

/* Programme du carnet qui contient déjà toutes les séances collées */
export const findProgram = (programs, sessions) =>
  programs.find((p) => sessions.every((s) => p.sessions.some((o) => nameKey(o) === nameKey(s))));

const nameKey = (s) => s.name.trim().toLowerCase();
const cell = (v) => String(v ?? "").trim().replace(/^[—–-]$/, ""); // un tiret seul = cellule vide
const contentKey = (s) =>
  JSON.stringify([nameKey(s), s.exercises.map((e) => [e.name, e.notes, e.reps, e.sets, e.rest, e.load, e.video].map(cell))]);

/* Compare les séances collées à celles du programme. Le nom ne suffit pas : un
   programme peut répéter « J1 » chaque semaine. Chaque séance existante ne
   correspond donc qu'à une seule séance collée. */
export function compareSessions(existing, incoming) {
  const free = new Set(existing.keys());
  const take = (key, session) => {
    for (const i of free) if (key(existing[i]) === key(session)) { free.delete(i); return i; }
    return -1;
  };
  const rest = incoming.filter((s) => take(contentKey, s) === -1);
  const added = [], changed = [];
  for (const session of rest) {
    const index = take(nameKey, session);
    if (index === -1) added.push(session);
    else changed.push({ index, session });
  }
  return { added, changed, same: incoming.length - rest.length };
}

/* `onChanged` : que faire des séances de même nom au contenu différent.
   "keep" les laisse telles quelles, "update" les remplace, "add" les ajoute à la suite. */
export function appendSessions(existing, { added, changed }, onChanged) {
  const sessions = [...existing];
  if (onChanged === "update") for (const { index, session } of changed) sessions[index] = session;
  return [...sessions, ...(onChanged === "add" ? changed.map((c) => c.session) : []), ...added];
}
