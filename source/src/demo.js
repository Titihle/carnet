/* Carnet fictif, affiché uniquement dans l'aperçu (npm run build:apercu). */
import { ECHAUFFEMENT } from "./gestes-echauffement.js";
import { ETIREMENTS } from "./gestes-etirements.js";
import { FORCE } from "./gestes-force.js";
import { MACHINES } from "./gestes-machines.js";
import { MAISON } from "./gestes-maison.js";
import { TENNIS } from "./gestes-tennis.js";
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
      ex(6, "Vélo ou footing très léger", "10 min", 1, "", ""),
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
    name: "Mobilité, tous les gestes",
    exercises: [
      ex(1, "Enfilage de l'aiguille (thread the needle)", "", 2, "", ""),
      ex(2, "Fente basse avec ouverture (world's greatest stretch)", "", 2, "", ""),
      ex(3, "Étirement du psoas (fente à genoux)", "", 2, "", ""),
      ex(4, "90/90 hanches", "", 2, "", ""),
      ex(5, "90/90 avec transitions actives", "", 2, "", ""),
      ex(6, "Ischio-jambiers avec sangle", "", 2, "", ""),
      ex(7, "Étirement des pectoraux au mur", "", 2, "", ""),
      ex(8, "Étirement pectoral au mur, 3 hauteurs", "", 2, "", ""),
      ex(9, "Dislocations à l'élastique ou au bâton", "", 2, "", ""),
      ex(10, "Glissés au mur (wall slides)", "", 2, "", ""),
      ex(11, "Sleeper stretch (rotation interne d'épaule)", "", 2, "", ""),
      ex(12, "Rotations externes à l'élastique", "", 2, "", ""),
      ex(13, "Étirement des grands dorsaux", "", 2, "", ""),
      ex(14, "Cercles de hanche en quadrupédie", "", 2, "", ""),
      ex(15, "Étirement grenouille (adducteurs)", "", 2, "", ""),
      ex(16, "Couch stretch (quadriceps + psoas)", "", 2, "", ""),
      ex(17, "Pigeon (fessiers et pyramidal)", "", 2, "", ""),
      ex(18, "Squat profond tenu", "", 2, "", ""),
      ex(19, "Étirement final des ischio-jambiers", "", 2, "", ""),
      ex(20, "Extension thoracique sur rouleau", "", 2, "", ""),
      ex(21, "Rotation à genoux avec bâton", "", 2, "", ""),
      ex(22, "Test 2 : rotation du buste assis", "", 2, "", ""),
      ex(23, "Rotation en fente (half-kneeling)", "", 2, "", ""),
      ex(24, "Inclinaison latérale debout", "", 2, "", ""),
      ex(25, "Torsion assise", "", 2, "", ""),
      ex(26, "Genou au mur (dorsiflexion)", "", 2, "", ""),
      ex(27, "Étirement du mollet, jambe tendue", "", 2, "", ""),
      ex(28, "Étirement du mollet, genou fléchi", "", 2, "", ""),
      ex(29, "Charnière de hanche au bâton", "", 2, "", ""),
      ex(30, "Étirement des quadriceps debout", "", 2, "", ""),
      ex(31, "Équilibre unipodal", "", 2, "", ""),
      ex(32, "Décompression cervicale douce", "", 2, "", ""),
      ex(33, "Test 3 : rotation interne d'épaule (main dans le dos)", "", 2, "", ""),
      ex(34, "Rotation en fente + livre ouvert", "", 2, "", ""),
    ],
  },
  { name: "Exos maison, tous les gestes", exercises: Object.values(MAISON).map((g, i) => ex(i + 1, g.title, "", 2, "", "")) },
  { name: "Tennis new, tous les gestes", exercises: Object.values(TENNIS).map((g, i) => ex(i + 1, g.title, "", 2, "", "")) },
  {
    name: "Étirements groupés",
    exercises: [
      ex(1, "Stretching", "30-40 s par position", 2, "", "", "Pectoraux, triceps, épaules, poignets et avant-bras."),
      ex(2, "Étirements", "30 s par position", 2, "", "", "Adducteurs, psoas, fessiers, mollets."),
      ...Object.values(ETIREMENTS).map((g, i) => ex(i + 3, g.title, "", 2, "", "")),
    ],
  },
  {
    name: "Échauffements",
    exercises: [
      ex(1, "Warm-up", "", 1, "", "", "Cardio sur place (montées de genoux, jumping jacks, talons-fesses), rotations d'épaules, cercles de bras, rotations de poignets, 2 × 10 pompes mains posées sur le banc."),
      ...Object.values(ECHAUFFEMENT).map((g, i) => ex(i + 2, g.title, "", 2, "", "")),
    ],
  },
  { name: "Tennis, force et puissance", exercises: Object.values(FORCE).map((g, i) => ex(i + 1, g.title, "", 2, "", "")) },
  { name: "Machines du dos", exercises: Object.values(MACHINES).map((g, i) => ex(i + 1, g.title, "", 2, "", "")) },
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
        log(4, 2, sessions.at(-2), 20, "Bonnes sensations"),
        log(3, 5, sessions.at(-1), 24, ""),
        log(2, 9, sessions.at(-2), 18, ""),
        log(1, 12, sessions.at(-1), 20, "Reprise"),
      ],
    }
  : null;
