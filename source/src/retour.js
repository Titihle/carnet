/* Bouton « Retour » du téléphone.
   Android ferme l'app quand l'historique de navigation est vide. Tant qu'on n'est
   pas sur l'écran principal, on y garde donc une étape, que Retour consomme. */
import { useEffect, useRef } from "react";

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

export function useBackButton(away, goHome) {
  const state = useRef(null);
  state.current ??= { step: !!history.state?.carnet, leaving: false };
  const latest = useRef();
  latest.current = { away, goHome };

  const sync = () => {
    const s = state.current;
    if (s.leaving) return; // un retour est en cours : `popstate` relancera sync
    if (latest.current.away && !s.step) {
      history.pushState({ carnet: true }, "");
      s.step = true;
    } else if (!latest.current.away && s.step) {
      s.leaving = true; // revenu à l'accueil par l'interface : on retire l'étape
      history.back();
    }
  };

  useEffect(sync, [away]);
  useEffect(() => {
    const onPop = () => {
      const s = state.current;
      const byApp = s.leaving;
      s.step = s.leaving = false;
      if (!byApp) (handlers.at(-1) ?? latest.current.goHome)();
      // Après le rendu : si on n'est toujours pas à l'accueil, on remet une étape
      setTimeout(sync, 50);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
}
