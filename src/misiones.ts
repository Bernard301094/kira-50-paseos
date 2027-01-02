// Las misiones: uno de cada tres paseos cambia de objetivo. Aquí está qué nivel tiene
// cuál y cómo se juega cada una; el dibujo está en art/misiones.ts.
import { burst, dust, type Engine, type Events, type Hero, hurt, otherHero, PH, PW, say, type Sounds } from "./engine";
import { tr, type Txt } from "./i18n";
import type { LevelData } from "./level";

export type MissionKind = "persecucion" | "huida" | "rescate" | "oscuras" | "reloj" | "equipo";
/** Qué paseos tienen misión. Ni los de jefe (10, 20…) ni los del picnic (5, 15…). */
export const MISSIONS: Record<number, MissionKind> = {
  3: "persecucion", 6: "rescate", 8: "huida",
  13: "persecucion", 17: "oscuras", 19: "reloj",
  22: "equipo", 24: "huida", 28: "rescate",
  31: "oscuras", 33: "persecucion", 36: "rescate",
  42: "equipo", 43: "oscuras", 46: "reloj", 48: "persecucion",
  51: "reloj", 54: "huida", 57: "persecucion", 59: "equipo",
  64: "rescate", 67: "reloj", 69: "oscuras",
  72: "huida", 74: "rescate", 76: "persecucion", 78: "equipo",
  82: "persecucion", 84: "oscuras", 86: "equipo", 88: "huida",
  91: "reloj", 93: "huida", 96: "rescate", 98: "equipo",
};
export const MISSION_NAME: Record<MissionKind, Txt> = {
  persecucion: "¡Al ladrón!", huida: "¡Corre, que te alcanza!", rescate: "Cachorros perdidos", oscuras: "A oscuras", reloj: "Contrarreloj", equipo: "Relevos",
};
export const MISSION_HELP: Record<MissionKind, Txt> = {
  persecucion: "La rata robó el hueso gigante. Alcánzala 3 veces para recuperarlo.",
  huida: "No te pares: si te alcanza, pierdes un corazón.",
  rescate: "Encuentra a los 5 cachorros y llévalos a la caseta. La flecha te guía.",
  oscuras: "La luz del collar se apaga poco a poco. Cada huesito la aviva.",
  reloj: "Llega antes de que se acabe el tiempo. Cada huesito suma medio segundo.",
  equipo: "Kira y Nina se turnan: pisa la huella y sigue la otra. Kira corre más y Nina salta dos veces.",
};
/** Huesitos por cumplirla bien; la mitad si costó algún tropiezo. */
export const MISSION_PRIZE = 30;
/** Largo del recorrido, en casillas. */
export const MISSION_TILES: Record<MissionKind, number> = { persecucion: 300, huida: 270, rescate: 320, oscuras: 290, reloj: 340, equipo: 330 };
/** El perseguidor de cada huida: un travieso de ese capítulo, gigante. Los redondos ruedan. */
export const CHASER: Record<number, { art: string; rolls: boolean }> = {
  8: { art: "gigante-01", rolls: false }, 24: { art: "gigante-03", rolls: true }, 54: { art: "gigante-06", rolls: true },
  72: { art: "gigante-08", rolls: false }, 88: { art: "gigante-09", rolls: true }, 93: { art: "gigante-10", rolls: true },
};
export const THIEF = "trav-02-walker";

export interface Mission {
  kind: MissionKind;
  /** Cuántas lleva y cuántas hacen falta: toques a la rata, cachorros, relevos. */
  got: number; need: number;
  /** Cumplida sin tropiezos (para el premio entero). */
  clean: boolean; done: boolean;
  /** La rata o el perseguidor: dónde está, su velocidad, su cansancio y cuánto falta para poder tocarla otra vez. */
  x: number; y: number; vx: number; wind: number; cool: number; toss: number; face: 1 | -1;
  /** Segundos que quedan, o luz del collar (0 a 1). */
  left: number;
  /** Cachorros ya encontrados, y veces que volvió a por los que faltaban. */
  found: boolean[]; trips: number;
  /** La que espera sentada en la huella. */
  sit: { x: number; y: number; who: Hero } | null;
  /** Por dónde pasó la perrita, para que los cachorros la sigan (solo visual). */
  trail: { x: number; y: number; f: 1 | -1 }[];
}

export const CLOCK = { start: 32, max: 45, gem: 0.5, check: 8, again: 20 };

export function startMission(data: LevelData): Mission | null {
  const kind = data.mission;
  if (!kind) return null;
  const m: Mission = {
    kind, got: 0, need: kind === "persecucion" ? 3 : kind === "rescate" ? data.pups.length : kind === "equipo" ? data.relays.length : 0, clean: true, done: false,
    x: kind === "huida" ? data.startX - 430 : data.startX + 290, y: 0, vx: 0, wind: 2.2, cool: 0, toss: 2, face: 1,
    left: kind === "reloj" ? CLOCK.start : 1, found: data.pups.map(() => false), trips: 0, sit: null, trail: [],
  };
  m.y = pathY(data, m.x);
  return m;
}

/* ---------- el camino por el que corren la rata y el perseguidor ---------- */
const STEP = 16;
const PATHS = new WeakMap<LevelData["solids"], Float32Array>();
/** Altura del suelo a lo largo del nivel; los huecos se cruzan a saltos. */
function path(data: LevelData): Float32Array {
  const old = PATHS.get(data.solids);
  if (old) return old;
  const n = Math.ceil(data.widthPx / STEP) + 2, y = new Float32Array(n).fill(NaN);
  const lay = (x: number, w: number, top: number) => { for (let i = Math.max(0, Math.ceil(x / STEP)); i * STEP <= x + w && i < n; i++) if (Number.isNaN(y[i]!) || top < y[i]!) y[i] = top; };
  for (const s of data.solids) if (s.kind !== "block") lay(s.x, s.w, s.y);
  const gap = (i: number) => Number.isNaN(y[i]!);
  // en los huecos anchos usa las tablas; lo que quede se salta
  const spare = new Float32Array(n).fill(NaN);
  for (const p of data.platforms) if (p.kind !== "orbit") for (let i = Math.max(0, Math.ceil(p.baseX / STEP)); i * STEP <= p.baseX + p.w && i < n; i++) if (gap(i)) spare[i] = p.baseY;
  for (let i = 0; i < n; i++) if (!Number.isNaN(spare[i]!)) y[i] = spare[i]!;
  let last = 0;
  for (let i = 0; i < n; i++) {
    if (!gap(i)) { last = i; continue; }
    let j = i; while (j < n && gap(j)) j++;
    const a = y[last] || 352, b = j < n ? y[j]! : a, w = j - last, hops = Math.max(1, Math.round((w * STEP) / 190));
    for (let k = i; k < j; k++) { const q = (k - last) / w; y[k] = a + (b - a) * q - Math.abs(Math.sin(q * hops * Math.PI)) * Math.min(80, 22 + (w * STEP) / hops * 0.34); }
    i = j - 1;
  }
  PATHS.set(data.solids, y);
  return y;
}
export function pathY(data: LevelData, x: number): number {
  const p = path(data), q = Math.max(0, Math.min(p.length - 2, x / STEP)), i = Math.floor(q);
  return p[i]! + (p[i + 1]! - p[i]!) * (q - i);
}

/* ---------- cada paso ---------- */

/** Devuelve true si la partida terminó. */
export function updateMission(eng: Engine, dt: number, sfx: Sounds, ev: Events): boolean {
  const m = eng.m, { data } = eng;
  if (!m || eng.won || eng.area !== 0 || eng.hugT > 0) return false; // en la sala secreta todo espera
  const px = eng.px + PW / 2;
  m.cool = Math.max(0, m.cool - dt);
  if (m.kind === "persecucion") chase(eng, m, dt, sfx);
  else if (m.kind === "huida") return flee(eng, m, dt, sfx, ev);
  else if (m.kind === "rescate") {
    data.pups.forEach((p, i) => {
      if (m.found[i] || Math.abs(px - p.x) > 30 || Math.abs(eng.py + PH - p.y) > 40) return;
      m.found[i] = true; m.got += 1;
      sfx.cage();
      say(eng, p.x, p.y - 44, tr("¡Cachorro {n} de {m}!", { n: m.got, m: m.need }), "#ffd1e0");
      burst(eng, p.x, p.y - 14, "#ff8fab", 16, 170);
    });
    if (eng.fx) { m.trail.push({ x: px, y: eng.py + PH, f: eng.face }); if (m.trail.length > 400) m.trail.shift(); }
  } else if (m.kind === "oscuras") m.left = Math.max(0.12, m.left - dt * 0.055);
  else if (m.kind === "reloj") {
    const before = m.left;
    m.left -= dt;
    if (m.left < 5.05 && Math.ceil(before) !== Math.ceil(m.left) && m.left > 0) sfx.tease();
    if (m.left <= 0) {
      m.left = CLOCK.again; m.clean = false;
      say(eng, px, eng.py - 40, tr("¡Se acabó el tiempo! +{n} s", { n: CLOCK.again }), "#ff8a7a");
      eng.invuln = 0; eng.shieldT = 0; eng.wingsT = 0;
      return hurt(eng, sfx, ev, false, px - eng.face);
    }
  } else relay(eng, m, sfx);
  return false;
}

function chase(eng: Engine, m: Mission, dt: number, sfx: Sounds) {
  const { data } = eng, px = eng.px + PW / 2, far = m.x - px, end = data.goalX - 150;
  if (m.got >= m.need) { m.x += m.vx * dt; m.y = pathY(data, Math.min(m.x, data.widthPx - 40)); return; } // se va con las patas vacías
  // esprinta cuando la tienes cerca, pero se cansa; si te quedas atrás, te espera burlándose
  const tired = m.wind <= 0, near = far < 210;
  m.wind = near ? m.wind - dt : Math.min(2.2, m.wind + dt * 0.8);
  if (m.wind < -1.5) m.wind = 1.4;
  const want = m.cool > 0.4 ? 540 : far > 640 ? 0 : far > 430 ? 130 : near ? (tired ? 130 : 292) : 236;
  m.vx += (want - m.vx) * Math.min(1, dt * 7);
  m.x = Math.min(end, m.x + m.vx * dt);
  m.y = pathY(data, m.x);
  m.face = want === 0 || m.x >= end ? -1 : 1;
  // de vez en cuando tira una cáscara
  m.toss -= dt;
  if (m.toss <= 0 && far > 90 && far < 420 && m.x < end - 10) {
    m.toss = 3.4 - data.level * 0.012;
    eng.shots.push({ kind: "trav", look: "platano", x: m.x, y: m.y - 22, vx: -60, vy: -230, g: 700, r: 9, life: 0, rot: 0, warn: 0, boss: false, fx: { d: 0, push: 180 }, land: { k: "charco", look: "platano", w: 40, life: 4, fx: { d: 0, push: 330, up: 170 } }, max: 3, v0x: 0, v0y: 0, floor: m.y });
    sfx.pounce(0);
  }
  if (m.cool > 0 || Math.abs(far) > 30 || eng.py > m.y + 6 || eng.py + PH < m.y - 44) return;
  m.got += 1; m.cool = m.x >= end ? 0.9 : 1.5; m.wind = 2.2;
  eng.vx = Math.min(eng.vx, 60);
  sfx.stomp();
  burst(eng, m.x, m.y - 20, "#fff3d6", 20, 240);
  if (m.got < m.need) { say(eng, m.x, m.y - 56, tr(m.need - m.got === 1 ? "¡Una más y es tuyo!" : "¡La tocaste! Faltan {n}", { n: m.need - m.got }), "#ffe066"); return; }
  m.clean = m.x < end; m.vx = 620; m.done = true;
  sfx.golden(); eng.slow = 0.25;
  say(eng, m.x, m.y - 60, tr("¡Recuperaste el hueso gigante!"), "#ffe066");
}

/** Hasta dónde llega el perseguidor: m.x es su hocico. */
function flee(eng: Engine, m: Mission, dt: number, sfx: Sounds, ev: Events): boolean {
  const { data } = eng, px = eng.px + PW / 2, far = px - m.x;
  if (m.vx === 0 && px < data.startX + 70 && eng.time < 6) return false; // espera a que salga
  const base = 158 + data.level * 0.5;
  const want = m.cool > 0 ? -60 : far > 400 ? 320 : far > 260 ? base + 45 : far > 140 ? base : base - 70;
  m.vx += (want - m.vx) * Math.min(1, dt * 4);
  if (m.vx === 0) m.vx = 1;
  m.x = Math.min(data.goalX - 190, m.x + m.vx * dt);
  m.y = pathY(data, Math.max(0, m.x - 70));
  m.toss -= dt * (1 + m.vx / 200);
  if (m.toss <= 0) { m.toss = 0.9; if (far < 420) { sfx.thud(); eng.shake = Math.max(eng.shake, far < 220 ? 3 : 1.6); for (let i = 0; i < 4; i++) dust(eng, m.x - 90 + i * 30, m.y, -60 + i * 20); } }
  // arrolla a los traviesos que pilla
  for (const e of data.enemies) if (e.alive && e.x + e.w < m.x - 16 && e.x > m.x - 150) { e.alive = false; burst(eng, e.x + e.w / 2, e.y + e.h / 2, "#ffd166", 9, 190); }
  if (m.cool > 0 || px - PW / 2 > m.x - 12) return false;
  m.cool = 1.5; m.clean = false; m.vx = -260;
  eng.invuln = Math.min(eng.invuln, 0);
  if (hurt(eng, sfx, ev, false, px - 40)) return true;
  eng.vx = 330; m.x = px - 190;
  return false;
}

/** Pisar la huella: la que corría se queda sentada y sigue la otra al otro lado de la verja. */
function relay(eng: Engine, m: Mission, sfx: Sounds) {
  const r = eng.data.relays[m.got];
  if (!r || !eng.onGround || Math.abs(eng.px + PW / 2 - r.plate) > 20 || Math.abs(eng.py + PH - r.y) > 6) return;
  m.got += 1;
  m.sit = { x: r.plate, y: r.y, who: eng.hero };
  eng.hero = otherHero(eng.hero);
  eng.px = r.gate + 52; eng.py = r.y - PH; eng.vx = 0; eng.vy = 0; eng.face = 1;
  eng.respawnX = eng.px; eng.respawnY = eng.py;
  eng.invuln = Math.max(eng.invuln, 1); eng.zoneFlash = 1; eng.hearts = Math.min(5, Math.max(eng.hearts, 3));
  sfx.flag(); sfx.bark(eng.hero);
  say(eng, eng.px + PW / 2, eng.py - 30, tr(eng.hero === "nina" ? "¡Ahora Nina! Salta dos veces" : "¡Ahora Kira! Corre más"), "#ffd1e0");
  burst(eng, r.gate, r.y - 50, "#ffd166", 18, 200);
}

/** La verja cierra el paso por los dos lados: hasta dónde puede moverse. */
export function missionLimits(eng: Engine): [number, number] {
  const m = eng.m;
  if (m?.kind !== "equipo" || eng.area !== 0) return [-Infinity, Infinity];
  const r = eng.data.relays;
  return [m.got ? r[m.got - 1]!.gate + 30 : -Infinity, m.got < r.length ? r[m.got]!.gate - 34 - PW : Infinity];
}

/** Al recoger huesitos y beber, el tiempo y la luz suben. */
export function missionGem(eng: Engine, n = 1) {
  const m = eng.m;
  if (m?.kind === "reloj") m.left = Math.min(CLOCK.max, m.left + CLOCK.gem * n);
  else if (m?.kind === "oscuras") m.left = Math.min(1, m.left + 0.085 * n);
}
export function missionCheck(eng: Engine) {
  const m = eng.m;
  if (m?.kind === "reloj") m.left = Math.min(CLOCK.max, m.left + CLOCK.check); else if (m?.kind === "oscuras") m.left = 1;
}
/** Tras caerse o descansar: nadie empieza con el perseguidor encima ni sin tiempo. */
export function missionBack(eng: Engine, rested = false) {
  const m = eng.m;
  if (!m) return;
  if (m.kind === "huida") { m.x = Math.min(m.x, eng.px - 340); m.vx = 1; m.cool = 0.8; if (rested) m.clean = false; }
  else if (m.kind === "reloj" && rested) m.left = Math.max(m.left, CLOCK.again);
  else if (m.kind === "oscuras") m.left = Math.max(m.left, 0.7);
  m.trail = [];
}

/** ¿Puede terminar? Si faltan cachorros o la rata, no; y a por los cachorros la lleva de vuelta. */
export function missionAtGoal(eng: Engine, sfx: Sounds): boolean {
  const m = eng.m;
  if (!m) return true;
  if (m.kind === "persecucion" && m.got < m.need) {
    if (m.cool <= 0) { m.cool = 1.2; say(eng, eng.px, eng.py - 30, tr("¡Te falta atrapar a la rata!"), "#ffe066"); }
    if (m.x < eng.px - 200) m.x = eng.data.goalX - 150;
    return false;
  }
  if (m.kind === "rescate" && m.got < m.need) {
    const i = m.found.indexOf(false), p = eng.data.pups[i]!;
    m.trips += 1; m.clean = false; m.trail = [];
    eng.px = p.gx - PW / 2; eng.py = p.gy - PH - 2; eng.vx = 0; eng.vy = 0; eng.flash = 1; eng.camX = -1; eng.invuln = 1.5;
    eng.respawnX = eng.px; eng.respawnY = eng.py;
    sfx.burrow();
    say(eng, p.gx, p.gy - 70, tr(m.need - m.got === 1 ? "¡Falta un cachorro! Está por aquí" : "¡Faltan {n} cachorros! Uno está por aquí", { n: m.need - m.got }), "#ffe066");
    return false;
  }
  m.done = true;
  const n = m.clean ? MISSION_PRIZE : MISSION_PRIZE / 2;
  eng.gems += n;
  say(eng, eng.px, eng.py - 40, tr("¡Misión cumplida! +{n} huesitos", { n }), "#ffe066");
  return true;
}

/** Lo que se lee arriba mientras juega. El segundo valor pide atención. */
export function missionStatus(eng: Engine): [string, boolean] {
  const m = eng.m;
  if (!m) return ["", false];
  const n = { n: m.got, m: m.need };
  if (m.kind === "persecucion") return [m.got < m.need ? tr("Rata {n}/{m}", n) : tr("¡Hueso recuperado!"), false];
  if (m.kind === "rescate") return [tr("Cachorros {n}/{m}", n), false];
  if (m.kind === "equipo") return [tr("Relevos {n}/{m}", n), false];
  if (m.kind === "reloj") return [tr("Tiempo {n}", { n: Math.max(0, Math.ceil(m.left)) }), m.left < 10];
  if (m.kind === "oscuras") return [tr("Luz {n} %", { n: Math.round(m.left * 20) * 5 }), m.left < 0.3];
  const far = Math.max(0, Math.round((eng.px - m.x) / 32));
  return [tr("Te sigue a {n} pasos", { n: Math.min(20, far) }), far < 6];
}
