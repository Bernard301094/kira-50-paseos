// Ejecuta los ataques de traviesos.ts: mueve al travieso, suelta proyectiles y zonas, y aplica su efecto.
import { burst, dust, type Engine, type Events, hurt, PH, PW, say, type Shot, type Sounds } from "./engine";
import { tr } from "./i18n";
import type { Enemy } from "./level";
import { chapterOf } from "./themes";
import { type Attack, attackNamed, ATTACKS, type Emit, type Fx, type Look, worst } from "./traviesos";

/** Algo que ocupa sitio un rato: un chorro, una nube, un charco, una columna… */
export interface Zap {
  shape: "chorro" | "bola" | "anillo" | "columna" | "charco"; look: Look;
  x: number; y: number; size: number; h: number; t: number; life: number;
  /** Aviso en el suelo antes de hacer daño. */
  warn: number; fx: Fx; pull: number; dir: 1 | -1;
  /** Travieso al que acompaña (0 si se queda donde cayó). */
  id: number;
}

/** El gatito del Rey Gato: zarpazo corto. */
const KITTEN: Attack = { see: 125, tell: 0.42, time: 0.8, move: { k: "salto", v: 200, up: 290 } };
export const attackOf = (level: number, e: Enemy): Attack => {
  if (e.minion) return KITTEN;
  return e.who ? attackNamed(e.who, level) : ATTACKS[chapterOf(level)]![e.type];
};
/** Dificultad del nivel, de 0 a 1: acorta los avisos y el descanso, y acelera los ataques. */
const hard = (level: number) => (level - 1) / 99;
export const tellTime = (a: Attack, level: number) => a.tell * (1.3 - hard(level) * 0.42);
const pace = (level: number) => 0.88 + hard(level) * 0.24;
const AIR = ["flyer", "swooper", "bomber"];
export const isAir = (e: Enemy) => AIR.includes(e.type);
const G = 1500;

/* ---------- efectos sobre la perrita ---------- */

/** Aplica un golpe. Devuelve true si la partida terminó. */
export function strike(eng: Engine, sfx: Sounds, ev: Events, fx: Fx, fromX: number): boolean {
  if (eng.won || eng.invuln > 0 || eng.hugT > 0) return false;
  const guarded = eng.shieldT > 0;
  if (fx.d === 0) {
    if (guarded || eng.softT > 0) return false; // el escudo también para lo que solo molesta
    eng.softT = 0.6;
    sfx.tease();
  } else {
    const wings = eng.wingsT > 0;
    if (hurt(eng, sfx, ev, false, fromX, fx.d)) return true;
    if (guarded || wings || eng.mode !== "normal") return false;
  }
  const side = Math.sign(eng.px + PW / 2 - fromX) || 1;
  if (fx.push) eng.vx = side * fx.push;
  if (fx.up) { eng.vy = -fx.up; eng.onGround = false; eng.groundPlatform = null; eng.jumpsUsed = 1; }
  let word = "";
  if (fx.gems) {
    const n = Math.min(eng.gems, fx.gems);
    eng.gems -= n;
    if (n > 0) { word = tr("-{n} huesitos", { n }); burst(eng, eng.px + PW / 2, eng.py, "#fff3d6", 8, 170); }
  }
  if (fx.slow) { eng.slowT = Math.max(eng.slowT, fx.slow); word = tr("¡Lenta!"); }
  if (fx.stick) { eng.stickT = Math.max(eng.stickT, fx.stick); word = tr("¡Pegada! Salta para soltarte"); }
  if (fx.ice) { eng.iceT = Math.max(eng.iceT, fx.ice); word = tr("¡Congelada!"); }
  if (fx.dizzy) { eng.dizzyT = Math.max(eng.dizzyT, fx.dizzy); word = tr("¡Mareada! Controles al revés"); }
  if (fx.blind) eng.inkT = Math.max(eng.inkT, fx.blind);
  if (word && eng.time - eng.saidT > 1) { eng.saidT = eng.time; say(eng, eng.px + PW / 2, eng.py - 22, word, "#d8f0ff"); }
  return false;
}

/* ---------- el travieso ---------- */

export function updateEnemy(e: Enemy, eng: Engine, dt: number, sfx: Sounds) {
  const level = eng.data.level, a = attackOf(level, e), air = isAir(e);
  const cx = e.x + e.w / 2, dx = eng.px + PW / 2 - cx, dy = eng.py + PH - (e.y + e.h);
  e.rest = Math.max(0, e.rest - dt);
  const before = e.actT;
  e.actT += dt;

  if (e.act === 0) {
    idle(e, dt, air);
    const near = Math.abs(dx) < a.see && (air ? dy > -50 && dy < 230 : Math.abs(dy) < 90) && (air || e.y >= e.homeY - 1);
    if (near && e.rest === 0 && eng.invuln <= 0.2 && eng.area === 0) { e.act = 1; e.actT = 0; e.dir = dx < 0 ? -1 : 1; }
    return;
  }
  if (e.act === 1) {
    e.dir = dx < 0 ? -1 : 1; // la mira mientras avisa
    if (e.actT < tellTime(a, level)) return;
    e.act = 2; e.actT = 0; e.squash = 1; e.ax = e.x; e.ay = e.y; e.hops = 0; e.vy = 0;
    sfx.pounce(worst(a));
    launch(e, a, eng, dx, dy);
    return;
  }
  const done = move(e, a, eng, before, dt);
  for (const m of a.emit ?? []) fire(m, e, eng, before, e.actT, done, sfx);
  if (done) {
    e.act = 0; e.actT = 0; e.vx = e.dir * e.pace; e.squash = 1;
    e.rest = 2.9 - hard(level) * 1.5 + (worst(a) === 2 ? 0.6 : 0);
  }
}

/** Lo que hace cuando no ataca: pasear, flotar o dar saltitos. */
function idle(e: Enemy, dt: number, air: boolean) {
  // si el ataque lo sacó de su sitio, vuelve andando
  if (e.x < e.minX - 3) e.x += Math.min(e.minX - e.x, 140 * dt);
  else if (e.x > e.maxX + 3) e.x -= Math.min(e.x - e.maxX, 140 * dt);
  else {
    e.x += e.vx * dt;
    if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); }
    if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
  }
  if (Math.abs(e.vx) > 1) e.dir = e.vx < 0 ? -1 : 1;
  if (air) { e.y += (e.baseY + Math.sin(e.t * 2.3) * 13 - e.y) * Math.min(1, dt * 4); return; }
  e.vy += G * dt; e.y += e.vy * dt;
  if (e.y >= e.homeY) { if (e.type === "jumper") { e.vy = -250; e.squash = 0.7; } else e.vy = 0; e.y = e.homeY; }
}

/** Impulso con el que empieza el ataque. */
function launch(e: Enemy, a: Attack, eng: Engine, dx: number, dy: number) {
  const m = a.move, k = pace(eng.data.level);
  e.vx = 0;
  if (m.k === "salto") { e.vx = e.dir * m.v * k; e.vy = -m.up; }
  else if (m.k === "carrera") { e.vx = e.dir * m.v * k; if (m.aim) e.vy = Math.max(-0.7, Math.min(0.7, dy / Math.max(60, Math.abs(dx)))) * m.v * k; }
  else if (m.k === "picada") { const d = Math.hypot(dx, dy) || 1; e.vx = (dx / d) * m.v * k; e.vy = (dy / d) * m.v * k; }
  else if (m.k === "rueda" || m.k === "trompo") e.vx = e.dir * m.v * k;
  else if (m.k === "aplasta") { e.vy = -m.up; e.vx = Math.max(-420, Math.min(420, dx / ((2 * m.up) / G))); }
  else if (m.k === "circulo") { e.vx = isAir(e) ? eng.px + PW / 2 - e.w / 2 : e.x; e.vy = isAir(e) ? eng.py + PH / 2 - e.h / 2 : e.y - m.r; } // centro del giro
}

const keep = (e: Enemy, extra: number) => { e.x = Math.max(e.minX - extra, Math.min(e.maxX + extra, e.x)); };

/** Mueve durante el ataque. Devuelve true cuando acaba. */
function move(e: Enemy, a: Attack, eng: Engine, before: number, dt: number): boolean {
  const m = a.move, t = e.actT, over = t >= a.time, k = pace(eng.data.level);
  const hero = eng.px + PW / 2 - e.w / 2, low = e.floor - e.h;
  switch (m.k) {
    case "quieto": return over;
    case "salto": {
      e.vy += G * dt; e.x += e.vx * dt; e.y += e.vy * dt; keep(e, 0);
      if (e.y < e.homeY) return false;
      e.y = e.homeY; e.squash = 1; e.hops += 1;
      if (e.hops >= (m.n ?? 1)) { e.vy = 0; return true; }
      e.dir = hero < e.x ? -1 : 1; e.vx = e.dir * m.v * k; e.vy = -m.up * (m.more ?? 1) ** e.hops;
      return false;
    }
    case "carrera": {
      e.x += e.vx * dt;
      if (m.aim) e.y = Math.max(low - 260, Math.min(low, e.y + e.vy * dt)); else if (Math.random() < 0.3) dust(eng, e.x + e.w / 2, e.floor - 2, -e.dir * 50);
      const wall = m.aim ? e.x < e.minX - 90 || e.x > e.maxX + 90 : e.x < e.minX || e.x > e.maxX;
      if (wall) {
        keep(e, m.aim ? 90 : 0);
        if (e.hops >= (m.bounce ?? 0)) return true;
        e.hops += 1; e.vx = -e.vx; e.dir = e.vx < 0 ? -1 : 1; e.squash = 1;
      }
      return over;
    }
    case "picotazos": {
      const seg = a.time / m.n, p = (t % seg) / seg;
      if (p < (before % seg) / seg) e.dir = hero < e.x ? -1 : 1;
      if (p < 0.55) e.x += e.dir * m.v * k * dt;
      keep(e, 0);
      return over;
    }
    case "picada": {
      const seg = a.time / (m.n ?? 1);
      if (m.n && Math.floor(t / seg) > Math.floor(before / seg) && !over) { // otro aguijonazo
        const ex = hero - e.x, ey = eng.py - e.y, d = Math.hypot(ex, ey) || 1;
        e.vx = (ex / d) * m.v * k; e.vy = (ey / d) * m.v * k; e.dir = ex < 0 ? -1 : 1;
      }
      e.x += e.vx * dt; e.y += e.vy * dt;
      if (m.path === "zigzag") e.y += Math.cos(t * 17) * 330 * dt;
      else if (m.path === "ondas") { e.y += Math.cos(t * 8) * 130 * dt; e.vx += Math.sign(hero - e.x) * 120 * dt; }
      else if (m.path === "u" && t > a.time * 0.42) e.vy -= (m.v * 3.2 * dt) / a.time; // remonta
      e.y = Math.min(low, e.y); keep(e, 170);
      return over;
    }
    case "rueda": {
      e.x += e.vx * dt;
      if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); } else if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
      e.dir = e.vx < 0 ? -1 : 1;
      e.y = e.homeY - (m.hop ? Math.abs(Math.sin(t * Math.PI * 1.7)) * m.hop : 0);
      return over && e.y > e.homeY - 6;
    }
    case "topo": {
      if (t < 0.6) { const d = hero - e.x - (m.leap ? e.dir * 70 : 0); e.x += Math.sign(d) * Math.min(Math.abs(d), 330 * k * dt); keep(e, 0); if (Math.random() < 0.5) dust(eng, e.x + e.w / 2, e.floor - 2, 0); return false; }
      if (before < 0.6) { e.vy = -430; e.vx = e.dir * (m.leap ?? 0) * k; burst(eng, e.x + e.w / 2, e.floor - 4, m.skin === "aleta" ? "#bfe8ff" : m.skin === "baba" ? "#8ae04a" : "#a8794a", 12, 190); }
      e.vy += G * dt; e.y += e.vy * dt; e.x += m.leap ? e.vx * dt : 0; keep(e, 0);
      if (e.y < e.homeY) return false;
      e.y = e.homeY; e.vy = 0;
      return true;
    }
    case "aparece":
      if (before < 0.5 && t >= 0.5) { e.x = hero - eng.face * 46; e.y = Math.min(low, eng.py - 4); e.dir = eng.face; burst(eng, e.x + e.w / 2, e.y + e.h / 2, "#e8f4ff", 10, 130); }
      return over;
    case "ele":
      if (t < 0.28) { e.y = e.homeY - (t / 0.28) * 74; e.dir = hero < e.x ? -1 : 1; } // primero sube…
      else if (t < 0.34) e.vy = 0;
      else if (t < 0.8) { e.x += e.dir * m.v * k * dt; keep(e, 0); } // …luego cruza…
      else { e.vy += G * 1.6 * dt; e.y = Math.min(e.homeY, e.y + e.vy * dt); if (e.y >= e.homeY) { e.vy = 0; return true; } } // …y cae
      return false;
    case "mece": {
      const s = Math.sin(t * 6.3);
      e.x = e.ax + e.dir * s * m.w * k * Math.min(1, 0.35 + t / a.time); keep(e, 0);
      return over;
    }
    case "aplasta":
      e.vy += G * dt; e.x += e.vx * dt; e.y += e.vy * dt; keep(e, 0);
      if (e.y < e.homeY) return false;
      e.y = e.homeY; e.vy = 0; eng.shake = Math.max(eng.shake, 4);
      return true;
    case "envion": // primero recula, luego topa
      e.x += e.dir * (t < 0.32 ? -95 : m.v * k) * dt; keep(e, 0);
      if (t > 0.32 && Math.random() < 0.3) dust(eng, e.x + e.w / 2, e.floor - 2, -e.dir * 50);
      return over || (t > 0.5 && (e.x <= e.minX || e.x >= e.maxX));
    case "trompo":
      e.x += e.vx * dt;
      if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); } else if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
      return over;
    case "panza": // resbala cada vez más deprisa
      e.x += e.dir * m.v * k * Math.min(1, 0.35 + t * 1.1) * dt; keep(e, 0);
      return over || e.x <= e.minX || e.x >= e.maxX;
    case "infla": return over;
    case "acecho": {
      if (t < 0.75) { const s = Math.min(1, dt * 6); e.x += (hero - e.x) * s; e.y += (eng.py - 118 - e.y) * s; keep(e, 170); return false; }
      if (t < 0.95) return false; // un instante quieto: es el momento de apartarse
      e.y = Math.min(low, e.y + m.v * k * dt);
      return over || e.y >= low;
    }
    case "camuflaje":
      if (t < 0.9) { const d = hero - e.x; if (Math.abs(d) > 44) e.x += Math.sign(d) * m.v * k * dt; e.dir = d < 0 ? -1 : 1; keep(e, 0); }
      return over;
    case "parpadea": {
      const seg = a.time / m.n, i = Math.floor(t / seg);
      if (!over && (before === 0 || i > Math.floor(before / seg))) {
        burst(eng, e.x + e.w / 2, e.y + e.h / 2, "#c8a8ff", 8, 120);
        const side = (i % 2 ? -1 : 1) * e.dir;
        e.x = hero - side * (92 - i * 12); e.y = Math.min(low, eng.py - 72 - (i % 2) * 34); e.dir = side > 0 ? 1 : -1; keep(e, 170); e.squash = 1;
        burst(eng, e.x + e.w / 2, e.y + e.h / 2, "#ffffff", 8, 120);
      }
      return over;
    }
    case "circulo": {
      const p = t / a.time, r = m.r * (isAir(e) ? 1 : Math.sin(p * Math.PI)), q = p * Math.PI * (isAir(e) ? 3.4 : 4) * e.dir - Math.PI / 2;
      const tx = e.vx + Math.cos(q) * r, ty = isAir(e) ? e.vy + Math.sin(q) * r * 0.7 : e.ay - Math.max(0, r * (1 + Math.sin(q)) * 0.9);
      const s = Math.min(1, dt * 9);
      e.x += (tx - e.x) * (isAir(e) ? s : 1); e.y = Math.min(low, e.y + (ty - e.y) * (isAir(e) ? s : 1));
      return over;
    }
  }
}

/** ¿Está escondido (bajo tierra o invisible)? No se le puede tocar. */
export function hidden(e: Enemy, a: Attack): boolean {
  return e.act === 2 && ((a.move.k === "topo" && e.actT < 0.6) || (a.move.k === "aparece" && e.actT > 0.12 && e.actT < 0.5) || (a.move.k === "camuflaje" && e.actT > 0.15 && e.actT < 0.85));
}
/** Cuánto ha crecido mientras rueda o se hincha. */
export const grown = (e: Enemy, a: Attack) => (e.act === 2 && a.move.k === "infla" ? 1 + a.move.grow * Math.min(1, e.actT / 0.3, Math.max(0, a.time - e.actT) / 0.25) : e.act === 2 && a.move.k === "rueda" && a.move.grow ? 1 + a.move.grow * Math.min(1, e.actT / a.time) : 1);

/* ---------- lo que sueltan ---------- */

function zap(eng: Engine, o: Partial<Zap> & Pick<Zap, "shape" | "look" | "x" | "y" | "size" | "life" | "fx">) {
  if (eng.zaps.length > 40) eng.zaps.shift();
  eng.zaps.push({ h: 20, t: 0, warn: 0, pull: 0, dir: 1, id: 0, ...o });
}

function fire(m: Emit, e: Enemy, eng: Engine, before: number, t: number, done: boolean, sfx: Sounds) {
  const a = attackOf(eng.data.level, e), cx = e.x + e.w / 2, cy = e.y + e.h * 0.45, k = pace(eng.data.level);
  if (m.k === "rastro") {
    if (Math.floor(t / m.gap) > Math.floor(before / m.gap)) zap(eng, { shape: "charco", look: m.look, x: cx, y: groundAt(eng, cx, e.floor), size: m.w, life: m.life, fx: m.fx });
    return;
  }
  const at = (x: number | "fin") => (x === "fin" ? done : before <= x && x < t);
  if (m.k === "zona") {
    for (let i = 0; i < (m.n ?? 1); i++) {
      if (!at(m.at === "fin" ? m.at : m.at + i * (m.gap ?? 0))) continue;
      const mine = m.at !== "fin" && m.on !== "ella" && !m.step && m.shape !== "charco" && m.shape !== "anillo" && m.life + (m.warn ?? 0) <= a.time - m.at + 0.15;
      const x = m.on === "ella" ? eng.px + PW / 2 : m.step ? cx + e.dir * (e.w / 2 + 18 + i * m.step) : m.shape === "charco" ? cx + e.dir * (m.size * 0.5 + 20) : cx;
      const ground = m.step ? groundUnder(eng, x) : groundAt(eng, x, e.floor);
      if (ground === null) break; // la grieta no cruza los huecos
      zap(eng, { shape: m.shape, look: m.look, x, y: m.shape === "columna" || m.shape === "charco" ? ground : cy, size: m.size + i * (m.more ?? 0), h: m.h ?? 20, life: m.life, warn: m.warn ?? 0, fx: m.fx, pull: m.pull ?? 0, dir: e.dir, id: mine ? e.id : 0 });
      if (m.look === "explosion") { sfx.boom(); eng.shake = Math.max(eng.shake, 5); } else if (!m.warn) sfx.whoosh();
    }
    return;
  }
  const n = m.n ?? 1, gap = m.gap ?? 0;
  for (let i = 0; i < n; i++) {
    if (gap ? !(m.at !== "fin" && before <= m.at + i * gap && m.at + i * gap < t) : !at(m.at)) continue;
    const off = n > 1 ? i / (n - 1) - 0.5 : 0, spread = (m.spread ?? 0) * off;
    const dx = eng.px + PW / 2 - cx, dy = eng.py + PH / 2 - cy, v = m.aim === "globo" ? m.v : m.v * k;
    let vx = 0, vy = 0;
    if (m.aim === "frente") { vx = e.dir * v * Math.cos(spread); vy = v * Math.sin(spread) - ((m.g ?? 0) > 500 && m.way === "bota" && m.look === "pelota" ? 190 : 0); }
    else if (m.aim === "atras") { vx = -e.dir * v * (0.4 + i * 0.5); vy = -190; }
    else if (m.aim === "apunta") { const q = Math.atan2(dy, dx) + spread; vx = Math.cos(q) * v; vy = Math.sin(q) * v; }
    else if (m.aim === "arriba") { const s = gap ? Math.sin(i * 2.4) * (m.spread ?? 0) : spread; vx = Math.sin(s) * v; vy = -Math.cos(s) * v; }
    else if (m.aim === "abajo") { vx = gap ? Math.sin(i * 2.1) * (m.spread ?? 0) * v * 0.7 : 0; vy = v; }
    else if (m.aim === "lados") { vx = (i % 2 ? 1 : -1) * v * (1 - (m.spread ?? 0) * Math.floor(i / 2)); vy = (m.g ?? 0) > 0 ? -210 : 0; }
    else if (m.aim === "todo") { const q = (i / n) * Math.PI * 2 + (m.spread ?? 0); vx = Math.cos(q) * v; vy = Math.sin(q) * v; }
    else if (m.aim === "cielo") vy = v;
    else { const T = m.v, h = e.floor - m.r - cy; vx = Math.max(-340, Math.min(340, dx / T)); vy = (h - 0.5 * (m.g ?? 0) * T * T) / T; } // globo: calcula para caer donde está
    const drop = m.aim === "cielo" ? eng.px + PW / 2 + (i % 2 ? 1 : -1) * (i ? 0.35 + i * 0.22 : 0) * (m.spread ?? 0) : 0; // la primera, encima; las demás, a los lados
    if (drop) eng.shake = Math.max(eng.shake, 4);
    const y = drop ? e.floor - 330 : m.aim === "lados" && !(m.g ?? 0) ? e.floor - m.r : cy;
    eng.shots.push({
      kind: "trav", look: m.look, x: drop || cx + (m.aim === "frente" ? e.dir * (e.w / 2) : 0), y, vx, vy, g: m.g ?? 0, r: m.r, life: 0, rot: 0, warn: 0, boss: false,
      fx: m.fx, way: m.way, land: m.land, max: m.max ?? 4, v0x: vx, v0y: vy, mark: drop ? drop : m.aim === "globo" && m.fx.d === 2 ? cx + vx * m.v : undefined, floor: e.floor,
    });
    sfx.shot();
  }
}

/** Altura del suelo en x; si hay un hueco, devuelve la que se le da. */
function groundAt(eng: Engine, x: number, other: number): number {
  return groundUnder(eng, x) ?? other;
}
function groundUnder(eng: Engine, x: number): number | null {
  let y: number | null = null;
  for (const s of eng.data.solids) if (s.kind !== "block" && x >= s.x && x < s.x + s.w && (y === null || s.y < y)) y = s.y;
  return y;
}

/** Mueve un proyectil de travieso: botes, curvas y caídas. */
export function flyShot(s: Shot, eng: Engine, dt: number, sfx: Sounds) {
  const max = s.max ?? 4;
  if (s.life > max) { s.life = 99; return; }
  if (s.way === "sigue") {
    const dx = eng.px + PW / 2 - s.x, dy = eng.py + PH / 2 - s.y, d = Math.hypot(dx, dy) || 1, v = Math.hypot(s.v0x ?? 0, s.v0y ?? 0);
    s.vx += ((dx / d) * v - s.vx) * Math.min(1, dt * 1.6); s.vy += ((dy / d) * v - s.vy) * Math.min(1, dt * 1.6);
  } else if (s.way === "vuelve") { const k = 1 - (2 * s.life) / max; s.vx = (s.v0x ?? 0) * k; s.vy = (s.v0y ?? 0) * k; }
  else if (s.way === "ondea") { s.y += Math.cos(s.life * 9) * 85 * dt; }
  else if (s.way === "flota") { s.vy = 52; s.vx = Math.sin(s.life * 3.4) * 62; }
  s.vy += s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.vx * 0.035 * dt + dt * 2;
  if (s.vy <= 0 && s.way !== "bota") return;
  const floor = groundUnder(eng, s.x);
  if (floor === null || s.y + s.r < floor || s.y > floor + 26) return;
  s.y = floor - s.r;
  if (s.way === "bota") { s.vy = s.vy > 70 ? -s.vy * 0.78 : 0; return; }
  if (!s.g && s.way !== "flota") return;
  s.life = 99;
  const l = s.land;
  if (!l) { burst(eng, s.x, floor - 3, "#f4e4c8", 5, 100); return; }
  sfx.splash();
  if (l.k === "charco") zap(eng, { shape: "charco", look: l.look, x: s.x, y: floor, size: l.w, life: l.life, fx: l.fx });
  else if (l.k === "explota") { zap(eng, { shape: "bola", look: l.look, x: s.x, y: floor - 8, size: l.r, life: 0.34, warn: l.wait ?? 0, fx: l.fx }); if (!l.wait) { sfx.boom(); eng.shake = Math.max(eng.shake, 6); } }
  else {
    const n = l.k === "ondas" ? 2 : l.n, to = Math.sign(eng.px - s.x) || 1;
    for (let i = 0; i < n; i++) {
      const d = n === 1 ? to : i % 2 ? 1 : -1;
      eng.shots.push({ kind: "trav", look: l.look, x: s.x + d * 8, y: floor - 9, vx: d * l.v, vy: l.k === "parte" ? -120 : 0, g: l.k === "parte" ? 700 : 0, r: 8, life: 0, rot: 0, warn: 0, boss: false, fx: l.fx, way: l.k === "parte" ? "bota" : undefined, max: 1.5, v0x: 0, v0y: 0, floor });
    }
  }
}

/** Avanza las zonas y mira si tocan a la perrita. Devuelve true si la partida terminó. */
export function updateZaps(eng: Engine, dt: number, sfx: Sounds, ev: Events): boolean {
  const px = eng.px + PW / 2, py = eng.py + PH / 2, feet = eng.py + PH;
  for (const z of eng.zaps) {
    if (z.id) { // acompaña a su travieso; si lo pisan, se corta
      const own = eng.data.enemies.find((e) => e.id === z.id);
      if (!own?.alive || own.act !== 2) { z.t = 99; continue; }
      z.x = own.x + own.w / 2; if (z.shape !== "columna") z.y = own.y + own.h * 0.45; else if (z.look === "rayotractor") z.h = z.y - own.y - own.h;
    }
    if (z.warn > 0) {
      z.warn -= dt;
      if (z.warn <= 0) { if (z.look === "explosion" || z.look === "rayo") { sfx.boom(); eng.shake = Math.max(eng.shake, 6); } else sfx.whoosh(); }
      continue;
    }
    z.t += dt;
    if (z.t > z.life) continue;
    let hit = false;
    if (z.shape === "chorro") {
      const long = z.size * Math.min(1, z.t / 0.12), from = (px - z.x) * z.dir;
      hit = from > 4 && from < long + 14 && Math.abs(py - z.y) < z.h / 2 + PH / 2 - 3;
      if (z.pull && hit) { eng.vx -= z.dir * z.pull * dt; hit = false; }
    } else if (z.shape === "bola") hit = Math.hypot(px - z.x, py - z.y) < z.size * Math.min(1, z.t / 0.09) + 8;
    else if (z.shape === "anillo") hit = Math.abs(Math.hypot(px - z.x, py - z.y) - z.size * (z.t / z.life)) < 14;
    else if (z.shape === "columna") hit = Math.abs(px - z.x) < z.size / 2 + 6 && feet > z.y - z.h && eng.py < z.y;
    else hit = z.t > 0.25 && z.t < z.life - 0.25 && eng.onGround && !eng.groundPlatform && Math.abs(feet - z.y) < 6 && Math.abs(px - z.x) < z.size / 2;
    if (hit && strike(eng, sfx, ev, z.fx, z.x)) return true;
  }
  if (eng.zaps.length) eng.zaps = eng.zaps.filter((z) => z.warn > 0 || z.t <= z.life);
  return false;
}

