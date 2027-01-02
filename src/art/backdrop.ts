// Fondo del nivel: la ilustración que mejor encaja con el lugar, con la luz y
// el color propios de cada tema, repetida en espejo para que no se vea corte.
import { type BackdropKind, LEVEL_THEMES, type Theme, themeOf } from "../themes";
import { dropImage, hasImage, imageNow, loadImage } from "./images";
import { al, canvas, ctx2d, type G, mix } from "./paint";

/** Ilustraciones por lugar, de la preferida a la de reserva. */
const USE: Record<BackdropKind, number[]> = {
  patio: [1], jardin: [1], parque: [1], campo: [1], granja: [1], gigante: [1],
  calle: [2], mercado: [2], papel: [2], paris: [15, 2], venecia: [15, 2], marruecos: [13, 2],
  bosque: [3], rio: [3], montana: [12, 3], nieve: [12, 3], hielo: [12, 3], kioto: [16, 3],
  interior: [4], guarderia: [4], veterinario: [4], biblioteca: [4], aeropuerto: [4], cocina: [14, 4],
  taller: [20, 4], fabrica: [20, 4], reloj: [20, 4],
  fiesta: [5], circo: [5], dulces: [19, 5], arcoiris: [19, 5],
  selva: [6], templo: [6], egipto: [13, 6],
  playa: [11, 8], muelle: [11, 8], arrecife: [7], algas: [7], medusas: [7], naufragio: [7], cristal: [7], submarino: [7], abismo: [7], palacio: [7],
  sabana: [8], dino: [8], volcan: [8], desierto: [13, 8], oeste: [13, 8],
  noche: [9], cueva: [9], encantado: [9], setas: [9], espejo: [9], castillo: [18, 9], torre: [18, 9],
  neon: [17, 10], futuro: [17, 10],
  cohetes: [10], luna: [10], saturno: [10], huesos: [10], estacion: [10], nebulosa: [10], cometa: [10], galaxia: [10], trono: [10],
  islas: [1],
};
/** Ilustraciones que ya son de noche. */
const DARK = new Set([9, 10, 17]);
const nameOf = (n: number) => `fondo-${String(n).padStart(2, "0")}`;
export const backdropIndex = (t: Theme): number => USE[t.backdrop].find((n) => hasImage(nameOf(n))) ?? 1;
export const backdropName = (t: Theme) => nameOf(backdropIndex(t));

export interface Backdrop { level: number; tile: HTMLCanvasElement; index: number }

/** Prepara la ilustración con el color del nivel (una sola vez por nivel). */
export async function makeBackdrop(level: number): Promise<Backdrop> {
  const theme = themeOf(level);
  const index = backdropIndex(theme);
  await loadImage(nameOf(index));
  const img = imageNow(nameOf(index));
  const w = img?.width ?? 640;
  const h = img?.height ?? 360;
  const tile = canvas(w, h);
  const g = ctx2d(tile);
  if (img) g.drawImage(img, 0, 0);
  dropImage(nameOf(index)); // ya está copiada en el lienzo
  // El primer nivel de cada ilustración la enseña tal cual; los demás la tiñen.
  const same = LEVEL_THEMES.slice(0, level - 1).filter((t) => backdropIndex(t) === index).length;
  const borrowed = USE[theme.backdrop][0] !== index;
  const blend = (mode: GlobalCompositeOperation, fill: string | CanvasGradient, a: number) => {
    g.globalCompositeOperation = mode; g.globalAlpha = a; g.fillStyle = fill; g.fillRect(0, 0, w, h);
  };
  if (same > 0 || borrowed) {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, theme.skyTop); sky.addColorStop(0.5, theme.skyBottom); sky.addColorStop(1, theme.mid);
    blend("color", sky, borrowed ? 0.5 : theme.env === "aire" ? 0.24 : 0.42);
    blend("soft-light", sky, 0.4);
    if (level % 2 === 0) { // la mitad de las veces, en espejo
      const c = canvas(w, h); const k = ctx2d(c);
      k.translate(w, 0); k.scale(-1, 1); k.drawImage(tile, 0, 0);
      g.globalCompositeOperation = "copy"; g.globalAlpha = 1; g.drawImage(c, 0, 0); c.width = c.height = 0;
    }
  }
  if (theme.night && !DARK.has(index)) { blend("multiply", mix(theme.skyTop, "#3a4a90", 0.5), 0.72); blend("soft-light", "#8fa8ff", 0.25); }
  // un velo suave separa el fondo de los personajes
  g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  const veil = g.createLinearGradient(0, h * 0.35, 0, h);
  const haze = theme.night || DARK.has(index) ? mix(theme.skyTop, "#101030", 0.4) : mix(theme.skyBottom, "#ffffff", 0.2);
  veil.addColorStop(0, al(haze, 0)); veil.addColorStop(0.45, al(haze, 0.13)); veil.addColorStop(1, al(haze, 0.24));
  g.fillStyle = veil; g.fillRect(0, 0, w, h);
  return { level, tile, index };
}

export function drawBackdrop(g: G, b: Backdrop, w: number, h: number, camX: number, camY: number, scale: number) {
  const iw = b.tile.width;
  const ih = b.tile.height;
  const k = Math.max((w * 1.02) / iw, (h * 1.12) / ih);
  const W = iw * k;
  const H = ih * k;
  let y = h * 0.66 - H * 0.76 - camY * scale * 0.05;
  y = Math.min(0, Math.max(h - H, y));
  const off = camX * scale * 0.22;
  const first = Math.floor(off / W);
  g.imageSmoothingQuality = "medium";
  for (let i = first; i * W < off + w; i++) {
    const x = i * W - off;
    if (((i % 2) + 2) % 2 === 0) g.drawImage(b.tile, x, y, W + 1, H);
    else { g.save(); g.translate(x + W, y); g.scale(-1, 1); g.drawImage(b.tile, 0, 0, W + 1, H); g.restore(); }
  }
}
