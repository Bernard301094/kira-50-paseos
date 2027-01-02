// Piezas del escenario dibujadas por código: bloques, tablas, pinchos,
// obstáculos de vuelo, trampolines y peligros.
import { blinkOn, DROP_TELL, FERRY_REST, fireHeight } from "../engine";
import { type Hazard, type Platform, type Spring, TILE } from "../level";
import { imageNow } from "./images";
import type { PillarKind, PipeKind, PlatformKind, SpikeKind, SpringKind, Theme } from "../themes";
import { al, bone, dark, el, type G, hash, heart, hg, li, light, mix, pa, paw, po, put, puff, rg, rr, shadow, sprite, star, TAU, vg } from "./paint";

const WOOD = "#a8703f";
const STONE = "#9a938c";

/* ---------- madera, piedra y demás materiales ---------- */
function planks(g: G, x: number, y: number, w: number, h: number, c: string, rows: number, seed = 1) {
  const rh = h / rows;
  for (let i = 0; i < rows; i++) {
    const k = mix(c, i % 2 ? "#5a3418" : "#e0aa68", 0.1 + hash(seed + i) * 0.14);
    rr(g, x, y + i * rh, w, rh - 0.6, 1.5, vg(g, y + i * rh, y + (i + 1) * rh, light(k, 0.22), k, dark(k, 0.25)));
    for (let j = 0; j < w / 26; j++) li(g, [x + 3 + hash(seed + i * 7 + j) * w * 0.6, y + (i + 0.35 + hash(j + i) * 0.3) * rh, x + 12 + hash(seed + i * 7 + j) * w * 0.8, y + (i + 0.5) * rh], dark(k, 0.28), 0.6);
  }
}
function rock(g: G, x: number, y: number, w: number, h: number, c: string, seed: number) {
  const p: number[] = [];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; const k = 0.82 + hash(seed + i) * 0.2; p.push(x + Math.cos(a) * w * k, y + Math.sin(a) * h * k); }
  po(g, p, vg(g, y - h, y + h, light(c, 0.35), c, dark(c, 0.4)));
  po(g, [p[12]!, p[13]!, p[14]!, p[15]!, x + w * 0.1, y - h * 0.1], al(light(c, 0.6), 0.5));
  li(g, [x - w * 0.5, y, x - w * 0.1, y + h * 0.2, x + w * 0.3, y + h * 0.1], al(dark(c, 0.5), 0.5), 0.9);
}
function crystal(g: G, x: number, y: number, w: number, h: number, c: string, tilt = 0) {
  g.save(); g.translate(x, y); g.rotate(tilt);
  po(g, [-w, 0, -w * 0.9, -h * 0.68, 0, -h, 0, 0], vg(g, -h, 0, light(c, 0.55), c));
  po(g, [0, 0, 0, -h, w * 0.9, -h * 0.68, w, 0], vg(g, -h, 0, light(c, 0.15), dark(c, 0.3)));
  po(g, [-w * 0.9, -h * 0.68, 0, -h, w * 0.9, -h * 0.68, 0, -h * 0.56], al("#ffffff", 0.5));
  g.restore();
}

/* ---------- bloques de obstáculo (una pieza por tile) ---------- */
function pillarTile(g: G, k: PillarKind, top: boolean, a: string, seed: number) {
  // área de -16..16 × -32..0
  switch (k) {
    case "pot": case "plant": {
      if (top) {
        puff(g, 0, -24, 15, 10, k === "pot" ? "#5a9a48" : "#3f8a50", () => hash(seed++), 8);
        if (k === "pot") for (let i = 0; i < 5; i++) { const fx = -10 + i * 5; const fy = -27 + hash(i) * 7; el(g, fx, fy, 2.7, 2.7, i % 2 ? "#f2789a" : "#ffd65c"); el(g, fx, fy, 1, 1, "#fff6d8"); }
        po(g, [-12, -17, 12, -17, 9, 0, -9, 0], hg(g, -12, 12, "#a8502e", "#d9774a", "#b05a34"));
        rr(g, -14, -19, 28, 5.5, 2, vg(g, -19, -13, "#eb9566", "#b85f38"));
      } else { rr(g, -15, -32, 30, 32, 3, vg(g, -32, 0, "#d9774a", "#98482a")); rr(g, -16, -32, 32, 5, 2, "#eb9566"); }
      break;
    }
    case "cone":
      rr(g, -16, -6, 32, 6, 2, vg(g, -6, 0, "#f08a3a", "#b8541c"));
      po(g, [-12, -6, -3, -32, 3, -32, 12, -6], hg(g, -12, 12, "#d8601c", "#ff9a4a", "#d8601c"));
      po(g, [-9, -14, -6.2, -22, 6.2, -22, 9, -14], hg(g, -9, 9, "#d8d0c8", "#fff", "#d8d0c8"));
      break;
    case "sandcastle":
      rr(g, -15, -26, 30, 26, 2, vg(g, -26, 0, "#f4d898", "#c89a54"));
      for (let i = 0; i < 4; i++) rr(g, -15 + i * 8, -32, 6, 8, 1, "#f0d08c");
      rr(g, -5, -15, 10, 15, 5, "#a87a3c"); el(g, 9, -19, 2.4, 2, "#e8836a");
      break;
    case "hydrant":
      rr(g, -11, -5, 22, 5, 2, "#8c1f1a"); rr(g, -8, -25, 16, 21, 4, hg(g, -8, 8, "#b02a22", "#f0604c", "#a8241e"));
      el(g, 0, -25, 9, 6, vg(g, -31, -20, "#ff8a74", "#b82e24")); rr(g, -14, -18, 28, 7, 3, vg(g, -18, -11, "#f06a54", "#9c221c")); el(g, 0, -14.5, 4, 4, "#ffd98a");
      break;
    case "beds":
      for (const [y, c] of [[0, a], [-11, "#f4dcc0"], [-22, mix(a, "#7ab8d8", 0.7)]] as const) rr(g, -16, y - 11, 32, 11.5, 5.5, vg(g, y - 11, y, light(c, 0.35), c, dark(c, 0.2)));
      li(g, [-10, -28, 0, -27, 10, -28], al("#ffffff", 0.6), 1.2);
      break;
    case "chair": case "crate": case "suitcase":
      if (k === "suitcase") {
        rr(g, -15, -25, 30, 25, 5, vg(g, -25, 0, light(a, 0.25), a, dark(a, 0.3))); rr(g, -6, -31, 12, 8, 3, "#5a3a24"); rr(g, -3.5, -28.5, 7, 5, 2, light(a, 0.2));
        rr(g, -10, -25, 3.5, 25, 0, "#6a4428"); rr(g, 6.5, -25, 3.5, 25, 0, "#6a4428"); star(g, 0, -12, 4.5, "#ffe7a8");
      } else {
        planks(g, -15.5, -31.5, 31, 31.5, WOOD, 4, seed);
        g.strokeStyle = "#7a4a26"; g.lineWidth = 4; g.strokeRect(-13.5, -29.5, 27, 27.5); li(g, [-12, -28, 12, -3], "#8a562e", 4);
        for (const [x, y] of [[-13.5, -29.5], [13.5, -29.5], [-13.5, -2.5], [13.5, -2.5]] as const) el(g, x, y, 1.3, 1.3, "#e8cf9c");
      }
      break;
    case "barrel":
      pa(g, "M-12 0 C-17 -10 -17 -22 -12 -32 L12 -32 C17 -22 17 -10 12 0 Z", hg(g, -16, 16, "#7a4a26", "#c98d54", "#a06a38", "#6a3f20"));
      for (const x of [-7, 0, 7]) li(g, [x * 0.8, -31, x * 1.15, -16, x * 0.8, -1], "rgba(60,30,12,.45)", 0.9);
      for (const y of [-26, -7]) rr(g, -15.5, y, 31, 4, 1, hg(g, -15, 15, "#5a5a66", "#a8a8b4", "#4a4a56"));
      break;
    case "stump":
      pa(g, "M-15 0 C-11 -6 -12 -20 -12 -31 L12 -31 C12 -20 11 -6 15 0 Z", hg(g, -14, 14, "#5c3a22", "#97683e", "#563620"));
      for (const x of [-6, 1, 7]) li(g, [x, -27, x + 1, -15, x - 1, -3], "rgba(40,20,8,.45)", 1.2);
      if (top) { el(g, 0, -30, 12.5, 3.6, "#d8a870"); el(g, 0, -30, 7.5, 2, "#b88450"); el(g, 0, -30, 3.4, 1, "#d8a870"); }
      el(g, -10, -4, 5, 3, "#5f9a48");
      break;
    case "rock": case "egg": case "pumpkin": case "snowman":
      if (k === "rock") { rock(g, 0, -15, 17, 17, "#8d8a8c", seed); el(g, -6, -28, 7, 2.6, "#6f9a50"); }
      else if (k === "egg") {
        const c = ["#f7a8c0", "#8ec9ea", "#ffd66e", "#a8dc9c"][Math.floor(seed) % 4]!;
        el(g, 0, -16, 13, 16, rg(g, 4, -22, 2, 22, light(c, 0.6), c, dark(c, 0.2)));
        li(g, [-12, -18, -6, -14, 0, -18, 6, -14, 12, -18], "#fff", 2.4); for (let i = 0; i < 4; i++) el(g, -7 + i * 5, -8, 1.6, 1.6, "#fff");
      } else if (k === "pumpkin") {
        for (const [x, r] of [[-8, 8], [8, 8], [0, 9]] as const) el(g, x, -13, r, 13, rg(g, x + 2, -19, 1, 18, "#ffb45a", "#ee7f22", "#b04e10"));
        rr(g, -2.5, -31, 5, 7, 2, "#4f7a34"); po(g, [-9, -16, -3, -16, -6, -21], "#3c1408"); po(g, [9, -16, 3, -16, 6, -21], "#3c1408"); pa(g, "M-9 -10 Q0 -3 9 -10 L5 -8 L3 -10 L0 -7 L-3 -10 L-5 -8 Z", "#3c1408");
      } else {
        el(g, 0, -11, 14.5, 12, rg(g, 4, -17, 2, 18, "#fff", "#dce9f6", "#a8c0dc"));
        if (top) { el(g, 0, -26, 9, 8, rg(g, 3, -29, 1, 11, "#fff", "#dce9f6", "#b0c8e0")); el(g, -2, -28, 1.2, 1.2, "#222"); el(g, 4, -28, 1.2, 1.2, "#222"); po(g, [1, -26, 9, -24.5, 1, -23.5], "#f0803c"); rr(g, -9, -21, 18, 3.6, 2, "#d84848"); }
      }
      break;
    case "cactus":
      rr(g, -7, -32, 14, 32, top ? 7 : 0, hg(g, -7, 7, "#2f7a48", "#6fbf6a", "#2c6f42"));
      if (top) { pa(g, "M-6 -12 H-12 V-20", null, "#4a9a56", 6); pa(g, "M6 -16 H13 V-25", null, "#4a9a56", 6); star(g, 0, -31, 5, "#f2789a", 0, 0.5, 6); el(g, 0, -31, 1.7, 1.7, "#ffe08a"); }
      for (let i = 0; i < 6; i++) li(g, [-3 + (i % 2) * 6, -27 + i * 4.5, -4.5 + (i % 2) * 6, -28.5 + i * 4.5], "#f4f0d0", 0.8);
      break;
    case "hay":
      rr(g, -16, -31, 32, 31, 4, vg(g, -31, 0, "#f2cf6e", "#d9a63e", "#a87826"));
      for (let i = 0; i < 26; i++) { const x = -14 + hash(seed + i) * 26; const y = -29 + hash(seed + i * 3) * 27; li(g, [x, y, x + 4 + hash(i) * 4, y + (hash(i * 5) - 0.5) * 4], i % 2 ? "rgba(255,240,170,.8)" : "rgba(120,76,16,.5)", 0.9); }
      for (const x of [-7, 7]) rr(g, x - 1, -31, 2, 31, 0, "#a84c3a");
      break;
    case "gift": {
      const c = [a, "#4f9fd0", "#57b36a"][Math.floor(seed) % 3]!;
      rr(g, -14.5, -25, 29, 25, 2, vg(g, -25, 0, light(c, 0.2), c, dark(c, 0.3))); rr(g, -16, -29, 32, 7, 2, vg(g, -29, -22, light(c, 0.4), c));
      rr(g, -3, -29, 6, 29, 0, "#fff0c8"); if (top) { el(g, -5, -30, 5, 3, "#fff0c8", 0.5); el(g, 5, -30, 5, 3, "#fff0c8", -0.5); }
      break;
    }
    case "cake":
      rr(g, -15, -22, 30, 22, 3, vg(g, -22, 0, "#f7c98f", "#c98a50")); rr(g, -15, -13, 30, 3.5, 0, "#fff"); pa(g, "M-16 -22 Q-16 -29 -9 -28 H9 Q16 -29 16 -22 Q14 -15 11 -20 Q8 -12 4 -19 Q0 -13 -4 -19 Q-8 -12 -11 -20 Q-14 -15 -16 -22 Z", vg(g, -29, -13, "#ffd0e0", "#f283a8"));
      if (top) { rr(g, -1.2, -32, 2.4, 6, 1, "#6fc3ea"); el(g, 0, -33, 1.6, 2.4, "#ffc24a"); }
      break;
    case "sign":
      rr(g, -2.5, -20, 5, 20, 1, "#7a4a26"); planks(g, -15, -31, 30, 17, WOOD, 2, seed); paw(g, 0, -23, 5, "#fff2d8");
      break;
    case "coral":
      for (const [x, h, c] of [[-9, 22, "#f2789a"], [0, 31, "#ff8f5c"], [9, 25, "#b87ae0"]] as const) { li(g, [x, 0, x - 1, -h * 0.5, x + 1, -h + 3], c, 7); li(g, [x, -h * 0.4, x + 5, -h * 0.65], c, 4.5); el(g, x + 1, -h + 3, 2, 2, light(c, 0.7)); }
      break;
    case "crystal": crystal(g, -7, 0, 6, 21, a, -0.15); crystal(g, 7, 0, 6, 24, mix(a, "#b88aff", 0.5), 0.14); crystal(g, 0, 0, 7.5, 32, light(a, 0.2)); break;
    case "mushroom":
      rr(g, -6, -18, 12, 18, 4, hg(g, -6, 6, "#e8dcc0", "#fffaf0", "#cdbb98"));
      pa(g, "M-16 -15 C-16 -36 16 -36 16 -15 Q0 -9 -16 -15 Z", rg(g, 5, -28, 2, 24, "#ff9a84", "#e04a3c", "#9c2424"));
      for (const [x, y, r] of [[-8, -20, 2.6], [1, -26, 3.2], [9, -19, 2.3]] as const) el(g, x, y, r, r * 0.85, "#fff4e0");
      break;
    case "gear":
      star(g, 0, -16, 16, rg(g, 4, -22, 2, 20, "#ffe29a", "#d09a44", "#8a5a22"), seed, 0.78, 10); el(g, 0, -16, 9, 9, "#9c6a2c"); el(g, 0, -16, 7.5, 7.5, "#d8a650"); el(g, 0, -16, 3, 3, "#5a3818");
      break;
    case "candycane":
      rr(g, -8, -32, 16, 32, top ? 8 : 0, "#fff6f0"); g.save(); g.beginPath(); g.roundRect(-8, -32, 16, 32, top ? 8 : 0); g.clip(); for (let i = -2; i < 6; i++) po(g, [-8, i * 9 - 32, 8, i * 9 - 40, 8, i * 9 - 35.5, -8, i * 9 - 27.5], "#e8415c"); g.restore();
      break;
    case "column":
      rr(g, -11, -32, 22, 32, 0, hg(g, -11, 11, dark(STONE, 0.15), light(STONE, 0.45), dark(STONE, 0.25))); for (const x of [-6, -1, 4]) li(g, [x, -30, x, -2], al(dark(STONE, 0.5), 0.5), 1.4);
      rr(g, -15, -5, 30, 5, 1, light(STONE, 0.25)); if (top) { rr(g, -15.5, -32, 31, 6, 1, vg(g, -32, -26, light(STONE, 0.5), STONE)); el(g, -9, -27, 6, 2.2, "#7a9a50"); }
      break;
    case "books":
      for (let i = 0; i < 4; i++) { const c = ["#b8443c", "#3f7aa0", "#d0a040", "#5a8a54"][(i + Math.floor(seed)) % 4]!; const o = (hash(seed + i) - 0.5) * 4; rr(g, -14 + o, -32 + i * 8, 28, 8, 1.5, vg(g, -32 + i * 8, -24 + i * 8, light(c, 0.3), c, dark(c, 0.3))); rr(g, 10 + o, -30.5 + i * 8, 5, 5, 1, "#f4e8cc"); rr(g, -10 + o, -32 + i * 8, 2, 8, 0, "#f0d080"); }
      break;
  }
}
export function drawPillar(g: G, x: number, y: number, h: number, t: Theme) {
  const n = Math.round(h / TILE);
  for (let i = n - 1; i >= 0; i--) {
    const seed = Math.floor(x / TILE) * 3 + i;
    put(g, sprite(`pil${t.pillar}${i === 0}${t.accent}${seed % 6}`, 44, 46, 22, 40, (k) => pillarTile(k, t.pillar, i === 0, t.accent, seed % 6)), x + 16, y + (i + 1) * TILE + 1);
  }
}

/* ---------- tablas ---------- */
function platBody(g: G, k: PlatformKind, w: number, a: string) {
  // de 0..w; la superficie está en y = 0
  const r = (() => { let s = w; return () => hash(s++ * 1.7); })();
  switch (k) {
    case "plank": case "ramp": case "table": case "shelf": {
      planks(g, 0, 0, w, 12, k === "ramp" ? mix(WOOD, a, 0.35) : k === "shelf" ? "#8a5a34" : WOOD, 2, w);
      for (let x = 6; x < w; x += 22) el(g, x, 3, 1.1, 1.1, "#4a2a14");
      if (k === "table") rr(g, 3, -1, w - 6, 4, 2, vg(g, -1, 3, "#fff", light(a, 0.4)));
      if (k === "ramp") for (let x = 2; x < w - 6; x += 12) po(g, [x, 0, x + 6, 0, x + 2, 5, x - 4, 5], "rgba(255,255,255,.5)");
      for (const x of [6, w - 12]) po(g, [x, 12, x + 6, 12, x + 3, 20], "#6a4022");
      break;
    }
    case "surf": rr(g, 0, 0, w, 11, 6, vg(g, 0, 11, light(a, 0.5), a, dark(a, 0.3))); rr(g, 5, 3, w - 10, 3, 2, "#fff6e0"); break;
    case "awning": {
      const n = Math.max(3, Math.round(w / 12)); const s = w / n;
      for (let i = 0; i < n; i++) { const c = i % 2 ? "#fff4e2" : a; pa(g, `M${i * s} 2 H${(i + 1) * s} V13 Q${(i + 0.5) * s} 20 ${i * s} 13 Z`, vg(g, 0, 18, light(c, 0.2), c, dark(c, 0.2))); }
      rr(g, -1, -1, w + 2, 5, 2, vg(g, -1, 4, "#b07a48", "#6f4524"));
      break;
    }
    case "bed": rr(g, 0, 1, w, 15, 7, vg(g, 0, 16, light(a, 0.35), a, dark(a, 0.3))); rr(g, 3, 0, w - 6, 6, 3, "#fff3e2"); for (let x = 12; x < w - 6; x += 16) el(g, x, 11, 1.5, 1.5, dark(a, 0.4)); break;
    case "log": rr(g, 0, 0, w, 15, 7, vg(g, 0, 15, "#b88452", "#855630", "#553418")); for (let i = 0; i < w / 14; i++) li(g, [8 + r() * (w - 24), 4 + r() * 8, 18 + r() * (w - 24), 4 + r() * 8], "rgba(50,26,8,.4)", 1); el(g, w - 5, 7.5, 4.5, 7.2, "#e0b47c"); el(g, w - 5, 7.5, 2.2, 3.6, "#b07e48"); for (let i = 0; i < w / 18; i++) el(g, 8 + r() * (w - 22), 1, 6, 2.4, "#6fa648"); break;
    case "cloud": for (const [c, dy, s] of [["#b9cbe8", 5, 1], ["#f2f6ff", 2, 0.94], ["#ffffff", 0, 0.7]] as const) for (let x = 9; x < w; x += 11) el(g, x, 6 + dy, 11 * s, (7.5 + hash(x) * 2) * s, c); break;
    case "ice": rr(g, 0, 0, w, 11, 3, vg(g, 0, 11, "#f4fdff", "#a8dcf2", "#6aa8d4")); for (let x = 7; x < w - 4; x += 11) po(g, [x - 4, 10, x + 4, 10, x, 15 + hash(x) * 8], vg(g, 10, 22, "#a8dcf2", "#e8faff")); li(g, [5, 3.5, w * 0.5, 3.5], "#fff", 1.6); break;
    case "hay": rr(g, 0, 0, w, 15, 4, vg(g, 0, 15, "#f2d070", "#c9962e")); for (let i = 0; i < w / 3; i++) { const x = r() * (w - 8); const y = 1 + r() * 12; li(g, [x, y, x + 7, y + (r() - 0.5) * 3], i % 2 ? "#ffeeaa" : "rgba(130,86,20,.5)", 0.9); } break;
    case "gift": rr(g, 0, 0, w, 15, 3, vg(g, 0, 15, light(a, 0.25), a, dark(a, 0.3))); for (let x = w * 0.2; x < w; x += w * 0.3) rr(g, x - 3, 0, 6, 15, 0, "#fff0c8"); rr(g, -1, -1, w + 2, 5, 2, light(a, 0.4)); break;
    case "metal": rr(g, 0, 0, w, 13, 3, vg(g, 0, 13, "#dfe6ee", "#8f9cac", "#525e70")); rr(g, 3, 3, w - 6, 3, 1, light(a, 0.1)); for (let x = 6; x < w; x += 13) el(g, x, 9.5, 1.3, 1.3, "#414c5c"); break;
    case "leaf": pa(g, `M0 5 Q${w * 0.2} -4 ${w * 0.5} 0 Q${w * 0.85} -2 ${w} 5 Q${w * 0.8} 17 ${w * 0.5} 13 Q${w * 0.2} 17 0 5 Z`, vg(g, -2, 16, "#9ade6a", "#4fa64a", "#256a3a")); li(g, [4, 5, w * 0.5, 4, w - 5, 5], "#c8f296", 1.6); for (let x = 12; x < w - 8; x += 11) li(g, [x, 5, x + 5, 11], "rgba(200,242,150,.6)", 1); break;
    case "cookie": rr(g, 0, 0, w, 14, 6, vg(g, 0, 14, "#f2c27a", "#cf8f46", "#95602a")); for (let i = 0; i < w / 9; i++) el(g, 7 + r() * (w - 14), 3 + r() * 8, 2.2, 1.9, "#5a3018"); break;
    case "stone": { const n = Math.max(2, Math.round(w / 24)); for (let i = 0; i < n; i++) { const c = mix(STONE, "#c8bda0", hash(i + w) * 0.5); rr(g, (i * w) / n, 0, w / n - 0.8, 14, 2.5, vg(g, 0, 14, light(c, 0.4), c, dark(c, 0.4))); } for (let i = 0; i < w / 22; i++) el(g, r() * w, 1, 7, 2, "#7fa854"); break; }
    case "book": rr(g, 0, 0, w, 14, 3, vg(g, 0, 14, light(a, 0.3), a, dark(a, 0.3))); rr(g, 5, 3.5, w - 3, 7, 1, "#f8eed6"); for (let y = 5; y < 10; y += 1.6) li(g, [8, y, w - 1, y], "rgba(150,120,80,.5)", 0.5); rr(g, 0, 0, w, 3, 2, light(a, 0.2)); break;
  }
}
export function drawPlatform(g: G, p: Platform, t: Theme, time: number) {
  const s = sprite(`plat${t.platform}${p.w}${t.accent}`, p.w + 12, 40, 6, 8, (k) => platBody(k, t.platform, p.w, t.accent));
  let { x, y } = p;
  if (p.kind === "blink") {
    const on = blinkOn(p, time);
    g.globalAlpha = 0.16 + on * 0.84;
    put(g, s, x, y);
    g.globalAlpha = 1;
    g.setLineDash([5, 5]); g.strokeStyle = al(light(t.accent, 0.5), 0.9 - on * 0.5); g.lineWidth = 1.6; g.beginPath(); g.roundRect(x, y, p.w, 13, 5); g.stroke(); g.setLineDash([]);
    return;
  }
  const fragile = p.kind === "crumble" || (p.kind === "ferry" && p.x >= p.baseX + p.range);
  if (p.kind === "moving" || p.kind === "ferry") drawTrack(g, p, t, time);
  if (p.fallenT > 0) { // se parte en dos y cae girando
    const k = 2.7 - p.fallenT;
    if (k > 1) { // y antes de volver, asoma su silueta
      if (p.fallenT < 0.7) { g.globalAlpha = (0.7 - p.fallenT) * 0.8; put(g, s, p.baseX, p.baseY); g.globalAlpha = 1; }
      return;
    }
    g.globalAlpha = Math.max(0, 1 - k * 1.05);
    for (const d of [-1, 1]) {
      g.save(); g.translate(x + p.w / 2 + d * k * 26, y); g.rotate(d * k * 0.9);
      g.beginPath(); g.rect(d < 0 ? -p.w / 2 - 8 : 0, -12, p.w / 2 + 8, 44); g.clip();
      put(g, s, -p.w / 2, 0); g.restore();
    }
    g.globalAlpha = 1;
    return;
  }
  if (fragile) {
    // cuanto menos le queda, más tiembla y más grietas rojas enseña
    const k = Math.min(1, p.crumbleT / (p.kind === "ferry" ? FERRY_REST : p.hold));
    if (k > 0) { x += Math.sin(time * 58) * (0.5 + k * 2); y += Math.sin(time * 47) * (0.3 + k * 1.2) + k * 2; }
    put(g, s, x, y);
    if (k > 0) { g.globalAlpha = k * 0.4; g.fillStyle = "#ff5a2a"; g.beginPath(); g.roundRect(x, y, p.w, 13, 5); g.fill(); g.globalAlpha = 1; }
    const n = Math.max(2, Math.round(p.w / 34));
    for (let i = 0; i < n; i++) {
      const cx = x + (p.w * (i + 0.6)) / n, c = [cx, y + 0.5, cx + 4, y + 5, cx - 1.5, y + 8, cx + 1.5, y + 14];
      li(g, c, "rgba(40,18,8,.85)", 2.2 + k * 1.6);
      if (k > 0.25) li(g, c, "#ffcf5a", 0.6 + k * 1.4);
    }
    // trocitos que cuelgan: se reconoce desde lejos
    for (const q of [0.18, 0.5, 0.82]) { const b = x + p.w * q; po(g, [b - 4, y + 13, b + 4, y + 13, b + Math.sin(time * 3 + q * 9) * 1.5, y + 19 + (k > 0 ? k * 5 : 0)], "rgba(60,32,16,.8)"); }
    return;
  }
  put(g, s, x, y);
  if (p.kind === "moving" || p.kind === "ferry") {
    // ruedita y flecha del lado hacia el que va
    for (const q of [0.22, 0.78]) put(g, sprite("rueda" + t.accent, 18, 18, 9, 9, (k) => { el(k, 0, 0, 7.4, 7.4, "#3a2214"); el(k, 0, 0, 5.8, 5.8, light(t.accent, 0.25)); for (let i = 0; i < 4; i++) li(k, [0, 0, Math.cos(i * 1.57) * 5, Math.sin(i * 1.57) * 5], "#3a2214", 1.5); el(k, 0, 0, 1.8, 1.8, "#fff0c8"); }), x + p.w * q, y + 15, 1, 1, (p.axis === "x" ? p.x : p.y) * 0.11);
    if (p.kind === "ferry" && p.phase === 0) { const a = Math.sin(time * 5) * 3, m = x + p.w / 2 + a; po(g, [m - 13, y - 22, m + 1, y - 22, m + 1, y - 28, m + 15, y - 18, m + 1, y - 8, m + 1, y - 14, m - 13, y - 14], "#3a2214"); po(g, [m - 11, y - 20, m + 3, y - 20, m + 3, y - 24, m + 11.5, y - 18, m + 3, y - 12, m + 3, y - 16, m - 11, y - 16], "#ffcf4a"); }
  }
}
/** Carril de las móviles: se ve por dónde van a pasar. */
function drawTrack(g: G, p: Platform, t: Theme, time: number) {
  const a = p.w / 2, x0 = p.baseX + a, y0 = p.baseY + 15;
  const x1 = p.axis === "x" ? x0 + p.range : x0, y1 = p.axis === "x" ? y0 : y0 + p.range;
  li(g, [x0, y0, x1, y1], "rgba(40,22,14,.42)", 6);
  g.setLineDash([9, 8]); g.lineDashOffset = p.kind === "ferry" && p.phase > 0 ? -time * 60 : 0;
  li(g, [x0, y0, x1, y1], al(light(t.accent, 0.55), 0.9), 2.4); g.setLineDash([]);
  for (const [x, y] of [[x0, y0], [x1, y1]] as const) { el(g, x, y, 6.5, 6.5, "#3a2214"); el(g, x, y, 4.6, 4.6, light(t.accent, 0.35)); }
}
/** Brazos de la noria, una sola vez por rueda. */
export function drawWheel(g: G, p: Platform, t: Theme, time: number) {
  const cx = p.baseX + p.w / 2, cy = p.baseY + 6;
  for (let i = 0; i < 4; i++) { const a = time * p.speed + p.phase + (i * Math.PI) / 2; li(g, [cx, cy, cx + Math.cos(a) * p.range, cy + Math.sin(a) * p.range * 0.82], "#5a3a2a", 5); li(g, [cx, cy, cx + Math.cos(a) * p.range, cy + Math.sin(a) * p.range * 0.82], light(t.accent, 0.1), 2.4); }
  put(g, sprite("hub" + t.accent, 44, 44, 22, 22, (k) => { star(k, 0, 0, 17, rg(k, 4, -6, 2, 20, light(t.accent, 0.5), t.accent, dark(t.accent, 0.4)), 0, 0.8, 9); el(k, 0, 0, 7, 7, "#fff0c8"); paw(k, 0, -0.5, 4, dark(t.accent, 0.3)); }), cx, cy, 1, 1, time * p.speed);
}

/* ---------- pinchos ---------- */
export function drawSpikes(g: G, x: number, y: number, w: number, k: SpikeKind, a: string) {
  put(g, sprite(`spk${k}${w}${a}`, w + 12, 30, 6, 24, (c) => {
    const n = Math.round(w / 11);
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * (w / n), h = 14 + hash(i + w) * 4;
      if (k === "thorn" || k === "cactus") { const b = k === "thorn" ? "#3f7a3c" : "#4f9a54"; pa(c, `M${cx - 7} 2 Q${cx - 2} ${-h * 0.5} ${cx + (i % 2 ? 2 : -2)} ${-h} Q${cx + 3} ${-h * 0.5} ${cx + 7} 2 Z`, vg(c, -h, 2, "#d8eab0", b, dark(b, 0.4))); if (i % 3 === 1) el(c, cx, -5, 2.6, 2.6, "#e8506a"); }
      else if (k === "stakes" || k === "toy") { const b = k === "toy" ? ["#f2789a", "#5ab0e0", "#ffc64a"][i % 3]! : "#b07a48"; po(c, [cx - 5.5, 2, cx - 4, -h * 0.55, cx, -h, cx + 4, -h * 0.55, cx + 5.5, 2], hg(c, cx - 5, cx + 5, dark(b, 0.25), light(b, 0.35), dark(b, 0.3))); }
      else if (k === "grate") po(c, [cx - 6, 2, cx, -h, cx + 6, 2], hg(c, cx - 6, cx + 6, "#e8eef4", "#8a96a6", "#4a5566"));
      else if (k === "ice" || k === "crystal") crystal(c, cx, 2, 5.5, h + 2, k === "ice" ? "#8ad0f0" : a, (hash(i) - 0.5) * 0.35);
      else if (k === "shell") { pa(c, `M${cx - 7} 2 Q${cx - 6} ${-h * 0.6} ${cx} ${-h} Q${cx + 6} ${-h * 0.6} ${cx + 7} 2 Z`, vg(c, -h, 2, "#fff0e0", "#f0a890", "#b0604c")); li(c, [cx, 0, cx, -h + 3], "#c8785c", 1); }
      else { for (let j = 0; j < 9; j++) { const q = Math.PI + (j / 8) * Math.PI; li(c, [cx, 0, cx + Math.cos(q) * 10, Math.sin(q) * h], j % 2 ? "#6a3f9a" : "#4a2a78", 2.2); } el(c, cx, 0, 6, 6, "#3a2062"); el(c, cx + 2, -3, 1.8, 1.4, "#a888e0"); }
    }
    if (k === "grate" || k === "toy") rr(c, 0, -1, w, 4, 2, dark(a, 0.3));
  }), x, y);
}

/* ---------- obstáculos de vuelo ---------- */
const PIPE: Record<PipeKind, (g: G, w: number, y0: number, y1: number, tip: number, a: string) => void> = {
  // tip: borde que mira al hueco (y0 o y1)
  fence: (g, w, y0, y1, tip) => { planks(g, 4, y0, w - 8, y1 - y0, "#b88450", Math.ceil((y1 - y0) / 15), 3); rr(g, 0, tip === y0 ? y0 : y1 - 12, w, 12, 4, vg(g, tip === y0 ? y0 : y1 - 12, tip === y0 ? y0 + 12 : y1, "#dca868", "#8a5a30")); },
  tunnel: (g, w, y0, y1, tip, a) => { const n = Math.ceil((y1 - y0) / 18); for (let i = 0; i < n; i++) { const c = i % 2 ? "#fff0d8" : a; rr(g, 2, y0 + i * 18, w - 4, 18.5, 5, hg(g, 0, w, dark(c, 0.3), light(c, 0.35), dark(c, 0.35))); } rr(g, -2, tip === y0 ? y0 : y1 - 11, w + 4, 11, 5, hg(g, 0, w, dark(a, 0.2), light(a, 0.5), dark(a, 0.3))); },
  building: (g, w, y0, y1, tip, a) => { bricks(g, 2, y0, w - 4, y1 - y0, "#b8694c"); for (let y = y0 + 26; y < y1 - 30; y += 44) { rr(g, w / 2 - 9, y, 18, 22, 3, "#f4dcb0"); rr(g, w / 2 - 7, y + 2, 14, 18, 2, vg(g, y, y + 20, "#ffe9a8", "#f0b45a")); rr(g, w / 2 - 1, y + 2, 2, 18, 0, "#8a5a34"); } rr(g, -2, tip === y0 ? y0 : y1 - 10, w + 4, 10, 2, vg(g, tip === y0 ? y0 : y1 - 10, tip === y0 ? y0 + 10 : y1, light(a, 0.3), dark(a, 0.2))); },
  shelf: (g, w, y0, y1) => { rr(g, 0, y0, w, y1 - y0, 3, hg(g, 0, w, "#6f4526", "#a8713f", "#643d20")); for (let y = y0 + 8; y < y1 - 20; y += 30) { rr(g, 5, y, w - 10, 24, 2, "#4a2c16"); for (let i = 0; i < 5; i++) { const c = ["#d8584a", "#4f9fc8", "#f0c050", "#6ab06a", "#c87ab8"][Math.floor(hash(y + i) * 5)]!; const h = 14 + hash(y * 3 + i) * 8; rr(g, 6.5 + i * 7.4, y + 24 - h, 6.4, h, 1, vg(g, y, y + 24, light(c, 0.3), c)); } } },
  tree: (g, w, y0, y1, tip) => { rr(g, 7, y0, w - 14, y1 - y0, 6, hg(g, 7, w - 7, "#4a3020", "#9a6c42", "#744a2c", "#3e2618")); for (let y = y0; y < y1; y += 19) li(g, [14 + hash(y) * 10, y, 16 + hash(y) * 12, y + 9, 13 + hash(y) * 12, y + 18], "rgba(34,16,6,.4)", 1.5); for (let y = y0 + 20; y < y1; y += 70) el(g, 11 + hash(y) * 6, y, 6, 12, "#6a9a48"); let s = y0; puff(g, w / 2, tip === y0 ? y0 + 12 : y1 - 12, w * 0.72, 22, "#4f8f45", () => hash(s++), 12); },
  palm: (g, w, y0, y1, tip) => { for (let y = y0; y < y1; y += 11) po(g, [12, y, w - 12, y, w - 15, y + 12, 15, y + 12], hg(g, 12, w - 12, "#6f4a28", "#c89660", "#6a4424")); const t = tip === y0 ? y0 + 6 : y1 - 6; for (let i = 0; i < 7; i++) { const a = (tip === y0 ? 1 : -1) * (0.1 + (i / 6) * 2.9); pa(g, `M${w / 2} ${t} q${Math.cos(a) * 20} ${-10} ${Math.cos(a) * 34} ${6 + Math.abs(Math.cos(a)) * 6}`, null, i % 2 ? "#57a850" : "#3a8044", 7); } },
  cloud: (g, w, y0, y1) => { for (const [c, d, k] of [["#a8bde0", 5, 1], ["#eef3ff", 0, 0.93], ["#ffffff", -3, 0.62]] as const) for (let y = y0 + 12; y < y1 - 6; y += 17) el(g, w / 2 + (hash(y) - 0.5) * 12 - d * 0.6, y + d, w * 0.56 * k, 17 * k, c); },
  ice: (g, w, y0, y1, tip) => { rr(g, 3, y0, w - 6, y1 - y0, 4, hg(g, 0, w, "#6aaad8", "#e8faff", "#9ad4f0", "#5a98cc")); for (let y = y0 + 8; y < y1; y += 34) po(g, [8, y, w * 0.55, y + 5, 14, y + 22], "rgba(255,255,255,.55)"); for (let i = 0; i < 4; i++) { const d = tip === y0 ? -1 : 1; const t = tip === y0 ? y0 + 3 : y1 - 3; po(g, [4 + i * 11, t, 14 + i * 11, t, 9 + i * 11, t + d * (6 + hash(i) * 5)], "#c8f0ff"); } },
  tent: (g, w, y0, y1, tip, a) => { const n = 5; for (let i = 0; i < n; i++) { const c = i % 2 ? "#fff2da" : a; rr(g, (i * w) / n, y0, w / n + 0.5, y1 - y0, 0, c); } rr(g, 0, y0, w, y1 - y0, 0, hg(g, 0, w, "rgba(40,16,50,.35)", "rgba(255,255,255,.22)", "rgba(40,16,50,.4)")); for (let i = 0; i < n; i++) el(g, ((i + 0.5) * w) / n, tip === y0 ? y0 + 4 : y1 - 4, w / n / 1.7, 8, i % 2 ? a : "#ffcf5c"); },
  cactus: (g, w, y0, y1) => { rr(g, 6, y0, w - 12, y1 - y0, 17, hg(g, 6, w - 6, "#2c6f42", "#7cc872", "#4a9a56", "#245c38")); for (const x of [15, 25, 35]) li(g, [x, y0 + 14, x, y1 - 14], "rgba(20,70,40,.4)", 1.6); for (let y = y0 + 16; y < y1 - 8; y += 15) for (const x of [12, 25, 38]) li(g, [x, y, x - 3, y - 3], "#f6f0cc", 1.1); star(g, w / 2, y0 + 8, 8, "#f2789a", 0, 0.5, 7); star(g, w / 2, y1 - 8, 8, "#f2789a", 0, 0.5, 7); },
  arch: (g, w, y0, y1, tip, a) => { blocks(g, 3, y0, w - 6, y1 - y0, "#c9ab86"); const t = tip === y0 ? y0 : y1 - 15; rr(g, -2, t, w + 4, 15, 3, vg(g, t, t + 15, "#f0d8b0", "#a88458")); for (let i = 0; i < 4; i++) el(g, 7 + i * 12, t + 7.5, 3.4, 3.4, a); },
  column: (g, w, y0, y1, tip) => { rr(g, 7, y0, w - 14, y1 - y0, 0, hg(g, 7, w - 7, "#6f6a64", "#d8d0c0", "#a8a094", "#5a5650")); for (const x of [14, 21, 28, 35]) li(g, [x, y0, x, y1], "rgba(50,40,44,.35)", 2); for (let y = y0 + 40; y < y1; y += 58) li(g, [8, y, w - 8, y], "rgba(50,40,44,.5)", 1.4); const t = tip === y0 ? y0 : y1 - 16; rr(g, 2, t, w - 4, 16, 3, vg(g, t, t + 16, "#ece4d2", "#8f887c")); for (let i = 0; i < 4; i++) el(g, 8 + i * 12, t + 2, 8, 3, "#7f9f54"); },
  coral: (g, w, y0, y1, tip) => { let s = y0; for (let y = y0 + 12; y < y1; y += 22) puff(g, w / 2, y, w * 0.6, 18, ["#e0708a", "#d88a5c", "#a070c0"][Math.floor(y / 22) & 1 ? 0 : 2]!, () => hash(s++), 7, 0.25); for (let i = 0; i < 4; i++) { const t = tip === y0 ? y0 + 6 : y1 - 6; const d = tip === y0 ? -1 : 1; li(g, [8 + i * 12, t, 8 + i * 12 + (hash(i) - 0.5) * 8, t + d * 12], "#ffb08a", 6); } },
  metal: (g, w, y0, y1, tip, a) => { rr(g, 5, y0, w - 10, y1 - y0, 0, hg(g, 5, w - 5, "#4a5464", "#d8e2ec", "#8a98aa", "#3e4858")); for (let y = y0 + 30; y < y1 - 14; y += 52) { rr(g, 3, y, w - 6, 8, 2, hg(g, 3, w - 3, "#5c6878", "#eef4fa", "#566070")); } const t = tip === y0 ? y0 : y1 - 15; rr(g, 0, t, w, 15, 4, hg(g, 0, w, dark(a, 0.35), light(a, 0.45), dark(a, 0.4))); for (let i = 0; i < 4; i++) el(g, 7 + i * 12, t + 7.5, 1.9, 1.9, "#3a2a2a"); },
  candy: (g, w, y0, y1, tip) => { g.save(); g.beginPath(); g.roundRect(6, y0, w - 12, y1 - y0, 16); g.clip(); rr(g, 0, y0, w, y1 - y0, 0, "#fff6f2"); for (let y = y0 - 40; y < y1 + 20; y += 24) po(g, [0, y + 22, w, y, w, y + 12, 0, y + 34], "#ea4864"); rr(g, 0, y0, w, y1 - y0, 0, hg(g, 6, w - 6, "rgba(80,10,50,.35)", "rgba(255,255,255,.4)", "rgba(80,10,50,.35)")); g.restore(); const t = tip === y0 ? y0 + 12 : y1 - 12; el(g, w / 2, t, w * 0.52, 15, rg(g, w * 0.65, t - 6, 2, 30, "#ffe0ee", "#f58ab8", "#c04a84")); },
  crystal: (g, w, y0, y1, tip, a) => { const d = tip === y0; for (const [x, k, c] of [[11, 0.8, a], [w - 11, 0.72, mix(a, "#b070f0", 0.6)], [w / 2, 1, light(a, 0.25)]] as const) { const h = (y1 - y0) * k; if (d) crystal(g, x, y1, 13, h, c); else { g.save(); g.translate(0, y0); g.scale(1, -1); crystal(g, x, 0, 13, h, c); g.restore(); } } },
  bamboo: (g, _w, y0, y1) => { for (const [x, c] of [[8, "#4f8a44"], [25, "#7ab858"], [41, "#5f9c4a"]] as const) for (let y = y0; y < y1; y += 34) { rr(g, x - 7, y, 14, Math.min(33, y1 - y), 4, hg(g, x - 7, x + 7, dark(c, 0.35), light(c, 0.45), dark(c, 0.3))); } for (let y = y0 + 20; y < y1; y += 46) pa(g, `M${hash(y) > 0.5 ? 44 : 4} ${y} q${hash(y) > 0.5 ? 14 : -14} -8 ${hash(y) > 0.5 ? 20 : -20} 2 q-8 4 ${hash(y) > 0.5 ? -20 : 20} -2`, "#86c45c"); },
};
export function bricks(g: G, x: number, y: number, w: number, h: number, c: string) {
  rr(g, x, y, w, h, 0, dark(c, 0.45));
  for (let r = 0; r * 10 < h; r++) for (let i = -1; i * 20 < w + 20; i++) {
    const bx = Math.max(x, x + i * 20 + (r % 2) * 10), ex = Math.min(x + w, x + (i + 1) * 20 + (r % 2) * 10 - 1.4);
    if (ex - bx < 2) continue;
    const k = mix(c, hash(r * 31 + i + x) > 0.5 ? "#f0b088" : "#6a3428", hash(r * 13 + i * 7 + x) * 0.3);
    rr(g, bx, y + r * 10, ex - bx, Math.min(8.6, h - r * 10), 1.4, vg(g, y + r * 10, y + r * 10 + 9, light(k, 0.28), k, dark(k, 0.18)));
  }
}
export function blocks(g: G, x: number, y: number, w: number, h: number, c: string) {
  rr(g, x, y, w, h, 0, dark(c, 0.5));
  for (let r = 0; r * 19 < h; r++) for (let i = -1; i * 30 < w + 30; i++) {
    const bx = Math.max(x, x + i * 30 + (r % 2) * 15), ex = Math.min(x + w, x + (i + 1) * 30 + (r % 2) * 15 - 1.6);
    if (ex - bx < 3) continue;
    const k = mix(c, hash(r * 31 + i + x) > 0.5 ? "#fff0d0" : "#5a5048", hash(r * 13 + i * 7 + x) * 0.25);
    rr(g, bx, y + r * 19, ex - bx, Math.min(17.4, h - r * 19), 3, vg(g, y + r * 19, y + r * 19 + 18, light(k, 0.35), k, dark(k, 0.25)));
  }
}
export function drawPipe(g: G, x: number, w: number, gapY: number, gapH: number, t: Theme) {
  const a = gapY - gapH / 2, b = gapY + gapH / 2;
  g.save(); g.translate(x, 0);
  g.shadowColor = "rgba(30,12,50,.45)"; g.shadowBlur = 10; g.shadowOffsetX = -4;
  PIPE[t.pipe](g, w, -230, a, a, t.accent);
  PIPE[t.pipe](g, w, b, 570, b, t.accent);
  g.restore();
}

/* ---------- trampolines ---------- */
export function drawSpring(g: G, s: Spring, t: Theme) {
  const k: SpringKind = t.spring;
  const q = Math.sin(s.anim * 9) * s.anim * 0.45;
  put(g, sprite(`spr${k}${t.accent}`, 48, 40, 24, 34, (c) => {
    const a = t.accent;
    const ball = k === "ball" && imageNow("obj-pelota");
    if (ball) c.drawImage(ball, -15, -28, 30, 30);
    else if (k === "ball" || k === "snowball") { const b = k === "ball" ? "#e8483c" : "#dcecfa"; el(c, 0, -12, 14, 13, rg(c, 5, -18, 1, 20, light(b, 0.7), b, dark(b, 0.35))); if (k === "ball") { pa(c, "M-13 -15 Q0 -7 13 -15 L13.5 -10 Q0 -1 -13.5 -10 Z", "#fff6e8"); star(c, 1, -17.5, 3.6, "#ffd65c"); } else pa(c, "M-8 -17 Q-2 -21 4 -19", null, "#fff", 2); }
    else if (k === "mushroom" || k === "jelly") { const b = k === "mushroom" ? "#e0503f" : "#c46af0"; rr(c, -6, -12, 12, 13, 4, k === "jelly" ? "#e8b8ff" : "#fbf0dc"); if (k === "jelly") for (const x of [-9, -3, 3, 9]) li(c, [x, -9, x + 2, -4, x, 1], "#d890ff", 2.4); pa(c, "M-18 -10 C-18 -32 18 -32 18 -10 Q0 -4 -18 -10 Z", rg(c, 6, -24, 1, 26, light(b, 0.6), b, dark(b, 0.35))); for (const [x, y, r] of [[-9, -15, 2.6], [2, -21, 3.3], [10, -14, 2.4]] as const) el(c, x, y, r, r * 0.8, "#fff4e4"); }
    else if (k === "cushion") { rr(c, -18, -16, 36, 17, 8, vg(c, -16, 1, light(a, 0.45), a, dark(a, 0.3))); paw(c, 0, -8, 5, "#fff4e0"); for (const x of [-17, 17]) el(c, x, -2, 2.6, 2.6, "#ffd65c"); }
    else if (k === "tire" || k === "float") { const b = k === "tire" ? "#3a3a48" : "#ff6f5c"; rr(c, -18, -13, 36, 14, 7, vg(c, -13, 1, light(b, 0.35), b, dark(b, 0.4))); if (k === "float") for (const x of [-13, 0, 13]) rr(c, x - 3.5, -13, 7, 14, 2, "#fff6ec"); else for (let x = -14; x < 16; x += 6) li(c, [x, -3, x + 2, 0], "#1e1e2a", 1.6); el(c, 0, -13, 16, 4, k === "tire" ? "#5a5a6c" : "#ffb0a0"); el(c, 0, -13, 9, 2, "#2a2030"); }
    else if (k === "hay") { rr(c, -17, -16, 34, 17, 5, vg(c, -16, 1, "#f6d880", "#c8942e")); for (let i = 0; i < 20; i++) li(c, [-15 + hash(i) * 26, -14 + hash(i * 3) * 13, -10 + hash(i) * 26, -13 + hash(i * 3) * 13], i % 2 ? "#fff0b0" : "#a87422", 0.9); }
    else { for (const x of [-13, 13]) li(c, [x, -8, x * 1.15, 1], "#5a6474", 3); rr(c, -19, -14, 38, 7, 3.5, vg(c, -14, -7, light(a, 0.5), a, dark(a, 0.3))); for (let x = -10; x < 12; x += 7) li(c, [x, -7, x + 3, -3, x, 0], "#c8d2dc", 1.6); }
  }), s.x + 16, s.y + 1, 1 + q * 0.5, 1 - q);
}

/* ---------- peligros ---------- */
export function drawHazard(g: G, hz: Hazard, t: number, th: Theme) {
  if (hz.kind === "fire") {
    const jet = fireHeight(hz, t);
    const lava = th.pit === "lava" || th.critters === "robot";
    const c = lava ? ["#ff7a2a", "#ffb84a", "#fff0b0"] : ["#3f9fe0", "#8fd4f8", "#f0fcff"];
    if (jet > 4) {
      const w = 11 + Math.sin(t * 30) * 1.2;
      g.globalAlpha = 0.92;
      pa(g, `M${hz.x - w} ${hz.y - 8} Q${hz.x - w * 1.1} ${hz.y - jet * 0.6} ${hz.x + Math.sin(t * 17) * 3} ${hz.y - jet} Q${hz.x + w * 1.1} ${hz.y - jet * 0.6} ${hz.x + w} ${hz.y - 8} Z`, vg(g, hz.y - jet, hz.y, c[2]!, c[1]!, c[0]!));
      pa(g, `M${hz.x - 4} ${hz.y - 8} Q${hz.x - 5} ${hz.y - jet * 0.5} ${hz.x} ${hz.y - jet * 0.86} Q${hz.x + 5} ${hz.y - jet * 0.5} ${hz.x + 4} ${hz.y - 8} Z`, al("#ffffff", 0.6));
      for (let i = 0; i < 6; i++) { const q = (t * 2.1 + i * 0.17) % 1; el(g, hz.x + Math.sin(i * 2.4 + t * 5) * (6 + q * 8), hz.y - 12 - q * (jet - 6), 2.6 * (1 - q * 0.5), 2.6 * (1 - q * 0.5), c[2]!); }
      g.globalAlpha = 1;
    } else { const q = (t * 1.6 + hz.phase) % 1; el(g, hz.x, hz.y - 18 - q * 13, 3.4 * (1 - q), 3.4 * (1 - q), c[1]!); }
    put(g, sprite("noz" + lava, 40, 30, 20, 26, (k) => { rr(k, -15, -9, 30, 10, 4, vg(k, -9, 1, "#8a96a6", "#4a5464")); rr(k, -7, -20, 14, 13, 3, hg(k, -7, 7, "#b8862e", "#ffe08a", "#a87422")); el(k, 0, -20, 7, 2.2, "#4a3014"); }), hz.x, hz.y);
    return;
  }
  if (hz.kind === "pendulum") {
    li(g, [hz.baseX, hz.baseY, hz.x, hz.y], "#5a3820", 3.6); li(g, [hz.baseX, hz.baseY, hz.x, hz.y], "#c89a60", 1.4);
    el(g, hz.baseX, hz.baseY, 6, 6, "#6a4426"); el(g, hz.baseX + 1, hz.baseY - 1, 3, 3, "#d8a870");
    put(g, sprite("pend", 50, 50, 25, 25, (k) => { star(k, 0, 0, 20, "#7a8494", 0, 0.72, 9); el(k, 0, 0, 15, 15, rg(k, 5, -6, 1, 20, "#dbe4ee", "#8290a4", "#434e60")); el(k, 5, -6, 3.4, 2.4, "#fff", -0.6); }), hz.x, hz.y, 1, 1, Math.sin(t * 2) * 0.6);
    return;
  }
  if (hz.kind === "drop") {
    if (hz.dropT >= 9) return;
    const shake = hz.dropT > 0 && hz.dropT < DROP_TELL ? Math.sin(t * 70) * 2.4 : 0;
    const cold = th.env !== "aire" || th.slick || ["cueva", "templo"].includes(th.backdrop);
    if (hz.y === hz.baseY) li(g, [hz.x, hz.y - 70, hz.x, hz.y - 12], al("#3a2430", 0.55), 1.8);
    put(g, sprite("drop" + cold + th.accent, 46, 54, 23, 25, (k) => {
      if (cold) { k.scale(1, -1); crystal(k, -7, 14, 5.5, 20, th.accent, 0.1); crystal(k, 7, 14, 5.5, 18, th.accent, -0.1); crystal(k, 0, 15, 8, 36, light(th.accent, 0.3)); }
      else { pa(k, "M-14 -6 L14 -6 L10 16 L-10 16 Z", hg(k, -13, 13, "#a84e2c", "#e88a5a", "#a04a2a")); rr(k, -16, -9, 32, 6, 2, "#f0a070"); let s = 3; puff(k, 0, -13, 14, 8, "#5a9a48", () => hash(s++), 7); }
    }), hz.x + shake, hz.y);
    return;
  }
  // sierra: una aspiradora si va por el suelo, una bola de pinchos si va por el aire
  if (hz.axis === "x") {
    const dir = Math.cos(t * hz.speed * Math.PI + hz.phase) >= 0 ? 1 : -1;
    shadow(g, hz.x, hz.baseY + 16, 24, 0.35);
    put(g, sprite("vac", 60, 40, 30, 30, (k) => {
      pa(k, "M-22 6 C-24 -14 -12 -20 2 -20 C16 -20 24 -10 23 6 Z", vg(k, -20, 6, "#ffffff", "#c8d2de", "#7a8799")); rr(k, -24, 2, 48, 7, 3.5, "#3e4858");
      pa(k, "M2 -19 C14 -19 22 -11 21 -3 L4 -5 Z", vg(k, -19, -3, "#8fe0ff", "#2f8fd0")); el(k, 13, -8, 4, 4.4, "#fff"); el(k, 14.5, -7.6, 2.1, 2.6, "#c81e2e"); li(k, [6, -14, 18, -11], "#2a2f3c", 2.4); el(k, -12, -9, 4, 4, "#ff5d5d"); el(k, -11, -10, 1.4, 1.2, "#ffd0d0");
    }), hz.x, hz.baseY + 9 + Math.sin(t * 40) * 0.6, dir, 1);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const a = t * 18 * s + (i * TAU) / 3; li(g, [hz.x + s * 19, hz.baseY + 15, hz.x + s * 19 + Math.cos(a) * 9, hz.baseY + 15 + Math.sin(a) * 2.6], "#f0b040", 2); }
    return;
  }
  put(g, sprite("spike", 48, 48, 24, 24, (k) => { star(k, 0, 0, 20, rg(k, 4, -6, 1, 22, "#ffd0dc", "#f0648a", "#9c2c58"), 0, 0.66, 11); el(k, 0, 0, 11, 11, rg(k, 4, -5, 1, 14, "#ffe4ec", "#f58aa8", "#c04a74")); po(k, [-7, -4, -1, -1, -6, 1], "#3a1024"); po(k, [7, -4, 1, -1, 6, 1], "#3a1024"); li(k, [-4, 5, 0, 3.6, 4, 5], "#3a1024", 1.6); }), hz.x, hz.y, 1, 1, t * 5 + hz.phase);
}

/* ---------- objetos ---------- */
export function codeItem(g: G, k: string) {
  // respaldo por si falta la ilustración; centrado en 0,0 y de unos 30 de alto
  if (k === "gem") bone(g, 0, 0, 0.82, -0.7, vg(g, -12, 12, "#fffdf2", "#ffe9bd", "#dca868"));
  else if (k === "golden") bone(g, 0, 0, 1.25, -0.7, vg(g, -14, 14, "#fff6b8", "#ffc93c", "#c07a10"));
  else if (k === "star") { star(g, 0, 1, 18, rg(g, 5, -7, 1, 24, "#fff6c0", "#ffc938", "#e08a14"), 0, 0.56); el(g, -4.5, 0, 1.7, 2.6, "#5a3008"); el(g, 4.5, 0, 1.7, 2.6, "#5a3008"); pa(g, "M-4 5 Q0 9 4 5", null, "#5a3008", 1.5); }
  else if (k === "heart") heart(g, 0, 0, 13, rg(g, 5, -6, 1, 22, "#ffc0cc", "#f4506c", "#b01c40"));
  else if (k === "wings") for (const s of [-1, 1]) { g.save(); g.scale(s, 1); pa(g, "M0 6 C2 -6 10 -14 19 -12 C18 -6 16 -3 18 0 C14 1 13 4 13 7 C8 6 4 8 0 6 Z", vg(g, -13, 8, "#ffffff", "#b8dcf4")); g.restore(); }
  else if (k === "shield") { pa(g, "M0 -16 L14 -11 C14 4 8 12 0 17 C-8 12 -14 4 -14 -11 Z", vg(g, -16, 17, "#b8f2b0", "#4cb85c", "#237a40")); paw(g, 0, -1, 7, "#f4ffe8"); }
  else if (k === "magnet") { pa(g, "M-10 12 V-2 A10 10 0 0 1 10 -2 V12", null, "#e03c4c", 8); rr(g, -14, 7, 8, 7, 1, "#eef2f6"); rr(g, 6, 7, 8, 7, 1, "#eef2f6"); }
  else if (k === "speed") po(g, [3, -17, -11, 3, -1, 3, -4, 17, 11, -4, 1, -4], vg(g, -17, 17, "#fff4a0", "#ffc024", "#f08a10"));
}
