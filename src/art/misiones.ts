// Dibujo de las misiones: la rata, el perseguidor gigante, los cachorros, los relevos y la oscuridad.
import { type Engine, HERO_NAME, otherHero, PH, PW } from "../engine";
import { CHASER, THIEF } from "../misiones";
import { tr } from "../i18n";
import { cut, drawPickup, drawResting } from "./actors";
import { al, canvas, ctx2d, el, type G, glow, hg, li, light, pa, paw, po, put, rg, rr, shadow, sprite, star, vg } from "./paint";

/** Recortes de más que necesita la misión de un nivel. */
export const missionCast = (eng: Engine): string[] => (eng.m?.kind === "persecucion" ? [THIEF] : eng.m?.kind === "huida" ? [CHASER[eng.data.level]!.art] : []);

/* ---------- cachorros ---------- */
/** [pelo, sombra, orejas, mancha, pañuelo] */
const PUPS = [["#f6d8a0", "#d8a45c", "#c88440", "", "#ff5d6c"], ["#8a5a38", "#5e381e", "#4a2a16", "#f0d8b4", "#37c8b8"], ["#fbf3e6", "#d8c6ae", "#3a3038", "#3a3038", "#ffb627"], ["#3c3640", "#201c26", "#201c26", "#d8924a", "#7ec8f7"], ["#d87c3c", "#a8541e", "#8a4014", "#fbf0dc", "#b07af0"]] as const;
function pupSprite(i: number) {
  const [c, s, ear, spot, scarf] = PUPS[i % PUPS.length]!;
  return sprite(`cachorro${i % PUPS.length}`, 46, 44, 22, 40, (g) => {
    pa(g, "M-13 -14 C-20 -16 -20 -24 -16 -26 C-16 -21 -12 -20 -10 -18 Z", s); // cola
    for (const [x, k] of [[-9, s], [6, s], [-5, c], [10, c]] as const) rr(g, x - 3, -9, 6, 10, 3, k);
    el(g, 0, -13, 13, 8.5, vg(g, -22, -4, c, c, s));
    if (spot) el(g, -4, -16, 6, 4.5, spot);
    el(g, 9, -24, 10.5, 9.8, vg(g, -34, -14, light(c, 0.12), c, s)); // cabeza grande de cachorro
    if (spot && i % 5 !== 3) el(g, 12, -27, 4.4, 5, spot);
    el(g, 16.5, -20.5, 5, 4, i % 5 === 3 ? spot : light(c, 0.3)); el(g, 20, -22.4, 2.1, 1.7, "#2a1612");
    el(g, 11.8, -25.5, 2.5, 3, "#2a1612"); el(g, 12.7, -26.6, 0.95, 1.1, "#fff");
    li(g, [14, -17.8, 17, -16.8, 19, -18.2], "#5a2a20", 1.2);
    pa(g, "M2 -32 C-5 -33 -7 -22 -2 -17 C2 -18 5 -25 5 -30 Z", ear);
    pa(g, "M1 -16 C6 -12 12 -12 16 -15 L14 -11 C9 -9 4 -10 0 -13 Z", scarf);
  });
}
function drawPup(g: G, i: number, x: number, y: number, face: number, t: number, run: boolean, happy: boolean) {
  const hop = run ? Math.abs(Math.sin(t * 13 + i * 1.3)) * 5 : happy ? Math.abs(Math.sin(t * 7 + i)) * 11 : 0;
  shadow(g, x, y + 2, 18 - hop * 0.4, 0.34);
  put(g, pupSprite(i), x, y + 1 - hop, face, 1 + Math.sin(t * 4 + i) * 0.02, run ? Math.sin(t * 13 + i) * 0.07 * face : 0);
}

/* ---------- mundo ---------- */

/** Lo que va detrás de la perrita. */
export function drawMission(g: G, eng: Engine, t: number, seen: (x: number, w?: number) => boolean) {
  const m = eng.m;
  if (!m) return;
  const { data } = eng, th = data.theme, px = eng.px + PW / 2;
  if (m.kind === "rescate") {
    data.pups.forEach((p, i) => {
      if (m.found[i] || !seen(p.x - 60, 120)) return;
      glow(g, p.x, p.y - 18, 44 + Math.sin(t * 4) * 4, "#ffd1e0", 0.7);
      drawPup(g, i, p.x, p.y, px < p.x ? -1 : 1, t, false, Math.abs(px - p.x) < 240);
      if ((t + i) % 2.2 < 1.1) bubbleText(g, tr("¡Guau!"), p.x, p.y - 50);
    });
    // los encontrados van en fila por donde pasó ella; en la caseta saltan de alegría
    let k = 0;
    m.found.forEach((ok, i) => {
      if (!ok) return;
      k++;
      if (eng.won) { drawPup(g, i, data.goalX - 20 - k * 26, data.goalY, 1, t, false, true); return; }
      const q = m.trail[Math.max(0, m.trail.length - 1 - k * 9)];
      if (q) drawPup(g, i, q.x, q.y, q.f, t, Math.abs(eng.vx) > 40 || !eng.onGround, false);
    });
  } else if (m.kind === "persecucion") {
    const gone = m.got >= m.need;
    if (seen(m.x - 60, 120)) {
      const s = cut(THIEF, 44), air = Math.abs(Math.sin(t * 15)) * (m.vx > 60 ? 5 : 1), tired = m.wind <= 0 && !gone;
      if (!gone) { glow(g, m.x, m.y - 46, 40, "#ffe27a", 0.6); drawPickup(g, { x: m.x - m.face * 2, y: m.y - 54 - air, kind: "golden", taken: false, phase: 0 }, t); }
      if (m.cool > 0.4 && !gone) g.globalAlpha = 0.6 + Math.sin(t * 40) * 0.4;
      shadow(g, m.x, m.y + 2, 28, 0.4);
      if (s) put(g, s, m.x, m.y + 1 - air, m.face * (1 + (m.vx > 400 ? 0.12 : 0)), 1, (m.vx > 60 ? 0.12 + Math.sin(t * 15) * 0.06 : Math.sin(t * 9) * 0.1) * m.face);
      g.globalAlpha = 1;
      if (tired) for (let i = 0; i < 3; i++) { const q = (t * 1.6 + i / 3) % 1; el(g, m.x - 14 - q * 14, m.y - 34 - q * 16 + q * q * 20, 2.6, 3.6, "#8fdcff"); } // suda
      if (!gone && m.vx < 20 && m.cool <= 0 && t % 1.6 < 0.9) bubbleText(g, tr("¡Ji, ji!"), m.x, m.y - 80);
    }
    if (gone) drawPickup(g, { x: px - eng.face * 4, y: eng.py - 20, kind: "golden", taken: false, phase: 0 }, t);
  } else if (m.kind === "equipo") {
    data.relays.forEach((r, i) => {
      if (!seen(r.plate - 60, r.gate - r.plate + 120)) return;
      const next = i === m.got, c = next ? "#ffc83d" : "#a89a88";
      // huella que hay que pisar
      if (next) { glow(g, r.plate, r.y - 6, 50 + Math.sin(t * 5) * 6, "#ffe27a", 0.8); const b = Math.sin(t * 5) * 5; po(g, [r.plate - 13, r.y - 68 + b, r.plate + 13, r.y - 68 + b, r.plate, r.y - 49 + b], "#3b2416"); po(g, [r.plate - 9, r.y - 66 + b, r.plate + 9, r.y - 66 + b, r.plate, r.y - 53 + b], "#fff3c0"); }
      el(g, r.plate, r.y + 1, 25, 6.4, "#3b2416"); el(g, r.plate, r.y - 1 - (next ? 1.5 : 0), 22.5, 5, c); g.save(); g.translate(r.plate, r.y - 1.5 - (next ? 1.5 : 0)); g.scale(1, 0.42); paw(g, 0, 0, 9, next ? "#8a4a1a" : "#6a5c50"); g.restore();
      // verja
put(g, sprite(`verja${th.accent}`, 92, 176, 46, 170, (c) => {
        pa(c, "M-32 0 L-32 -118 C-30 -148 30 -148 32 -118 L32 0 Z", "#6a4426"); // puerta de tablones con arco
        for (let k = 0; k < 4; k++) rr(c, -26 + k * 13.2, -122 - (k === 1 || k === 2 ? 11 : 0), 12, 122 + (k === 1 || k === 2 ? 11 : 0), 2, hg(c, -26 + k * 13.2, -14 + k * 13.2, "#d09a5c", "#b87c40", "#94602e"));
        for (const y of [-104, -30]) { rr(c, -29, y, 58, 9, 3, th.accent); for (const x of [-22, 22]) el(c, x, y + 4.5, 2, 2, "#fff6dc"); }
        for (const x of [-38, 38]) { rr(c, x - 6, -140, 12, 140, 3, hg(c, x - 6, x + 6, "#8a5a32", "#c08a54", "#6a4426")); star(c, x, -148, 10, "#ffc83d"); }
        el(c, 0, -62, 17, 17, "#fff6dc"); paw(c, 0, -61, 11, "#8a4a1a");
      }), r.gate, r.y + 2);
    });
    if (m.sit && seen(m.sit.x - 40, 80)) {
      const near = eng.px - m.sit.x < 260;
      drawResting(g, m.sit.who, m.sit.x, m.sit.y, 1, 1 + Math.sin(t * 2.4) * 0.014, th.env === "agua", false);
      if (near) bubbleText(g, tr("¡Vamos, {name}!", { name: HERO_NAME[otherHero(m.sit.who)] }), m.sit.x, m.sit.y - 62);
    }
  } else if (m.kind === "huida") {
    const c = CHASER[data.level]!, tall = 210, s = cut(c.art, tall, c.rolls ? "center" : "feet");
    if (!s || !seen(m.x - 330, 380)) return;
    const hit = m.cool > 0, r = tall / 2, x = m.x - r * 0.84, run = Math.sin(t * 13);
    shadow(g, x, m.y + 4, 150, 0.5);
    glow(g, x, m.y - r, r * 1.5, "#ff3a2a", 0.35 + Math.sin(t * 8) * 0.1);
    if (c.rolls) put(g, s, x, m.y - r + 8 - Math.abs(run) * 5, 1, 1, m.x / (r * 0.95));
    else put(g, s, x, m.y + 4 - Math.abs(run) * 9, 1 + run * 0.03, 1 - run * 0.03, (hit ? -0.16 : 0.07) + run * 0.035);
    for (let i = 0; i < 7; i++) { const q = (t * 2.2 + i / 7) % 1; glow(g, x - r * 0.5 - q * 90, m.y - 6 - q * 26 * (i % 3), 12 + q * 26, "#f4e4c8", 0.5 * (1 - q)); }
  }
}

function bubbleText(g: G, text: string, x: number, y: number) {
  g.font = "800 13px 'Grandstander Variable', sans-serif"; g.textAlign = "center";
  const w = g.measureText(text).width + 16;
  rr(g, x - w / 2 - 1.6, y - 15.6, w + 3.2, 23.2, 11, "#3b2416"); po(g, [x - 6, y + 6, x + 6, y + 6, x, y + 15], "#3b2416");
  rr(g, x - w / 2, y - 14, w, 20, 10, "#fffdf4"); po(g, [x - 4, y + 5, x + 4, y + 5, x, y + 11], "#fffdf4");
  g.fillStyle = "#3b2416"; g.fillText(text, x, y + 1);
}

/* ---------- pantalla ---------- */

let night: HTMLCanvasElement | null = null;
/** Lo que va por delante de todo: la oscuridad, la flecha y el aviso del perseguidor. */
export function drawMissionFront(g: G, eng: Engine, w: number, h: number, scale: number, t: number) {
  const m = eng.m;
  if (!m || eng.area !== 0) return;
  const { data } = eng, sx = (x: number) => (x - eng.camX) * scale, sy = (y: number) => (y - eng.camY) * scale;
  const hx = sx(eng.px + PW / 2), hy = sy(eng.py + PH / 2);
  if (m.kind === "oscuras") {
    // un cuadrado con el agujero de luz y, alrededor, cuatro franjas negras: barato de dibujar
    if (!night) { night = canvas(256, 256); const k = ctx2d(night); k.fillStyle = rg(k, 128, 128, 30, 128, al("#05030f", 0), al("#05030f", 0.16), al("#05030f", 0.72), al("#05030f", 0.965)); k.fillRect(0, 0, 256, 256); }
    const R = Math.round((92 + 190 * (eng.won ? 1 : m.left) + Math.sin(t * 9) * 2.5) * scale), x = Math.round(hx - R), y = Math.round(hy - R), D = R * 2;
    g.fillStyle = al("#05030f", 0.965);
    if (y > 0) g.fillRect(0, 0, w, y);
    if (y + D < h) g.fillRect(0, y + D, w, h - y - D);
    if (x > 0) g.fillRect(0, Math.max(0, y), x, Math.min(h, y + D) - Math.max(0, y));
    if (x + D < w) g.fillRect(x + D, Math.max(0, y), w - x - D, Math.min(h, y + D) - Math.max(0, y));
    g.drawImage(night, x, y, D, D);
    // en lo negro brillan los ojos, los huesitos, los bebederos y la caseta
    const lost = (X: number, Y: number) => X > -20 && X < w + 20 && Math.hypot(X - hx, Y - hy) > R * 0.62;
    for (const e of data.enemies) {
      if (!e.alive) continue;
      const X = sx(e.x + e.w / 2), Y = sy(e.y + e.h * 0.3);
      if (!lost(X, Y) || (t * 0.7 + e.id * 0.37) % 1 > 0.94) continue;
      const c = e.act === 1 ? "#ff4a3a" : "#ffe45a";
      for (const d of [-5, 5]) { glow(g, X + d * scale, Y, 9 * scale, c, 0.7); el(g, X + d * scale, Y, 2.5 * scale, 3.2 * scale, c); el(g, X + d * scale, Y, 0.9 * scale, 2.4 * scale, "#1a0a10"); }
    }
    for (const p of data.pickups) { if (p.taken) continue; const X = sx(p.x), Y = sy(p.y); if (lost(X, Y)) glow(g, X, Y, (p.kind === "gem" ? 5 : 12) * scale, p.kind === "gem" ? "#fff0c0" : "#ffd34d", 0.45 + Math.sin(t * 3 + p.phase) * 0.2); }
    for (const c of data.checkpoints) { const X = sx(c.x), Y = sy(c.y - 30); if (lost(X, Y)) glow(g, X, Y, 34 * scale, "#37e0c8", 0.6); }
    const X = sx(data.goalX + 22), Y = sy(data.goalY - 40); if (lost(X, Y)) glow(g, X, Y, 70 * scale, "#ffb84a", 0.8);
  }
  let goal: [number, number] | null = null;
  if (m.kind === "rescate" && m.got < m.need) {
    let near = Infinity;
    data.pups.forEach((p, i) => { const d = Math.abs(p.x - eng.px); if (!m.found[i] && d < near) { near = d; goal = [p.x, p.y - 20]; } });
  } else if (m.kind === "persecucion" && m.got < m.need) goal = [m.x, m.y - 20];
  if (goal) {
    const [gx, gy] = goal as [number, number], X = sx(gx), Y = sy(gy);
    if (X < 30 || X > w - 30 || Y < 20) {
      const a = Math.atan2(Y - hy, X - hx), r = (56 + Math.sin(t * 7) * 4) * scale;
      g.save(); g.translate(hx + Math.cos(a) * r, hy + Math.sin(a) * r); g.rotate(a); g.scale(scale, scale);
      po(g, [-10, -13, 16, 0, -10, 13, -4, 0], "#3b2416"); po(g, [-6.5, -8.4, 11.5, 0, -6.5, 8.4, -1.4, 0], m.kind === "rescate" ? "#ff9ec0" : "#ffd34d"); g.restore();
    }
  }
  if (m.kind === "huida" && !eng.won) {
    const far = eng.px - m.x, k = Math.max(0, Math.min(1, (430 - far) / 330));
    if (k > 0) {
      g.fillStyle = hg(g, 0, w * 0.3, al("#ff2a1a", 0.5 * k * (0.75 + Math.sin(t * 12) * 0.25)), al("#ff2a1a", 0)); g.fillRect(0, 0, w * 0.3, h);
    }
    if (sx(m.x) < 4) for (let i = 0; i < 3; i++) { const q = (t * 2.4 + i / 3) % 1; g.globalAlpha = 1 - q; const x = 16 + q * 34; g.strokeStyle = "#ff5a4a"; g.lineWidth = 6; g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(x, hy - 16); g.lineTo(x + 12, hy); g.lineTo(x, hy + 16); g.stroke(); g.globalAlpha = 1; }
  }
}
export const freeMission = () => { if (night) night.width = night.height = 0; night = null; };
