// Terreno: se pinta por trozos en lienzos aparte y se reutiliza. Así cada
// piedra y cada brizna puede tener detalle sin gastar tiempo en cada fotograma.
import { type LevelData, TILE } from "../level";
import type { GroundKind, Theme } from "../themes";
import { al, bone, canvas, ctx2d, dark, el, type G, grain, hash, hg, li, light, mix, paw, pa, po, puff, resolution, rr, star, TAU, vg } from "./paint";
import { blocks, bricks, drawPillar, drawPipe, drawSpikes } from "./props";

const CW = 288; // ancho de cada trozo en unidades de mundo

export class Terrain {
  private tops = new Map<number, number>();
  private chunks = new Map<number, { c: HTMLCanvasElement; y0: number }>();
  private readonly res: number;
  private bottom = 690;
  /** Hasta dónde se pinta el suelo. */
  setBottom(y: number) { if (y !== this.bottom) { this.bottom = y; this.free(); } }
  /** Suelta los trozos pintados. */
  free() { for (const k of this.chunks.values()) k.c.width = k.c.height = 0; this.chunks.clear(); }

  constructor(private data: LevelData) {
    this.res = Math.min(2.25, resolution());
    for (const s of data.solids) {
      if (s.kind !== "ground" && s.kind !== "step") continue;
      for (let i = Math.round(s.x / TILE); i < Math.round((s.x + s.w) / TILE); i++) this.tops.set(i, Math.min(this.tops.get(i) ?? 99999, s.y));
    }
  }

  /** Dibuja lo visible y prepara como mucho un trozo nuevo por fotograma. */
  draw(g: G, camX: number, viewW: number) {
    const a = Math.floor((camX - 20) / CW);
    const b = Math.floor((camX + viewW + 20) / CW);
    for (let i = a; i <= b; i++) {
      const k = this.chunks.get(i) ?? this.paint(i);
      g.drawImage(k.c, i * CW, k.y0, CW, this.bottom - k.y0);
    }
    for (const i of [b + 1, a - 1, b + 2]) if (!this.chunks.has(i)) { this.paint(i); break; }
    for (const i of this.chunks.keys()) if (i < a - 1 || i > b + 2) { const k = this.chunks.get(i)!; k.c.width = k.c.height = 0; this.chunks.delete(i); }
  }
  /** Pinta de antemano el principio del nivel, durante la carga. */
  warm(camX: number, viewW: number) { for (let i = Math.floor(camX / CW); i <= Math.floor((camX + viewW) / CW) + 1; i++) if (!this.chunks.has(i)) this.paint(i); }

  private paint(i: number) {
    const { data } = this;
    const t = data.theme;
    const x0 = i * CW;
    const x1 = x0 + CW;
    const pipes = data.pipes.filter((p) => p.x < x1 + 30 && p.x + p.w > x0 - 30);
    // se recorta el cielo vacío de encima: ocupa memoria y no se ve
    let high = 400;
    for (let n = Math.floor(x0 / TILE) - 2; n <= Math.ceil(x1 / TILE) + 2; n++) high = Math.min(high, this.tops.get(n) ?? 999);
    for (const q of data.solids) if (q.kind === "pillar" && q.x < x1 + 40 && q.x + q.w > x0 - 40) high = Math.min(high, q.y);
    const y0 = pipes.length ? -200 : Math.max(40, high - 130);
    const c = canvas(CW * this.res, (this.bottom - y0) * this.res);
    const g = ctx2d(c);
    g.scale(c.width / CW, c.height / (this.bottom - y0));
    g.translate(-x0, -y0);
    for (const p of pipes) drawPipe(g, p.x, p.w, p.gapY, p.gapH, t);

    // tramos seguidos de columnas con suelo
    const from = Math.floor(x0 / TILE) - 9;
    const to = Math.ceil(x1 / TILE) + 9;
    for (let n = from; n < to; n++) {
      if (!this.tops.has(n)) continue;
      let e = n;
      while (this.tops.has(e) && e < to + 30) e++;
      let s = n;
      while (this.tops.has(s - 1) && s > from - 30) s--;
      this.mass(g, s, e, x0, x1, t);
      n = e;
    }
    for (const s of data.solids) if (s.kind === "pillar" && s.x < x1 + 40 && s.x + s.w > x0 - 40 && !data.burrows.some((b) => Math.abs(b.x - s.x) < 33 && s.x < b.x + 32 && Math.abs(s.y - b.y) < 2)) drawPillar(g, s.x, s.y, s.h, t);
    for (const s of data.spikes) if (s.x < x1 + 20 && s.x + s.w > x0 - 20) drawSpikes(g, s.x, s.y, s.w, t.spike, t.accent);
    const out = { c, y0 };
    this.chunks.set(i, out);
    return out;
  }

  private mass(g: G, a: number, b: number, x0: number, x1: number, t: Theme) {
    const top = (i: number) => this.tops.get(i)!;
    const path = new Path2D();
    path.moveTo(a * TILE, this.bottom + 30);
    const R = 7;
    for (let i = a; i < b; i++) {
      const y = top(i), x = i * TILE;
      const prev = i > a ? top(i - 1) : 9999, next = i < b - 1 ? top(i + 1) : 9999;
      if (prev > y) { path.lineTo(x, y + R); path.quadraticCurveTo(x, y, x + R, y); } else path.lineTo(x, y);
      if (next > y) { path.lineTo(x + TILE - R, y); path.quadraticCurveTo(x + TILE, y, x + TILE, y + R); } else path.lineTo(x + TILE, y);
    }
    path.lineTo(b * TILE, this.bottom + 30);
    path.closePath();
    const L = Math.max(a * TILE, x0 - 40), W = Math.min(b * TILE, x1 + 40) - L;
    if (W <= 0) return;
    g.save();
    g.clip(path);
    body(g, t, L, W, (x) => this.tops.get(Math.floor(x / TILE)) ?? 352);
    g.fillStyle = g.createPattern(grain(), "repeat")!;
    g.fillRect(L, 0, W, this.bottom);
    // oscurece hacia abajo y en los cantos
    let minY = 999;
    for (let i = a; i < b; i++) minY = Math.min(minY, top(i));
    g.fillStyle = vg(g, minY + 10, 580, "rgba(28,12,44,0)", "rgba(28,12,44,.3)", "rgba(22,8,40,.72)");
    g.fillRect(L, 0, W, this.bottom);
    g.lineJoin = "round";
    for (const [w, k] of [[34, 0.1], [20, 0.12], [9, 0.16]] as const) { g.strokeStyle = `rgba(26,10,40,${k})`; g.lineWidth = w; g.stroke(path); }
    g.restore();
    g.strokeStyle = dark(t.bodyDark, 0.55); g.lineWidth = 1.5; g.stroke(path);
    // superficie, por tramos de la misma altura
    for (let i = a; i < b;) {
      let e = i + 1;
      while (e < b && top(e) === top(i)) e++;
      const L2 = i * TILE, R2 = e * TILE;
      if (R2 > x0 - 40 && L2 < x1 + 40) {
        cap(g, t.ground, t, Math.max(L2, x0 - 64), Math.min(R2, x1 + 64), top(i), (i === a || top(i - 1) > top(i)) && L2 > x0 - 64, (e === b || (top(e) ?? 9999) > top(i)) && R2 < x1 + 64);
        decorate(g, t, i, e, top(i), x0, x1);
      }
      i = e;
    }
  }
}

/* ---------- interior del terreno ---------- */
function body(g: G, t: Theme, L: number, W: number, topAt: (x: number) => number) {
  const k = t.ground, c = t.body, H = 690;
  const gx0 = Math.floor(L / 24) - 1, gx1 = Math.ceil((L + W) / 24) + 1;
  if (k === "sidewalk" || k === "stone") { blocks(g, Math.floor(L / 60) * 60, 228, W + 130, H - 228, mix(c, "#b0a89c", 0.25)); rr(g, L, 0, W, 232, 0, c); if (k === "stone") moss(g, L, W); return; }
  if (k === "brick") { bricks(g, Math.floor(L / 60) * 60, 228, W + 130, H - 228, c); return; }
  if (k === "tiles") {
    rr(g, L, 0, W, H, 0, dark(c, 0.25));
    for (let y = 236; y < H; y += 26) for (let x = Math.floor(L / 26) * 26; x < L + W; x += 26) { const q = mix(c, (x / 26 + Math.floor(y / 26)) % 2 ? light(t.grass, 0.1) : c, 0.35); rr(g, x, y, 24.6, 24.6, 3, vg(g, y, y + 25, light(q, 0.28), q, dark(q, 0.15))); po(g, [x + 3, y + 3, x + 12, y + 3, x + 3, y + 12], "rgba(255,255,255,.14)"); }
    return;
  }
  if (k === "wood" || k === "floor" || k === "rug") {
    for (let r = 0; r < 24; r++) { const y = 236 + r * 15; for (let x = Math.floor(L / 96) * 96 - 96 + (r % 2) * 48; x < L + W; x += 96) { const q = mix(c, hash(x * 3 + r) > 0.5 ? "#e0aa70" : "#4a2c18", hash(x + r * 7) * 0.25); rr(g, x, y, 95, 14, 1.5, vg(g, y, y + 14, light(q, 0.24), q, dark(q, 0.22))); for (let j = 0; j < 3; j++) { const sx = x + 6 + hash(x + j + r) * 50; li(g, [sx, y + 4 + j * 3, sx + 16, y + 3.4 + j * 3, sx + 34, y + 4.4 + j * 3], al(dark(q, 0.5), 0.4), 0.7); } el(g, x + 4, y + 7, 1, 1, dark(q, 0.6)); el(g, x + 91, y + 7, 1, 1, dark(q, 0.6)); } }
    return;
  }
  if (k === "metal") {
    rr(g, L, 0, W, H, 0, c);
    for (let y = 236; y < H; y += 46) for (let x = Math.floor(L / 72) * 72 - 72 + ((y - 236) / 46 % 2) * 36; x < L + W; x += 72) { const q = mix(c, "#d8e0ea", hash(x + y) * 0.16); rr(g, x, y, 70.5, 44.5, 4, vg(g, y, y + 45, light(q, 0.3), q, dark(q, 0.28))); rr(g, x + 7, y + 7, 56, 30, 3, al(dark(q, 0.4), 0.28)); for (const [dx, dy] of [[4, 4], [66, 4], [4, 40], [66, 40]] as const) el(g, x + dx, y + dy, 1.5, 1.5, light(q, 0.5)); if (hash(x * 5 + y) > 0.72) for (let j = 0; j < 4; j++) rr(g, x + 14, y + 12 + j * 6, 42, 3, 1.5, dark(q, 0.5)); if (hash(x * 9 + y) > 0.86) el(g, x + 54, y + 14, 3, 3, t.accent); }
    return;
  }
  if (k === "candy") {
    const layers = [c, light(c, 0.55), mix(c, t.accent, 0.55), dark(c, 0.15), "#fff0dc"];
    for (let x = L - 8; x < L + W + 8; x += 4) { let y = topAt(x); for (let j = 0; j < 9; j++) { const h = 26 + Math.sin(x * 0.03 + j * 2) * 5; rr(g, x, y, 4.6, h + 8, 0, layers[j % 5]!); y += h; } }
    for (let i = gx0; i < gx1; i++) for (let j = 0; j < 9; j++) { const q = i * 31 + j * 7; const x = i * 24 + hash(q) * 20, y = 250 + j * 34 + hash(q + 1) * 20; g.save(); g.translate(x, y); g.rotate(hash(q + 2) * 3); rr(g, -4, -1.3, 8, 2.6, 1.3, ["#ffd65c", "#7ad0f0", "#ff7aa0", "#9ae07a", "#fff"][Math.floor(hash(q + 3) * 5)]!); g.restore(); }
    return;
  }
  // tierra, arena, nieve, luna y coral: manchas, vetas y piedras
  rr(g, L, 0, W, H, 0, c);
  for (let i = gx0 - 1; i < gx1 + 1; i++) for (let j = 0; j < 15; j++) { const q = i * 53 + j * 17; const x = i * 24 + hash(q) * 24, y = 236 + j * 24 + hash(q + 1) * 20; el(g, x, y, 15 + hash(q + 2) * 17, 7 + hash(q + 3) * 8, al(hash(q + 4) > 0.5 ? light(c, 0.35) : t.bodyDark, 0.14 + hash(q + 5) * 0.16), (hash(q + 6) - 0.5) * 0.7); }
  for (let j = 0; j < 7; j++) { const p: number[] = []; for (let x = Math.floor(L / 30) * 30 - 30; x < L + W + 60; x += 30) p.push(x, 290 + j * 42 + Math.sin(x * 0.011 + j * 1.9) * 12 + Math.sin(x * 0.031 + j) * 4); li(g, p, al(j % 2 ? light(c, 0.4) : t.bodyDark, 0.3), 3 + (j % 3) * 2); }
  const sc = k === "snow" ? "#9fc8e8" : k === "sand" ? mix(c, "#fff0cc", 0.3) : k === "coral" ? "#e88aa0" : mix(c, "#a09a94", 0.55);
  for (let i = gx0 - 1; i < gx1 + 1; i++) for (let j = 0; j < 7; j++) {
    const q = i * 91 + j * 37 + 5;
    if (hash(q) < 0.62) continue;
    const x = i * 24 + hash(q + 1) * 20, y = 268 + j * 44 + hash(q + 2) * 34, r = 4 + hash(q + 3) * 8;
    if (k === "moon") { el(g, x, y, r * 1.5, r, dark(c, 0.3)); el(g, x - 1, y + 1.5, r * 1.3, r * 0.8, dark(c, 0.14)); li(g, [x - r * 1.3, y + r * 0.5, x, y + r, x + r * 1.3, y + r * 0.5], al(light(c, 0.7), 0.6), 1.2); continue; }
    if (k === "coral") { el(g, x, y, r, r, dark(sc, 0.2)); el(g, x, y, r * 0.75, r * 0.75, light(sc, 0.2)); el(g, x, y, r * 0.35, r * 0.35, dark(sc, 0.5)); continue; }
    if (k === "snow") { po(g, [x - r, y + r * 0.3, x, y - r, x + r, y + r * 0.2, x + r * 0.2, y + r], vg(g, y - r, y + r, "#e8f8ff", sc)); continue; }
    el(g, x, y + 1.5, r * 1.1, r * 0.82, al(t.bodyDark, 0.7)); el(g, x, y, r, r * 0.74, vg(g, y - r, y + r, light(sc, 0.4), sc, dark(sc, 0.3))); el(g, x + r * 0.25, y - r * 0.3, r * 0.4, r * 0.2, al("#ffffff", 0.35));
    if (hash(q + 6) > 0.86) bone(g, x + 18, y + 10, 0.75, hash(q) * 3, mix("#fff2d8", c, 0.25), al(t.bodyDark, 0.6));
  }
  if (k === "grass" || k === "dirt") for (let i = gx0; i < gx1; i++) if (hash(i * 7) > 0.6) { const x = i * 24, y = topAt(x + 1) + 12; li(g, [x, y, x + 4, y + 14, x - 2, y + 26, x + 3, y + 38], al(light(c, 0.3), 0.5), 1.8); li(g, [x + 2, y + 14, x + 10, y + 24], al(light(c, 0.3), 0.45), 1.2); }
}
function moss(g: G, L: number, W: number) {
  for (let i = Math.floor(L / 46); i < (L + W) / 46; i++) { const h = hash(i * 13); if (h > 0.5) for (let j = 0; j < 6; j++) el(g, i * 46 + hash(i + j) * 30, 250 + h * 200 + hash(j * 3 + i) * 16, 7, 3.4, `rgba(126,164,84,${0.25 + hash(j + i) * 0.25})`); }
}

/* ---------- superficie ---------- */
function cap(g: G, k: GroundKind, t: Theme, L: number, R: number, y: number, freeL: boolean, freeR: boolean) {
  const c = t.grass;
  const a = L - (freeL ? 4 : 0), b = R + (freeR ? 4 : 0), w = b - a;
  const grassy = k === "grass" || (k === "dirt" && ["bosque", "circo", "fiesta", "granja"].includes(t.backdrop));
  if (grassy) {
    const q = mix(c, "#8ca52c", 0.66);
    const tones = [dark(q, 0.42), dark(q, 0.12), light(q, 0.16), light(q, 0.42)];
    rr(g, a, y - 2, w, 12, 5, vg(g, y - 2, y + 11, tones[2]!, tones[1]!, tones[0]!));
    // tres pasadas de briznas colgando y una de puntas hacia arriba
    for (const [pass, len, dx] of [[0, 15, 5.2], [1, 11, 4.6], [2, 7, 5.4]] as const) for (let i = Math.floor(a / dx); i * dx < b; i++) {
      const x = i * dx + hash(i + pass * 50) * 3; if (x < a + 1 || x > b - 1) continue;
      const h = len * (0.5 + hash(i * 3 + pass) * 0.8), s = (hash(i * 5 + pass) - 0.5) * 6;
      pa(g, `M${x - 3.2} ${y + 3} Q${x - 1 + s * 0.3} ${y + h * 0.6} ${x + s} ${y + 5 + h} Q${x + 2} ${y + h * 0.5} ${x + 3.2} ${y + 3} Z`, tones[pass]!);
    }
    for (let i = Math.floor(a / 3.6); i * 3.6 < b; i++) { const x = i * 3.6; if (x < a + 2 || x > b - 2) continue; const h = 3 + hash(i * 7) * 6, s = (hash(i * 11) - 0.5) * 5; pa(g, `M${x - 1.7} ${y + 2} Q${x} ${y - h * 0.5} ${x + s} ${y - h} Q${x + 1.4} ${y - h * 0.4} ${x + 1.7} ${y + 2} Z`, i % 3 ? tones[2]! : tones[3]!); }
    li(g, [a + 5, y + 0.6, b - 5, y + 0.6], al(light(q, 0.7), 0.35), 1.6);
    return;
  }
  if (k === "snow") {
    pa(g, `M${a} ${y + 6} Q${a} ${y - 5} ${a + 8} ${y - 4} H${b - 8} Q${b} ${y - 5} ${b} ${y + 6} V${y + 12} H${a} Z`, vg(g, y - 5, y + 14, "#ffffff", "#eef6ff", "#b8d4ee"));
    for (let i = Math.floor(a / 11); i * 11 < b; i++) { const x = i * 11 + 4; if (x < a + 4 || x > b - 4) continue; el(g, x, y + 10, 7.5, 5 + hash(i) * 7, "#c4dcf2"); el(g, x, y + 8, 7, 4 + hash(i) * 6, "#f4faff"); }
    for (let i = Math.floor(a / 30); i * 30 < b; i++) if (hash(i * 3) > 0.5 && i * 30 > a + 8 && i * 30 < b - 8) star(g, i * 30, y + 4, 2.4, "#fff", hash(i), 0.3, 4);
    return;
  }
  if (k === "sand" || k === "dirt" || k === "moon" || k === "coral") {
    const q = k === "dirt" ? light(c, 0.05) : c;
    pa(g, `M${a} ${y + 5} Q${a + 1} ${y - 2.5} ${a + 9} ${y - 2} H${b - 9} Q${b - 1} ${y - 2.5} ${b} ${y + 5} V${y + 8} H${a} Z`, vg(g, y - 3, y + 10, light(q, 0.5), q, dark(q, 0.1)));
    for (let i = Math.floor(a / 9); i * 9 < b; i++) { const x = i * 9 + 3; if (x < a + 4 || x > b - 4) continue; el(g, x, y + 7, 6.5, 2.5 + hash(i) * 4, q); }
    for (let i = Math.floor(a / 14); i * 14 < b; i++) { const x = i * 14 + hash(i) * 8; if (x < a + 8 || x > b - 14) continue; if (k === "coral") el(g, x, y - 1, 5 + hash(i) * 4, 3.4, i % 2 ? light(q, 0.35) : mix(q, "#f07a8a", 0.4)); else li(g, [x, y + 3, x + 5, y + 2, x + 10, y + 3.4], al(dark(q, 0.35), 0.4), 1); }
    return;
  }
  if (k === "candy") {
    rr(g, a, y - 4, w, 13, 6, vg(g, y - 4, y + 10, "#ffffff", c, mix(c, t.accent, 0.3)));
    for (let i = Math.floor(a / 13); i * 13 < b; i++) { const x = i * 13 + 5; if (x < a + 6 || x > b - 6) continue; const h = 7 + hash(i * 3) * 14; rr(g, x - 5, y + 2, 10, h, 5, c); el(g, x + 1.6, y + h - 3, 1.5, 2.6, "#fff"); }
    for (let i = Math.floor(a / 17); i * 17 < b; i++) { const x = i * 17 + 7; if (x < a + 8 || x > b - 8) continue; el(g, x, y - 1, 2.6, 1.7, ["#ff6f9a", "#6fc8f0", "#ffd05c", "#9ae07a"][Math.abs(i) % 4]!); }
    return;
  }
  if (k === "rug") {
    rr(g, a, y - 2, w, 10, 4, vg(g, y - 2, y + 8, light(c, 0.35), c, dark(c, 0.25)));
    for (let i = Math.floor(a / 20); i * 20 < b; i++) { const x = i * 20 + 10; if (x < a + 9 || x > b - 9) continue; po(g, [x - 6, y + 3, x, y - 0.5, x + 6, y + 3, x, y + 6.5], light(t.accent, 0.15)); el(g, x, y + 3, 1.6, 1.3, "#fff4dc"); }
    for (let i = Math.floor(a / 3.4); i * 3.4 < b; i++) if (i * 3.4 > a + 1) li(g, [i * 3.4, y + 7, i * 3.4 + (hash(i) - 0.5) * 2, y + 12], light(c, 0.5), 1.2);
    return;
  }
  // losas, madera y metal: canto biselado
  const q = k === "wood" || k === "floor" ? mix(c, "#a8703f", 0.3) : c;
  const seg = k === "wood" || k === "floor" ? 64 : k === "metal" ? 48 : 32;
  rr(g, a, y - 2, w, 12, 3, dark(q, 0.45));
  for (let i = Math.floor(a / seg); i * seg < b; i++) {
    const sx = Math.max(a, i * seg), ex = Math.min(b, (i + 1) * seg - 1.2);
    if (ex - sx < 3) continue;
    const m = mix(q, hash(i * 7) > 0.5 ? "#ffffff" : "#5a4a58", hash(i * 3) * 0.14);
    rr(g, sx, y - 2, ex - sx, 11, 2.5, vg(g, y - 2, y + 9, light(m, 0.55), m, dark(m, 0.22)));
    if (k === "metal") { for (let x = sx + 5; x < ex - 2; x += 12) el(g, x, y + 5.5, 1.2, 1.2, dark(m, 0.5)); if (i % 3 === 0) for (let x = sx + 3; x < ex - 9; x += 10) po(g, [x, y - 1.5, x + 5, y - 1.5, x + 2, y + 2, x - 3, y + 2], t.accent); }
    if ((k === "stone" || k === "brick") && hash(i * 17) > 0.55) for (let j = 0; j < 5; j++) el(g, sx + 4 + j * 5, y + 1 + hash(i + j) * 2, 5, 2.6, j % 2 ? "#86ac58" : "#6a9048");
  }
}

/* ---------- adornos sobre la superficie ---------- */
function decorate(g: G, t: Theme, i0: number, i1: number, y: number, x0: number, x1: number) {
  if (i1 - i0 < 3) return;
  for (let i = i0; i < i1; i++) {
    const x = i * TILE + 6 + hash(i * 17) * 20, h = hash(i * 29);
    if (x < x0 - 40 || x > x1 + 40 || h < 0.42) continue;
    const v = hash(i * 41);
    const k = t.ground;
    let s = i;
    if (t.critters === "space" || k === "moon") { if (v < 0.5) { el(g, x, y + 1, 9, 2.6, dark(t.grass, 0.2)); el(g, x, y + 1.6, 7, 1.6, dark(t.grass, 0.42)); } else if (v < 0.75) shard(g, x, y, t.accent, i); continue; }
    if (k === "grass" || (k === "dirt" && t.backdrop !== "oeste")) {
      if (v < 0.34) tuft(g, x, y, mix(t.grass, "#8ca52c", 0.6), i);
      else if (v < 0.66) for (let j = 0; j < 3; j++) flower(g, x + j * 7 - 7, y, 7 + hash(i + j) * 8, [light(t.accent, 0.1), "#ffffff", "#ffd65c", "#b89af0"][Math.floor(hash(i * 3 + j) * 4)]!);
      else if (v < 0.78) puff(g, x, y - 7, 17, 10, mix(t.mid, "#5a8a40", 0.4), () => hash(s++), 9);
      else if (v < 0.88) { rr(g, x - 2, y - 8, 4, 9, 2, "#fbf0dc"); pa(g, `M${x - 7} ${y - 7} Q${x} ${y - 19} ${x + 7} ${y - 7} Z`, "#e0543f"); el(g, x - 2, y - 11, 1.3, 1.2, "#fff"); el(g, x + 3, y - 9.5, 1, 1, "#fff"); }
      else pebble(g, x, y, "#a8a29a", i);
    } else if (k === "sand" || k === "coral") {
      if (t.env === "agua") { if (v < 0.6) for (let j = 0; j < 3; j++) { const b = 16 + hash(i + j) * 26; li(g, [x + j * 5, y + 2, x + j * 5 + 5, y - b * 0.35, x + j * 5 - 3, y - b * 0.7, x + j * 5 + 4, y - b], ["#3f9a6a", "#6abf6a", "#2f7f6a"][j]!, 3.6); } else for (const [dx, hh, c] of [[-6, 11, "#f2789a"], [1, 17, "#ff8f5c"], [7, 12, "#b87ae0"]] as const) { li(g, [x + dx, y + 2, x + dx, y - hh], c, 4.6); el(g, x + dx, y - hh, 1.4, 1.4, "#fff0e0"); } }
      else if (v < 0.4) pebble(g, x, y, mix(t.body, "#fff", 0.2), i);
      else if (v < 0.7) { pa(g, `M${x - 6} ${y + 1} Q${x} ${y - 12} ${x + 6} ${y + 1} Z`, vg(g, y - 8, y, "#fff0e4", "#f0a08a")); for (const d of [-3, 0, 3]) li(g, [x, y, x + d, y - 5], "#d8806a", 0.8); }
      else tuft(g, x, y, "#a8a84c", i);
    } else if (k === "snow") { if (v < 0.5) pebble(g, x, y - 2, "#c8dcf0", i); else shard(g, x, y, "#a8e0f8", i); }
    else if (k === "candy") { const c = ["#ff6f9a", "#6fc8f0", "#ffd05c"][Math.floor(v * 3)]!; rr(g, x - 1.2, y - 20, 2.4, 21, 1, "#fff"); el(g, x, y - 24, 8, 8, c); g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.beginPath(); for (let a = 0; a < 12; a += 0.4) g.lineTo(x + Math.cos(a) * a * 0.6, y - 24 + Math.sin(a) * a * 0.6); g.stroke(); }
    else if (k === "stone" || k === "brick") { if (v < 0.35) tuft(g, x, y, "#7a9a4c", i); else if (v < 0.6) pebble(g, x, y, mix(t.body, "#b0a898", 0.5), i); else if (t.backdrop === "cueva" || t.critters === "sea" || t.backdrop === "cristal") shard(g, x, y, t.accent, i); }
    else if (k === "sidewalk" && v < 0.3) tuft(g, x, y, "#6f9a48", i);
    else if (k === "rug" && v < 0.28) { el(g, x, y - 5, 6, 6, hg(g, x - 6, x + 6, light(t.accent, 0.4), t.accent)); li(g, [x - 5, y - 6, x, y - 3, x + 5, y - 6], "#fff4e0", 1.5); }
    else if (k === "wood" && v < 0.14) paw(g, x, y + 4, 3, al("#3a1e0c", 0.35));
  }
}
function tuft(g: G, x: number, y: number, c: string, s: number) {
  for (let j = 0; j < 7; j++) { const a = (j - 3) * 0.24 + (hash(s + j) - 0.5) * 0.2, h = 10 + hash(s * 3 + j) * 9; pa(g, `M${x + j - 4.6} ${y + 2} Q${x + j - 3 + Math.sin(a) * h * 0.4} ${y - h * 0.6} ${x + j - 3 + Math.sin(a) * h} ${y - h * Math.cos(a)} Q${x + j - 1 + Math.sin(a) * h * 0.3} ${y - h * 0.4} ${x + j - 1.2} ${y + 2} Z`, j % 3 === 0 ? dark(c, 0.3) : j % 3 === 1 ? c : light(c, 0.32)); }
}
function flower(g: G, x: number, y: number, h: number, c: string) {
  li(g, [x, y + 2, x + 1, y - h * 0.5, x, y - h], "#4f8a3c", 1.3); el(g, x + 2.4, y - h * 0.4, 2.6, 1.1, "#5f9c44", -0.5);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; el(g, x + Math.cos(a) * 2.3, y - h + Math.sin(a) * 2.1, 1.9, 1.7, i < 2 ? dark(c, 0.15) : c); } el(g, x, y - h, 1.4, 1.3, "#f0a83c");
}
function pebble(g: G, x: number, y: number, c: string, s: number) {
  for (let j = 0; j < 2; j++) { const r = 4 + hash(s + j) * 4; el(g, x + j * 9, y - r * 0.3, r, r * 0.7, vg(g, y - r, y + r * 0.4, light(c, 0.45), c, dark(c, 0.35))); }
}
function shard(g: G, x: number, y: number, c: string, s: number) {
  for (const [dx, h, r] of [[-5, 11, -0.3], [4, 13, 0.25], [0, 19, 0]] as const) { const q = h * (0.8 + hash(s + dx) * 0.4); g.save(); g.translate(x + dx, y + 2); g.rotate(r); po(g, [-3, 0, -2.6, -q * 0.7, 0, -q, 0, 0], light(c, 0.5)); po(g, [0, 0, 0, -q, 2.6, -q * 0.7, 3, 0], dark(c, 0.15)); g.restore(); }
}
