// Progreso guardado en este navegador (localStorage).
import { type Hero, PLAY_NINA_LEVEL, RESCUE_LEVEL } from "./engine";
import type { Lang } from "./i18n";
import { TOTAL_LEVELS } from "./themes";

export interface Mark { stars: number; timeMs: number | null; golden: boolean }
export type Progress = Record<number, Mark>;

const KEY = "kira-100-paseos-v3";
const V2_KEY = "kira-100-paseos-v2";
const OLD_KEY = "kira-50-paseos-progress-v1";
const MUTE = "kira-50-paseos-muted";

const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

export function loadProgress(): Progress {
  try {
    const now = read(KEY);
    if (now) return JSON.parse(now) as Progress;
    // En la v2, salir de la madriguera daba el nivel por terminado: los tiempos
    // de los niveles con hueso de oro pueden ser falsos y se descartan.
    const v2 = read(V2_KEY);
    if (v2) {
      const marks = JSON.parse(v2) as Progress;
      for (const m of Object.values(marks)) if (m.golden) m.timeMs = null;
      return marks;
    }
    // Viene de la versión de 50 niveles: conserva estrellas y niveles abiertos.
    // Los tiempos no, porque los recorridos ahora son más largos.
    const old = JSON.parse(read(OLD_KEY) ?? "{}") as Record<string, { stars?: number }>;
    const out: Progress = {};
    for (const [k, v] of Object.entries(old)) out[Number(k)] = { stars: v.stars ?? 1, timeMs: null, golden: false };
    return out;
  } catch { return {}; }
}
export function saveMark(p: Progress, level: number, m: Mark): Progress {
  const a = p[level];
  const out = {
    ...p,
    [level]: {
      stars: Math.max(a?.stars ?? 0, m.stars),
      timeMs: a?.timeMs == null ? m.timeMs : Math.min(a.timeMs, m.timeMs ?? a.timeMs),
      golden: !!a?.golden || m.golden,
    },
  };
  write(KEY, JSON.stringify(out));
  return out;
}
export function clearProgress() { write(KEY, "{}"); }
export const unlockedLevel = (p: Progress) => Math.min(TOTAL_LEVELS, Math.max(0, ...Object.keys(p).map(Number)) + 1);
export const loadMuted = () => read(MUTE) === "1";
export const saveMuted = (m: boolean) => write(MUTE, m ? "1" : "0");

/* ----- Nina ----- */
export const ninaFree = (p: Progress) => !!p[RESCUE_LEVEL];
export const ninaPlays = (p: Progress) => !!p[PLAY_NINA_LEVEL];
const HERO_KEY = "kira-protagonista";
export const loadHero = (p: Progress): Hero => (ninaPlays(p) && read(HERO_KEY) === "nina" ? "nina" : "kira");
export const saveHero = (h: Hero) => write(HERO_KEY, h);

/* ----- idioma ----- */
const LANG_KEY = "kira-idioma";
/** Idioma guardado, o null si todavía no eligió ninguno. */
export const loadLang = (): Lang | null => { const l = read(LANG_KEY); return l === "es" || l === "pt" ? l : null; };
export const saveLang = (l: Lang) => write(LANG_KEY, l);
/** Sugerencia para la primera vez, según el idioma del celular. */
export const guessLang = (): Lang => (navigator.language.toLowerCase().startsWith("pt") ? "pt" : "es");
