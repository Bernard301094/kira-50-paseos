// Lo propio del celular: pantalla completa, giro, vibración, pantalla
// encendida y preferencias de los controles.

export interface Controls {
  /** flechas: dos botones fijos; palanca: aparece donde pones el pulgar. */
  move: "flechas" | "palanca";
  size: 0 | 1 | 2;
  buzz: boolean;
  /** Gira y bloquea la pantalla en horizontal al jugar. */
  wide: boolean;
  /** Consumo: 0 ahorro, 1 normal, 2 máximo. */
  gfx: 0 | 1 | 2;
}
/** Cuadros por segundo y nitidez máxima de cada nivel de consumo. */
export const GFX = [{ fps: 40, sharp: 1.25, light: false }, { fps: 60, sharp: 1.6, light: true }, { fps: 120, sharp: 2, light: true }] as const;
const KEY = "kira-controles";
const DEFAULT: Controls = { move: "flechas", size: 1, buzz: true, wide: true, gfx: 1 };

export function loadControls(): Controls {
  try { return { ...DEFAULT, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Controls>) }; } catch { return DEFAULT; }
}
export function saveControls(c: Controls) { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* sin almacenamiento */ } }

export const isTouch = () => window.matchMedia("(pointer: coarse)").matches;

type Lockable = ScreenOrientation & { lock?: (o: string) => Promise<void> };

/** Hay que llamarla dentro de un toque: el navegador no lo permite de otra forma. */
export async function goFull(wide: boolean) {
  if (!isTouch()) return;
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: "hide" }); } catch { /* no disponible */ }
  const o = screen.orientation as Lockable | undefined;
  try { if (wide) await o?.lock?.("landscape"); else o?.unlock(); } catch { /* no disponible */ }
}

export function buzz(on: boolean, pattern: number | number[]) {
  if (on) try { navigator.vibrate?.(pattern); } catch { /* no disponible */ }
}

/** Evita que la pantalla se apague mientras se juega. Devuelve cómo soltarla. */
export function keepAwake(): () => void {
  let lock: WakeLockSentinel | null = null;
  let off = false;
  const ask = async () => {
    try {
      if (off || document.hidden) return;
      const got = await navigator.wakeLock?.request("screen");
      if (off) void got?.release(); else lock = got ?? null;
    } catch { /* batería baja o no disponible */ }
  };
  void ask();
  document.addEventListener("visibilitychange", ask);
  return () => { off = true; document.removeEventListener("visibilitychange", ask); void lock?.release(); };
}
