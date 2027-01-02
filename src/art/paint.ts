// Herramientas de pintura: color, formas y sprites en caché con acabado de
// ilustración (contorno, luz de borde y sombra). Todo se dibuja una vez en un
// lienzo aparte y luego solo se copia: así el detalle no cuesta fotogramas.

export type G = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;

/* ---------- color ---------- */
const parsed = new Map<string, [number, number, number]>();
function rgb(c: string): [number, number, number] {
  let v = parsed.get(c);
  if (!v) { const n = parseInt(c.slice(1), 16); v = [n >> 16, (n >> 8) & 255, n & 255]; parsed.set(c, v); }
  return v;
}
const mixed = new Map<string, string>();
/** Mezcla dos colores #rrggbb. */
export function mix(a: string, b: string, t: number): string {
  const key = a + b + t.toFixed(2);
  let v = mixed.get(key);
  if (!v) {
    const A = rgb(a), B = rgb(b);
    v = "#" + A.map((x, i) => Math.round(x + (B[i]! - x) * t).toString(16).padStart(2, "0")).join("");
    mixed.set(key, v);
  }
  return v;
}
export const light = (c: string, t: number) => mix(c, "#fff4d8", t);
export const dark = (c: string, t: number) => mix(c, "#1a1036", t);
export function al(c: string, a: number): string { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; }

export function hash(n: number): number { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

/* ---------- formas ---------- */
export type Fill = string | CanvasGradient | CanvasPattern;
export function el(g: G, x: number, y: number, rx: number, ry: number, f: Fill, rot = 0) {
  g.fillStyle = f; g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU); g.fill();
}
export function po(g: G, p: number[], f: Fill) {
  g.fillStyle = f; g.beginPath(); g.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
  g.closePath(); g.fill();
}
export function rr(g: G, x: number, y: number, w: number, h: number, r: number, f: Fill) {
  g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2)); g.fill();
}
/** Línea suave que pasa por los puntos. */
export function li(g: G, p: number[], c: Fill, w: number) {
  g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(p[0]!, p[1]!);
  if (p.length === 4) g.lineTo(p[2]!, p[3]!);
  else {
    for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i]!, p[i + 1]!, (p[i]! + p[i + 2]!) / 2, (p[i + 1]! + p[i + 3]!) / 2);
    g.lineTo(p[p.length - 2]!, p[p.length - 1]!);
  }
  g.stroke();
}
/** Trazado SVG. */
export function pa(g: G, d: string, f: Fill | null, stroke?: string, w = 1) {
  const p = new Path2D(d);
  if (f) { g.fillStyle = f; g.fill(p); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.lineCap = "round"; g.lineJoin = "round"; g.stroke(p); }
}
/** Degradado vertical. */
export function vg(g: G, y0: number, y1: number, ...c: string[]): CanvasGradient {
  const v = g.createLinearGradient(0, y0, 0, y1);
  c.forEach((k, i) => v.addColorStop(c.length === 1 ? 0 : i / (c.length - 1), k));
  return v;
}
/** Degradado horizontal. */
export function hg(g: G, x0: number, x1: number, ...c: string[]): CanvasGradient {
  const v = g.createLinearGradient(x0, 0, x1, 0);
  c.forEach((k, i) => v.addColorStop(i / (c.length - 1), k));
  return v;
}
export function rg(g: G, x: number, y: number, r0: number, r1: number, ...c: string[]): CanvasGradient {
  const v = g.createRadialGradient(x, y, r0, x, y, r1);
  c.forEach((k, i) => v.addColorStop(i / (c.length - 1), k));
  return v;
}
export function star(g: G, x: number, y: number, r: number, f: Fill, rot = 0, inner = 0.48, n = 5) {
  g.fillStyle = f; g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const k = i % 2 ? r * inner : r;
    const a = rot + (i * Math.PI) / n - Math.PI / 2;
    g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
  }
  g.closePath(); g.fill();
}
export function heart(g: G, x: number, y: number, s: number, f: Fill) {
  g.fillStyle = f; g.beginPath(); g.moveTo(x, y + s * 0.9);
  g.bezierCurveTo(x - s * 1.5, y, x - s * 0.8, y - s * 1.1, x, y - s * 0.35);
  g.bezierCurveTo(x + s * 0.8, y - s * 1.1, x + s * 1.5, y, x, y + s * 0.9);
  g.fill();
}
export function paw(g: G, x: number, y: number, s: number, f: Fill) {
  el(g, x, y + s * 0.35, s * 0.62, s * 0.5, f);
  for (const [dx, dy] of [[-0.72, -0.25], [-0.27, -0.58], [0.27, -0.58], [0.72, -0.25]] as const) el(g, x + dx * s, y + dy * s, s * 0.24, s * 0.33, f, dx * 0.4);
}
/** Huesito: un solo contorno, con cabezas dobles en cada punta. */
export function bone(g: G, x: number, y: number, s: number, rot: number, f: Fill, edge?: string) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  const p = new Path2D("M-7 -3 C-8 -8 -15 -8 -15 -3 C-15 -1.4 -14 -.6 -13 0 C-14 .6 -15 1.4 -15 3 C-15 8 -8 8 -7 3 L7 3 C8 8 15 8 15 3 C15 1.4 14 .6 13 0 C14 -.6 15 -1.4 15 -3 C15 -8 8 -8 7 -3 Z");
  if (edge) { g.strokeStyle = edge; g.lineWidth = 3; g.lineJoin = "round"; g.stroke(p); }
  g.fillStyle = f; g.fill(p);
  g.restore();
}
/**
 * Masa de manchas redondas con tres tonos (copas, arbustos, nubes, espuma):
 * sombra abajo, color en medio y luz arriba a la derecha.
 */
export function puff(g: G, x: number, y: number, w: number, h: number, c: string, rnd: () => number, n = 11, tone = 0.3) {
  const spots: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd() * 0.5;
    const k = 0.35 + rnd() * 0.4;
    spots.push([x + Math.cos(a) * w * k, y + Math.sin(a) * h * k, (0.3 + rnd() * 0.16) * Math.min(w, h * 1.3)]);
  }
  const lo = dark(c, tone * 0.9), hi = light(c, tone * 0.75), top = light(c, tone * 1.35);
  for (const [a, b, r] of spots) el(g, a, b + r * 0.16, r * 1.04, r, lo);
  for (const [a, b, r] of spots) el(g, a + r * 0.1, b - r * 0.08, r * 0.9, r * 0.86, c);
  for (const [a, b, r] of spots) if (b < y + h * 0.2) el(g, a + r * 0.24, b - r * 0.26, r * 0.62, r * 0.54, hi);
  for (const [a, b, r] of spots) if (b < y - h * 0.05 && a > x - w * 0.3) el(g, a + r * 0.36, b - r * 0.42, r * 0.32, r * 0.24, top);
}

/* ---------- lienzos ---------- */
export function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  return c;
}
export const ctx2d = (c: HTMLCanvasElement): G => c.getContext("2d")!;

let grainTile: HTMLCanvasElement | null = null;
/** Textura de pincel: trazos cortos claros y oscuros, casi transparentes. */
export function grain(): HTMLCanvasElement {
  if (grainTile) return grainTile;
  const S = 320;
  grainTile = canvas(S, S);
  const g = ctx2d(grainTile);
  g.lineCap = "round";
  for (let i = 0; i < 1500; i++) {
    const x = hash(i) * S, y = hash(i + 0.3) * S, l = 6 + hash(i + 0.6) * 26, a = (hash(i + 0.9) - 0.5) * 0.9;
    g.strokeStyle = i % 2 ? `rgba(255,250,230,${0.03 + hash(i * 3) * 0.05})` : `rgba(30,16,60,${0.02 + hash(i * 5) * 0.045})`;
    g.lineWidth = 1 + hash(i * 7) * 5;
    for (const ox of [0, -S, S]) { g.beginPath(); g.moveTo(x + ox, y); g.lineTo(x + ox + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  }
  return grainTile;
}
/** Aplica el grano solo sobre lo ya pintado. */
export function brush(g: G, x: number, y: number, w: number, h: number, alpha = 1) {
  g.save(); g.globalCompositeOperation = "source-atop"; g.globalAlpha = alpha;
  g.fillStyle = g.createPattern(grain(), "repeat")!; g.fillRect(x, y, w, h); g.restore();
}

/* ---------- sprites ---------- */
export interface Sprite { c: HTMLCanvasElement; w: number; h: number; ax: number; ay: number }
export interface Finish { outline?: number; rim?: number; ink?: string; raw?: boolean; shade?: number }

let res = 2; // píxeles reales por unidad de mundo
const sprites = new Map<string, Sprite>();
export function setResolution(r: number) {
  const q = Math.round(r * 8) / 8;
  if (q === res) return;
  res = q; clearSprites();
}
export const resolution = () => res;
/** Borra los sprites. Poner el lienzo a cero libera su memoria al momento, sin esperar al navegador. */
export function clearSprites() { for (const s of sprites.values()) s.c.width = s.c.height = 0; sprites.clear(); for (const c of [sA, sB]) if (c) c.width = c.height = 0; }

let sA: HTMLCanvasElement | null = null;
let sB: HTMLCanvasElement | null = null;
function scratch(which: 0 | 1, w: number, h: number): G {
  let c = which ? sB : sA;
  if (!c) { c = canvas(w, h); if (which) sB = c; else sA = c; }
  if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
  const g = ctx2d(c);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
  g.clearRect(0, 0, c.width, c.height);
  return g;
}

/** Devuelve el sprite (lo pinta la primera vez). (ax, ay) es el punto de apoyo. */
export function sprite(key: string, w: number, h: number, ax: number, ay: number, draw: (g: G) => void, f: Finish = {}): Sprite {
  let s = sprites.get(key);
  if (s) return s;
  const W = Math.ceil(w * res), H = Math.ceil(h * res);
  const out = canvas(W, H);
  const o = ctx2d(out);
  s = { c: out, w, h, ax, ay };
  sprites.set(key, s);
  if (f.raw) { o.scale(res, res); o.translate(ax, ay); draw(o); return s; }
  const a = scratch(0, W, H);
  a.scale(res, res); a.translate(ax, ay); draw(a);
  a.setTransform(1, 0, 0, 1, 0, 0);
  // luz cálida arriba y sombra fría abajo
  const k = f.shade ?? 1;
  a.globalCompositeOperation = "source-atop";
  const lg = a.createLinearGradient(W * 0.75, 0, W * 0.3, H);
  lg.addColorStop(0, `rgba(255,240,200,${0.2 * k})`); lg.addColorStop(0.45, "rgba(255,240,200,0)");
  lg.addColorStop(0.6, "rgba(38,18,74,0)"); lg.addColorStop(1, `rgba(38,18,74,${0.3 * k})`);
  a.fillStyle = lg; a.fillRect(0, 0, W, H);
  // bordes: lo que sobresale al desplazar la silueta recibe luz o sombra
  const edge = (dx: number, dy: number, color: string, alpha: number) => {
    const b = scratch(1, W, H);
    b.drawImage(a.canvas, 0, 0, W, H, 0, 0, W, H);
    b.globalCompositeOperation = "destination-out";
    b.drawImage(a.canvas, 0, 0, W, H, dx * res, dy * res, W, H);
    b.globalCompositeOperation = "source-in";
    b.fillStyle = color; b.fillRect(0, 0, W, H);
    a.globalAlpha = alpha; a.drawImage(b.canvas, 0, 0, W, H, 0, 0, W, H); a.globalAlpha = 1;
  };
  const rim = f.rim ?? 1;
  edge(1.2, -2.4, "#1c0f3c", 0.22 * rim);
  edge(-1, 1.3, "#fff2cf", 0.6 * rim);
  const line = f.outline ?? 1.1;
  if (line > 0) {
    const b = scratch(1, W, H);
    b.drawImage(a.canvas, 0, 0, W, H, 0, 0, W, H);
    b.globalCompositeOperation = "source-in";
    b.fillStyle = f.ink ?? "#2a1638"; b.fillRect(0, 0, W, H);
    for (let i = 0; i < 12; i++) o.drawImage(b.canvas, 0, 0, W, H, Math.cos((i / 12) * TAU) * line * res, Math.sin((i / 12) * TAU) * line * res, W, H);
  }
  o.drawImage(a.canvas, 0, 0, W, H, 0, 0, W, H);
  return s;
}
export function put(g: G, s: Sprite, x: number, y: number, sx = 1, sy = 1, rot = 0) {
  if (sx === 1 && sy === 1 && rot === 0) { g.drawImage(s.c, x - s.ax, y - s.ay, s.w, s.h); return; }
  g.save(); g.translate(x, y); if (rot) g.rotate(rot); g.scale(sx, sy); g.drawImage(s.c, -s.ax, -s.ay, s.w, s.h); g.restore();
}
/** Halo suave reutilizable. */
export function glow(g: G, x: number, y: number, r: number, color: string, alpha = 1) {
  const s = sprite("glow" + color, 64, 64, 32, 32, (k) => el(k, 0, 0, 32, 32, rg(k, 0, 0, 0, 32, al(color, 0.9), al(color, 0.32), al(color, 0))), { raw: true });
  const o = g.globalAlpha; g.globalAlpha = o * alpha; g.drawImage(s.c, x - r, y - r, r * 2, r * 2); g.globalAlpha = o;
}
export function shadow(g: G, x: number, y: number, rx: number, alpha = 0.3) {
  const s = sprite("shadow", 64, 64, 32, 32, (k) => el(k, 0, 0, 32, 32, rg(k, 0, 0, 0, 32, "rgba(24,12,44,1)", "rgba(24,12,44,.5)", "rgba(24,12,44,0)")), { raw: true });
  const o = g.globalAlpha; g.globalAlpha = o * alpha; g.drawImage(s.c, x - rx, y - rx * 0.26, rx * 2, rx * 0.52); g.globalAlpha = o;
}
