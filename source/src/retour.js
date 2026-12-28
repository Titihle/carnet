/* Bouton « Retour » du téléphone, et place dans la page.
   Android ferme l'app quand l'historique de navigation est vide. Tant qu'on n'est
   pas sur l'écran principal, on y garde donc des étapes, que Retour consomme.

   Chrome saute les étapes ajoutées sans que l'écran ait été touché depuis le
   dernier Retour : en remettre une juste après un Retour fait sortir de l'app au
   suivant. On en garde donc une réserve, complétée seulement après un toucher.
   https://chromium.googlesource.com/chromium/src/+/main/docs/history_manipulation_intervention.md */
import { useEffect, useLayoutEffect, useRef } from "react";

const RESERVE = 8;

// Ce que Retour doit fermer avant de changer d'écran (fenêtre, éditeur modifié)
const handlers = [];

export function useBackHandler(handler, enabled = true) {
  const latest = useRef(handler);
  useEffect(() => { latest.current = handler; });
  useEffect(() => {
    if (!enabled) return;
    const h = () => latest.current();
    handlers.push(h);
    return () => { handlers.splice(handlers.indexOf(h), 1); };
  }, [enabled]);
}

const stepsNow = () => Number(history.state?.carnet) || 0;

export function useBackButton(away, goHome) {
  const leaving = useRef(false);
  const latest = useRef();
  latest.current = { away, goHome };

  const sync = (touched) => {
    if (leaving.current) return; // un retour est en cours : `popstate` relancera sync
    const steps = stepsNow();
    if (!latest.current.away) {
      if (!steps) return;
      leaving.current = true; // revenu à l'accueil : on retire toutes les étapes
      history.go(-steps);
    } else if (touched || !steps) {
      for (let n = steps + 1; n <= RESERVE; n++) history.pushState({ carnet: n }, "");
    }
  };

  useEffect(() => sync(true), [away]);
  useEffect(() => {
    // Sinon Chrome remonte en haut de la page à chaque Retour
    history.scrollRestoration = "manual";
    const onPop = () => {
      const byApp = leaving.current;
      leaving.current = false;
      if (!byApp) (handlers.at(-1) ?? latest.current.goHome)();
      setTimeout(sync, 50); // après le rendu
    };
    const onTouch = () => setTimeout(() => sync(true), 50);
    window.addEventListener("popstate", onPop);
    window.addEventListener("click", onTouch, true);
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("click", onTouch, true);
    };
  }, []);
}

/* Un écran ouvert depuis un autre commence en haut ; l'écran retrouvé en revenant
   en arrière ou par les onglets reprend là où on l'avait laissé. */
export function useScrollMemory(screen, tab, depth) {
  const places = useRef(new Map());
  const last = useRef({ screen, tab, depth });
  useEffect(() => {
    const onScroll = () => places.current.set(last.current.screen, window.scrollY);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useLayoutEffect(() => {
    const from = last.current;
    if (from.screen === screen) return;
    last.current = { screen, tab, depth };
    const deeper = from.tab === tab && depth > from.depth;
    window.scrollTo(0, deeper ? 0 : places.current.get(screen) ?? 0);
  }, [screen, tab, depth]);
}

/* La page ne défile pas derrière une fenêtre ouverte */
export function useScrollLock() {
  useLayoutEffect(() => {
    const { style } = document.documentElement;
    const before = style.overflow;
    style.overflow = "hidden";
    return () => { style.overflow = before; };
  }, []);
}
