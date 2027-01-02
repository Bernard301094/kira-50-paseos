// Dibujo de los ataques de los traviesos: proyectiles, zonas y efectos sobre la perrita.
import { type Engine, PH, PW, type Shot } from "../engine";
import type { Zap } from "../ataques";
import type { Look } from "../traviesos";
import { al, dark, el, type G, glow, hash, light, li, pa, po, put, rg, rr, sprite, star, TAU, vg } from "./paint";

const INK = "#3a1f14";
/** Color y forma de cada cosa. */
type Form = "bola" | "gota" | "pincho" | "roca" | "burbuja" | "trozo" | "propia";
const LOOKS: Record<Look, [Form, string, string]> = {
  pin: ["propia", "#e8402f", "#b8c0c8"], agua: ["gota", "#8fdcff", "#2f8fd0"], espuma: ["burbuja", "#ffffff", "#9fd8f0"], pluma: ["propia", "#ff8ac4", "#8a4ad0"], lana: ["bola", "#ff6a5a", "#b02a24"],
  tostada: ["propia", "#f2b866", "#9a5a24"], gas: ["burbuja", "#fff4d8", "#e0a860"], paquete: ["propia", "#dcae74", "#8a5c2c"], pua: ["pincho", "#c89aff", "#5a2a94"], coco: ["bola", "#a8713c", "#4e2c14"],
  barro: ["gota", "#7ecbe8", "#3a86b4"], baba: ["gota", "#e6f6c0", "#9cb85a"], nieve: ["bola", "#ffffff", "#a8d0ea"], burbuja: ["burbuja", "#ffd8f4", "#e07ac0"], cerda: ["pincho", "#f0f4f8", "#7c8894"],
  chillido: ["burbuja", "#fff09a", "#f0b02a"], viento: ["burbuja", "#ffffff", "#bfe0f0"], pelota: ["propia", "#ffc24a", "#d8801c"], pienso: ["trozo", "#b87a44", "#6a3c1c"], fuego: ["gota", "#ffe27a", "#f0501c"],
  susto: ["burbuja", "#f2f8ff", "#a8b8ff"], cascara: ["trozo", "#f6c0e4", "#8a4ac0"], confeti: ["trozo", "#ffd23f", "#f0427a"], regalo: ["propia", "#f6ead4", "#d83a3a"], arena: ["bola", "#f4d890", "#b8863c"],
  peste: ["burbuja", "#f0ec9a", "#a8a02c"], fruta: ["propia", "#ffa63a", "#d8601c"], veneno: ["gota", "#d8b0ff", "#7a30c0"], saco: ["propia", "#d8b888", "#7c5a34"], golpe: ["propia", "#ff6a5a", "#b8241c"],
  perla: ["bola", "#ffffff", "#c8b8d8"], espina: ["pincho", "#ffe8e0", "#c03a2c"], tinta: ["gota", "#5a4ab0", "#191440"], tiempo: ["burbuja", "#ffe9a0", "#d89a2c"], placa: ["propia", "#ff9a5a", "#b8441c"],
  engranaje: ["propia", "#f0c060", "#8a5a1c"], piedra: ["roca", "#c4c0b8", "#5e5a54"], zarza: ["roca", "#b8904c", "#5e3e18"], barril: ["propia", "#b87840", "#5a3418"], hielo: ["pincho", "#eafaff", "#5aa8dc"],
  boton: ["propia", "#ff5a5a", "#b01c2c"], pagina: ["propia", "#fff6e0", "#c8a878"], azucar: ["pincho", "#f0c8ff", "#9a3ac8"], esporas: ["burbuja", "#ffe0c8", "#e0703c"], te: ["gota", "#e8b060", "#9a5a1c"],
  chispa: ["trozo", "#ffe05a", "#ff5aa0"], rayo: ["propia", "#fff6a0", "#f0b01c"], acido: ["gota", "#ffc86a", "#f07a1c"], rayotractor: ["burbuja", "#f0e0ff", "#a87af0"], cristal: ["pincho", "#f4d8ff", "#9a3ae0"],
  gelatina: ["propia", "#b8f0ff", "#2f9ad8"], mina: ["propia", "#7a8290", "#2c3038"], cometa: ["gota", "#ffe27a", "#f0501c"], laser: ["burbuja", "#ffffff", "#ff3a4a"], asteroide: ["roca", "#d09a78", "#6a4030"],
  explosion: ["bola", "#fff0a0", "#f0601c"], iman: ["burbuja", "#ffffff", "#8ab4e0"], tierra: ["roca", "#b8885a", "#5e3c1e"],
};
const tone = (k: Look): [string, string] => [LOOKS[k][1], LOOKS[k][2]];

function bit(k: Look) {
  const [form, c1, c2] = LOOKS[k];
  return sprite(`bit${k}`, 44, 44, 22, 22, (g) => {
    const edge = dark(c2, 0.45);
    if (form === "bola") { el(g, 0, 0, 12, 12, edge); el(g, 0, 0, 10.4, 10.4, rg(g, -3, -4, 1, 14, light(c1, 0.5), c1, c2)); el(g, -3.5, -4.5, 3, 2, "rgba(255,255,255,.75)"); if (k === "lana") for (const a of [-4, 0, 4]) li(g, [-9, a, 0, a - 3, 9, a + 1], dark(c2, 0.1), 1.2); if (k === "coco") for (const a of [-3, 3]) el(g, a, -2, 1.5, 1.8, "#2a1408"); }
    else if (form === "gota") { pa(g, "M-15 0 C-8 -3 -4 -11 4 -11 C11 -11 14 -5 14 0 C14 5 11 11 4 11 C-4 11 -8 3 -15 0 Z", edge); pa(g, "M-12 0 C-7 -2 -3 -9 4 -9 C9.5 -9 12 -4 12 0 C12 4 9.5 9 4 9 C-3 9 -7 2 -12 0 Z", vg(g, -9, 9, light(c1, 0.35), c1, c2)); el(g, 5, -4, 3, 1.8, "rgba(255,255,255,.8)"); }
    else if (form === "pincho") { po(g, [-15, 0, -4, -6.5, 17, 0, -4, 6.5], edge); po(g, [-12, 0, -3.5, -4.6, 13.5, 0, -3.5, 4.6], c2); po(g, [-12, 0, -3.5, -4.6, 13.5, 0], c1); }
    else if (form === "roca") { const p: number[] = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, r = 11.5 + hash(i + k.length) * 3; p.push(Math.cos(a) * r, Math.sin(a) * r); } po(g, p, edge); po(g, p.map((v) => v * 0.86), vg(g, -12, 12, light(c1, 0.2), c1, c2)); if (k === "zarza") for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; po(g, [Math.cos(a - 0.2) * 10, Math.sin(a - 0.2) * 10, Math.cos(a) * 18, Math.sin(a) * 18, Math.cos(a + 0.2) * 10, Math.sin(a + 0.2) * 10], c2); } else { el(g, -3, -3, 3, 2, al(edge, 0.4)); el(g, 4, 3, 2, 1.5, al(edge, 0.4)); } }
    else if (form === "burbuja") { el(g, 0, 0, 13, 13, al(c2, 0.9)); el(g, 0, 0, 11.4, 11.4, rg(g, 3, 4, 1, 14, al(c1, 0.35), al(c1, 0.75), c1)); el(g, -4, -5, 3.6, 2.2, "#ffffff"); }
    else if (form === "trozo") { g.rotate(0.5); rr(g, -9, -6, 18, 12, 3, edge); rr(g, -7.4, -4.4, 14.8, 8.8, 2, vg(g, -5, 5, c1, c2)); }
    else if (k === "pin") { li(g, [-13, 0, 14, 0], "#5a6470", 4); li(g, [-13, 0, 14, 0], "#e0e8f0", 2); el(g, -13, 0, 6, 6, edge); el(g, -13, 0, 4.6, 4.6, c1); }
    else if (k === "pluma") { pa(g, "M-16 6 C-8 -12 8 -13 17 -8 C12 6 -2 10 -16 6 Z", edge); pa(g, "M-13 5 C-7 -9 7 -11 14 -7 C10 4 -2 8 -13 5 Z", vg(g, -10, 8, c1, c2)); li(g, [-18, 9, -4, 1, 12, -6], "#fff", 1.4); }
    else if (k === "tostada") { rr(g, -12, -11, 24, 22, 6, edge); rr(g, -10.4, -9.4, 20.8, 18.8, 5, c2); rr(g, -8, -7, 16, 14, 4, c1); }
    else if (k === "paquete" || k === "regalo") { rr(g, -12, -11, 24, 22, 2, edge); rr(g, -10.6, -9.6, 21.2, 19.2, 1.5, vg(g, -10, 10, c1, dark(c1, 0.25))); const b = k === "regalo" ? c2 : "#f4e6c8"; rr(g, -2.2, -9.6, 4.4, 19.2, 0, b); rr(g, -10.6, -2, 21.2, 4, 0, b); if (k === "regalo") { el(g, -4.5, -12, 4.5, 3, b, 0.5); el(g, 4.5, -12, 4.5, 3, b, -0.5); } }
    else if (k === "pelota") { el(g, 0, 0, 12, 12, edge); el(g, 0, 0, 10.4, 10.4, rg(g, -3, -4, 1, 14, light(c1, 0.4), c1, c2)); g.strokeStyle = "#fff"; g.lineWidth = 1.8; for (const x of [-12, 12]) { g.beginPath(); g.arc(x, 0, 9, x < 0 ? -0.9 : 2.2, x < 0 ? 0.9 : 4.1); g.stroke(); } }
    else if (k === "fruta") { el(g, 0, 1, 12, 11.5, edge); el(g, 0, 1, 10.4, 10, rg(g, -3, -3, 1, 13, "#ffe09a", c1, c2)); pa(g, "M0 -9 Q6 -17 12 -12 Q7 -7 0 -9 Z", "#4f9a3c"); }
    else if (k === "saco") { pa(g, "M-4 -14 L4 -14 L3 -9 C14 -6 16 13 0 13 C-16 13 -14 -6 -3 -9 Z", edge); pa(g, "M-3 -12 L3 -12 L2 -8 C12 -5 13 11 0 11 C-13 11 -12 -5 -2 -8 Z", vg(g, -10, 11, c1, c2)); li(g, [-4, -8.5, 4, -8.5], "#b83a2c", 2.4); }
    else if (k === "golpe") { star(g, 0, 0, 16, edge, 0.2, 0.6, 9); star(g, 0, 0, 13.5, "#fff3b0", 0.2, 0.6, 9); star(g, 0, 0, 8, c1, 0.2, 0.6, 9); }
    else if (k === "placa") { po(g, [-13, 5, 0, -15, 13, 5, 0, 12], edge); po(g, [-10.5, 4.4, 0, -12, 10.5, 4.4, 0, 10], vg(g, -12, 10, light(c1, 0.3), c1, c2)); }
    else if (k === "engranaje") { star(g, 0, 0, 15, edge, 0, 0.74, 9); star(g, 0, 0, 13, rg(g, -3, -4, 1, 15, light(c1, 0.3), c1, c2), 0, 0.76, 9); el(g, 0, 0, 4.4, 4.4, edge); el(g, 0, 0, 2.8, 2.8, "#fff0c8"); }
    else if (k === "barril") { rr(g, -11, -13, 22, 26, 6, edge); rr(g, -9.4, -11.6, 18.8, 23.2, 5, vg(g, -12, 12, c1, c2)); for (const y of [-7, 5]) rr(g, -10.4, y, 20.8, 3.2, 1, "#8a94a0"); star(g, 0, -15, 4.5, "#ffd23f"); }
    else if (k === "boton") { el(g, 0, 0, 12, 12, edge); el(g, 0, 0, 10.4, 10.4, rg(g, -3, -4, 1, 14, light(c1, 0.4), c1, c2)); for (const [x, y] of [[-3, -3], [3, -3], [-3, 3], [3, 3]] as const) el(g, x, y, 1.6, 1.6, edge); }
    else if (k === "pagina") { g.rotate(-0.2); rr(g, -10, -13, 20, 26, 1.5, edge); rr(g, -8.7, -11.7, 17.4, 23.4, 1, c1); for (let y = -8; y < 9; y += 3.6) li(g, [-6, y, 6, y], c2, 1); }
    else if (k === "rayo") { po(g, [3, -18, -10, 3, -1, 3, -5, 18, 11, -5, 2, -5, 7, -18], edge); po(g, [3, -15, -6, 1, 1, 1, -2, 12, 8, -3, 0, -3, 5, -15], c1); }
    else if (k === "gelatina") { rr(g, -12, -11, 24, 22, 7, edge); rr(g, -10.4, -9.4, 20.8, 18.8, 6, vg(g, -10, 10, c1, c2)); el(g, -3.5, -1, 2, 2.6, INK); el(g, 4, -1, 2, 2.6, INK); el(g, -5, -6, 3, 1.6, "#fff"); }
    else { el(g, 0, 0, 11.5, 11.5, edge); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; po(g, [Math.cos(a - 0.22) * 10, Math.sin(a - 0.22) * 10, Math.cos(a) * 16, Math.sin(a) * 16, Math.cos(a + 0.22) * 10, Math.sin(a + 0.22) * 10], edge); } el(g, 0, 0, 10, 10, rg(g, -3, -4, 1, 14, "#b8c0cc", c1, c2)); el(g, 2, 1, 3.4, 3.4, "#ff3a2c"); el(g, 1, 0, 1.2, 1.2, "#ffd0c0"); }
  });
}

/** Las cosas que apuntan hacia donde van; el resto gira. */
const AIMED = ["pin", "agua", "barro", "baba", "fuego", "veneno", "tinta", "te", "acido", "cometa", "pua", "cerda", "espina", "hielo", "cristal"];
export function drawTravShot(g: G, s: Shot, t: number) {
  const k = s.look ?? "piedra";
  if (s.mark !== undefined && s.floor !== undefined) target(g, s.mark, s.floor, 20, t);
  const turn = AIMED.includes(k) ? Math.atan2(s.vy, s.vx) : k === "pluma" || k === "burbuja" || k === "espuma" ? Math.sin(t * 4 + s.x * 0.02) * 0.4 : s.rot * 1.6;
  const size = (s.r / 11) * (k === "burbuja" ? 1 + Math.sin(t * 8) * 0.05 : 1);
  if (s.fx?.d === 2) glow(g, s.x, s.y, s.r * 2.6, "#ff4a3a", 0.7);
  put(g, bit(k), s.x, s.y, size, size, turn);
}

/** Diana roja en el suelo: aquí va a pasar algo malo. */
function target(g: G, x: number, y: number, r: number, t: number) {
  const k = 0.75 + Math.sin(t * 18) * 0.25;
  g.save(); g.globalAlpha = k; g.strokeStyle = "#ff2a2a"; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y + 1, r, r * 0.3, 0, 0, TAU); g.stroke(); g.globalAlpha = k * 0.35; el(g, x, y + 1, r, r * 0.3, "#ff2a2a"); g.restore();
}

export function drawZap(g: G, z: Zap, t: number, floor: number) {
  const [c1, c2] = tone(z.look), r = z.size;
  if (z.warn > 0) {
    if (z.shape === "chorro") { g.globalAlpha = 0.5 + Math.sin(t * 30) * 0.3; li(g, [z.x + z.dir * 14, z.y, z.x + z.dir * r, z.y], "#ff2a3a", 2.4); g.globalAlpha = 1; glow(g, z.x + z.dir * 16, z.y, 18, "#ff2a3a", 0.8); return; }
    if (z.shape === "columna") { target(g, z.x, z.y, r * 0.62, t); g.setLineDash([6, 7]); g.globalAlpha = 0.5; for (const d of [-1, 1]) li(g, [z.x + (d * r) / 2, z.y, z.x + (d * r) / 2, z.y - z.h], "#ff4a4a", 1.6); g.setLineDash([]); g.globalAlpha = 1; return; }
    // a punto de explotar: parpadea cada vez más deprisa
    const fast = Math.sin(t * (14 + (1.2 - z.warn) * 26)) > 0;
    g.setLineDash([7, 7]); g.strokeStyle = al("#ff3a2c", fast ? 0.95 : 0.4); g.lineWidth = 2.4; g.beginPath(); g.arc(z.x, z.y, r, 0, TAU); g.stroke(); g.setLineDash([]);
    const s = 1 + (fast ? 0.16 : 0); put(g, bit("mina"), z.x, z.y - 2, s, s, Math.sin(t * 40) * 0.08);
    return;
  }
  const p = z.t / z.life, out = Math.min(1, (z.life - z.t) / 0.15), grow = Math.min(1, z.t / 0.12);
  g.save();
  if (z.shape === "chorro") {
    const L = r * grow, d = z.dir, h = z.h;
    if (z.pull) { // aire: rayas que van o vienen
      g.globalAlpha = 0.75 * out;
      for (let i = 0; i < 11; i++) { const q = (hash(i) + t * 1.7 * (z.pull > 0 ? -1 : 1) + 9) % 1, y = z.y + (hash(i * 3) - 0.5) * h * (0.35 + q * 0.65), x = z.x + d * (14 + q * L); li(g, [x, y, x + d * (16 + hash(i * 5) * 18), y + Math.sin(t * 6 + i) * 3], i % 3 ? "#ffffff" : c2, 2.4); }
    } else if (z.look === "golpe") { // muelle con puño o pinza
      const q = Math.sin(Math.min(1, p) * Math.PI), e = z.x + d * (10 + L * q), pts: number[] = [];
      for (let i = 0; i <= 10; i++) pts.push(z.x + d * 10 + ((e - z.x - d * 10) * i) / 10, z.y + (i % 2 ? 6 : -6));
      li(g, pts, INK, 5); li(g, pts, "#c8d0d8", 2.6);
      el(g, e, z.y, 14, 12.5, INK); el(g, e, z.y, 12, 10.6, rg(g, e - 3, z.y - 4, 1, 15, "#ff9a8a", c1, c2)); el(g, e - d * 1, z.y + 5, 6, 4, dark(c1, 0.15)); el(g, e - 4, z.y - 5, 3, 2, "#fff");
    } else if (z.look === "laser") {
      glow(g, z.x + (d * L) / 2, z.y, L * 0.62, c2, 0.5 * out);
      for (const [w, c] of [[h + 9, al(c2, 0.45)], [h, c2], [h * 0.45, "#ffffff"]] as const) rr(g, d > 0 ? z.x + 14 : z.x - L, z.y - w / 2, L - 14, w * (0.9 + Math.sin(t * 50) * 0.1), w / 2, c);
    } else { // agua, té o fuego: un chorro que se ensancha
      g.globalAlpha = out;
      for (const [k, c] of [[1.18, dark(c2, 0.3)], [1, c2], [0.55, c1], [0.2, "#ffffff"]] as const) {
        g.beginPath(); g.moveTo(z.x + d * 12, z.y - 3 * k);
        for (let i = 1; i <= 8; i++) g.lineTo(z.x + d * (12 + ((L - 12) * i) / 8), z.y - (h / 2) * k * (0.3 + (i / 8) * 0.7) + Math.sin(t * 24 - i * 1.3) * 2.6);
        for (let i = 8; i >= 1; i--) g.lineTo(z.x + d * (12 + ((L - 12) * i) / 8) + (i === 8 ? d * 7 : 0), z.y + (h / 2) * k * (0.3 + (i / 8) * 0.7) + Math.sin(t * 24 - i * 1.3 + 2) * 2.6);
        g.closePath(); g.fillStyle = c; g.fill();
      }
      for (let i = 0; i < 4; i++) { const q = (t * 2.6 + i * 0.25) % 1; put(g, bit(z.look), z.x + d * (L * 0.6 + q * 44), z.y + Math.sin(i * 2.2) * h * 0.5 + q * q * 20, 0.34, 0.34, d > 0 ? 0.4 : 2.7); }
    }
  } else if (z.shape === "bola") {
    if (z.look === "peste" || z.look === "esporas") {
      for (let i = 0; i < 12; i++) { const a = i * 2.4 + t * 0.5, q = r * (0.25 + hash(i) * 0.62) * grow, s = r * (0.3 + hash(i * 3) * 0.2); g.globalAlpha = 0.42 * Math.min(1, (z.life - z.t) / 0.5); el(g, z.x + Math.cos(a) * q, z.y + Math.sin(a) * q * 0.8, s, s, i % 3 ? c2 : c1); }
      g.globalAlpha = Math.min(1, (z.life - z.t) / 0.5);
      for (let i = 0; i < 6; i++) { const q = (t * 0.7 + i / 6) % 1; el(g, z.x + Math.sin(i * 2.6 + t) * r * 0.7, z.y + r * 0.5 - q * r * 1.1, 2.6, 2.6, c1); }
    } else if (z.look === "explosion" || z.look === "tierra") {
      const q = r * (0.5 + 0.55 * Math.min(1, p * 2.2)); g.globalAlpha = 1 - p * p;
      glow(g, z.x, z.y, r * 1.7, "#ff8a2a", 0.9);
      star(g, z.x, z.y, q * 1.14, dark(c2, 0.35), t, 0.66, 11); star(g, z.x, z.y, q, c2, t, 0.66, 11); star(g, z.x, z.y, q * 0.72, c1, -t, 0.66, 9); el(g, z.x, z.y, q * 0.34, q * 0.34, "#ffffff");
    } else {
      const q = r * grow; g.globalAlpha = 0.9 * out;
      star(g, z.x, z.y, q * 1.1, z.look === "susto" ? "#8a9aff" : INK, t * 9, 0.62, 10); star(g, z.x, z.y, q, z.look === "susto" ? "#f4f8ff" : "#fff3b0", t * 9, 0.62, 10); star(g, z.x, z.y, q * 0.6, c1, t * 9, 0.62, 10);
    }
  } else if (z.shape === "anillo") {
    for (const [o, w, a] of [[0, 9, 0.9], [-15, 5, 0.55], [-27, 3, 0.35]] as const) { const q = r * p + o; if (q < 4) continue; g.globalAlpha = a * (1 - p * 0.6); g.strokeStyle = dark(c2, 0.3); g.lineWidth = w + 3; g.beginPath(); g.arc(z.x, z.y, q, 0, TAU); g.stroke(); g.strokeStyle = o ? c1 : c2; g.lineWidth = w; g.stroke(); }
  } else if (z.shape === "columna") {
    const top = z.y - z.h * (z.look === "rayo" ? 1 : grow), w = r / 2;
    if (z.look === "rayo") {
      glow(g, z.x, z.y - 40, 90, "#fff6a0", out); const pts: number[] = []; for (let i = 0; i <= 9; i++) pts.push(z.x + (i % 2 ? 1 : -1) * (i === 9 ? 0 : 10 + hash(i + Math.floor(t * 30)) * 9), top + ((z.y - top) * i) / 9);
      g.lineJoin = "miter"; g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
      for (const [c, k] of [["#f0901c", 14], ["#ffe14a", 8], ["#ffffff", 3.5]] as const) { g.strokeStyle = c; g.lineWidth = k; g.stroke(); } el(g, z.x, z.y, 30, 8, al("#fff6a0", 0.8));
    } else if (z.look === "azucar") {
      for (let i = 0; i < 5; i++) { const x = z.x + (i - 2) * r * 0.21, h = z.h * grow * (i % 2 ? 0.72 : 1) * out; po(g, [x - 8, z.y + 2, x, z.y - h - 3, x + 8, z.y + 2], dark(c2, 0.45)); po(g, [x - 6, z.y + 2, x, z.y - h, x + 6, z.y + 2], vg(g, z.y - h, z.y, "#ffffff", c1, c2)); }
    } else if (z.look === "rayotractor") {
      g.globalAlpha = 0.5 * out; po(g, [z.x - w * 0.35, top, z.x + w * 0.35, top, z.x + w, z.y, z.x - w, z.y], vg(g, top, z.y, al(c1, 0.95), al(c2, 0.35)));
      g.globalAlpha = 0.8 * out; g.strokeStyle = "#fff"; g.lineWidth = 2; for (let i = 0; i < 4; i++) { const q = (t * 0.9 + i / 4) % 1, y = z.y - q * (z.y - top); g.beginPath(); g.ellipse(z.x, y, w * (1 - q * 0.62), 5, 0, 0, TAU); g.stroke(); }
    } else { // géiser
      g.globalAlpha = 0.92 * out;
      for (const [k, c] of [[1, c2], [0.66, c1], [0.3, "#ffffff"]] as const) { g.beginPath(); g.moveTo(z.x - w * 0.5 * k, z.y); for (let i = 1; i <= 7; i++) g.lineTo(z.x - w * k * (0.5 + i * 0.07) + Math.sin(t * 20 + i) * 2.5, z.y - ((z.y - top) * i) / 7); for (let i = 7; i >= 0; i--) g.lineTo(z.x + w * k * (0.5 + i * 0.07) + Math.sin(t * 20 + i * 1.4) * 2.5, z.y - ((z.y - top) * i) / 7); g.closePath(); g.fillStyle = c; g.fill(); }
      for (let i = 0; i < 6; i++) { const q = (t * 1.8 + i / 6) % 1; el(g, z.x + Math.sin(i * 2.3) * w * (0.8 + q), top - 4 + q * 34, 5 - q * 3, 5 - q * 3, i % 2 ? c1 : c2); }
    }
  } else { // charco
    const k = Math.min(1, z.t / 0.25) * Math.min(1, (z.life - z.t) / 0.3), w = (r / 2 + 4) * Math.max(0, k), y = z.y || floor;
    if (z.look === "zarza" || z.look === "lana") {
      for (let i = 0; i < 5; i++) { const a = z.x + (i - 2) * w * 0.38; g.strokeStyle = i % 2 ? c1 : c2; g.lineWidth = 3; g.beginPath(); g.ellipse(a, y - 4 * k, w * 0.34, 6.5 * k, i * 0.6, 0, TAU); g.stroke(); if (z.look === "zarza") for (const q of [-4, 4]) po(g, [a + q - 2, y - 5, a + q, y - 15 * k, a + q + 2, y - 5], dark(c2, 0.2)); }
    } else {
      if (z.fx.d) glow(g, z.x, y - 4, w * 1.4, c2, 0.5);
      el(g, z.x, y + 2, w, 6.5 * k, dark(c2, 0.5)); el(g, z.x, y + 0.6, w * 0.94, 5 * k, c2); el(g, z.x - w * 0.2, y - 1, w * 0.5, 2 * k, c1);
      for (let i = 0; i < 4; i++) { const q = (t * 1.2 + i * 0.27 + z.x * 0.01) % 1, bx = z.x + (i - 1.5) * w * 0.44; g.globalAlpha = (1 - q) * k; if (z.look === "cometa") { const f = 15 * k * (1 - q * 0.4); po(g, [bx - 6, y, bx + Math.sin(t * 15 + i) * 3, y - f - 8, bx + 6, y], c2); po(g, [bx - 3, y, bx, y - f, bx + 3, y], c1); } else el(g, bx, y - q * (z.look === "te" ? 34 : 20), 3.8 - q * 2, 3.8 - q * 2, c1); }
    }
  }
  g.restore();
  g.globalAlpha = 1;
}

/** Cómo se nota en la perrita lo que le hicieron. */
export function drawStatus(g: G, eng: Engine, t: number) {
  const x = eng.px + PW / 2, y = eng.py + PH;
  if (eng.slowT > 0) { g.globalAlpha = Math.min(0.75, eng.slowT * 2); for (let i = 0; i < 4; i++) { const q = (t * 0.8 + i / 4) % 1; put(g, bit("agua"), x - 18 + i * 12, y - 34 + q * 30, 0.34, 0.34, 1.57); } g.globalAlpha = 1; }
  if (eng.stickT > 0) { const k = Math.min(1, eng.stickT * 3); el(g, x, y + 1, 25 * k, 6, "#7c9a3c"); el(g, x, y - 1, 21 * k, 4.4, "#d8f09a"); for (const d of [-14, -3, 10]) li(g, [x + d, y - 1, x + d * 0.6, y - 12 - Math.abs(Math.sin(t * 9 + d)) * 5], "#c4e07a", 3.4); }
  if (eng.dizzyT > 0) for (let i = 0; i < 4; i++) { const a = t * 5 + (i * TAU) / 4; star(g, x + Math.cos(a) * 21, eng.py - 12 + Math.sin(a) * 5, 5.4 + Math.sin(a) * 1.2, i % 2 ? "#ffe066" : "#ffffff", t * 4); }
  if (eng.iceT > 0) { const k = Math.min(1, eng.iceT * 5), b = eng.iceT < 0.25 ? Math.sin(t * 70) * 1.5 : 0; g.globalAlpha = 0.72 * k; rr(g, x - 27 + b, y - 43, 54, 45, 8, "#3f8fc4"); rr(g, x - 25 + b, y - 41, 50, 41, 7, vg(g, y - 41, y, "#f0fcff", "#a8e4ff", "#6ab8ec")); g.globalAlpha = k; li(g, [x - 17 + b, y - 33, x - 8 + b, y - 35], "#fff", 3); li(g, [x - 18 + b, y - 25, x - 17 + b, y - 15], "#fff", 2.4); g.globalAlpha = 1; }
}
