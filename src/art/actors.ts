// Personajes: recortes ilustrados movidos como marionetas (balanceo, estirar y
// aplastar).
import { type Boss, type Buddy, CAGE_HIGH, cageX, type Engine, FAVORITE, type Hero, type Human, otherHero, PH, PUDDLE_LIFE, type Puddle, PW, RESCUE_LEVEL, seatX, type Shot } from "../engine";
import { attackOf, grown, hidden, isAir } from "../ataques";
import type { Enemy, EnemyType, Pickup } from "../level";
import { type BossKind, chapterOf, type Theme } from "../themes";
import { worst } from "../traviesos";
import { imageNow } from "./images";
import { al, dark, el, type G, glow, light, li, pa, paw, po, put, rg, rr, shadow, sprite, type Sprite, star, vg } from "./paint";
import { codeItem } from "./props";

/** Recorte a la altura pedida, apoyado en el centro de la base. */
export function cut(name: string, h: number, anchor: "feet" | "center" = "feet", ink = 0): Sprite | null {
  const img = imageNow(name);
  if (!img) return null;
  const w = (img.width / img.height) * h;
  const m = 1 + ink;
  return sprite(`img${name}${h}${anchor}`, w + m * 2, h + m * 2, w / 2 + m, anchor === "feet" ? h + m : h / 2 + m, (g) => {
    g.imageSmoothingQuality = "high";
    g.drawImage(img, -w / 2, anchor === "feet" ? -h : -h / 2, w, h);
  }, ink ? { outline: ink, rim: 0, shade: 0, ink: "#4a2410" } : { raw: true });
}
/** Alto de un recorte respecto a otro de la misma lámina, para no cambiar de talla. */
function ratio(name: string, base: string): number {
  const a = imageNow(name), b = imageNow(base);
  return a && b ? a.height / b.height : 1;
}

/* ---------- traviesos ---------- */
/** Cada capítulo tiene sus nueve, trav-<capítulo>-<tipo>, y los que se mezclan se llaman amigo-<nombre>. */
const travName = (level: number, t: EnemyType, who?: string) => who ? (/^\d/.test(who) ? `trav-${who}` : `amigo-${who}`) : `trav-${String(chapterOf(level) + 1).padStart(2, "0")}-${t}`;
/** Alto de cada uno: los muy alargados se dibujan más bajos para que todos pesen parecido. */
function travTall(name: string): number {
  const img = imageNow(name), a = img ? img.width / img.height : 1;
  return Math.max(28, Math.min(47, Math.sqrt(1720 / a)));
}

export function drawEnemy(g: G, e: Enemy, t: number, level: number) {
  const name = e.minion ? "gatonegro" : travName(level, e.type, e.who), tall = e.minion ? 36 : travTall(name);
  const a = attackOf(level, e), cx = e.x + e.w / 2, by = e.y + e.h, air = isAir(e), m = a.move.k, go = e.act === 2;
  const roll = go && (m === "rueda" || (m === "salto" && "roll" in a.move && !!a.move.roll) || (m === "circulo" && !air));
  if (hidden(e, a)) {
    if (a.move.k === "topo" && a.move.skin === "aleta") { // la aleta cortando el agua
      const d = e.dir, y = e.floor + 1; g.globalAlpha = 0.85; el(g, cx, y, 30, 6, "#5ab0e0"); el(g, cx - d * 8, y - 1, 20, 3.4, "#e8f8ff"); g.globalAlpha = 1;
      po(g, [cx - d * 15, y, cx - d * 9, y - 31, cx + d * 15, y], "#2a3a4c"); po(g, [cx - d * 11, y - 1, cx - d * 7.6, y - 26, cx + d * 10.6, y - 1], "#7f9db8"); return;
    }
    if (a.move.k === "topo" && a.move.skin === "baba") { const k = Math.sin(t * 16) * 3; el(g, cx, e.floor, 25 + k, 8, "#2f7a1c"); el(g, cx, e.floor - 1.5, 22 + k, 6, "#8ae04a"); for (const d of [-7, 6]) { el(g, cx + d, e.floor - 7, 4, 4.4, "#ffffff"); el(g, cx + d + e.dir, e.floor - 7, 1.9, 2.2, "#1a2a10"); } return; }
    if (m === "camuflaje") { const c = cut(name, tall); if (c) { g.globalAlpha = 0.13 + Math.sin(t * 9) * 0.05; put(g, c, cx, by + 1, e.dir, 1); g.globalAlpha = 1; } return; }
    if (m === "topo") { const k = Math.sin(t * 40) * 1.5; el(g, cx, e.floor + 1, 22, 7, "#5e3c1e"); for (const d of [-10, 0, 10]) el(g, cx + d + k, e.floor - 4 - Math.abs(Math.sin(t * 22 + d)) * 4, 6.5, 5, d ? "#8a5c34" : "#a8794a"); }
    return;
  }
  const s = cut(name, tall, roll ? "center" : "feet");
  if (!s) return;
  if (!air && e.y > e.homeY - 120) shadow(g, cx, e.floor + 2, e.w * 0.8, 0.36 * Math.max(0.3, 1 - (e.homeY - e.y) / 140));
  const dir = e.dir, q = e.squash * 0.22, big = grown(e, a), danger = worst(a);
  let sx = dir * (1 + q), sy = 1 - q, rot = 0, ox = 0, oy = 1;
  if (e.act === 1) { // se encoge y tiembla; los letales, además, brillan en rojo
    ox = Math.sin(t * 54) * (danger === 2 ? 2.2 : 1.3); sx *= 1.1; sy *= 0.86; rot = -0.07 * dir;
    if (danger === 2) glow(g, cx, by - tall * 0.5, tall * (0.9 + Math.sin(t * 20) * 0.12), "#ff2a2a", 0.75);
  } else if (roll) { put(g, s, cx, by - (tall * big) / 2, dir * big, big, dir * e.actT * (m === "circulo" ? 11 : 15)); return; }
  else if (go) {
    if (m === "trompo") { sx = Math.cos(e.actT * 24) * 1.05; sy *= 0.86; for (const d of [-1, 1]) li(g, [cx + d * 14, by - 5, cx + d * 30, by - 5 - Math.sin(t * 30) * 2], "rgba(255,255,255,.75)", 2.4); }
    else if (m === "panza") { rot = 1.32 * dir; ox = -dir * tall * 0.42; oy = -9; for (let i = 1; i < 4; i++) li(g, [cx - dir * (22 + i * 8), by - i * 7, cx - dir * (40 + i * 9), by - i * 7], "rgba(220,246,255,.85)", 2.4); }
    else if (m === "envion") { const back = e.actT < 0.32; rot = (back ? -0.16 : 0.24) * dir; if (!back) sx *= 1.1; }
    else if (m === "infla") { const w = Math.sin(t * 30) * 0.03; sx = dir * big * (1 + w); sy = big * (1 - w); }
    else if (m === "acecho") { const fall = e.actT > 0.95; sy *= fall ? 1.2 : 1 + Math.sin(e.actT * 26) * 0.06; sx *= fall ? 0.84 : 1; rot = fall ? 0.5 * dir : 0; if (fall) for (const d of [-9, 0, 9]) li(g, [cx + d, by - tall - 4, cx + d, by - tall - 24], "rgba(255,255,255,.7)", 2.2); }
    else if (m === "camuflaje") rot = Math.sin(Math.min(1, (e.actT - 0.85) * 4) * Math.PI) * 0.4 * dir;
    else if (m === "parpadea") { g.globalAlpha = Math.min(1, 0.25 + (e.actT % (a.time / 3)) * 5); }
    if (m === "salto" || m === "aplasta" || m === "topo") { const k = Math.max(-0.2, Math.min(0.2, -e.vy / 2600)); sx *= 1 - k; sy *= 1 + k; rot = -Math.max(-0.3, Math.min(0.3, -e.vy / 1500)) * dir; }
    else if (m === "carrera" || m === "picotazos") { rot = 0.1 * dir; sx *= 1.09; for (let i = 1; i < 4; i++) li(g, [cx - dir * (20 + i * 7), by - 4 - i * 8, cx - dir * (34 + i * 9), by - 4 - i * 8], danger === 2 ? "rgba(255,110,80,.8)" : "rgba(255,255,255,.6)", 2.2); }
    else if (m === "picada") rot = Math.max(-0.6, Math.min(0.6, e.vy / 420)) * dir;
    else if (m === "mece") rot = Math.sin(e.actT * 12.6) * 0.3;
    else if (m === "quieto") { const k = Math.max(0, 1 - e.actT * 4); sx *= 1 + k * 0.2; sy *= 1 - k * 0.12; ox = -dir * k * 5; } // retroceso
  } else if (air) { const f = Math.sin(e.t * 12); sx *= 1 - f * 0.05; sy *= 1 + f * 0.06; rot = dir * (0.04 + Math.sin(e.t * 3) * 0.05); oy = 5; }
  else if (e.type === "jumper") { const k = Math.max(-0.14, Math.min(0.14, -e.vy / 2600)); sx *= 1 - k; sy *= 1 + k; }
  else { const w = Math.sin(e.t * (6 + Math.abs(e.vx) * 0.05)); oy -= Math.abs(w) * 2.4; rot = w * 0.06; }
  put(g, s, cx + ox, by + oy, sx, sy, rot);
  g.globalAlpha = 1;
  if (e.act === 1) alarm(g, cx, by - tall - 8, danger, t);
}
/** El aviso: blanco si solo molesta, amarillo si quita un corazón y doble rojo si es letal. */
function alarm(g: G, x: number, y: number, danger: 0 | 1 | 2, t: number) {
  const k = 1 + Math.sin(t * 26) * 0.14, c = danger === 2 ? "#ff3a2c" : danger ? "#ffcf2e" : "#ffffff";
  g.save(); g.translate(x, y); g.scale(k, k);
  for (const d of danger === 2 ? [-5.5, 5.5] : [0]) { rr(g, d - 4.4, -18, 8.8, 14.5, 4, "#3a1a10"); el(g, d, 0.5, 4.6, 4.6, "#3a1a10"); rr(g, d - 2.6, -16.2, 5.2, 11, 2.6, c); el(g, d, 0.5, 2.9, 2.9, c); }
  g.restore();
}

/* ---------- jefes ---------- */
const BOSS_TALL: Record<BossKind, number> = {
  cortacesped: 104, gatojefe: 122, murcielago: 112, galletero: 128, pinata: 126, guardian: 124, pulpo: 122, reloj: 126, bruja: 118, reygato: 146,
};
export function drawBoss(g: G, b: Boss, t: number, groundY: number) {
  const cx = b.x + b.w / 2;
  const by = b.y + b.h;
  const away = b.state === "gone";
  if (away && b.t > 1.6) return;
  const s = cut(`jefe-${b.kind}`, BOSS_TALL[b.kind]);
  if (!s) return;
  const air = groundY - by;
  shadow(g, cx, groundY + 2, 62 * Math.max(0.4, 1 - air / 320), 0.5 * Math.max(0.4, 1 - air / 320));
  const q = b.squash * 0.2;
  let sx = b.face * (1 + q);
  let sy = 1 - q;
  let rot = 0;
  let dx = 0;
  let dy = 0;
  if (b.state === "tell") { dx = Math.sin(t * 52) * 2.6; sy *= 0.95; sx *= 1.04; }
  else if (b.state === "charge") { rot = b.face * 0.1; dy = -Math.abs(Math.sin(t * 19)) * 5; }
  else if (b.state === "tired") { rot = Math.sin(t * 5) * 0.08; sy *= 0.9 + Math.sin(t * 4) * 0.02; sx *= 1.05; }
  else if (b.state === "hit") { dx = Math.sin(t * 60) * 5; rot = Math.sin(t * 22) * 0.16; }
  else if (b.state === "hover" || b.state === "dive" || b.state === "potion") { rot = Math.sin(t * 5) * 0.05; sx *= 1 + Math.sin(t * 15) * 0.05; }
  else if (b.state === "ink") { const k = Math.min(1, b.t / 0.45); if (b.count) { sx *= 1.06; sy *= 0.94 + Math.sin(t * 24) * 0.03; } else { sx *= 1 + k * 0.16; sy *= 1 + k * 0.1; dx = Math.sin(t * 40) * k * 2; } }
  else if (b.state === "time") { rot = Math.sin(t * 30) * 0.12; dy = -Math.abs(Math.sin(t * 15)) * 6; }
  else if (b.state === "cats") { dy = -Math.abs(Math.sin(t * 11)) * 9; sy *= 1 + Math.sin(t * 22) * 0.04; }
  else if (b.state === "armor") { dx = b.count >= 3 ? Math.sin(t * 46) * 2 : 0; sy *= 0.94; }
  else if (away) { dy = -b.t * b.t * 190; rot = b.t * 9; g.globalAlpha = Math.max(0, 1 - b.t / 1.5); sx *= 1 - b.t * 0.3; sy *= 1 - b.t * 0.3; }
  else { const k = Math.sin(t * 3.2); sy *= 1 + k * 0.025; sx *= 1 - k * 0.02; }
  put(g, s, cx + dx, by + 3 + dy, sx, sy, rot);
  if (b.state === "hit" && Math.floor(t * 20) % 2) { g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.55; put(g, s, cx + dx, by + 3 + dy, sx, sy, rot); g.globalCompositeOperation = "source-over"; }
  g.globalAlpha = 1;
  if (b.state === "armor") drawArmor(g, cx + dx, by + 3, b, t);
  if (b.state === "tired") for (let i = 0; i < 5; i++) { const a = t * 3.4 + (i * 6.28) / 5; star(g, cx + Math.cos(a) * 42, by - s.h * 0.92 + Math.sin(a) * 10, 7 + Math.sin(a) * 1.6, i % 2 ? "#ffe066" : "#fff6c8", t * 4); }
  if (b.state === "tell") { const k = 1 + Math.sin(t * 18) * 0.14; g.save(); g.translate(cx, by - s.h - 12); g.scale(k, k); rr(g, -4, -24, 8, 16, 4, "#ffdf4a"); el(g, 0, -2, 4.4, 4.4, "#ffdf4a"); g.restore(); }
}

/** Placas de la coraza del Guardián mirando a la derecha: [x, y, radio, giro]. La cabeza queda fuera. Se separan y brillan al agrietarse. */
const PLATES: [number, number, number, number][] = [
  [-54, -18, 23, 0.2], [-14, -14, 21, 1.1], [26, -16, 22, 2.3], [58, -15, 19, 0.9], [-60, -52, 21, 1.4], [-30, -48, 26, 0.7], [8, -42, 25, 1.9], [-44, -80, 21, 2.8], [-12, -80, 20, 2.1], [40, -40, 17, 0.4],
];
function drawArmor(g: G, x: number, y: number, b: Boss, t: number) {
  const grow = Math.min(1, b.t / 0.25);
  glow(g, x, y - 55, 86, "#ff9a30", 0.12 + b.count * 0.16 + Math.sin(t * 9) * 0.04);
  PLATES.forEach(([px, py, r, a], i) => {
    const s = sprite(`placa${i}`, r * 2 + 12, r * 2 + 12, r + 6, r + 6, (k) => {
      const n = 7, p: string[] = [];
      for (let j = 0; j < n; j++) { const q = a + (j / n) * 6.283, d = r * (0.84 + ((i * 7 + j * 13) % 10) / 60); p.push(`${j ? "L" : "M"}${(Math.cos(q) * d).toFixed(1)} ${(Math.sin(q) * d).toFixed(1)}`); }
      pa(k, p.join(" ") + " Z", vg(k, -r, r, "#c9c3b0", "#938d7c", "#5b564c"), "#2f2922", 2.6);
      li(k, [-r * 0.5, -r * 0.35, -r * 0.1, -r * 0.5, r * 0.3, -r * 0.42], "rgba(255,255,240,.55)", 2.4);
      li(k, [-r * 0.3, r * 0.3, r * 0.1, r * 0.12, r * 0.42, r * 0.34], "rgba(40,34,28,.45)", 1.6);
    });
    const out = 1 + b.count * 0.045;
    put(g, s, x + px * out * b.face, y + py * out * 0.98, grow, grow, Math.sin(t * 30 + i) * 0.012 * b.count);
  });
  // grietas encendidas: una más por cada pisotón
  const cracks = [[-34, -98, -26, -74, -40, -56, -22, -34], [-70, -46, -52, -36, -58, -20, -40, -6], [16, -66, 6, -46, 18, -30, 8, -8]];
  for (let i = 0; i < Math.min(3, b.count); i++) { const c = cracks[i]!.map((v, j) => (j % 2 ? v + y : v * b.face + x)); li(g, c, "rgba(255,120,20,.55)", 8); li(g, c, "#ffd873", 3); }
}

/** Charco de poción: avisa al crecer, burbujea y se seca. */
export function drawPuddle(g: G, d: Puddle, t: number, groundY: number) {
  const k = Math.min(1, d.t / 0.3) * Math.min(1, (PUDDLE_LIFE - d.t) / 0.45);
  if (k <= 0) return;
  const w = (d.w / 2 + 5) * k;
  glow(g, d.x, groundY - 4, 48 * k, "#ff7a2c", 0.5 + Math.sin(t * 8) * 0.1);
  el(g, d.x, groundY + 2, w, 6.5 * k, "#8a2410"); el(g, d.x, groundY + 0.5, w * 0.94, 5 * k, "#ff7a24"); el(g, d.x - w * 0.2, groundY - 1, w * 0.5, 2 * k, "#ffd06a");
  for (let i = 0; i < 4; i++) {
    const p = (t * 1.3 + i * 0.27 + d.x * 0.01) % 1, bx = d.x + (i - 1.5) * w * 0.44;
    g.globalAlpha = (1 - p) * k; el(g, bx, groundY - p * 24, 4.2 - p * 2, 4.2 - p * 2, "#ffb04a"); el(g, bx - 1, groundY - p * 24 - 1, 1.2, 1.2, "#fff4d0");
  }
  g.globalAlpha = 1;
}

/* ---------- proyectiles ---------- */
export function drawShot(g: G, s: Shot, t: number, th: Theme, groundY: number) {
  if (s.warn > 0) { // aviso de lluvia en el suelo
    const k = 1 - s.warn / 0.7;
    g.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 14));
    el(g, s.x, groundY + 1, 12 + k * 14, 4 + k * 2, "#ff4a4a"); g.globalAlpha = 1;
    return;
  }
  if (s.kind === "wave") {
    const d = Math.sign(s.vx);
    put(g, sprite("wave" + th.accent, 50, 40, 25, 34, (k) => { pa(k, "M-20 2 C-12 -4 -8 -26 8 -24 C18 -22 16 -12 10 -12 C14 -6 18 -2 20 2 Z", vg(k, -26, 2, "#ffffff", light(th.accent, 0.45), th.accent)); }), s.x, groundY + 1, d, 1 + Math.sin(t * 20) * 0.1);
    return;
  }
  if (s.kind === "potion") {
    glow(g, s.x, s.y, 24, "#ff8a30", 0.6);
    put(g, sprite("pocion", 34, 42, 17, 22, (k) => {
      el(k, 0, 5, 12, 12, "#3a1c10"); el(k, 0, 5, 10.2, 10.2, "#e8f4f0"); pa(k, "M-9.6 3 Q-4 0 0 3 T9.6 3 A10 10 0 0 1 -9.6 3 Z", vg(k, 2, 15, "#ffb040", "#f0601c")); rr(k, -4.5, -13, 9, 9, 2, "#3a1c10"); rr(k, -3, -12, 6, 8, 1, "#dcece8"); rr(k, -4.5, -18, 9, 6, 2, "#9a6236"); el(k, -4, 1, 2, 3.4, "#ffffff");
    }), s.x, s.y, 1, 1, Math.sin(t * 9) * 0.35);
    return;
  }
  if (s.kind === "rock") {
    put(g, sprite("roca", 36, 36, 18, 18, (k) => { pa(k, "M-12 -5 L-4 -13 L9 -10 L13 1 L7 12 L-6 11 L-13 4 Z", vg(k, -13, 12, "#c9c3b0", "#8a8474", "#57524a"), "#2f2922", 2.4); li(k, [-5, -6, 2, -1, -1, 6], "#ffb04a", 2.2); }), s.x, s.y, 1, 1, s.rot * 1.4);
    return;
  }
  put(g, sprite("shotboss" + th.accent, 40, 40, 20, 20, (k) => {
    star(k, 0, 0, 15, rg(k, 3, -4, 1, 16, "#ffe6a0", th.accent, dark(th.accent, 0.4)), 0, 0.72, 8); el(k, 0, 0, 7, 7, light(th.accent, 0.5)); paw(k, 0, 0, 4, dark(th.accent, 0.4));
  }), s.x, s.y, 1, 1, s.rot);
}

/* ---------- objetos ---------- */
const ITEM: Record<Pickup["kind"], [string, number, string]> = {
  gem: ["obj-hueso", 25, "#ffe2a0"], golden: ["obj-oro", 46, "#ffd040"], star: ["obj-estrella", 42, "#ffd040"], heart: ["obj-corazon", 30, "#ff8fa8"],
  wings: ["obj-alas", 34, "#bfe8ff"], shield: ["obj-escudo", 36, "#a8f0b0"], magnet: ["obj-iman", 34, "#ff9a9a"], speed: ["obj-rayo", 36, "#ffe070"],
};
export function itemSprite(kind: Pickup["kind"]): Sprite {
  const [name, h] = ITEM[kind];
  return cut(name, h, "center", 1.3) ?? sprite("code" + kind, 52, 52, 26, 26, (g) => codeItem(g, kind));
}
export function drawPickup(g: G, p: Pickup, t: number) {
  const a = t * 3 + p.phase;
  const y = p.y + Math.sin(a) * 3;
  const s = itemSprite(p.kind);
  if (p.kind === "gem") { glow(g, p.x, y, 19, "#ffe2a0", 0.4); put(g, s, p.x, y, 1, 1, Math.sin(a * 0.7) * 0.16); return; }
  const big = p.kind === "star" || p.kind === "golden";
  glow(g, p.x, y, (big ? 46 : 32) + Math.sin(a * 1.6) * 3, ITEM[p.kind][2], 0.62);
  if (!big && p.kind !== "heart") { g.globalAlpha = 0.5; el(g, p.x, y, 23, 23, al("#ffffff", 0.35)); g.globalAlpha = 1; g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 1.6; g.beginPath(); g.arc(p.x, y, 23, 0, 6.3); g.stroke(); }
  const k = 1 + Math.sin(a * 1.6) * 0.045;
  put(g, s, p.x, y, k, k, big ? Math.sin(a * 0.6) * 0.14 : 0);
}
export function drawCrate(g: G, x: number, y: number, used: boolean, bump: number, t: number) {
  const dy = -Math.sin(bump * Math.PI) * 9;
  const s = cut("obj-caja", 36, "feet", 1) ?? sprite("crate", 44, 44, 22, 38, (k) => { rr(k, -16, -32, 32, 32, 5, vg(k, -32, 0, "#e0a45c", "#b87838", "#80481c")); k.strokeStyle = "#8a5426"; k.lineWidth = 4; k.strokeRect(-13.5, -29.5, 27, 27); paw(k, 0, -17, 8, "#fff2d0"); });
  if (!used) glow(g, x + 16, y + 16, 27 + Math.sin(t * 3) * 2, "#ffdf90", 0.3);
  g.globalAlpha = used ? 0.55 : 1;
  put(g, s, x + 16, y + 33 + dy);
  g.globalAlpha = 1;
}
export function drawCheckpoint(g: G, x: number, y: number, active: boolean, t: number) {
  const s = cut("obj-bebedero", 62);
  if (!s) return;
  shadow(g, x, y + 2, 32, 0.4);
  if (active) glow(g, x, y - 26, 46 + Math.sin(t * 3) * 3, "#8ff0ff", 0.5);
  g.globalAlpha = active ? 1 : 0.86;
  put(g, s, x, y + 2, 1, active ? 1 + Math.sin(t * 4) * 0.015 : 1);
  g.globalAlpha = 1;
  if (active) for (let i = 0; i < 4; i++) { const k = (t * 0.8 + i * 0.25) % 1; el(g, x + Math.sin(i * 2.6) * 12 * k, y - 34 - k * 26 + k * k * 24, 2.4 * (1 - k), 2.4 * (1 - k), "#e0faff"); }
}
export function drawGoal(g: G, x: number, y: number, t: number) {
  const s = cut("obj-caseta", 112);
  if (!s) return;
  const cx = x + 30;
  glow(g, cx, y - 50, 120 + Math.sin(t * 2) * 5, "#ffd890", 0.6);
  shadow(g, cx, y + 2, 66, 0.45);
  put(g, s, cx, y + 3);
  for (let i = 0; i < 4; i++) { const k = (t * 0.35 + i * 0.25) % 1; g.globalAlpha = Math.sin(k * Math.PI) * 0.9; put(g, itemSprite("heart"), cx + Math.sin(t * 1.3 + i * 2) * 26, y - 70 - k * 62, 0.42, 0.42); }
  g.globalAlpha = 1;
}

/* ---------- Kira y Nina ---------- */
export type Pose = "quieta" | "corre1" | "corre2" | "corre3" | "salta" | "cae" | "golpe";
const TALLNESS: Record<Hero, number> = { kira: 52, nina: 45 };
/** Centro de la cabeza en cada pose, medido desde los pies (para el casco de burbuja). */
const HEAD: Record<Hero, Record<Pose, [number, number]>> = {
  kira: { quieta: [17, -42], corre1: [21, -31], corre2: [19, -33], corre3: [19, -33], salta: [13, -44], cae: [20, -29], golpe: [15, -41] },
  nina: { quieta: [14, -37], corre1: [22, -26], corre2: [21, -30], corre3: [18, -33], salta: [16, -43], cae: [19, -29], golpe: [10, -43] },
};
const helmetSprite = () => sprite("casco", 50, 50, 25, 25, (k) => { el(k, 0, 0, 20, 20, rg(k, 6, -8, 2, 22, "rgba(255,255,255,.55)", "rgba(190,240,255,.16)", "rgba(190,240,255,.34)")); k.strokeStyle = "rgba(255,255,255,.75)"; k.lineWidth = 1.6; k.beginPath(); k.arc(0, 0, 19.5, 0, 6.3); k.stroke(); el(k, 8, -9, 4.4, 2.4, "rgba(255,255,255,.9)", -0.7); }, { raw: true });
interface Move { vx: number; vy: number; face: 1 | -1; onGround: boolean; runT: number; squash: number; hurt: boolean; fly: boolean; swim: boolean; dash: boolean; stroke: boolean; skid: boolean }

/** Elige la pose según el movimiento y dibuja a la perrita apoyada en (cx, feet). */
function drawDog(g: G, hero: Hero, cx: number, feet: number, m: Move, t: number, behind?: (dy: number) => void) {
  const speed = Math.abs(m.vx);
  let pose: Pose = "quieta";
  let rot = 0;
  let sx = 1 + m.squash * 0.5;
  let sy = 1 - m.squash;
  let dy = 0;
  if (m.hurt) { pose = "golpe"; rot = -0.12; }
  else if (m.fly) { pose = m.vy < 40 ? "salta" : "cae"; rot = Math.max(-0.35, Math.min(0.5, m.vy / 950)); }
  else if (m.swim && !m.onGround) { pose = m.stroke || Math.floor(t * 5) % 2 ? "corre2" : "corre1"; rot = Math.max(-0.5, Math.min(0.4, m.vy / 620)); }
  else if (!m.onGround) { pose = m.vy < 60 ? "salta" : "cae"; rot = Math.max(-0.14, Math.min(0.2, m.vy / 3400)); }
  else if (speed > 40 || m.dash) {
    // al trote alterna pasos cortos; a toda velocidad, galope: estirada y recogida
    const f = (m.runT * 0.72) % 2;
    const long = f < 1;
    pose = speed > 170 ? (long ? "corre1" : "corre2") : long ? "corre3" : "quieta";
    dy = -Math.sin((f % 1) * Math.PI) * (long ? 5 : 1.5);
    rot = m.skid ? -0.16 : long ? -0.05 : 0.05;
  } else { const k = Math.sin(t * 2.6); sy *= 1 + k * 0.016; sx *= 1 - k * 0.01; }
  const s = cut(`${hero}-${pose}`, TALLNESS[hero] * ratio(`${hero}-${pose}`, `${hero}-quieta`));
  if (!s) return;
  behind?.(dy);
  put(g, s, cx + m.face * 2, feet + 2 + dy, sx * m.face, sy, rot * m.face);
  if (!m.swim) return;
  const [hx, hy] = HEAD[hero][pose];
  const o = g.globalAlpha; g.globalAlpha = 1;
  put(g, helmetSprite(),
    cx + m.face * (2 + hx * Math.cos(rot) - hy * Math.sin(rot)), feet + 2 + dy + hx * Math.sin(rot) + hy * Math.cos(rot), m.face, 1);
  g.globalAlpha = o;
}

/** La amiga mientras ayuda. Parpadea cuando está a punto de irse. */
export function drawBuddy(g: G, eng: Engine, b: Buddy, t: number) {
  if (eng.friendT < 2.5 && !eng.won && Math.floor(t * 9) % 2) g.globalAlpha = 0.45;
  const cx = b.x + PW / 2, feet = b.y + PH;
  if (eng.data.theme.night) glow(g, cx, feet - 20, 54, "#ffe8b8", 0.42);
  if (b.onGround) shadow(g, cx, feet + 2, 28, 0.42);
  const fly = eng.mode === "flappy" || eng.mode === "jet";
  drawDog(g, otherHero(eng.hero), cx, feet, {
    vx: b.vx, vy: b.away ? -80 : b.vy, face: b.face, onGround: b.onGround, runT: b.runT, squash: 0, hurt: false, fly,
    swim: eng.data.theme.env === "agua" && eng.mode === "normal", dash: false, stroke: false, skid: false,
  }, t + 0.4, () => { if (fly) put(g, itemSprite("wings"), cx - 5, feet - 30, 0.9, 0.9 + Math.sin(t * 20) * 0.3); });
  g.globalAlpha = 1;
}

/** La perrita que espera: Nina sentada, Kira de pie; con casco donde no hay aire. */
export function drawResting(g: G, who: Hero, x: number, y: number, face: 1 | -1, sy: number, suit: boolean, standing = false) {
  const sitting = who === "nina" && !standing;
  const name = sitting ? "nina-sentada" : `${who}-quieta`;
  const s = cut(name, TALLNESS[who] * ratio(name, `${who}-quieta`));
  if (!s) return;
  put(g, s, x, y, face, sy);
  const [hx, hy] = sitting ? [14, -40] : HEAD[who].quieta;
  if (suit) put(g, helmetSprite(), x + hx * face, y + hy, face, 1);
}

/** Sentada junto a la caseta, dando saltitos cuando la otra llega. */
export function drawWaiting(g: G, eng: Engine, x: number, y: number, t: number) {
  const who = otherHero(eng.hero);
  const near = Math.abs(eng.px - x) < 360 || eng.won;
  const hop = near ? Math.abs(Math.sin(t * 7)) * (eng.won ? 15 : 7) : 0;
  const k = Math.sin(t * 2.4) * 0.014;
  shadow(g, x, y + 2, 28 - hop * 0.5, 0.42);
  drawResting(g, who, x, y + 2 - hop, eng.px > x ? 1 : -1, 1 + k, eng.data.theme.env === "agua", near && hop > 2);
  if (near) { g.globalAlpha = 0.9; const q = (t * 0.7) % 1; put(g, itemSprite("heart"), x + 6, y - 54 - q * 26, 0.45 * (1 - q * 0.4), 0.45 * (1 - q * 0.4)); g.globalAlpha = 1; }
}

/* ---------- los humanos ---------- */
type HumanPose = "saluda" | "abraza" | "sentado" | "carga";
const HUMAN_TALL = 118;
/** Cabezas de cada pose, desde los pies, para el casco de los niveles sin aire. */
const FACES: Record<Human, Record<HumanPose, [number, number, number][]>> = {
  el: { saluda: [[8, -96, 1.3]], abraza: [[0, -81, 1.3]], sentado: [[0, -75, 1.3]], carga: [[15, -98, 1.3], [-9, -84, 0.9]] },
  ella: { saluda: [[7, -95, 1.4]], abraza: [[-1, -77, 1.4]], sentado: [[2, -74, 1.4]], carga: [[5, -98, 1.4], [-15, -86, 0.9]] },
};
function drawHuman(g: G, who: Human, pose: HumanPose, x: number, y: number, t: number, suit: boolean) {
  const file = `${who}-${pose === "sentado" && who === "ella" ? "sentada" : pose}`;
  const s = cut(file, HUMAN_TALL * ratio(file, `${who}-saluda`));
  if (!s) return;
  const k = Math.sin(t * 2.2 + (who === "el" ? 0 : 1.4)) * 0.008;
  const sway = pose === "saluda" ? Math.sin(t * 6) * 0.018 : pose === "carga" ? Math.sin(t * 5) * 0.03 : 0;
  shadow(g, x, y + 2, 42, 0.42);
  put(g, s, x, y + 3, 1, 1 + k, sway);
  if (suit) for (const [hx, hy, r] of FACES[who][pose]) put(g, helmetSprite(), x + hx - hy * sway, y + 3 + hy, r, r);
}
function hearts(g: G, x: number, y: number, t: number, n: number) {
  for (let i = 0; i < n; i++) { const k = (t * 0.6 + i / n) % 1; g.globalAlpha = Math.sin(k * Math.PI); put(g, itemSprite("heart"), x + Math.sin(i * 2.4 + t) * 24, y - k * 54, 0.5, 0.5); }
  g.globalAlpha = 1;
}
/** ¿Está la protagonista en brazos? Entonces no se dibuja aparte. */
export const inArms = (eng: Engine) => eng.hugT > 0;

export function drawPicnic(g: G, eng: Engine, t: number) {
  const p = eng.data.picnic;
  if (!p) return;
  const suit = eng.data.theme.env !== "aire";
  if (eng.data.theme.night) glow(g, p.x, p.y - 40, 150, "#ffe2a8", 0.5);
  put(g, sprite("manta", 250, 40, 125, 14, (k) => {
    k.beginPath(); k.moveTo(-104, -3); k.lineTo(104, -3); k.lineTo(118, 11); k.lineTo(-118, 11); k.closePath(); k.save(); k.clip();
    k.fillStyle = "#fff4e4"; k.fillRect(-120, -4, 240, 18);
    for (let i = -7; i < 8; i++) { k.fillStyle = "rgba(226,62,76,.62)"; k.fillRect(i * 17 - 4, -4, 8.5, 18); }
    for (const y of [-3, 4.5]) { k.fillStyle = "rgba(226,62,76,.5)"; k.fillRect(-120, y, 240, 3.4); }
    k.restore();
  }, { shade: 0.5 }), p.x, p.y);
  const fav = FAVORITE[eng.hero];
  for (const who of ["el", "ella"] as const) {
    const x = seatX(eng.data, who);
    const near = Math.abs(eng.px + PW / 2 - x) < 330;
    const pose: HumanPose = who === fav ? (eng.hugT > 0 ? "carga" : eng.hugged ? "saluda" : near ? "abraza" : "sentado") : eng.hugT > 0 ? "saluda" : "sentado";
    drawHuman(g, who, pose, x, p.y, t, suit);
    if (who === fav && (eng.hugT > 0 || (near && !eng.hugged))) hearts(g, x, p.y - 96, t, eng.hugT > 0 ? 6 : 3);
  }
  put(g, sprite("cesta", 60, 60, 30, 52, (k) => {
    pa(k, "M-15 -16 C-15 -42 15 -42 15 -16", null, "#9c6634", 4); pa(k, "M-20 -18 L20 -18 L16 3 L-16 3 Z", vg(k, -18, 3, "#dca45c", "#a86c34"));
    for (let y = -14; y < 2; y += 5) li(k, [-18, y, 18, y], "rgba(90,48,16,.45)", 1.3); for (let x = -14; x < 16; x += 7) li(k, [x, -17, x * 0.85, 2], "rgba(90,48,16,.35)", 1.3);
    rr(k, -21, -21, 42, 6, 3, "#e8b870"); pa(k, "M-6 -20 Q4 -30 15 -19 L10 -11 Q3 -14 -4 -11 Z", "#ee5560");
  }), p.x, p.y + 6);
  // la otra perrita acompaña a su humano
  if (eng.friend && !eng.buddy) {
    const o = otherHero(eng.hero);
    drawResting(g, o, seatX(eng.data, FAVORITE[o]) + (o === "nina" ? 44 : -46), p.y + 4, o === "nina" ? -1 : 1, 1 + Math.sin(t * 3) * 0.015, eng.data.theme.env === "agua");
  }
}
/** Al final de cada capítulo los dos esperan junto a la caseta. */
export function drawFamily(g: G, eng: Engine, x: number, y: number, t: number) {
  const suit = eng.data.theme.env !== "aire";
  const fav = FAVORITE[eng.hero];
  const near = eng.won || Math.abs(eng.px - x) < 420;
  for (const [who, dx] of [["ella", -74], ["el", 0]] as const) {
    const hop = eng.won ? Math.abs(Math.sin(t * 6 + dx)) * 9 : 0;
    drawHuman(g, who, near && who === fav && !eng.won ? "abraza" : "saluda", x + dx, y - hop, t, suit);
    if (near) hearts(g, x + dx, y - 104, t + dx, 3);
  }
}

/** Jaula de Nina en el nivel del rescate. */
export function drawCage(g: G, eng: Engine, t: number) {
  const { data } = eng;
  if (data.level !== RESCUE_LEVEL || !data.arena || (eng.friend && !eng.rescued)) return;
  const x = cageX(data), ground = data.arena.groundY;
  const open = eng.rescued;
  const fallen = open ? eng.boss?.t ?? 9 : 0;
  const y = Math.min(ground, ground - CAGE_HIGH + fallen * fallen * 620); // al abrirse cae al suelo
  const swing = open ? (y === ground ? 0.42 : fallen * 0.6) : Math.sin(t * 1.5) * 0.035;
  if (!open) {
    for (let i = 0; i < 16; i++) { g.strokeStyle = i % 2 ? "#5a6474" : "#a8b4c4"; g.lineWidth = 2.2; g.beginPath(); g.ellipse(x, y - 94 - i * 10, 3.2, 5.6, 0, 0, 6.3); g.stroke(); }
    const s = cut("nina-sentada", TALLNESS.nina * ratio("nina-sentada", "nina-quieta"));
    if (s) put(g, s, x + 2, y - 4, eng.px < x ? -1 : 1, 1 + Math.sin(t * 3) * 0.02, swing);
  } else if (y === ground) shadow(g, x, y + 2, 50, 0.45);
  put(g, sprite("jaula", 110, 100, 55, 90, (k) => {
    for (let i = -2; i <= 2; i++) rr(k, i * 19 - 1.5, -70, 3, 68, 1.4, vg(k, -70, -2, "#e8eef4", "#8894a4", "#5a6474"));
    rr(k, -43, -8, 86, 10, 3, vg(k, -8, 2, "#b07a48", "#6f4524")); pa(k, "M-44 -66 Q0 -96 44 -66 Z", vg(k, -84, -66, "#f0705c", "#b8342c"), "#4a1a18", 1.6); rr(k, -46, -69, 92, 7, 3, "#8a5630"); el(k, 0, -84, 5, 5, "#ffc83d");
  }), x, y + 1, 1, 1, swing);
  if (!open) { rr(g, x - 9, y - 10, 18, 15, 4, "#ffc83d"); g.strokeStyle = "#8a6a1c"; g.lineWidth = 3; g.beginPath(); g.arc(x, y - 10, 6, Math.PI, 0); g.stroke(); el(g, x, y - 3, 2.2, 2.6, "#5a3a10"); }
}

/** Cabecita de la amiga asomada por una caja. */
export function drawPeek(g: G, eng: Engine, x: number, y: number, t: number) {
  const who = otherHero(eng.hero);
  const img = imageNow(`${who}-quieta`);
  if (!img) return;
  const s = sprite(`asoma${who}`, 34, 32, 17, 30, (k) => {
    k.imageSmoothingQuality = "high";
    const [sx, sy, sw, sh] = who === "nina" ? [0.48, 0, 0.52, 0.41] : [0.44, 0, 0.56, 0.37];
    const w = 31, h = (w * sh * img.height) / (sw * img.width);
    k.drawImage(img, sx * img.width, sy * img.height, sw * img.width, sh * img.height, -w / 2, -h, w, h);
  }, { raw: true });
  const up = 0.5 + Math.sin(t * 2.2 + x) * 0.5;
  glow(g, x, y - 8, 34, "#ff9ec0", 0.55);
  g.save(); g.beginPath(); g.rect(x - 24, y - 44, 48, 52); g.clip();
  put(g, s, x, y + 7 - up * 7);
  g.restore();
}

/** La protagonista, sea Kira o Nina. */
export function drawHero(g: G, eng: Engine, t: number) {
  const cx = eng.px + PW / 2;
  const feet = eng.py + PH;
  const fly = eng.mode === "flappy" || eng.mode === "jet";
  const swim = eng.data.theme.env === "agua" && !fly && eng.mode === "normal";
  // sombra en el suelo que tenga debajo
  let floor = Infinity;
  for (const s of eng.data.solids) if (cx > s.x - 4 && cx < s.x + s.w + 4 && s.y >= feet - 6 && s.y < floor) floor = s.y;
  for (const p of eng.data.platforms) if (cx > p.x - 4 && cx < p.x + p.w + 4 && p.y >= feet - 6 && p.y < floor) floor = p.y;
  if (floor < 900) { const k = Math.max(0.2, 1 - (floor - feet) / 300); shadow(g, cx, floor + 2, 26 * k + 6, 0.5 * k); }

  if (eng.data.theme.night) glow(g, cx, feet - 22, 62, "#ffe8b8", 0.42); // se distingue en la oscuridad
  if (eng.magnetT > 0) for (let i = 0; i < 2; i++) { const k = (t * 1.4 + i * 0.5) % 1; g.strokeStyle = `rgba(255,110,110,${(1 - k) * 0.6})`; g.lineWidth = 2.2; g.beginPath(); g.arc(cx, feet - 20, 52 - k * 24, 0, 6.3); g.stroke(); }
  if (eng.invuln > 0 && !eng.won && Math.floor(t * 14) % 2 === 0) g.globalAlpha = 0.4;
  drawDog(g, eng.hero, cx, feet, {
    vx: eng.vx, vy: eng.vy, face: eng.face, onGround: eng.onGround, runT: eng.runT, squash: eng.squash, hurt: eng.hurtT > 0.05,
    fly, swim, dash: eng.mode === "dash", stroke: eng.strokeT > 0.08, skid: eng.skid > 0.3,
  }, t, (dy) => {
    if (eng.wingsT > 0 || eng.mode === "flappy") put(g, cut("obj-alas", 40, "center") ?? itemSprite("wings"), cx - eng.face * 5, feet - 34 + dy, eng.face, 1 + Math.sin(t * (fly ? 22 : 13)) * 0.3);
    if (eng.mode === "jet") put(g, sprite("jet", 34, 24, 17, 12, (k) => { rr(k, -12, -7, 22, 14, 6, vg(k, -7, 7, "#ffffff", "#c8d4e4", "#7a88a0")); po(k, [10, -5, 16, 0, 10, 5], "#f0533f"); rr(k, -15, -5, 4, 10, 1, "#4a5468"); }), cx - 10, feet - 24);
  });
  g.globalAlpha = 1;
  if (eng.shieldT > 0) {
    const k = 1 + Math.sin(t * 6) * 0.04;
    put(g, sprite("bubble", 90, 90, 45, 45, (c) => { el(c, 0, 0, 41, 41, rg(c, 0, 0, 22, 41, "rgba(150,255,180,.05)", "rgba(120,240,160,.42)")); c.strokeStyle = "rgba(190,255,200,.95)"; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 40, 0, 6.3); c.stroke(); el(c, 17, -22, 9, 4.5, "rgba(255,255,255,.8)", -0.8); }, { raw: true }), cx, feet - 22, k, k);
  }
}

/** Nombres de todos los recortes que usa un nivel, para cargarlos antes. */
export function castFor(level: number, kinds: { type: EnemyType; who?: string }[], boss: BossKind | null, people: boolean): string[] {
  const list = kinds.map((e) => travName(level, e.type, e.who));
  for (const k of Object.values(ITEM)) list.push(k[0]);
  list.push("obj-caja", "obj-bebedero", "obj-caseta", "obj-pelota", "nina-sentada");
  for (const p of ["quieta", "corre1", "corre2", "corre3", "salta", "cae", "golpe"]) list.push(`kira-${p}`, `nina-${p}`);
  if (people) for (const p of ["el-saluda", "el-abraza", "el-sentado", "el-carga", "ella-saluda", "ella-abraza", "ella-sentada", "ella-carga"]) list.push(p);
  if (boss) list.push(`jefe-${boss}`);
  if (boss === "reygato") list.push("gatonegro"); // sus gatitos
  return [...new Set(list)];
}
