/* Lecture et écriture du carnet sur l'appareil (localStorage).
   Les clés et le format sont ceux des versions précédentes : ne pas les changer,
   sinon les carnets existants ne seraient plus retrouvés. */

export const K = {
  programs: "wtrack-programs",
  logs: "wtrack-logs",
  active: "wtrack-active",
  settings: "wtrack-settings",
  reports: "wtrack-signalements",
};

const memoire = new Map();
const store = () =>
  __APERCU__
    ? {
        getItem: (k) => memoire.get(k) ?? null,
        setItem: (k, v) => memoire.set(k, v),
      }
    : localStorage;

/* { value, damaged } : `damaged` distingue une donnée illisible d'une donnée absente.
   Le contenu illisible est mis de côté avant que l'app n'écrive par-dessus. */
export function readKey(key) {
  let raw;
  try { raw = store().getItem(key); } catch { return { value: null, damaged: true }; }
  if (!raw) return { value: null, damaged: false };
  try { return { value: JSON.parse(raw), damaged: false }; }
  catch {
    try { store().setItem(`${key}-illisible`, raw); } catch { /* plus de place */ }
    return { value: null, damaged: true };
  }
}

/* Renvoie false si l'appareil a refusé l'écriture (mémoire pleine, stockage bloqué). */
export function writeKey(key, val) {
  try { store().setItem(key, JSON.stringify(val)); return true; }
  catch { return false; }
}
