// Controles táctiles. Toda la pantalla escucha: la mitad izquierda mueve y la
// derecha salta, así que no hace falta acertar en el dibujo del botón.
import { memo, type PointerEvent, useEffect, useRef, useState } from "react";
import { tr } from "./i18n";
import type { Controls } from "./phone";

const SCALE = [0.85, 1, 1.22];
const PAD = 84; // lado de cada flecha
const GAP = 14;

interface Props {
  controls: Controls;
  /** En vuelo, cohete y carrera cualquier toque es el botón de acción. */
  auto: boolean;
  action: string;
  active: boolean;
  onMove: (dir: -1 | 0 | 1) => void;
  onJump: (on: boolean) => void;
}

export const TouchPad = memo(function TouchPad({ controls, auto, action, active, onMove, onJump }: Props) {
  const box = useRef<HTMLDivElement | null>(null);
  const arrows = useRef<HTMLDivElement | null>(null);
  const mover = useRef<{ id: number; x0: number } | null>(null);
  const jumpers = useRef(new Set<number>());
  const [dir, setDir] = useState<-1 | 0 | 1>(0);
  const [pressed, setPressed] = useState(false);
  const [stick, setStick] = useState<{ x: number; y: number; k: number } | null>(null);
  const [seen, setSeen] = useState(() => window.matchMedia("(pointer: coarse)").matches);
  const k = SCALE[controls.size]!;
  const lever = controls.move === "palanca";

  const go = (d: -1 | 0 | 1) => { setDir(d); onMove(d); };
  const release = () => { mover.current = null; jumpers.current.clear(); setStick(null); setPressed(false); go(0); onJump(false); };

  // al pausar se sueltan todos los dedos
  useEffect(() => { if (!active) release(); }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
  // al entrar en un tramo automático se olvida el movimiento
  useEffect(() => { if (auto) { mover.current = null; setStick(null); go(0); } }, [auto]); // eslint-disable-line react-hooks/exhaustive-deps
  // con teclado los botones estorban
  useEffect(() => {
    const hide = (e: KeyboardEvent) => { if (/^(Arrow|[ adw]$)/i.test(e.key)) setSeen(false); };
    window.addEventListener("keydown", hide);
    return () => window.removeEventListener("keydown", hide);
  }, []);

  const steer = (x: number, y: number) => {
    const m = mover.current!;
    if (lever) {
      const reach = 28 * k;
      const d = x - m.x0;
      // la base sigue al pulgar: cambiar de sentido cuesta siempre lo mismo
      if (Math.abs(d) > reach) m.x0 = x - Math.sign(d) * reach;
      const off = x - m.x0;
      setStick((s) => (s ? { ...s, x: m.x0, k: off } : { x: m.x0, y, k: off }));
      go(Math.abs(off) < 11 ? 0 : off < 0 ? -1 : 1);
      return;
    }
    const r = arrows.current!.getBoundingClientRect();
    go(x < r.left + r.width / 2 ? -1 : 1);
  };
  const down = (e: PointerEvent) => {
    if (!active || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.preventDefault();
    if (e.pointerType !== "mouse") setSeen(true);
    try { box.current!.setPointerCapture(e.pointerId); } catch { /* el dedo ya se levantó */ }
    const r = box.current!.getBoundingClientRect();
    if (!auto && e.clientX < r.left + r.width * 0.5) {
      if (mover.current) return;
      mover.current = { id: e.pointerId, x0: e.clientX };
      if (lever) setStick({ x: e.clientX, y: e.clientY, k: 0 });
      steer(e.clientX, e.clientY);
      return;
    }
    jumpers.current.add(e.pointerId);
    onJump(false); // un segundo dedo también cuenta como salto nuevo
    onJump(true);
    setPressed(true);
  };
  const move = (e: PointerEvent) => {
    if (mover.current?.id !== e.pointerId) return;
    const last = e.nativeEvent.getCoalescedEvents?.().at(-1) ?? e;
    steer(last.clientX, last.clientY);
  };
  const up = (e: PointerEvent) => {
    if (mover.current?.id === e.pointerId) { mover.current = null; setStick(null); go(0); }
    if (jumpers.current.delete(e.pointerId) && jumpers.current.size === 0) { onJump(false); setPressed(false); }
  };

  const face = (on: boolean) => `flex items-center justify-center border-[3px] text-[var(--tinta)] ${on ? "scale-95 border-[var(--tinta)] bg-white/90" : "border-[var(--tinta)]/60 bg-white/45"}`;
  const side = PAD * k;
  const jumpSize = 108 * k;
  return (
    <div ref={box} role="group" aria-label={tr("Controles táctiles")} className="absolute inset-0" style={{ touchAction: "none" }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onContextMenu={(e) => e.preventDefault()}>
      {seen && active && (
        <div className="mandos pointer-events-none absolute inset-0 flex items-end justify-between">
          <div ref={arrows} data-mando="flechas" className={auto || lever ? "invisible flex" : "flex"} style={{ gap: GAP * k }}>
            {([-1, 1] as const).map((d) => (
              <div key={d} className={`${face(dir === d)} ${d < 0 ? "rounded-l-[40%] rounded-r-2xl" : "rounded-l-2xl rounded-r-[40%]"}`} style={{ width: side, height: side }}><Chevron right={d > 0} size={side * 0.5} /></div>
            ))}
          </div>
          <div data-mando="salto" className={`${face(pressed)} rounded-full ${pressed ? "!bg-[#ffe08a]" : "!bg-[var(--sol)]/75"} font-black`} style={{ width: jumpSize, height: jumpSize, fontSize: 20 * k }}>{action}</div>
        </div>
      )}
      {lever && !auto && active && seen && !stick && (
        <p className="pointer-events-none absolute bottom-6 left-0 w-1/2 text-center text-base font-extrabold text-white/90 [text-shadow:0_1px_4px_var(--tinta)]">{tr("Apoya el pulgar y desliza")}</p>
      )}
      {stick && (
        <div className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[var(--tinta)]/60 bg-white/35" style={{ left: stick.x, top: stick.y, width: 132 * k, height: 76 * k }}>
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[var(--tinta)] bg-white/90" style={{ width: 60 * k, height: 60 * k, marginLeft: Math.max(-34, Math.min(34, stick.k * 1.2)) }} />
        </div>
      )}
    </div>
  );
});

function Chevron({ right, size }: { right: boolean; size: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden style={right ? { transform: "scaleX(-1)" } : undefined}><path d="M15 4.5L6.5 12l8.5 7.5" fill="none" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
