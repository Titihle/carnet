/* Carnet fictif, affiché uniquement dans l'aperçu (npm run build:apercu). */
const DAY = 86400000;
const ex = (id, name, reps, sets, rest, load, notes = "") => ({ id, name, reps, sets, rest, load, notes, video: null });

const sessions = [
  {
    name: "Gestes animés à essayer",
    exercises: [
      ex(1, "DB Romanian Deadlift (RDL)", "10-12", 3, "75 s", "16 kg", "Dos droit, léger flex genoux."),
      ex(2, "Dead Bug", "10 par côté", 3, "45 s", "", "Bas du dos collé au sol."),
      ex(3, "Kip swing (balancier)", "10-12", 4, "60 s", "poids du corps"),
      ex(4, "Squat cosaque (cossack squat)", "6 par côté", 3, "60 s", "poids du corps"),
      ex(5, "Livre ouvert (open book)", "8 par côté", 2, "30 s", ""),
      ex(6, "Pigeon (fessiers et pyramidal)", "45 s par côté", 2, "30 s", ""),
    ],
  },
  {
    name: "Nouveaux gestes, premier lot",
    exercises: [
      ex(1, "BB Back Squat", "8", 4, "2 min", "60 kg"),
      ex(2, "DB Reverse Lunges", "10 par jambe", 3, "75 s", "12 kg"),
      ex(3, "Pallof Press (câble ou élastique)", "12 par côté", 3, "45 s", ""),
      ex(4, "Planche Ventrale (coudes)", "45 s", 3, "45 s", ""),
      ex(5, "Planche Latérale (coudes)", "30 s par côté", 3, "45 s", ""),
      ex(6, "Bird Dog", "10 par côté", 3, "45 s", ""),
      ex(7, "Chat-vache (cat-cow)", "10", 2, "30 s", ""),
      ex(8, "Pont fessier", "15", 3, "45 s", ""),
      ex(9, "Russian twist", "20", 3, "45 s", ""),
      ex(10, "Hollow hold", "30 s", 3, "45 s", ""),
      ex(11, "Hollow rocks", "15", 3, "45 s", ""),
      ex(12, "Arch hold (superman)", "30 s", 3, "45 s", ""),
      ex(13, "Hanging Leg Raises (ou Knee Raises)", "10", 3, "60 s", ""),
    ],
  },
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
        log(4, 2, sessions[2], 20, "Bonnes sensations"),
        log(3, 5, sessions[3], 24, ""),
        log(2, 9, sessions[2], 18, ""),
        log(1, 12, sessions[3], 20, "Reprise"),
      ],
    }
  : null;
