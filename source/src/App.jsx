import React, { Suspense, lazy, useState, useEffect, useRef, useMemo } from "react";
import {
  ArrowLeft, Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardPaste, Clock, Copy, Download, Dumbbell,
  ExternalLink, Flag, History, Loader2, MessageSquare, Minus, PersonStanding, Play, Plus,
  Settings, ShieldCheck, SkipForward, Sparkles, Trash2, TriangleAlert, TrendingUp, Upload, X,
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { K, readKey, writeKey } from "./stockage.js";
import {
  backupFileName, buildBackup, countLabel, logsLostByReplace, mergeBackup, parseBackup, plural, updatePrograms,
} from "./sauvegarde.js";
import { listSnapshots, takeSnapshot } from "./instantanes.js";
import { appendSessions, compareSessions, findProgram, parseProgram } from "./programme.js";
import { useBackButton, useBackHandler, useScrollLock, useScrollMemory } from "./retour.js";
import { addReport, clearReports, listReports, reportsText } from "./signalements.js";
import { findGestes } from "./gestes.js";
import { DEMO } from "./demo.js";

/* ============================================================
   CARNET D'ENTRAÎNEMENT
   Palette « craie & fonte » + couleurs de disques olympiques :
   bleu 20 kg = action · vert 10 kg = validé · ambre 15 kg = repos
   rouge 25 kg = fin / suppression
   ============================================================ */

const FONT_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Barlow:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap');
.font-disp { font-family: 'Barlow Condensed', sans-serif; letter-spacing: 0.02em; }
.font-body { font-family: 'Barlow', sans-serif; }
.font-num  { font-family: 'IBM Plex Mono', monospace; font-variant-numeric: tabular-nums; }
.no-scrollbar::-webkit-scrollbar { display: none; }
input:focus-visible, textarea:focus-visible, button:focus-visible { outline: 2px solid #1D4ED8; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
@keyframes pulseAmber { 0%,100% { opacity: 1; } 50% { opacity: 0.55; } }
.pulse-amber { animation: pulseAmber 0.9s ease-in-out infinite; }
`;

const DEFAULT_SETTINGS = { apiKey: "", lastBackupAt: 0 };

function downloadBackup(programs, logs) {
  const url = URL.createObjectURL(new Blob([buildBackup(programs, logs)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = backupFileName(logs);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000); // laisse au téléchargement le temps d'aboutir
}

/* ---------- Utilitaires ---------- */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const numFR = (s) => {
  const n = parseFloat(String(s ?? "").replace(",", ".").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : null;
};
const fmtClock = (sec) => {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
               : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};
const fmtDur = (sec) => {
  const m = Math.round(sec / 60);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`;
};
const fmtDate = (ts) =>
  new Date(ts).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
const fmtDateTime = (ts) =>
  new Date(ts).toLocaleString("fr-FR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const fmtDateShort = (ts) =>
  new Date(ts).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });

/* Repos « 2 min », « 90 s », « 2-3 min » → secondes (1re valeur) */
function restSeconds(str) {
  if (!str) return null;
  const m = String(str).match(/(\d+(?:[.,]\d+)?)\s*(min|mn|m|s|sec)?/i);
  if (!m) return null;
  const v = parseFloat(m[1].replace(",", "."));
  const unit = (m[2] || "").toLowerCase();
  if (unit.startsWith("m")) return Math.round(v * 60);
  if (unit.startsWith("s")) return Math.round(v);
  return v <= 10 ? Math.round(v * 60) : Math.round(v); // sans unité : ≤10 → minutes
}

/* ---------- Import intelligent : texte libre → programme via IA ---------- */
function normalizeAi(obj) {
  const sessions = (Array.isArray(obj?.sessions) ? obj.sessions : [])
    .map((s, si) => ({
      name: String(s?.name || `Séance ${si + 1}`),
      exercises: (Array.isArray(s?.exercises) ? s.exercises : []).map((e, ei) => ({
        id: ei + 1,
        name: String(e?.name || `Exercice ${ei + 1}`),
        notes: String(e?.notes || ""),
        reps: String(e?.reps || ""),
        sets: Math.max(1, parseInt(e?.sets, 10) || 1),
        rest: String(e?.rest || ""),
        load: String(e?.load || ""),
        video: typeof e?.video === "string" && e.video.startsWith("http") ? e.video : null,
      })),
    }))
    .filter((s) => s.exercises.length);
  return {
    objectif: String(obj?.objectif || ""),
    note: String(obj?.note || ""),
    sessions,
    warnings: [],
    suggestedName: String(obj?.name || ""),
  };
}

async function aiStructure(text, apiKey) {
  const prompt = `Tu structures des programmes d'entraînement sportif. Analyse le texte ci-dessous (il peut être rédigé, dicté à l'oral, en liste, incomplet…) et transforme-le en JSON.

Réponds UNIQUEMENT avec un JSON compact valide, sans markdown et sans texte autour, au format exact :
{"name":"nom court du programme","objectif":"","note":"","sessions":[{"name":"nom de la séance","exercises":[{"name":"","notes":"consigne courte","reps":"ex: 8-10 ou 30 s","sets":3,"rest":"ex: 90 s","load":"ex: 20 kg ou poids du corps","video":null}]}]}

Règles : "sets" est un entier (1 si inconnu) ; reps, rest et load sont des textes libres courts ("" si inconnu) ; invente des noms de séance sobres si absents ("Séance 1"…) ; ne commente rien.

Texte :
${text}`;
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(apiKey
        ? {
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
            "anthropic-dangerous-direct-browser-access": "true",
          }
        : {}),
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: apiKey ? 4000 : 1000,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  const data = await response.json();
  if (!response.ok || data.error) throw new Error("api");
  const raw = (data.content || []).filter((i) => i.type === "text").map((i) => i.text).join("\n");
  const clean = raw.replace(/```json|```/g, "").trim();
  const obj = JSON.parse(clean.slice(clean.indexOf("{"), clean.lastIndexOf("}") + 1));
  return normalizeAi(obj);
}

/* ---------- Son de fin de repos ----------
   Android gèle les minuteurs JS quand l'écran s'éteint ou qu'on change d'app.
   Parade : (1) une piste silencieuse tient la session audio éveillée,
   (2) le bip est PROGRAMMÉ à l'avance dans le moteur audio, qui, lui,
   continue de tourner. Le son part donc à l'heure même en arrière-plan. */
let audioCtx = null, keepAliveEl = null, keepAliveUrl = null;

function silentWavUrl() {
  const sr = 8000, n = sr; // 1 seconde de silence
  const buf = new ArrayBuffer(44 + n), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVEfmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr, true);
  v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  w(36, "data"); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128); // 128 = silence en 8 bits
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

function ensureAudio() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    if (!keepAliveEl) {
      keepAliveUrl = silentWavUrl();
      keepAliveEl = document.createElement("audio");
      keepAliveEl.src = keepAliveUrl;
      keepAliveEl.loop = true;
      keepAliveEl.volume = 0.001;
      keepAliveEl.setAttribute("playsinline", "");
    }
    keepAliveEl.play().catch(() => { /* refusé tant que rien n'a été touché */ });
  } catch { /* audio indisponible */ }
}

function stopKeepAlive() {
  try { keepAliveEl && keepAliveEl.pause(); } catch { /* noop */ }
}

/* Programme le bip dans `delaySec` secondes. Renvoie de quoi l'annuler. */
function scheduleBeep(delaySec) {
  try {
    if (!audioCtx) return () => {};
    if (audioCtx.state === "suspended") audioCtx.resume();
    const oscs = [];
    const t0 = audioCtx.currentTime + Math.max(0, delaySec);
    [0, 0.3, 0.6].forEach((off) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.connect(g); g.connect(audioCtx.destination);
      o.type = "sine"; o.frequency.value = 880;
      const t = t0 + off;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      o.start(t); o.stop(t + 0.26);
      oscs.push(o);
    });
    return () => oscs.forEach((o) => { try { o.stop(); } catch { /* déjà fini */ } });
  } catch { return () => {}; }
}

function vibrate() {
  try { navigator.vibrate && navigator.vibrate([250, 120, 250]); } catch { /* noop */ }
}

/* Empêche l'écran de s'éteindre pendant la séance */
function useWakeLock(activeOn) {
  useEffect(() => {
    if (!activeOn || !navigator.wakeLock) return;
    let lock = null, cancelled = false;
    const acquire = async () => {
      try {
        lock = await navigator.wakeLock.request("screen");
        lock.addEventListener("release", () => { lock = null; });
      } catch { /* refusé ou non supporté */ }
    };
    const onVisible = () => { if (!cancelled && document.visibilityState === "visible" && !lock) acquire(); };
    acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      try { lock && lock.release(); } catch { /* noop */ }
    };
  }, [activeOn]);
}

/* ---------- Petits composants ---------- */
const Eyebrow = ({ children, className = "" }) => (
  <div className={`font-num text-xs uppercase tracking-widest text-stone-500 ${className}`}>{children}</div>
);

function Sheet({ onClose, children }) {
  useBackHandler(onClose);
  useScrollLock();
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-white p-5 pb-8 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

/* La 3D pèse lourd : elle n'est chargée qu'à l'ouverture d'un geste */
const Geste = lazy(() =>
  import("./Geste.jsx").catch(() => ({
    default: () => <p className="text-sm text-amber-800">Animation indisponible. Ferme l'app puis rouvre-la.</p>,
  })));

const DOUBTS = ["Mauvaise position", "Mouvement incomplet ou faux", "Ce n'est pas cet exercice", "Difficile à comprendre"];

function DoubtForm({ name }) {
  const [state, setState] = useState("closed"); // closed | open | sent | failed
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  if (state === "sent")
    return <p role="status" className="mt-3 text-sm text-emerald-700">Signalé. Tu peux copier tes signalements pour Claude dans les réglages.</p>;
  if (state === "closed")
    return (
      <button onClick={() => setState("open")} className="mt-2 flex items-center gap-1.5 py-2 text-sm font-semibold text-stone-500">
        <Flag size={15} /> Signaler un geste douteux
      </button>
    );
  const send = () =>
    setState(addReport({ type: "doubt", exercise: name, reason, note: note.trim() }) ? "sent" : "failed");
  return (
    <fieldset className="mt-3 rounded-xl border border-stone-200 p-3">
      <legend className="px-1 text-sm font-semibold">Qu'est-ce qui te semble faux ?</legend>
      {DOUBTS.map((d) => (
        <label key={d} className="flex items-center gap-3 py-1.5 text-sm">
          <input type="radio" name="doubt" checked={reason === d} onChange={() => setReason(d)} className="h-5 w-5 accent-blue-700" /> {d}
        </label>
      ))}
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Précision (facultatif)" aria-label="Précision"
        className="mt-1 w-full rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-base" />
      {state === "failed" && <p className="mt-2 text-sm text-red-600">Enregistrement impossible sur cet appareil.</p>}
      <button onClick={send} disabled={!reason && !note.trim()}
        className={`font-disp mt-3 w-full rounded-xl py-3 text-sm font-bold uppercase text-white ${reason || note.trim() ? "bg-blue-700" : "bg-stone-300"}`}>
        Signaler
      </button>
    </fieldset>
  );
}

/* « Voir le geste » si une animation existe, sinon de quoi la demander. Un
   enchaînement (« 90/90 + squat cosaque ») montre un geste à la fois. */
function GesteLink({ name, notes }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(0);
  const [asked, setAsked] = useState(() => listReports().some((r) => r.type === "request" && r.exercise === name));
  const gestes = findGestes(name, notes);
  if (!gestes.length)
    return (
      <button onClick={() => setAsked(addReport({ type: "request", exercise: name }))} disabled={asked}
        className="flex items-center gap-1 py-1 text-xs font-semibold text-stone-500">
        <PersonStanding size={14} /> {asked ? "Geste demandé" : "Demander le geste"}
      </button>
    );
  const geste = gestes[shown];
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex items-center gap-1 py-1 text-sm font-semibold text-blue-700">
        <PersonStanding size={16} /> {gestes.length > 1 ? "Voir les gestes" : "Voir le geste"}
      </button>
      {open && (
        <Sheet onClose={() => setOpen(false)}>
          {gestes.length > 1 && gestes.length < 5 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {gestes.map((g, i) => (
                <button key={g.title} onClick={() => setShown(i)} aria-pressed={i === shown}
                  className={`min-w-[30%] flex-1 rounded-lg px-2 py-2 text-xs font-semibold ${i === shown ? "bg-stone-900 text-white" : "bg-stone-100 text-stone-700"}`}>
                  {g.title}
                </button>
              ))}
            </div>
          )}
          {gestes.length >= 5 && (
            <div className="mb-3 flex items-center gap-2">
              <button onClick={() => setShown((shown || gestes.length) - 1)} aria-label="Geste précédent" className="rounded-lg bg-stone-100 p-3 text-stone-700">
                <ChevronLeft size={20} />
              </button>
              <p className="font-num flex-1 text-center text-sm font-semibold text-stone-700">Geste {shown + 1} sur {gestes.length}</p>
              <button onClick={() => setShown((shown + 1) % gestes.length)} aria-label="Geste suivant" className="rounded-lg bg-stone-900 p-3 text-white">
                <ChevronRight size={20} />
              </button>
            </div>
          )}
          <Suspense fallback={<p className="py-24 text-center text-sm text-stone-500">Chargement du geste…</p>}>
            <Geste key={geste.title} geste={geste} />
          </Suspense>
          <DoubtForm key={shown} name={gestes.length > 1 ? `${name} (${geste.title})` : name} />
          <button onClick={() => setOpen(false)}
            className="font-disp mt-2 w-full rounded-xl border-2 border-stone-300 py-3 text-base font-bold uppercase text-stone-700">
            Fermer
          </button>
        </Sheet>
      )}
    </>
  );
}

function ReportsCard() {
  const [reports, setReports] = useState(listReports);
  const [copy, setCopy] = useState(""); // "" | done | refused
  if (!reports.length) return null;
  const text = reportsText(reports);
  return (
    <div className="mt-3 rounded-xl border border-stone-200 bg-white p-4">
      <div className="font-disp text-lg font-bold uppercase">Gestes à améliorer ({reports.length})</div>
      <p className="mt-1 text-sm text-stone-600">Copie cette liste et colle-la dans ta conversation avec Claude.</p>
      <pre className="font-num mt-2 max-h-40 select-text overflow-auto whitespace-pre-wrap rounded-lg bg-stone-100 p-3 text-xs text-stone-700">{text}</pre>
      {copy === "refused" && <p className="mt-2 text-xs text-amber-700">Copie refusée : sélectionne le texte ci-dessus à la main.</p>}
      <div className="mt-3 flex gap-2">
        <button onClick={() => { clearReports(); setReports([]); }}
          className="font-disp flex-1 rounded-xl border-2 border-stone-300 py-3 text-sm font-bold uppercase text-stone-700">
          Vider la liste
        </button>
        <button onClick={() => navigator.clipboard.writeText(text).then(() => setCopy("done"), () => setCopy("refused"))}
          className="font-disp flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-700 py-3 text-sm font-bold uppercase text-white">
          <Copy size={16} /> {copy === "done" ? "Copié !" : "Copier"}
        </button>
      </div>
    </div>
  );
}

function Confirm({ title, detail, confirmLabel, danger, onConfirm, onClose }) {
  return (
    <Sheet onClose={onClose}>
      <div className="font-disp text-2xl font-bold uppercase text-stone-900">{title}</div>
      {detail && <p className="font-body mt-2 text-sm text-stone-600">{detail}</p>}
      <div className="mt-5 flex gap-3">
        <button onClick={onClose}
          className="font-body flex-1 rounded-xl border border-stone-300 py-3 font-semibold text-stone-700">
          Annuler
        </button>
        <button onClick={onConfirm}
          className={`font-body flex-1 rounded-xl py-3 font-semibold text-white ${danger ? "bg-red-600" : "bg-blue-700"}`}>
          {confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}

/* ============================================================
   APPLICATION
   ============================================================ */
// Profondeur des écrans : liste, puis ce qu'on ouvre depuis elle (1 par défaut)
const SCREEN_DEPTH = { list: 0, preview: 2, editSession: 3 };

export default function App() {
  const [tab, setTab] = useState("programs");
  const [programs, setPrograms] = useState([]);
  const [logs, setLogs] = useState([]);
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [writeFailed, setWriteFailed] = useState(false);
  const [recovery, setRecovery] = useState(null); // copie proposée quand l'historique est vide

  const [view, setView] = useState({ name: "list" }); // navigation interne à l'onglet Programmes
  const [histView, setHistView] = useState({ name: "list" });
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    (async () => {
      const read = __APERCU__
        ? { programs: { value: DEMO.programs }, logs: { value: DEMO.logs }, active: {}, settings: {} }
        : Object.fromEntries(Object.entries(K).map(([name, key]) => [name, readKey(key)]));
      const p = read.programs.value || [], l = read.logs.value || [];
      const st = { ...DEFAULT_SETTINGS, ...read.settings.value };
      setPrograms(p); setLogs(l); setActive(read.active.value || null); setSettings(st);
      setLoading(false);

      navigator.storage?.persist?.().catch(() => { /* protection refusée par le navigateur */ });
      if (!l.length) {
        const richest = (await listSnapshots()).reduce((best, s) => (s.logs.length > (best?.logs.length || 0) ? s : best), null);
        if (richest && (read.logs.damaged || st.ignoredRecovery !== richest.id)) setRecovery(richest);
      }
      takeSnapshot({ programs: p, logs: l }, "jour");
    })();
  }, []);

  const goHome = () => {
    setTab("programs"); setView({ name: "list" }); setHistView({ name: "list" });
  };
  useBackButton(tab !== "programs" || view.name !== "list" || !!confirm, goHome);
  const inner = tab === "programs" ? view : tab === "history" ? histView : { name: "list", sessionId: active?.id };
  useScrollMemory([tab, inner.name, inner.programId, inner.sessionIdx, inner.logId, inner.sessionId].join("/"), tab, SCREEN_DEPTH[inner.name] ?? 1);

  const persist = (key, val) => {
    const ok = writeKey(key, val);
    setWriteFailed(!ok);
    return ok;
  };
  const nbSessions = (list) => list.reduce((n, p) => n + p.sessions.length, 0);
  // Toute réduction du carnet est précédée d'une copie, récupérable dans les réglages
  const savePrograms = (next) => {
    if (next.length < programs.length || nbSessions(next) < nbSessions(programs))
      takeSnapshot({ programs, logs }, "suppression");
    setPrograms(next);
    return persist(K.programs, next);
  };
  const saveLogs = (next) => {
    if (next.length < logs.length) takeSnapshot({ programs, logs }, "suppression");
    setLogs(next);
    return persist(K.logs, next);
  };
  const saveSettings = (next) => { setSettings(next); persist(K.settings, next); };

  /* La saisie en cours est enregistrée 0,6 s après la dernière frappe, et tout
     de suite si l'app passe à l'arrière-plan : Android peut la fermer sans prévenir. */
  const activeSaveT = useRef(null);
  const pendingActive = useRef(undefined);
  const flushActive = () => {
    clearTimeout(activeSaveT.current);
    if (pendingActive.current === undefined) return;
    persist(K.active, pendingActive.current);
    pendingActive.current = undefined;
  };
  const saveActive = (next) => {
    setActive(next);
    pendingActive.current = next;
    clearTimeout(activeSaveT.current);
    if (next === null) flushActive();
    else activeSaveT.current = setTimeout(flushActive, 600);
  };
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") flushActive(); };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flushActive);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flushActive);
    };
  }, []);

  /* --- Démarrer une séance : chaque série est pré-remplie avec
         les valeurs de la dernière fois (modifiables librement) --- */
  const startWorkout = (program, session, sessionIdx) => {
    const lastSetsFor = (exName) => {
      for (const log of logs) {
        const e = log.exercises.find((x) => x.name.toLowerCase() === exName.toLowerCase());
        if (e && e.sets.length) return e.sets;
      }
      return null;
    };
    const w = {
      id: uid(),
      programId: program.id,
      programName: program.name,
      sessionIdx,
      sessionName: session.name,
      startedAt: Date.now(),
      comment: "",
      exercises: session.exercises.map((ex) => {
        const prev = lastSetsFor(ex.name);
        // Autant de lignes que prévu au programme — ou que la dernière fois si tu en avais ajouté
        const n = Math.max(ex.sets, prev?.length || 0);
        return {
          ...ex,
          comment: "",
          setLogs: Array.from({ length: n }, (_, i) => {
            const p = prev ? (prev[i] || prev[prev.length - 1]) : null;
            return { kg: p?.kg || "", reps: p?.reps || "", done: false, extra: i >= ex.sets };
          }),
        };
      }),
    };
    saveActive(w);
    setTab("workout");
  };

  const requestStart = (program, session, sessionIdx) => {
    if (active) {
      setConfirm({
        title: "Séance en cours",
        detail: `« ${active.sessionName} » n'est pas terminée. La remplacer par « ${session.name} » ? Les saisies en cours seront perdues.`,
        confirmLabel: "Remplacer", danger: true,
        onConfirm: () => { setConfirm(null); startWorkout(program, session, sessionIdx); },
      });
    } else startWorkout(program, session, sessionIdx);
  };

  const finishWorkout = (globalComment) => {
    const endedAt = Date.now();
    const log = {
      id: active.id,
      programId: active.programId,
      programName: active.programName,
      sessionIdx: active.sessionIdx,
      sessionName: active.sessionName,
      startedAt: active.startedAt,
      endedAt,
      durationSec: Math.round((endedAt - active.startedAt) / 1000),
      comment: globalComment,
      exercises: active.exercises.map((ex) => ({
        name: ex.name, reps: ex.reps, load: ex.load, comment: ex.comment,
        sets: ex.setLogs
          .filter((s) => s.done || s.kg || s.reps)
          .map((s) => ({ kg: s.kg, reps: s.reps, done: s.done })),
      })),
    };
    const next = [log, ...logs];
    if (!saveLogs(next)) { setLogs(logs); return; } // refusé par l'appareil : la séance reste en cours
    saveActive(null);
    takeSnapshot({ programs, logs: next }, "jour");
    if (settings.autoFile !== false && !__APERCU__) downloadBackup(programs, next);
    setTab("history");
    setHistView({ name: "detail", logId: log.id });
  };

  if (loading) {
    return (
      <div className="font-body flex min-h-screen items-center justify-center bg-stone-100 text-stone-500">
        <style>{FONT_CSS}</style>Chargement du carnet…
      </div>
    );
  }

  return (
    <div className="font-body min-h-screen bg-stone-100 text-stone-900">
      <style>{FONT_CSS}</style>
      <div className="mx-auto flex min-h-screen max-w-md flex-col">
        {__APERCU__ && (
          <div className="bg-blue-700 px-4 py-2 text-center text-xs text-white">
            Aperçu avec des données d'exemple. Rien n'est enregistré et ton vrai carnet n'est pas touché.
          </div>
        )}
        {writeFailed && (
          <div role="alert" className="flex items-start gap-2 bg-red-600 px-4 py-3 text-sm text-white">
            <TriangleAlert size={18} className="mt-0.5 shrink-0" />
            <span className="flex-1">Enregistrement impossible sur cet appareil (mémoire pleine ?). Ne ferme pas l'app avant d'avoir téléchargé une sauvegarde.</span>
            <button onClick={() => downloadBackup(programs, logs)} className="shrink-0 font-semibold underline">Télécharger</button>
          </div>
        )}
        <main className="flex-1 pb-28">
          {tab === "programs" && (
            <ProgramsTab
              programs={programs} logs={logs} view={view} setView={setView}
              savePrograms={savePrograms} saveLogs={saveLogs} requestStart={requestStart}
              active={active} goWorkout={() => setTab("workout")} setConfirm={setConfirm}
              settings={settings} saveSettings={saveSettings}
              recovery={logs.length === 0 ? recovery : null}
              onRecover={() => {
                const m = mergeBackup({ programs, logs }, recovery);
                savePrograms(m.programs); saveLogs(m.logs); setRecovery(null);
              }}
              onIgnoreRecovery={() => { saveSettings({ ...settings, ignoredRecovery: recovery.id }); setRecovery(null); }}
            />
          )}
          {/* Reste en place pendant la séance, même sur un autre écran : sinon le repos en cours est annulé */}
          {(active || tab === "workout") && (
            <div hidden={tab !== "workout"}>
              <WorkoutTab
                key={active?.id}
                active={active} logs={logs} saveActive={saveActive}
                finishWorkout={finishWorkout} goPrograms={() => setTab("programs")}
                setConfirm={setConfirm}
              />
            </div>
          )}
          {tab === "history" && (
            <HistoryTab logs={logs} saveLogs={saveLogs} histView={histView} setHistView={setHistView} setConfirm={setConfirm} />
          )}
        </main>
        <TabBar tab={tab} setTab={setTab} activeExists={!!active} />
      </div>
      {confirm && <Confirm {...confirm} onClose={() => setConfirm(null)} />}
    </div>
  );
}

/* ---------- Barre d'onglets ---------- */
function TabBar({ tab, setTab, activeExists }) {
  const items = [
    { id: "programs", label: "Programmes", Icon: Dumbbell },
    { id: "workout", label: "Séance", Icon: Play, dot: activeExists },
    { id: "history", label: "Historique", Icon: History },
  ];
  return (
    <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-md -translate-x-1/2 border-t border-stone-200 bg-white">
      <div className="flex">
        {items.map(({ id, label, Icon, dot }) => (
          <button key={id} onClick={() => setTab(id)}
            className={`relative flex flex-1 flex-col items-center gap-1 py-3 ${tab === id ? "text-blue-700" : "text-stone-400"}`}>
            <Icon size={22} strokeWidth={tab === id ? 2.4 : 2} />
            <span className="font-disp text-xs font-semibold uppercase tracking-wide">{label}</span>
            {dot && <span className="absolute right-1/2 top-2 h-2 w-2 -translate-x-3 rounded-full bg-emerald-500" />}
          </button>
        ))}
      </div>
    </nav>
  );
}

/* ============================================================
   ONGLET PROGRAMMES : liste → import → séances d'un programme
   ============================================================ */
function ProgramsTab({ programs, logs, view, setView, savePrograms, saveLogs, requestStart, active, goWorkout, setConfirm, settings, saveSettings, recovery, onRecover, onIgnoreRecovery }) {
  if (view.name === "import")
    return <ImportScreen programs={programs} pasted={view.pasted} savePrograms={savePrograms} back={() => setView({ name: "list" })}
      apiKey={settings.apiKey} openSettings={() => setView({ name: "settings" })} />;
  if (view.name === "settings")
    return <SettingsScreen programs={programs} logs={logs} savePrograms={savePrograms} saveLogs={saveLogs}
      settings={settings} saveSettings={saveSettings} setConfirm={setConfirm} back={() => setView({ name: "list" })} />;
  if (view.name === "sessions") {
    const program = programs.find((p) => p.id === view.programId);
    if (program)
      return <SessionsScreen program={program} logs={logs} back={() => setView({ name: "list" })}
        onOpenSession={(i) => setView({ name: "preview", programId: program.id, sessionIdx: i })}
        setConfirm={setConfirm}
        onDeleteSessions={(idxs) => {
          const kept = program.sessions.filter((_, i) => !idxs.includes(i));
          savePrograms(programs.map((p) => (p.id === program.id ? { ...p, sessions: kept } : p)));
        }} />;
  }
  if (view.name === "preview") {
    const program = programs.find((p) => p.id === view.programId);
    const session = program?.sessions[view.sessionIdx];
    if (session)
      return <SessionPreview program={program} session={session} sessionIdx={view.sessionIdx} logs={logs}
        back={() => setView({ name: "sessions", programId: program.id })}
        onEdit={() => setView({ name: "editSession", programId: program.id, sessionIdx: view.sessionIdx })}
        onStart={() => { requestStart(program, session, view.sessionIdx); setView({ name: "sessions", programId: program.id }); }} />;
  }
  if (view.name === "editSession") {
    const program = programs.find((p) => p.id === view.programId);
    const session = program?.sessions[view.sessionIdx];
    if (session)
      return <SessionEditor program={program} session={session} sessionIdx={view.sessionIdx} setConfirm={setConfirm}
        back={() => setView({ name: "preview", programId: program.id, sessionIdx: view.sessionIdx })}
        onSave={(newSession) => {
          const sessions = program.sessions.map((s, i) => (i === view.sessionIdx ? newSession : s));
          savePrograms(programs.map((p) => (p.id === program.id ? { ...p, sessions } : p)));
          // La séance renommée reste rattachée à son historique
          if (newSession.name !== session.name) {
            saveLogs(logs.map((l) =>
              l.programId === program.id && l.sessionName === session.name
                ? { ...l, sessionName: newSession.name }
                : l
            ));
          }
          setView({ name: "preview", programId: program.id, sessionIdx: view.sessionIdx });
        }} />;
  }
  const pasteProgram = async () => setView({ name: "import", pasted: await readClipboard() });

  return (
    <div className="px-4 pt-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Eyebrow>Carnet d'entraînement</Eyebrow>
          <h1 className="font-disp mt-1 text-4xl font-bold uppercase leading-none">Programmes</h1>
        </div>
        <button onClick={() => setView({ name: "settings" })}
          className="rounded-xl border border-stone-200 bg-white p-2.5 text-stone-500">
          <Settings size={20} />
        </button>
      </div>

      {active && (
        <button onClick={goWorkout}
          className="mt-4 flex w-full items-center gap-3 rounded-xl border-2 border-emerald-600 bg-emerald-50 p-4 text-left">
          <Play size={20} className="shrink-0 text-emerald-700" />
          <div className="min-w-0 flex-1">
            <div className="font-disp text-lg font-bold uppercase text-emerald-800">Séance en cours</div>
            <div className="truncate text-sm text-emerald-700">{active.sessionName}</div>
          </div>
        </button>
      )}

      {recovery && (
        <div className="mt-4 rounded-xl border-2 border-amber-400 bg-amber-50 p-4">
          <div className="font-disp text-lg font-bold uppercase text-amber-900">Ton historique est vide</div>
          <p className="mt-1 text-sm text-amber-900">
            Une copie automatique du {fmtDateTime(recovery.at)} contient {plural(recovery.logs.length, "séance")}. Veux-tu les récupérer ?
          </p>
          <div className="mt-3 flex gap-2">
            <button onClick={onIgnoreRecovery}
              className="font-disp flex-1 rounded-xl border-2 border-amber-400 py-3 text-sm font-bold uppercase text-amber-900">
              Non merci
            </button>
            <button onClick={onRecover}
              className="font-disp flex-1 rounded-xl bg-blue-700 py-3 text-sm font-bold uppercase text-white">
              Récupérer
            </button>
          </div>
        </div>
      )}

      {logs.length > 0 && (!settings.lastBackupAt || Date.now() - settings.lastBackupAt > 30 * 86400000) && (
        <button onClick={() => setView({ name: "settings" })}
          className="mt-3 flex w-full items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-left text-xs text-amber-800">
          <Download size={14} className="shrink-0" />
          Pense à garder une sauvegarde hors du téléphone, par mail ou sur Drive (dans les réglages).
        </button>
      )}

      {programs.length === 0 && (
        <div className="mt-8 rounded-2xl border-2 border-dashed border-stone-300 p-6 text-center">
          <ClipboardPaste size={28} className="mx-auto text-stone-400" />
          <p className="mt-3 text-sm text-stone-600">
            Aucun programme pour l'instant. Copie le bloc préparé par Claude, ou un onglet entier de
            ton fichier Excel, puis appuie sur « Coller un programme ».
          </p>
        </div>
      )}

      <div className="mt-4 space-y-3">
        {programs.map((p) => {
          const done = logs.filter((l) => l.programId === p.id).length;
          return (
            <div key={p.id} className="flex items-stretch overflow-hidden rounded-xl border border-stone-200 bg-white">
              <button onClick={() => setView({ name: "sessions", programId: p.id })}
                className="flex-1 p-4 text-left">
                <div className="font-disp text-xl font-bold uppercase leading-tight">{p.name}</div>
                <div className="font-num mt-1 text-xs text-stone-500">
                  {p.sessions.length} séances · {done} réalisée{done > 1 ? "s" : ""}
                </div>
              </button>
              <button
                onClick={() => setConfirm({
                  title: "Supprimer le programme",
                  detail: `« ${p.name} » sera retiré du carnet. L'historique des séances déjà réalisées est conservé.`,
                  confirmLabel: "Supprimer", danger: true,
                  onConfirm: () => { savePrograms(programs.filter((x) => x.id !== p.id)); setConfirm(null); },
                })}
                className="flex items-center border-l border-stone-100 px-4 text-stone-300">
                <Trash2 size={18} />
              </button>
            </div>
          );
        })}
      </div>

      <button onClick={pasteProgram}
        className="font-disp mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 py-4 text-lg font-bold uppercase tracking-wide text-white">
        <ClipboardPaste size={20} /> Coller un programme
      </button>
      <button onClick={() => setView({ name: "import" })}
        className="mt-1 w-full py-3 text-center text-sm font-semibold text-stone-500">
        Importer autrement
      </button>
    </div>
  );
}

/* Texte du presse-papiers, ou null si le navigateur en refuse la lecture */
async function readClipboard() {
  try { return await navigator.clipboard.readText(); } catch { return null; }
}

/* ---------- Écran d'import : collage Excel ou texte libre (IA) ---------- */
function ImportScreen({ programs, pasted, savePrograms, back, apiKey, openSettings }) {
  const [mode, setMode] = useState("excel"); // excel | ai
  const [text, setText] = useState(pasted || "");
  const [pasteRefused, setPasteRefused] = useState(pasted === null);
  const [onChanged, setOnChanged] = useState("keep"); // keep | update | add
  const [aiText, setAiText] = useState("");
  const [aiResult, setAiResult] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");
  const [name, setName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);

  const excelParsed = useMemo(() => parseProgram(text), [text]);
  const parsed = mode === "excel" ? excelParsed : aiResult;
  const hasSessions = !!parsed && parsed.sessions.length > 0;
  const nbEx = hasSessions ? parsed.sessions.reduce((a, s) => a + s.exercises.length, 0) : 0;
  const suggestedName = hasSessions ? findProgram(programs, parsed.sessions)?.name || parsed.suggestedName || "" : "";
  const finalName = (nameTouched ? name : suggestedName).trim();
  const existing = finalName
    ? programs.find((p) => p.name.toLowerCase() === finalName.toLowerCase())
    : null;
  const aiReady = !!apiKey;
  const cmp = existing && hasSessions ? compareSessions(existing.sessions, parsed.sessions) : null;
  const nbToSave = cmp ? cmp.added.length + (onChanged === "keep" ? 0 : cmp.changed.length) : 0;

  const paste = async () => {
    const t = await readClipboard();
    setPasteRefused(t === null);
    if (t !== null) setText(t);
  };

  const runAi = async () => {
    setAiBusy(true); setAiError(""); setAiResult(null);
    try {
      const r = await aiStructure(aiText, apiKey);
      if (!r.sessions.length)
        setAiError("Aucune séance reconnue dans ce texte. Ajoute des détails (exercices, séries, charges…) puis réessaie.");
      else setAiResult(r);
    } catch {
      setAiError("La structuration a échoué. Vérifie ta connexion (et ta clé API dans les réglages), ou réessaie en collant le programme séance par séance.");
    }
    setAiBusy(false);
  };

  const doSave = (append) => {
    let next;
    if (existing && append) {
      const merged = {
        ...existing,
        objectif: existing.objectif || parsed.objectif,
        note: existing.note || parsed.note,
        sessions: appendSessions(existing.sessions, cmp, onChanged),
        importedAt: Date.now(),
      };
      next = programs.map((p) => (p.id === existing.id ? merged : p));
    } else {
      const prog = {
        id: existing ? existing.id : uid(),
        name: finalName,
        objectif: parsed.objectif,
        note: parsed.note,
        sessions: parsed.sessions,
        importedAt: Date.now(),
      };
      next = existing ? programs.map((p) => (p.id === existing.id ? prog : p)) : [...programs, prog];
    }
    savePrograms(next);
    back();
  };

  return (
    <div className="px-4 pt-6">
      <button onClick={back} className="flex items-center gap-1 text-sm font-semibold text-stone-500">
        <ArrowLeft size={16} /> Programmes
      </button>
      <h1 className="font-disp mt-2 text-3xl font-bold uppercase">Importer</h1>

      <div className="mt-3 flex rounded-xl border border-stone-200 bg-white p-1">
        {[["excel", "Excel", ClipboardPaste], ["ai", "Texte libre", Sparkles]].map(([id, label, Icon]) => (
          <button key={id} onClick={() => setMode(id)}
            className={`font-disp flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold uppercase ${mode === id ? "bg-stone-900 text-white" : "text-stone-500"}`}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {mode === "excel" ? (
        <>
          <p className="mt-3 text-sm text-stone-600">
            Copie le bloc préparé par Claude, ou toutes les lignes d'un onglet Excel, puis colle ici. Lecture instantanée, sans connexion.
          </p>
          <button onClick={paste}
            className="font-disp mt-3 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-blue-700 py-3 text-base font-bold uppercase text-blue-700">
            <ClipboardPaste size={18} /> Coller
          </button>
          {pasteRefused && (
            <p className="mt-2 text-sm text-amber-700">
              Le téléphone n'a pas laissé Carnet lire ce que tu as copié. Appuie longuement dans la zone ci-dessous, puis choisis « Coller ».
            </p>
          )}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Colle ton programme ici…"
            className="font-num mt-3 h-40 w-full rounded-xl border border-stone-300 bg-white p-3 text-xs text-stone-700"
          />
          {text.trim() && !hasSessions && (
            <p className="mt-3 rounded-xl border border-stone-200 bg-white p-4 text-sm text-red-600">
              {parsed.glued
                ? "Les colonnes de ce bloc se sont collées les unes aux autres pendant la copie. Demande à Claude de te redonner le programme sous forme de tableau, puis recopie-le."
                : "Aucune séance détectée. Vérifie que tu as copié tout le bloc de Claude ou tout l'onglet Excel, y compris les lignes « Nom de la séance »."}
            </p>
          )}
        </>
      ) : !aiReady ? (
        <div className="mt-3 rounded-xl border border-stone-200 bg-white p-4 text-sm text-stone-600">
          <p>
            L'import intelligent utilise l'IA et nécessite ta clé API Anthropic, à saisir une
            seule fois dans les réglages (quelques centimes par import, connexion requise au
            moment d'importer).
          </p>
          <p className="mt-2">
            Alternative gratuite : demande à Claude de convertir ton texte « au format Excel du
            carnet », puis colle le résultat dans l'onglet Excel.
          </p>
          <button onClick={openSettings}
            className="font-disp mt-3 w-full rounded-xl bg-stone-900 py-3 text-base font-bold uppercase text-white">
            Ouvrir les réglages
          </button>
        </div>
      ) : (
        <>
          <p className="mt-3 text-sm text-stone-600">
            Colle un programme dans n'importe quel format — rédigé, notes en vrac, message de coach — ou dicte-le avec le micro du clavier. L'IA le structure pour toi (idéal : 1 à 3 séances à la fois).
          </p>
          <textarea
            value={aiText}
            onChange={(e) => { setAiText(e.target.value); setAiResult(null); setAiError(""); }}
            placeholder="Ex. « Séance jambes : squat 4 séries de 8 à 60 kg, repos 2 min, puis fentes 3×10 par jambe… »"
            className="mt-3 h-40 w-full rounded-xl border border-stone-300 bg-white p-3 text-sm text-stone-700"
          />
          <button onClick={runAi} disabled={!aiText.trim() || aiBusy}
            className={`font-disp mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-lg font-bold uppercase tracking-wide text-white ${aiText.trim() && !aiBusy ? "bg-blue-700" : "bg-stone-300"}`}>
            {aiBusy ? <Loader2 size={20} className="animate-spin" /> : <Sparkles size={20} />}
            {aiBusy ? "Analyse en cours…" : "Structurer le texte"}
          </button>
          {aiError && <p className="mt-2 text-sm text-red-600">{aiError}</p>}
        </>
      )}

      {hasSessions && (
        <>
          <div className="mt-3 rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex items-center gap-2 text-emerald-700">
              <Check size={18} />
              <span className="font-disp text-lg font-bold uppercase">
                {parsed.sessions.length} séance{parsed.sessions.length > 1 ? "s" : ""} · {nbEx} exercices
              </span>
            </div>
            <ul className="font-num mt-2 max-h-28 space-y-1 overflow-y-auto text-xs text-stone-500">
              {parsed.sessions.map((s, i) => (
                <li key={i} className="truncate">{s.name} — {s.exercises.length} ex.</li>
              ))}
            </ul>
            {parsed.warnings.length > 0 && (
              <p className="mt-2 text-xs text-amber-700">
                {parsed.warnings.length} ligne{parsed.warnings.length > 1 ? "s" : ""} non reconnue{parsed.warnings.length > 1 ? "s" : ""} (ignorée{parsed.warnings.length > 1 ? "s" : ""}).
              </p>
            )}
            {parsed.cutAt && (
              <p className="mt-2 text-sm font-semibold text-red-600">
                Le texte s'arrête à « {parsed.cutAt} » : la fin s'est sans doute perdue pendant la copie. Recopie le bloc en entier avant d'enregistrer.
              </p>
            )}
            {parsed.withoutSets > 0 && (
              <p className="mt-2 text-xs text-amber-700">
                Nombre de séries illisible pour {plural(parsed.withoutSets, "exercice")} : 1 série par défaut.
              </p>
            )}
            {mode === "ai" && (
              <p className="mt-2 text-xs text-stone-500">
                Vérifie le résultat avant d'enregistrer — l'IA fait au mieux avec ce qu'elle lit.
              </p>
            )}
          </div>

          <label className="mt-4 block text-sm font-semibold text-stone-700">Nom du programme</label>
          <input
            value={nameTouched ? name : suggestedName}
            onChange={(e) => { setName(e.target.value); setNameTouched(true); }}
            placeholder="Ex. Bar Muscle Up"
            className="mt-1 w-full rounded-xl border border-stone-300 bg-white p-3 text-base"
          />

          {existing ? (
            <>
              <div className="mt-3 rounded-xl border border-stone-200 bg-white p-4 text-sm text-stone-600">
                <b className="text-stone-900">« {existing.name} » est déjà dans ton carnet.</b>
                <ul className="mt-1 space-y-0.5">
                  {cmp.added.length > 0 && <li>{plural(cmp.added.length, "séance")} à ajouter</li>}
                  {cmp.same > 0 && <li>{plural(cmp.same, "séance")} déjà en place</li>}
                  {cmp.changed.length > 0 && <li>{plural(cmp.changed.length, "séance")} de même nom, au contenu différent :</li>}
                </ul>
                {cmp.changed.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {[["keep", "Garder celles du carnet"], ["update", "Les remplacer par les nouvelles"], ["add", "Garder les deux"]].map(([id, label]) => (
                      <label key={id} className="flex items-center gap-3 py-1 text-stone-900">
                        <input type="radio" name="changed" checked={onChanged === id} onChange={() => setOnChanged(id)}
                          className="h-5 w-5 shrink-0 accent-blue-700" />
                        {label}
                      </label>
                    ))}
                  </div>
                )}
              </div>
              <button onClick={() => doSave(true)} disabled={!nbToSave}
                className={`font-disp mt-3 w-full rounded-xl py-4 text-lg font-bold uppercase tracking-wide text-white ${nbToSave ? "bg-blue-700" : "bg-stone-300"}`}>
                {nbToSave ? `Enregistrer ${plural(nbToSave, "séance")}` : "Rien à ajouter"}
              </button>
              <button onClick={() => doSave(false)}
                className="mt-1 w-full py-3 text-center text-sm font-semibold text-stone-500">
                Remplacer tout le programme
              </button>
              <p className="text-center text-xs text-stone-500">L'historique est conservé dans tous les cas.</p>
            </>
          ) : (
            <button onClick={() => doSave(false)} disabled={!finalName}
              className={`font-disp mt-4 w-full rounded-xl py-4 text-lg font-bold uppercase tracking-wide text-white ${finalName ? "bg-blue-700" : "bg-stone-300"}`}>
              Ajouter au carnet
            </button>
          )}
        </>
      )}
    </div>
  );
}

const REASONS = { suppression: "avant suppression", import: "avant import" };

/* ---------- Réglages : sauvegarde, restauration, clé API ---------- */
function SettingsScreen({ programs, logs, savePrograms, saveLogs, settings, saveSettings, setConfirm, back }) {
  const [key, setKey] = useState(settings.apiKey || "");
  const [keySaved, setKeySaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [importText, setImportText] = useState("");
  const [importErr, setImportErr] = useState("");
  const fileRef = useRef(null);
  const importRef = useRef(null);

  const [snapshots, setSnapshots] = useState([]);
  useEffect(() => { listSnapshots().then(setSnapshots); }, []);

  const incoming = useMemo(() => (importText.trim() ? parseBackup(importText) : null), [importText]);
  const markBackup = () => saveSettings({ ...settings, lastBackupAt: Date.now() });

  const copyExport = async () => {
    try {
      await navigator.clipboard.writeText(buildBackup(programs, logs));
      setCopied(true); setTimeout(() => setCopied(false), 2000);
      markBackup();
    } catch { setImportErr("Copie impossible sur cet appareil — utilise plutôt « Télécharger »."); }
  };

  const downloadExport = () => { downloadBackup(programs, logs); markBackup(); };

  /* Copie de sécurité, puis application de l'import */
  const applyImport = async (nextPrograms, nextLogs) => {
    setConfirm(null);
    if (!(await takeSnapshot({ programs, logs }, "import"))) {
      setImportErr("Import annulé : impossible de copier d'abord ton carnet actuel. Télécharge une sauvegarde, puis libère de la place sur l'appareil.");
      return;
    }
    savePrograms(nextPrograms);
    if (nextLogs) saveLogs(nextLogs);
    setImportText(""); back();
  };

  const askMerge = () => {
    const m = mergeBackup({ programs, logs }, incoming);
    setConfirm({
      title: "Fusionner",
      detail: m.addedLogs || m.addedPrograms
        ? `${plural(m.addedLogs, "séance")} d'historique et ${plural(m.addedPrograms, "programme")} seront ajoutés. Rien de ce qui est sur cet appareil n'est modifié.`
        : "Cette sauvegarde ne contient rien de nouveau : tout est déjà sur cet appareil.",
      confirmLabel: "Fusionner",
      onConfirm: () => applyImport(m.programs, m.logs),
    });
  };

  const askReplace = () => {
    const lost = logsLostByReplace(logs, incoming.logs);
    setConfirm({
      title: lost ? `${plural(lost, "séance")} à perdre` : "Tout remplacer",
      detail: lost
        ? `Attention : ${lost > 1 ? `${lost} séances de cet appareil n'existent` : "1 séance de cet appareil n'existe"} pas dans la sauvegarde et ${lost > 1 ? "disparaîtront" : "disparaîtra"} de l'historique. Pour les garder, annule et choisis « Fusionner ».`
        : `Cet appareil contiendra exactement la sauvegarde : ${countLabel(incoming.programs, incoming.logs)}.`,
      confirmLabel: "Remplacer tout", danger: true,
      onConfirm: () => applyImport(incoming.programs, incoming.logs),
    });
  };

  const onFile = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { setImportText(String(r.result || "")); setImportErr(""); };
    r.readAsText(f);
    e.target.value = "";
  };

  return (
    <div className="px-4 pt-6">
      <button onClick={back} className="flex items-center gap-1 text-sm font-semibold text-stone-500">
        <ArrowLeft size={16} /> Programmes
      </button>
      <h1 className="font-disp mt-2 text-3xl font-bold uppercase">Réglages</h1>

      <div className="mt-4 rounded-xl border border-stone-200 bg-white p-4">
        <div className="font-disp text-lg font-bold uppercase">Sauvegarde</div>
        <p className="mt-1 text-sm text-stone-600">
          Exporte ton carnet complet pour le transférer sur un autre appareil ou le mettre à l'abri.
        </p>
        <p className={`font-num mt-2 rounded-lg px-3 py-2 text-xs ${logs.length ? "bg-stone-100 text-stone-700" : "bg-amber-50 text-amber-800"}`}>
          À sauvegarder : {countLabel(programs, logs)}
        </p>
        <div className="mt-3 flex gap-2">
          <button onClick={copyExport}
            className="font-disp flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-stone-300 py-3 text-sm font-bold uppercase text-stone-700">
            <Copy size={16} /> {copied ? "Copié !" : "Copier"}
          </button>
          <button onClick={downloadExport}
            className="font-disp flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-700 py-3 text-sm font-bold uppercase text-white">
            <Download size={16} /> Télécharger
          </button>
        </div>
        {settings.lastBackupAt > 0 && (
          <p className="mt-2 text-xs text-stone-400">Dernière sauvegarde : {fmtDate(settings.lastBackupAt)}</p>
        )}
        <label className="mt-3 flex items-start gap-3 border-t border-stone-100 pt-3 text-sm text-stone-600">
          <input type="checkbox" checked={settings.autoFile !== false}
            onChange={(e) => saveSettings({ ...settings, autoFile: e.target.checked })}
            className="mt-0.5 h-5 w-5 shrink-0 accent-blue-700" />
          <span>
            <b className="text-stone-900">Fichier après chaque séance.</b> Une sauvegarde est rangée dans
            tes Téléchargements quand tu termines une séance. Elle survit même si l'app est effacée.
          </span>
        </label>
      </div>

      <div ref={importRef} className="mt-3 rounded-xl border border-stone-200 bg-white p-4">
        <div className="font-disp text-lg font-bold uppercase">Importer une sauvegarde</div>
        <p className="mt-1 text-sm text-stone-600">
          Colle le contenu exporté depuis l'autre appareil, ou choisis le fichier.
        </p>
        <textarea
          value={importText}
          onChange={(e) => { setImportText(e.target.value); setImportErr(""); }}
          placeholder="Colle la sauvegarde ici…"
          className="font-num mt-2 h-24 w-full rounded-xl border border-stone-300 bg-stone-50 p-3 text-xs"
        />
        <button onClick={() => fileRef.current?.click()}
          className="mt-1 flex items-center gap-1 text-xs font-semibold text-blue-700">
          <Upload size={14} /> Choisir un fichier…
        </button>
        <input ref={fileRef} type="file" accept=".json,application/json" onChange={onFile} className="hidden" />
        {importErr && <p className="mt-2 text-xs text-red-600">{importErr}</p>}
        {importText.trim() && !incoming && (
          <p className="mt-2 text-xs text-red-600">
            Sauvegarde illisible — vérifie que tu as bien collé l'intégralité du contenu exporté.
          </p>
        )}
        {incoming && (
          <>
            <dl className="font-num mt-3 rounded-lg bg-stone-100 px-3 py-2 text-xs text-stone-700">
              <div className="flex justify-between gap-2"><dt className="shrink-0">Sauvegarde</dt><dd>{countLabel(incoming.programs, incoming.logs)}</dd></div>
              <div className="mt-1 flex justify-between gap-2"><dt className="shrink-0">Cet appareil</dt><dd>{countLabel(programs, logs)}</dd></div>
            </dl>
            {incoming.logs.length === 0 && (
              <p className="mt-2 text-xs text-amber-700">Cette sauvegarde ne contient aucun historique.</p>
            )}
            <button onClick={askMerge}
              className="font-disp mt-3 w-full rounded-xl bg-blue-700 py-3 text-base font-bold uppercase text-white">
              Fusionner (recommandé)
            </button>
            <div className="mt-2 flex gap-2">
              <button onClick={() => applyImport(updatePrograms(programs, incoming.programs))}
                className="font-disp flex-1 rounded-xl border-2 border-blue-700 py-3 text-sm font-bold uppercase text-blue-700">
                Programmes seuls
              </button>
              <button onClick={askReplace}
                className="font-disp flex-1 rounded-xl border-2 border-red-600 py-3 text-sm font-bold uppercase text-red-600">
                Tout remplacer
              </button>
            </div>
          </>
        )}
        <p className="mt-2 text-xs text-stone-500">
          « Fusionner » ajoute ce qui manque sans rien effacer. « Programmes seuls » met à jour les
          programmes du même nom sans toucher l'historique.
        </p>
      </div>

      <div className="mt-3 rounded-xl border border-stone-200 bg-white p-4">
        <div className="font-disp flex items-center gap-2 text-lg font-bold uppercase">
          <ShieldCheck size={18} className="text-emerald-700" /> Copies automatiques
        </div>
        <p className="mt-1 text-sm text-stone-600">
          Une par jour, plus une avant chaque suppression ou import. Touche une copie pour la charger
          ci-dessus et choisir quoi récupérer.
        </p>
        {snapshots.length === 0 ? (
          <p className="mt-2 text-xs text-stone-500">Aucune copie pour l'instant.</p>
        ) : (
          <ul className="mt-2 max-h-56 divide-y divide-stone-100 overflow-y-auto">
            {snapshots.map((s) => (
              <li key={s.id}>
                <button onClick={() => { setImportText(buildBackup(s.programs, s.logs, s.at)); setImportErr(""); importRef.current?.scrollIntoView({ behavior: "smooth" }); }}
                  className="w-full py-2.5 text-left">
                  <div className="text-sm font-semibold">{fmtDateTime(s.at)}{REASONS[s.reason] && ` · ${REASONS[s.reason]}`}</div>
                  <div className="font-num mt-0.5 text-xs text-stone-500">{countLabel(s.programs, s.logs)}</div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ReportsCard />

      <div className="mt-3 rounded-xl border border-stone-200 bg-white p-4">
        <div className="font-disp text-lg font-bold uppercase">Import intelligent (IA)</div>
        <p className="mt-1 text-sm text-stone-600">
          Facultatif : colle ta clé API Anthropic pour activer l'onglet « Texte libre »
          (quelques centimes par import). Elle reste stockée uniquement sur cet appareil.
        </p>
        <input
          value={key}
          onChange={(e) => { setKey(e.target.value); setKeySaved(false); }}
          placeholder="sk-ant-…"
          type="password"
          autoComplete="off"
          className="font-num mt-2 w-full rounded-xl border border-stone-300 bg-stone-50 p-3 text-sm"
        />
        <button
          onClick={() => { saveSettings({ ...settings, apiKey: key.trim() }); setKeySaved(true); }}
          className="font-disp mt-2 w-full rounded-xl bg-stone-900 py-3 text-base font-bold uppercase text-white">
          {keySaved ? "Clé enregistrée ✓" : "Enregistrer la clé"}
        </button>
      </div>

      <p className="mt-4 pb-2 text-center text-xs text-stone-400">
        Tes données sont stockées uniquement sur cet appareil. Version {__VERSION__}
      </p>
    </div>
  );
}

/* ---------- Séances d'un programme ---------- */
function SessionsScreen({ program, logs, back, onOpenSession, onDeleteSessions, setConfirm }) {
  const [showObj, setShowObj] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState([]);

  const toggle = (i) => setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]));
  const quit = () => { setSelecting(false); setSel([]); };

  const askDelete = () => {
    const n = sel.length;
    setConfirm({
      title: n > 1 ? `Supprimer ${n} séances` : "Supprimer la séance",
      detail: `${n > 1 ? "Ces séances" : "Cette séance"} ${n > 1 ? "seront retirées" : "sera retirée"} du programme « ${program.name} ». L'historique des séances déjà réalisées est conservé.`,
      confirmLabel: "Supprimer", danger: true,
      onConfirm: () => { onDeleteSessions(sel); setConfirm(null); quit(); },
    });
  };

  return (
    <div className="px-4 pt-6" style={{ paddingBottom: selecting ? "5rem" : 0 }}>
      <button onClick={back} className="flex items-center gap-1 text-sm font-semibold text-stone-500">
        <ArrowLeft size={16} /> Programmes
      </button>

      <div className="mt-2 flex items-start justify-between gap-3">
        <h1 className="font-disp text-3xl font-bold uppercase leading-none">{program.name}</h1>
        {program.sessions.length > 0 && (
          <button onClick={() => (selecting ? quit() : setSelecting(true))}
            className="font-disp shrink-0 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold uppercase text-stone-600">
            {selecting ? "Annuler" : "Modifier"}
          </button>
        )}
      </div>

      {program.note && !selecting && (
        <div className="mt-3 rounded-xl border-l-4 border-amber-400 bg-amber-50 p-3 text-sm text-stone-700">
          {program.note}
        </div>
      )}
      {program.objectif && !selecting && (
        <button onClick={() => setShowObj(!showObj)} className="mt-2 flex items-center gap-1 text-xs font-semibold text-stone-500">
          <ChevronDown size={14} className={showObj ? "rotate-180" : ""} /> Objectif du programme
        </button>
      )}
      {showObj && !selecting && <p className="mt-1 text-xs text-stone-500">{program.objectif}</p>}

      {selecting && (
        <p className="mt-3 text-sm text-stone-600">
          Coche les séances à supprimer du programme.
        </p>
      )}

      {program.sessions.length === 0 ? (
        <p className="mt-8 text-center text-sm text-stone-500">
          Ce programme n'a plus aucune séance. Réimporte-le, ou supprime-le depuis la liste des programmes.
        </p>
      ) : (
        <div className="mt-4 space-y-2">
          {program.sessions.map((s, i) => {
            const done = logs.filter(
              (l) => l.programId === program.id && l.sessionName.toLowerCase() === s.name.toLowerCase()
            );
            const last = done[0];
            const checked = sel.includes(i);
            return (
              <button key={i} onClick={() => (selecting ? toggle(i) : onOpenSession(i))}
                className={`flex w-full items-center gap-3 rounded-xl border bg-white p-4 text-left ${checked ? "border-red-400 bg-red-50" : "border-stone-200"}`}>
                {selecting ? (
                  <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${checked ? "border-red-600 bg-red-600 text-white" : "border-stone-300"}`}>
                    {checked && <Check size={15} strokeWidth={3} />}
                  </div>
                ) : (
                  <div className={`font-num flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-sm font-semibold ${done.length ? "bg-emerald-600 text-white" : "bg-stone-100 text-stone-500"}`}>
                    {done.length ? <Check size={18} /> : String(i + 1).padStart(2, "0")}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold leading-tight">{s.name}</div>
                  <div className="font-num mt-0.5 text-xs text-stone-500">
                    {s.exercises.length} exercices
                    {done.length > 0 && ` · faite ${done.length}× · ${fmtDateShort(last.startedAt)}`}
                  </div>
                </div>
                {!selecting && <Play size={18} className="shrink-0 text-blue-700" />}
              </button>
            );
          })}
        </div>
      )}

      {selecting && (
        <ActionBar count={sel.length} onDelete={askDelete}
          onAll={() => setSel(program.sessions.map((_, i) => i))} onNone={() => setSel([])} />
      )}
    </div>
  );
}

/* ---------- Aperçu d'une séance avant de la démarrer ---------- */
function SessionPreview({ program, session, sessionIdx, logs, back, onStart, onEdit }) {
  const done = logs.filter(
    (l) => l.programId === program.id && l.sessionName.toLowerCase() === session.name.toLowerCase()
  );
  const last = done[0];
  const totalSets = session.exercises.reduce((a, e) => a + e.sets, 0);

  return (
    <div className="px-4 pb-24 pt-6">
      <button onClick={back} className="flex items-center gap-1 text-sm font-semibold text-stone-500">
        <ArrowLeft size={16} /> {program.name}
      </button>

      <div className="mt-2 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Eyebrow>Séance {sessionIdx + 1}</Eyebrow>
          <h1 className="font-disp text-2xl font-bold uppercase leading-tight">{session.name}</h1>
          <div className="font-num mt-1 text-sm text-stone-500">
            {session.exercises.length} exercices · {totalSets} séries
          </div>
        </div>
        <button onClick={onEdit}
          className="font-disp mt-1 shrink-0 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold uppercase text-stone-600">
          Modifier
        </button>
      </div>

      {last && (
        <div className="mt-3 rounded-xl border-l-4 border-emerald-500 bg-white p-3">
          <div className="text-sm text-stone-700">
            Déjà réalisée {done.length}× — la dernière le {fmtDate(last.startedAt)} en {fmtDur(last.durationSec)}.
          </div>
          {last.comment && <div className="mt-1 text-xs italic text-stone-500">« {last.comment} »</div>}
        </div>
      )}

      <div className="mt-4 space-y-2">
        {session.exercises.map((ex, i) => {
          const prev = lastTime(logs, ex.name);
          return (
            <div key={i} className="rounded-xl border border-stone-200 bg-white p-4">
              <div className="flex items-start gap-3">
                <div className="font-num flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-xs font-semibold text-stone-500">
                  {String(i + 1).padStart(2, "0")}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold leading-tight">{ex.name}</div>
                  <div className="font-num mt-0.5 text-xs text-stone-500">
                    {ex.reps} × {ex.sets}
                    {ex.load && ex.load !== "—" ? ` · ${ex.load}` : ""}
                    {ex.rest && ex.rest !== "—" ? ` · repos ${ex.rest}` : ""}
                  </div>
                  {ex.notes && <p className="mt-1.5 text-sm text-stone-600">{ex.notes}</p>}
                  <div className="mt-1.5 flex flex-wrap items-center gap-3">
                    <GesteLink name={ex.name} notes={ex.notes} />
                    {ex.video && (
                      <a href={ex.video} target="_blank" rel="noreferrer"
                        className="flex items-center gap-1 text-sm font-semibold text-blue-700">
                        <ExternalLink size={14} /> Voir la démo
                      </a>
                    )}
                    {prev && (
                      <span className="font-num text-xs text-stone-500">
                        Dernière fois ({fmtDateShort(prev.date)}) : {prev.txt}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bouton de démarrage, toujours accessible */}
      <div className="fixed bottom-16 left-1/2 w-full max-w-md -translate-x-1/2 px-3 pb-2">
        <button onClick={onStart}
          className="font-disp flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 py-4 text-lg font-bold uppercase tracking-wide text-white shadow-lg">
          <Play size={20} /> Démarrer la séance
        </button>
      </div>
    </div>
  );
}

/* ---------- Éditeur de séance : nom, exercices, ordre ---------- */
const EMPTY_EX = { name: "", notes: "", reps: "", sets: 3, rest: "", load: "", video: null };

function SessionEditor({ program, session, sessionIdx, back, onSave, setConfirm }) {
  const [name, setName] = useState(session.name);
  const [exs, setExs] = useState(() => structuredClone(session.exercises));
  const [openIdx, setOpenIdx] = useState(null);
  const dirty =
    name !== session.name || JSON.stringify(exs) !== JSON.stringify(session.exercises);

  const setEx = (i, field, value) =>
    setExs((list) => list.map((e, j) => (j === i ? { ...e, [field]: value } : e)));

  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= exs.length) return;
    setExs((list) => {
      const n = [...list];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
    setOpenIdx(j);
  };

  const addEx = () => {
    setExs((list) => [...list, { ...EMPTY_EX, id: list.length + 1 }]);
    setOpenIdx(exs.length);
  };

  const removeEx = (i) =>
    setConfirm({
      title: "Supprimer l'exercice",
      detail: `« ${exs[i].name || "Sans nom"} » sera retiré de cette séance. L'historique déjà enregistré n'est pas modifié.`,
      confirmLabel: "Supprimer", danger: true,
      onConfirm: () => {
        setExs((list) => list.filter((_, j) => j !== i));
        setOpenIdx(null);
        setConfirm(null);
      },
    });

  const quit = () => {
    if (!dirty) return back();
    setConfirm({
      title: "Abandonner les modifications",
      detail: "Les changements apportés à cette séance seront perdus.",
      confirmLabel: "Abandonner", danger: true,
      onConfirm: () => { setConfirm(null); back(); },
    });
  };
  useBackHandler(quit, dirty);

  const save = () => {
    const cleaned = exs
      .filter((e) => e.name.trim())
      .map((e, i) => ({
        ...e,
        id: i + 1,
        name: e.name.trim(),
        sets: Math.max(1, parseInt(e.sets, 10) || 1),
        video: e.video && String(e.video).startsWith("http") ? e.video : null,
      }));
    if (!cleaned.length) {
      setConfirm({
        title: "Séance vide",
        detail: "Ajoute au moins un exercice avec un nom avant d'enregistrer.",
        confirmLabel: "Compris",
        onConfirm: () => setConfirm(null),
      });
      return;
    }
    onSave({ ...session, name: name.trim() || session.name, exercises: cleaned });
  };

  const field = (label, value, onChange, placeholder, type = "text") => (
    <label className="block">
      <span className="text-xs font-semibold text-stone-500">{label}</span>
      <input
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        inputMode={type === "number" ? "numeric" : undefined}
        className="mt-1 w-full rounded-lg border border-stone-300 bg-stone-50 px-3 py-2.5 text-base"
      />
    </label>
  );

  return (
    <div className="px-4 pb-28 pt-6">
      <button onClick={quit} className="flex items-center gap-1 text-sm font-semibold text-stone-500">
        <ArrowLeft size={16} /> Annuler
      </button>
      <h1 className="font-disp mt-2 text-2xl font-bold uppercase leading-tight">Modifier la séance</h1>

      <label className="mt-4 block">
        <span className="text-xs font-semibold text-stone-500">Nom de la séance</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 w-full rounded-xl border border-stone-300 bg-white p-3 text-base font-semibold"
        />
      </label>

      <div className="mt-4 flex items-center justify-between">
        <Eyebrow>Exercices ({exs.length})</Eyebrow>
        <span className="text-xs text-stone-400">Appuie pour déplier</span>
      </div>

      <div className="mt-2 space-y-2">
        {exs.map((ex, i) => (
          <div key={i} className={`overflow-hidden rounded-xl border bg-white ${openIdx === i ? "border-blue-700" : "border-stone-200"}`}>
            <div className="flex items-center gap-2 p-3">
              <button onClick={() => setOpenIdx(openIdx === i ? null : i)}
                className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <span className="font-num w-6 shrink-0 text-center text-xs text-stone-400">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-semibold leading-tight">
                  {ex.name || <span className="italic text-stone-400">Nouvel exercice</span>}
                </span>
                <ChevronDown size={18} className={`shrink-0 text-stone-400 ${openIdx === i ? "rotate-180" : ""}`} />
              </button>
              <div className="flex shrink-0 flex-col">
                <button onClick={() => move(i, -1)} disabled={i === 0}
                  className={`px-1.5 ${i === 0 ? "text-stone-200" : "text-stone-400"}`}>▲</button>
                <button onClick={() => move(i, 1)} disabled={i === exs.length - 1}
                  className={`px-1.5 ${i === exs.length - 1 ? "text-stone-200" : "text-stone-400"}`}>▼</button>
              </div>
            </div>

            {openIdx === i && (
              <div className="space-y-3 border-t border-stone-100 p-3">
                {field("Nom de l'exercice", ex.name, (v) => setEx(i, "name", v), "Ex. Tractions supination")}
                <label className="block">
                  <span className="text-xs font-semibold text-stone-500">Consignes</span>
                  <textarea
                    value={ex.notes ?? ""}
                    onChange={(e) => setEx(i, "notes", e.target.value)}
                    placeholder="Conseils d'exécution, tempo, points d'attention…"
                    className="mt-1 h-20 w-full rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-sm"
                  />
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {field("Répétitions / durée", ex.reps, (v) => setEx(i, "reps", v), "8-10 ou 30 s")}
                  {field("Séries", ex.sets, (v) => setEx(i, "sets", v), "3", "number")}
                  {field("Repos", ex.rest, (v) => setEx(i, "rest", v), "90 s")}
                  {field("Charge", ex.load, (v) => setEx(i, "load", v), "20 kg")}
                </div>
                {field("Lien vidéo (facultatif)", ex.video, (v) => setEx(i, "video", v), "https://…")}
                <button onClick={() => removeEx(i)}
                  className="font-disp flex items-center gap-1.5 rounded-lg px-1 py-1 text-xs font-bold uppercase text-red-600">
                  <Trash2 size={15} /> Supprimer cet exercice
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <button onClick={addEx}
        className="font-disp mt-3 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-blue-700 py-3.5 text-base font-bold uppercase text-blue-700">
        <Plus size={18} strokeWidth={3} /> Ajouter un exercice
      </button>

      <div className="fixed bottom-16 left-1/2 w-full max-w-md -translate-x-1/2 px-3 pb-2">
        <button onClick={save}
          className={`font-disp w-full rounded-xl py-4 text-lg font-bold uppercase tracking-wide text-white shadow-lg ${dirty ? "bg-emerald-600" : "bg-stone-400"}`}>
          Enregistrer les modifications
        </button>
      </div>
    </div>
  );
}

/* ---------- Barre d'action des modes sélection ---------- */
function ActionBar({ count, onDelete, onAll, onNone }) {
  return (
    <div className="fixed bottom-16 left-1/2 z-40 w-full max-w-md -translate-x-1/2 px-3 pb-2">
      <div className="flex items-center gap-2 rounded-xl border border-stone-300 bg-stone-900 px-3 py-2.5 shadow-lg">
        <button onClick={count > 0 ? onNone : onAll}
          className="font-disp rounded-lg bg-white/10 px-3 py-2 text-xs font-bold uppercase text-white">
          {count > 0 ? "Tout décocher" : "Tout cocher"}
        </button>
        <span className="font-num ml-auto text-sm text-stone-300">{count} sélectionnée{count > 1 ? "s" : ""}</span>
        <button onClick={onDelete} disabled={count === 0}
          className={`font-disp flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-bold uppercase text-white ${count ? "bg-red-600" : "bg-white/10 text-stone-500"}`}>
          <Trash2 size={15} /> Supprimer
        </button>
      </div>
    </div>
  );
}

/* ============================================================
   ONGLET SÉANCE
   ============================================================ */
function WorkoutTab({ active, logs, saveActive, finishWorkout, goPrograms, setConfirm }) {
  const [elapsed, setElapsed] = useState(0);
  const [timer, setTimer] = useState(null); // { endsAt, total, finished }
  const [expanded, setExpanded] = useState(null);
  const [finishing, setFinishing] = useState(false);
  const [globalComment, setGlobalComment] = useState("");
  const cancelBeep = useRef(null);

  useWakeLock(!!active); // écran maintenu allumé pendant la séance

  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setElapsed((Date.now() - active.startedAt) / 1000), 1000);
    setElapsed((Date.now() - active.startedAt) / 1000);
    return () => clearInterval(t);
  }, [active?.id]);

  useEffect(() => {
    if (!timer || timer.finished) return;
    const tick = () => {
      if (Date.now() >= timer.endsAt) { setTimer({ ...timer, finished: true }); vibrate(); }
      else setTimer((x) => ({ ...x })); // rafraîchit l'affichage
    };
    const t = setInterval(tick, 250);
    // Au retour dans l'app, on remet l'affichage à l'heure immédiatement
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [timer?.endsAt, timer?.finished]);

  // Le son est programmé dès le lancement du repos : il part à l'heure
  // même si Android a gelé l'application entre-temps.
  const armTimer = (secs) => {
    if (cancelBeep.current) cancelBeep.current();
    ensureAudio();
    cancelBeep.current = scheduleBeep(secs);
    setTimer({ endsAt: Date.now() + secs * 1000, total: secs, finished: false });
  };

  const disarmTimer = () => {
    if (cancelBeep.current) { cancelBeep.current(); cancelBeep.current = null; }
    setTimer(null);
  };

  // Fin de séance ou sortie : on relâche la session audio
  useEffect(() => () => {
    if (cancelBeep.current) cancelBeep.current();
    stopKeepAlive();
  }, []);

  if (!active) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-8 text-center">
        <Clock size={32} className="text-stone-300" />
        <div className="font-disp mt-3 text-2xl font-bold uppercase text-stone-700">Aucune séance en cours</div>
        <p className="mt-1 text-sm text-stone-500">Choisis une séance dans un programme pour démarrer le chrono.</p>
        <button onClick={goPrograms}
          className="font-disp mt-5 rounded-xl bg-blue-700 px-6 py-3 text-lg font-bold uppercase text-white">
          Voir les programmes
        </button>
      </div>
    );
  }

  const update = (fn) => { const next = fn(structuredClone(active)); saveActive(next); };
  const curIdx = active.exercises.findIndex((ex) => ex.setLogs.some((s) => !s.done));
  const openIdx = expanded ?? (curIdx === -1 ? active.exercises.length - 1 : curIdx);

  const toggleSet = (exIdx, setIdx) => {
    ensureAudio();
    const willBeDone = !active.exercises[exIdx].setLogs[setIdx].done;
    update((w) => {
      const sets = w.exercises[exIdx].setLogs;
      const s = sets[setIdx];
      if (willBeDone) {
        // La série reprend la dernière série validée, sauf pour les champs
        // que tu as saisis toi-même (ils l'emportent toujours).
        let prev = null;
        for (let i = setIdx - 1; i >= 0; i--) if (sets[i].done) { prev = sets[i]; break; }
        if (prev) {
          if (!s.tKg && prev.kg) s.kg = prev.kg;
          if (!s.tReps && prev.reps) s.reps = prev.reps;
        }
        s.done = true;
        // Les séries suivantes encore vierges affichent d'emblée ces valeurs
        for (let i = setIdx + 1; i < sets.length; i++) {
          const n = sets[i];
          if (n.done) continue;
          if (!n.tKg) n.kg = s.kg;
          if (!n.tReps) n.reps = s.reps;
        }
      } else {
        s.done = false;
      }
      return w;
    });
    if (willBeDone) {
      const secs = restSeconds(active.exercises[exIdx].rest) || 90;
      armTimer(secs);
    }
  };

  const doneSets = active.exercises.reduce((a, ex) => a + ex.setLogs.filter((s) => s.done).length, 0);
  const totalSets = active.exercises.reduce((a, ex) => a + ex.setLogs.length, 0);

  return (
    <div>
      {/* En-tête collant : chrono + terminer */}
      <div className="sticky top-0 z-30 border-b border-stone-200 bg-stone-100/95 px-4 pb-3 pt-4 backdrop-blur">
        <Eyebrow>{active.programName}</Eyebrow>
        <div className="mt-0.5 flex items-center justify-between gap-3">
          <div className="font-disp min-w-0 flex-1 truncate text-xl font-bold uppercase leading-tight">
            {active.sessionName}
          </div>
          <div className="font-num text-xl font-semibold text-stone-900">{fmtClock(elapsed)}</div>
        </div>
        <div className="mt-2 flex items-center gap-3">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200">
            <div className="h-full bg-emerald-500" style={{ width: `${totalSets ? (doneSets / totalSets) * 100 : 0}%` }} />
          </div>
          <span className="font-num text-xs text-stone-500">{doneSets}/{totalSets}</span>
          <button onClick={() => setFinishing(true)}
            className="font-disp rounded-lg bg-red-600 px-3 py-1.5 text-sm font-bold uppercase text-white">
            Terminer
          </button>
        </div>
      </div>

      {/* Exercices */}
      <div className="space-y-3 px-4 pt-4" style={{ paddingBottom: timer ? "9rem" : "1rem" }}>
        {active.exercises.map((ex, i) => (
          <ExerciseCard
            key={i} ex={ex} idx={i} total={active.exercises.length}
            open={openIdx === i} setOpen={() => setExpanded(openIdx === i ? -1 : i)}
            logs={logs} toggleSet={(si) => toggleSet(i, si)}
            setField={(si, f, v) => update((w) => {
              const s = w.exercises[i].setLogs[si];
              s[f] = v;
              s[f === "kg" ? "tKg" : "tReps"] = true; // saisie manuelle : à respecter
              return w;
            })}
            setComment={(v) => update((w) => { w.exercises[i].comment = v; return w; })}
            addSet={() => update((w) => {
              const s = w.exercises[i].setLogs;
              const last = s[s.length - 1];
              s.push({ kg: last?.kg || "", reps: last?.reps || "", done: false, extra: true });
              return w;
            })}
            removeLastSet={() => update((w) => {
              const s = w.exercises[i].setLogs;
              if (s.length > w.exercises[i].sets) s.pop();
              return w;
            })}
          />
        ))}
        <button
          onClick={() => setConfirm({
            title: "Abandonner la séance",
            detail: "La séance en cours sera effacée sans être enregistrée dans l'historique.",
            confirmLabel: "Abandonner", danger: true,
            onConfirm: () => { saveActive(null); setConfirm(null); },
          })}
          className="w-full py-2 text-center text-sm text-stone-400">
          Abandonner sans enregistrer
        </button>
      </div>

      {/* Barre de repos */}
      {timer && (
        <RestBar timer={timer}
          onAdjust={(d) => {
            const left = Math.max(0, (timer.endsAt - Date.now()) / 1000) + d;
            if (left <= 0) { disarmTimer(); return; }
            if (cancelBeep.current) cancelBeep.current();
            cancelBeep.current = scheduleBeep(left);
            setTimer((t) => t && { ...t, endsAt: Date.now() + left * 1000, total: t.total + d, finished: false });
          }}
          onClose={disarmTimer}
        />
      )}

      {/* Fin de séance */}
      {finishing && (
        <Sheet onClose={() => setFinishing(false)}>
          <div className="font-disp text-2xl font-bold uppercase">Terminer la séance</div>
          <div className="font-num mt-1 text-sm text-stone-500">
            {fmtClock(elapsed)} · {doneSets}/{totalSets} séries validées
          </div>
          <textarea
            value={globalComment}
            onChange={(e) => setGlobalComment(e.target.value)}
            placeholder="Commentaire global (forme du jour, douleurs, réussites…)"
            className="mt-3 h-24 w-full rounded-xl border border-stone-300 p-3 text-sm"
          />
          <button onClick={() => { setFinishing(false); finishWorkout(globalComment); setGlobalComment(""); }}
            className="font-disp mt-4 w-full rounded-xl bg-emerald-600 py-4 text-lg font-bold uppercase text-white">
            Enregistrer la séance
          </button>
        </Sheet>
      )}
    </div>
  );
}

/* ---------- « La dernière fois » pour un exercice ---------- */
function lastTime(logs, exName) {
  for (const log of logs) {
    const ex = log.exercises.find((e) => e.name.toLowerCase() === exName.toLowerCase());
    if (ex && ex.sets.length) {
      const parts = ex.sets.map((s) => `${s.kg || "–"}${s.kg ? " kg" : ""}×${s.reps || "?"}`);
      return { date: log.startedAt, txt: parts.join(" · "), comment: ex.comment };
    }
  }
  return null;
}

function ExerciseCard({ ex, idx, total, open, setOpen, logs, toggleSet, setField, setComment, addSet, removeLastSet }) {
  const [showComment, setShowComment] = useState(!!ex.comment);
  const last = useMemo(() => lastTime(logs, ex.name), [logs, ex.name]);
  const doneCount = ex.setLogs.filter((s) => s.done).length;
  const allDone = doneCount === ex.setLogs.length;
  const nbExtra = Math.max(0, ex.setLogs.length - ex.sets);

  return (
    <div className={`overflow-hidden rounded-xl border bg-white ${allDone ? "border-emerald-300" : "border-stone-200"}`}>
      <button onClick={setOpen} className="flex w-full items-center gap-3 p-4 text-left">
        <div className={`font-num flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-semibold ${allDone ? "bg-emerald-600 text-white" : "bg-stone-100 text-stone-500"}`}>
          {allDone ? <Check size={16} /> : `${idx + 1}/${total}`}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold leading-tight">{ex.name}</div>
          <div className="font-num mt-0.5 text-xs text-stone-500">
            {ex.reps} × {ex.sets}{ex.load && ex.load !== "—" ? ` · ${ex.load}` : ""}{ex.rest && ex.rest !== "—" ? ` · repos ${ex.rest}` : ""}
          </div>
        </div>
        <span className="font-num text-xs text-stone-400">{doneCount}/{ex.setLogs.length}</span>
        <ChevronDown size={18} className={`shrink-0 text-stone-400 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="border-t border-stone-100 px-4 pb-4">
          {ex.notes && <p className="mt-3 text-sm text-stone-600">{ex.notes}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <GesteLink name={ex.name} notes={ex.notes} />
            {ex.video && (
              <a href={ex.video} target="_blank" rel="noreferrer"
                className="flex items-center gap-1 text-sm font-semibold text-blue-700">
                <ExternalLink size={14} /> Voir la démo
              </a>
            )}
            {last && (
              <span className="font-num text-xs text-stone-500">
                Dernière fois ({fmtDateShort(last.date)}) : {last.txt}
              </span>
            )}
          </div>

          {/* Lignes de séries */}
          <div className="mt-3 space-y-2">
            {ex.setLogs.map((s, si) => (
              <div key={si} className="flex items-center gap-2">
                <span className={`font-num w-6 shrink-0 text-center text-xs ${si >= ex.sets ? "font-semibold text-blue-700" : "text-stone-400"}`}>
                  {si + 1}
                </span>
                <input
                  value={s.kg}
                  onChange={(e) => setField(si, "kg", e.target.value)}
                  placeholder={last ? (last.txt.split(" · ")[si]?.split("×")[0] || "kg") : "kg"}
                  inputMode="decimal"
                  className="font-num w-0 flex-1 rounded-lg border border-stone-300 bg-stone-50 px-2 py-2.5 text-center text-base"
                />
                <span className="text-xs text-stone-400">kg</span>
                <input
                  value={s.reps}
                  onChange={(e) => setField(si, "reps", e.target.value)}
                  placeholder="réps / s"
                  inputMode="decimal"
                  className="font-num w-0 flex-1 rounded-lg border border-stone-300 bg-stone-50 px-2 py-2.5 text-center text-base"
                />
                <button onClick={() => toggleSet(si)}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${s.done ? "bg-emerald-600 text-white" : "border-2 border-stone-300 text-stone-400"}`}>
                  <Check size={20} strokeWidth={3} />
                </button>
              </div>
            ))}
          </div>

          {/* Séries supplémentaires (au-delà du programme) */}
          <div className="mt-2 flex items-center gap-2">
            <button onClick={addSet}
              className="font-disp flex items-center gap-1.5 rounded-lg border-2 border-blue-700 px-3 py-2 text-xs font-bold uppercase text-blue-700">
              <Plus size={15} strokeWidth={3} /> Ajouter une série
            </button>
            {nbExtra > 0 && (
              <button onClick={removeLastSet}
                className="font-disp flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold uppercase text-stone-400">
                <Minus size={15} strokeWidth={3} /> Retirer
              </button>
            )}
            {nbExtra > 0 && (
              <span className="font-num ml-auto text-xs text-blue-700">+{nbExtra} hors programme</span>
            )}
          </div>

          {/* Commentaire d'exercice */}
          {showComment ? (
            <input
              value={ex.comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Commentaire sur cet exercice…"
              className="mt-3 w-full rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-sm"
            />
          ) : (
            <button onClick={() => setShowComment(true)}
              className="mt-3 flex items-center gap-1 text-xs font-semibold text-stone-400">
              <MessageSquare size={14} /> Ajouter un commentaire
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Barre de minuteur de repos ---------- */
function RestBar({ timer, onAdjust, onClose }) {
  const left = Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000));
  const pct = timer.total ? Math.max(0, Math.min(100, (left / timer.total) * 100)) : 0;
  return (
    <div className="fixed bottom-16 left-1/2 z-40 w-full max-w-md -translate-x-1/2 px-3 pb-2">
      <div className={`overflow-hidden rounded-xl border shadow-lg ${timer.finished ? "border-amber-500 bg-amber-400 pulse-amber" : "border-stone-300 bg-stone-900"}`}>
        <div className="flex items-center gap-2 px-4 py-3">
          <Clock size={18} className={timer.finished ? "text-stone-900" : "text-amber-400"} />
          <div className={`font-disp text-sm font-bold uppercase ${timer.finished ? "text-stone-900" : "text-stone-300"}`}>
            {timer.finished ? "Repos terminé — go !" : "Repos"}
          </div>
          <div className={`font-num ml-auto text-2xl font-semibold ${timer.finished ? "text-stone-900" : "text-white"}`}>
            {fmtClock(left)}
          </div>
          {!timer.finished && (
            <>
              <button onClick={() => onAdjust(-15)} className="rounded-lg bg-white/10 p-2 text-white"><Minus size={16} /></button>
              <button onClick={() => onAdjust(15)} className="rounded-lg bg-white/10 p-2 text-white"><Plus size={16} /></button>
            </>
          )}
          <button onClick={onClose} className={`rounded-lg p-2 ${timer.finished ? "text-stone-900" : "bg-white/10 text-white"}`}>
            {timer.finished ? <X size={16} /> : <SkipForward size={16} />}
          </button>
        </div>
        {!timer.finished && <div className="h-1 bg-amber-400" style={{ width: `${pct}%` }} />}
      </div>
    </div>
  );
}

/* ============================================================
   ONGLET HISTORIQUE : séances passées + progression
   ============================================================ */
function HistoryTab({ logs, saveLogs, histView, setHistView, setConfirm }) {
  const [mode, setMode] = useState("logs"); // logs | progress
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState([]);

  const toggle = (id) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const quit = () => { setSelecting(false); setSel([]); };

  const askDelete = () => {
    const n = sel.length;
    setConfirm({
      title: n > 1 ? `Supprimer ${n} séances` : "Supprimer la séance",
      detail: `${n > 1 ? "Ces séances disparaîtront" : "Cette séance disparaîtra"} de l'historique. Une copie reste récupérable un temps dans les réglages.`,
      confirmLabel: "Supprimer", danger: true,
      onConfirm: () => { saveLogs(logs.filter((l) => !sel.includes(l.id))); setConfirm(null); quit(); },
    });
  };

  if (histView.name === "detail") {
    const log = logs.find((l) => l.id === histView.logId);
    if (log)
      return <LogDetail log={log} back={() => setHistView({ name: "list" })}
        onDelete={() => setConfirm({
          title: "Supprimer cette séance",
          detail: "Elle disparaîtra de l'historique. Une copie reste récupérable un temps dans les réglages.",
          confirmLabel: "Supprimer", danger: true,
          onConfirm: () => { saveLogs(logs.filter((l) => l.id !== log.id)); setConfirm(null); setHistView({ name: "list" }); },
        })} />;
  }

  return (
    <div className="px-4 pt-6" style={{ paddingBottom: selecting ? "5rem" : 0 }}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <Eyebrow>Carnet d'entraînement</Eyebrow>
          <h1 className="font-disp mt-1 text-4xl font-bold uppercase leading-none">Historique</h1>
        </div>
        {mode === "logs" && logs.length > 0 && (
          <button onClick={() => (selecting ? quit() : setSelecting(true))}
            className="font-disp mt-1 shrink-0 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold uppercase text-stone-600">
            {selecting ? "Annuler" : "Modifier"}
          </button>
        )}
      </div>

      <div className="mt-4 flex rounded-xl border border-stone-200 bg-white p-1">
        {[["logs", "Séances", History], ["progress", "Progression", TrendingUp]].map(([id, label, Icon]) => (
          <button key={id} onClick={() => { setMode(id); quit(); }}
            className={`font-disp flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold uppercase ${mode === id ? "bg-stone-900 text-white" : "text-stone-500"}`}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {selecting && (
        <p className="mt-3 text-sm text-stone-600">Coche les séances à effacer de l'historique.</p>
      )}

      {mode === "logs" ? (
        logs.length === 0 ? (
          <p className="mt-8 text-center text-sm text-stone-500">
            Aucune séance enregistrée pour l'instant. Lance ta première séance depuis un programme !
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {logs.map((l) => {
              const checked = sel.includes(l.id);
              return (
                <button key={l.id}
                  onClick={() => (selecting ? toggle(l.id) : setHistView({ name: "detail", logId: l.id }))}
                  className={`flex w-full items-center gap-3 rounded-xl border bg-white p-4 text-left ${checked ? "border-red-400 bg-red-50" : "border-stone-200"}`}>
                  {selecting && (
                    <div className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${checked ? "border-red-600 bg-red-600 text-white" : "border-stone-300"}`}>
                      {checked && <Check size={15} strokeWidth={3} />}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="truncate font-semibold leading-tight">{l.sessionName}</div>
                      <div className="font-num shrink-0 text-sm text-stone-500">{fmtDur(l.durationSec)}</div>
                    </div>
                    <div className="font-num mt-1 text-xs text-stone-500">
                      {fmtDate(l.startedAt)} · {l.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0)} séries
                    </div>
                    {l.comment && <div className="mt-1 truncate text-xs italic text-stone-500">« {l.comment} »</div>}
                  </div>
                </button>
              );
            })}
          </div>
        )
      ) : (
        <ProgressView logs={logs} />
      )}

      {selecting && (
        <ActionBar count={sel.length} onDelete={askDelete}
          onAll={() => setSel(logs.map((l) => l.id))} onNone={() => setSel([])} />
      )}
    </div>
  );
}

function LogDetail({ log, back, onDelete }) {
  return (
    <div className="px-4 pt-6">
      <div className="flex items-center justify-between">
        <button onClick={back} className="flex items-center gap-1 text-sm font-semibold text-stone-500">
          <ArrowLeft size={16} /> Historique
        </button>
        <button onClick={onDelete} className="p-2 text-stone-300"><Trash2 size={18} /></button>
      </div>
      <Eyebrow className="mt-2">{log.programName}</Eyebrow>
      <h1 className="font-disp text-2xl font-bold uppercase leading-tight">{log.sessionName}</h1>
      <div className="font-num mt-1 text-sm text-stone-500">
        {fmtDate(log.startedAt)} · {fmtDur(log.durationSec)}
      </div>
      {log.comment && (
        <div className="mt-3 rounded-xl border-l-4 border-stone-300 bg-white p-3 text-sm italic text-stone-600">
          « {log.comment} »
        </div>
      )}
      <div className="mt-4 space-y-3">
        {log.exercises.map((ex, i) => (
          <div key={i} className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="font-semibold leading-tight">{ex.name}</div>
            {ex.sets.length > 0 ? (
              <div className="font-num mt-2 flex flex-wrap gap-2">
                {ex.sets.map((s, si) => (
                  <span key={si}
                    className={`rounded-lg px-2.5 py-1 text-sm ${s.done ? "bg-emerald-50 text-emerald-800" : "bg-stone-100 text-stone-500"}`}>
                    {s.kg ? `${s.kg} kg × ` : ""}{s.reps || "—"}
                  </span>
                ))}
              </div>
            ) : (
              <div className="mt-1 text-xs text-stone-400">Non réalisé</div>
            )}
            {ex.comment && <div className="mt-2 text-xs italic text-stone-500">« {ex.comment} »</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Progression par exercice ---------- */
function ProgressView({ logs }) {
  const exNames = useMemo(() => {
    const set = new Map();
    for (const l of logs) for (const e of l.exercises)
      if (e.sets.length) set.set(e.name.toLowerCase(), e.name);
    return [...set.values()].sort((a, b) => a.localeCompare(b, "fr"));
  }, [logs]);
  const [sel, setSel] = useState("");
  const name = sel || exNames[0] || "";

  const data = useMemo(() => {
    const rows = [];
    for (const l of [...logs].sort((a, b) => a.startedAt - b.startedAt)) {
      const e = l.exercises.find((x) => x.name.toLowerCase() === name.toLowerCase());
      if (!e) continue;
      const kgs = e.sets.map((s) => numFR(s.kg)).filter((v) => v !== null);
      const reps = e.sets.map((s) => numFR(s.reps)).filter((v) => v !== null);
      rows.push({
        date: fmtDateShort(l.startedAt),
        kg: kgs.length ? Math.max(...kgs) : null,
        reps: reps.length ? Math.max(...reps) : null,
        comment: e.comment, full: l,
      });
    }
    return rows;
  }, [logs, name]);

  const useKg = data.some((d) => d.kg !== null);
  const metric = useKg ? "kg" : "reps";

  if (exNames.length === 0)
    return <p className="mt-8 text-center text-sm text-stone-500">La progression apparaîtra après tes premières séances enregistrées.</p>;

  return (
    <div className="mt-4">
      <select value={name} onChange={(e) => setSel(e.target.value)}
        className="w-full rounded-xl border border-stone-300 bg-white p-3 text-base">
        {exNames.map((n) => <option key={n} value={n}>{n}</option>)}
      </select>

      {data.filter((d) => d[metric] !== null).length >= 2 ? (
        <div className="mt-3 rounded-xl border border-stone-200 bg-white p-3">
          <Eyebrow className="mb-1">{useKg ? "Charge max (kg)" : "Réps / durée max"}</Eyebrow>
          <div style={{ width: "100%", height: 190 }}>
            <ResponsiveContainer>
              <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fontFamily: "IBM Plex Mono" }} />
                <YAxis tick={{ fontSize: 11, fontFamily: "IBM Plex Mono" }} domain={["auto", "auto"]} />
                <Tooltip />
                <Line type="monotone" dataKey={metric} stroke="#1D4ED8" strokeWidth={2.5}
                  dot={{ r: 4, fill: "#1D4ED8" }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-center text-xs text-stone-400">
          Encore peu de données — le graphique apparaîtra dès deux séances avec cet exercice.
        </p>
      )}

      <div className="mt-3 space-y-2">
        {[...data].reverse().map((d, i) => (
          <div key={i} className="rounded-xl border border-stone-200 bg-white px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="font-num text-sm text-stone-500">{d.date}</span>
              <span className="font-num font-semibold">
                {d.kg !== null ? `${d.kg} kg` : ""}{d.kg !== null && d.reps !== null ? " · " : ""}{d.reps !== null ? `${d.reps} réps/s` : ""}
              </span>
            </div>
            {d.comment && <div className="mt-1 text-xs italic text-stone-500">« {d.comment} »</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
