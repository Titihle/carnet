/* Copies automatiques du carnet, gardées sur l'appareil (IndexedDB) :
   une par jour, plus une avant chaque suppression ou import.
   Elles protègent des fausses manœuvres, pas de l'effacement des données du
   site, qui les supprime aussi : c'est le rôle du fichier de fin de séance. */

const DB = "carnet-sauvegardes", STORE = "instantanes";
const MAX_DAILY = 14, MAX_OTHER = 10;

const promisify = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

let dbPromise = null;
function openDb() {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((e) => { dbPromise = null; throw e; });
  return dbPromise;
}

async function readAll() {
  const db = await openDb();
  return promisify(db.transaction(STORE).objectStore(STORE).getAll());
}

const dayOf = (ts) => new Date(ts).toDateString();

/* Identifiants à supprimer. La copie la plus riche en séances est toujours gardée. */
export function idsToPrune(all) {
  if (!all.length) return [];
  const recent = [...all].sort((a, b) => b.at - a.at || b.id - a.id);
  const richest = recent.reduce((best, s) => (s.logs.length > best.logs.length ? s : best));
  const keep = new Set([
    richest.id,
    ...recent.filter((s) => s.reason === "jour").slice(0, MAX_DAILY).map((s) => s.id),
    ...recent.filter((s) => s.reason !== "jour").slice(0, MAX_OTHER).map((s) => s.id),
  ]);
  return all.filter((s) => !keep.has(s.id)).map((s) => s.id);
}

async function add({ programs, logs }, reason, at) {
  if (!programs.length && !logs.length) return;
  const all = await readAll();
  const last = all[all.length - 1];
  const content = JSON.stringify([programs, logs]);
  if (last && JSON.stringify([last.programs, last.logs]) === content) return;

  // La copie du jour est rafraîchie, sauf si elle contient plus de séances que maintenant.
  const today = reason === "jour"
    && all.findLast((s) => s.reason === "jour" && dayOf(s.at) === dayOf(at));
  const replaced = today && today.logs.length <= logs.length ? today : null;

  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  const done = new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
  const os = tx.objectStore(STORE);
  if (replaced) os.delete(replaced.id);
  const snap = { at, reason, programs, logs };
  const id = await promisify(os.add(snap));
  const rest = all.filter((s) => s !== replaced);
  idsToPrune([...rest, { ...snap, id }]).forEach((old) => os.delete(old));
  await done;
}

/* Les écritures passent l'une après l'autre pour ne pas créer de doublons.
   Renvoie true si le carnet est bien protégé. */
let queue = Promise.resolve();
export function takeSnapshot(data, reason, at = Date.now()) {
  const run = queue.then(() => add(data, reason, at)).then(() => true, () => false);
  queue = run;
  return run;
}

/* Du plus récent au plus ancien ; liste vide si IndexedDB est indisponible. */
export async function listSnapshots() {
  await queue;
  try { return (await readAll()).sort((a, b) => b.at - a.at || b.id - a.id); }
  catch { return []; }
}
