/* Carnet fictif, affiché uniquement dans l'aperçu (npm run build:apercu). */
const DAY = 86400000;
const ex = (id, name, reps, sets, rest, load, notes = "") => ({ id, name, reps, sets, rest, load, notes, video: null });

const sessions = [
  {
    name: "Exemple #1 : tirage",
    exercises: [
      ex(1, "Tractions", "6-8", 4, "2 min", "poids du corps", "Descente contrôlée sur 3 secondes."),
      ex(2, "Rowing haltère", "10", 3, "90 s", "20 kg"),
      ex(3, "Gainage", "45 s", 3, "60 s", ""),
    ],
  },
  {
    name: "Exemple #2 : jambes",
    exercises: [
      ex(1, "Squat gobelet", "10", 4, "2 min", "24 kg"),
      ex(2, "Fentes marchées", "12", 3, "90 s", "12 kg"),
    ],
  },
];

const log = (n, daysAgo, session, kg, comment) => ({
  id: `demo${n}`, programId: "demo", programName: "Programme d'exemple",
  sessionIdx: sessions.indexOf(session), sessionName: session.name,
  startedAt: Date.now() - daysAgo * DAY, endedAt: Date.now() - daysAgo * DAY + 2700000, durationSec: 2700,
  comment,
  exercises: session.exercises.map((e, i) => ({
    name: e.name, reps: e.reps, load: e.load, comment: "",
    sets: Array.from({ length: e.sets }, () => ({ kg: e.load.includes("kg") ? String(kg + i * 2) : "", reps: String(parseInt(e.reps, 10)), done: true })),
  })),
});

export const DEMO = __APERCU__
  ? {
      programs: [{ id: "demo", name: "Programme d'exemple", objectif: "", note: "", sessions, importedAt: 0 }],
      logs: [
        log(4, 2, sessions[0], 20, "Bonnes sensations"),
        log(3, 5, sessions[1], 24, ""),
        log(2, 9, sessions[0], 18, ""),
        log(1, 12, sessions[1], 20, "Reprise"),
      ],
    }
  : null;
