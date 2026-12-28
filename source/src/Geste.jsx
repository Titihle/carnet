import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { duration, frame } from "./gestes.js";
import { createScene } from "./scene.js";

export default function Geste({ geste }) {
  const canvas = useRef(null), scene = useRef(null), clock = useRef(0);
  const [step, setStep] = useState(0);
  const [arrows, setArrows] = useState(true);
  const [failed, setFailed] = useState(false);
  // Lecture automatique, sauf si le téléphone demande de réduire les animations
  const [playing, setPlaying] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    try { scene.current = createScene(canvas.current, geste); }
    catch { setFailed(true); return; }
    return () => { scene.current.dispose(); scene.current = null; };
  }, [geste]);

  // Dessine en continu, même en pause : la vue peut tourner sous le doigt
  useEffect(() => {
    let last = performance.now(), id;
    const tick = (now) => {
      if (playing) clock.current = (clock.current + now - last) % duration(geste);
      last = now;
      scene.current?.draw(clock.current, arrows);
      setStep(frame(geste, clock.current).step);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, arrows, geste]);

  // Affiche une étape, position atteinte
  const show = (i) => {
    setPlaying(false);
    clock.current = geste.steps.slice(0, i).reduce((n, s) => n + s.move + s.hold, 0) + geste.steps[i].move;
  };

  return (
    <div>
      <div className="font-disp text-2xl font-bold uppercase text-stone-900">{geste.title}</div>
      {failed ? (
        <p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          Cet appareil n'affiche pas la 3D. Les étapes restent lisibles ci-dessous.
        </p>
      ) : (
        <>
          <div className="relative mt-2">
            <canvas ref={canvas} className="block h-64 w-full touch-none rounded-xl bg-stone-100"
              role="img" aria-label={`${geste.title}, animation en 3D`} />
            <button onClick={() => scene.current?.resetView()} aria-label="Revenir à la vue de départ"
              className="absolute right-1 top-1 p-3 text-stone-500">
              <RotateCcw size={18} />
            </button>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <button onClick={() => setPlaying((p) => !p)}
              className="font-disp flex flex-1 items-center justify-center gap-2 rounded-xl bg-stone-900 py-2.5 text-sm font-bold uppercase text-white">
              {playing ? <Pause size={16} /> : <Play size={16} />} {playing ? "Pause" : "Lecture"}
            </button>
            <label className="flex flex-1 items-center justify-center gap-2 py-2.5 text-sm text-stone-700">
              <input type="checkbox" checked={arrows} onChange={(e) => setArrows(e.target.checked)} className="h-5 w-5 accent-blue-700" />
              Flèches
            </label>
          </div>
          <p className="mt-1 text-xs text-stone-500">Fais tourner la vue avec un doigt, zoome avec deux.</p>
        </>
      )}
      <ol className="mt-2 space-y-1">
        {geste.steps.map((s, i) => (
          <li key={i}>
            <button onClick={() => show(i)} aria-current={i === step ? "step" : undefined}
              className={`flex w-full gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${i === step ? "bg-blue-50 text-blue-800" : "text-stone-600"}`}>
              <span className="font-num">{i + 1}</span>{s.text}
            </button>
          </li>
        ))}
      </ol>
      <p className="mt-2 border-t border-stone-100 pt-2 text-sm font-semibold text-stone-800">{geste.tip}</p>
      <p className="mt-1 text-xs text-stone-500">
        {geste.source ? (
          <>Comparé à : <a href={geste.source[1]} target="_blank" rel="noreferrer" className="font-semibold text-blue-700 underline">{geste.source[0]}</a></>
        ) : "Pas encore de source trouvée pour ce geste."}
      </p>
    </div>
  );
}
