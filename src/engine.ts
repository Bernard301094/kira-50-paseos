// Motor del juego: física, traviesos, jefes y recogida. No toca el DOM, así
// que el mismo código lo usa el juego y el bot que comprueba los niveles.
import {
  type Burrow, BLOCK_PRIZE, BOSS_PRIZE, type Enemy, generateLevel, type Hazard, type LevelData, type Pickup,
  type Platform, type PowerKind, type Solid, TILE, WORLD_H, ZONE_PRIZE, type ZoneKind, zoneSpeed,
} from "./level";
import { type Mission, missionAtGoal, missionBack, missionCheck, missionGem, missionLimits, startMission, updateMission } from "./misiones";
import { tr, type Txt } from "./i18n";
import { attackOf, flyShot, grown, hidden, strike, updateEnemy, updateZaps, type Zap } from "./ataques";
import type { BossKind } from "./themes";
import type { Fx, Land, Look } from "./traviesos";

export type ParticleKind = "dot" | "spark" | "star" | "ring" | "confetti" | "dust" | "feather" | "heart" | "bubble" | "leaf";
export interface Particle {
  x: number; y: number; vx: number; vy: number; life: number; maxLife: number;
  size: number; color: string; gravity: number; kind: ParticleKind; rot: number; vr: number;
}
export interface FloatText { x: number; y: number; text: string; life: number; color: string }
export type Mode = "normal" | ZoneKind;
export type ShotKind = "trav" | "wave" | "rain" | "toss" | "potion" | "rock";
export interface Shot {
  kind: ShotKind; x: number; y: number; vx: number; vy: number; g: number; r: number;
  life: number; rot: number;
  /** Segundos de aviso antes de caer (lluvia). */
  warn: number; boss: boolean;
  /* de los traviesos (ataques.ts) */
  look?: Look; fx?: Fx; way?: "bota" | "sigue" | "ondea" | "vuelve" | "flota"; land?: Land; max?: number;
  v0x?: number; v0y?: number; floor?: number;
  /** Dónde va a caer un proyectil letal: se marca en el suelo. */
  mark?: number;
}

export type BossState = "wait" | "intro" | "tell" | "charge" | "hop" | "volley" | "hover" | "dive" | "rain" | Power | "tired" | "hit" | "gone";
/** Poderes propios: coraza del Guardián, tinta del Pulpo, tiempo de Don Tictac, pociones de la Bruja y gatitos del Rey Gato. */
type Power = "armor" | "ink" | "time" | "potion" | "cats";
type Attack = "charge" | "hops" | "volley" | "swoop" | "rain" | Power;
/** Charco de poción: quema mientras está vivo. */
export interface Puddle { x: number; w: number; t: number }
export const PUDDLE_LIFE = 3.8;
export const INK_TIME = 5;
export const ARMOR_STEP = 1.1;
export interface Boss {
  kind: BossKind; x: number; y: number; w: number; h: number; vx: number; vy: number;
  hp: number; maxHp: number; state: BossState; t: number; face: 1 | -1;
  turn: number; next: Attack; count: number; squash: number;
  /** Veces que usó su poder, o turnos que faltan para repetirlo (Rey Gato). */
  power: number;
}

export type Hero = "kira" | "nina";
export const HERO_NAME: Record<Hero, string> = { kira: "Kira", nina: "Nina" };
export const otherHero = (h: Hero): Hero => (h === "kira" ? "nina" : "kira");
/** Kira corre más; Nina salta más alto y atrae los huesitos cercanos. */
const TRAITS: Record<Hero, { run: number; jump: number; pull: number }> = {
  kira: { run: 1, jump: 1, pull: 0 },
  nina: { run: 0.94, jump: 1.06, pull: 78 },
};
/** Nivel en el que se rescata a Nina y nivel que la deja jugar. */
export const RESCUE_LEVEL = 10;
export const PLAY_NINA_LEVEL = 20;
export const FRIEND_TIME = 15;

/** Cada una tiene su humano preferido: Kira a él y Nina a ella. */
export type Human = "el" | "ella";
export const FAVORITE: Record<Hero, Human> = { kira: "el", nina: "ella" };
export const HUG_TIME = 2;
/** Sitio de cada humano en la manta. */
export const seatX = (data: LevelData, who: Human) => (data.picnic?.x ?? 0) + (who === "el" ? -62 : 62);

/** La amiga que ayuda: repite el camino de la protagonista y se lanza a por los traviesos. */
export interface Buddy {
  x: number; y: number; vx: number; vy: number; face: 1 | -1; onGround: boolean; runT: number;
  prey: Enemy | null; away: boolean; off: number;
  trail: { t: number; x: number; y: number; g: boolean; f: 1 | -1 }[];
}

export interface InputState { left: boolean; right: boolean; jump: boolean; jumpQueued: boolean }

export interface Engine {
  data: LevelData;
  px: number; py: number; vx: number; vy: number; face: 1 | -1;
  onGround: boolean; groundPlatform: Platform | null;
  coyote: number; jumpBuffer: number; jumpsUsed: number; strokeT: number;
  wingsT: number; shieldT: number; magnetT: number; speedT: number;
  mode: Mode; zonesDone: number[];
  hearts: number; gems: number; starsGot: number; golden: boolean; deaths: number;
  time: number; invuln: number; area: number; burrowT: number;
  respawnX: number; respawnY: number;
  shots: Shot[]; boss: Boss | null; fighting: boolean;
  /** La misión del paseo, si tiene. */
  m: Mission | null;
  puddles: Puddle[];
  /** Chorros, nubes y charcos de los traviesos. */
  zaps: Zap[];
  /** Efectos sobre la perrita, en segundos. */
  slowT: number; stickT: number; dizzyT: number; iceT: number; softT: number; saidT: number;
  /** Segundos de tinta en la pantalla y de tiempo alterado; warp es la velocidad del tiempo. */
  inkT: number; warpT: number; warp: number;
  won: boolean; seed: number;
  hero: Hero;
  /** La amiga ya está libre: espera en la caseta y se asoma por algunas cajas. */
  friend: boolean; rescued: boolean; friendT: number; buddy: Buddy | null;
  /** Abrazo del picnic: segundos que quedan, y si ya se recibió. */
  hugT: number; hugged: boolean;
  /** false en el bot: no crea partículas ni textos. */
  fx: boolean;
  /* solo visual */
  camX: number; camY: number; zoom: number; shake: number; runT: number; squash: number;
  skid: number; dustT: number; sparkleT: number; zoneFlash: number; fallVy: number; hurtT: number; flash: number;
  particles: Particle[]; floats: FloatText[]; gemCombo: number; comboT: number; slow: number;
}

export interface Sounds {
  jump(): void; doubleJump(): void; gem(combo: number): void; star(): void; stomp(): void; hurt(): void;
  spring(): void; checkpoint(): void; bump(): void; power(): void; win(): void; lose(): void;
  bark(who: Hero): void; swim(): void; shot(): void; thud(): void; roar(enter?: boolean): void; bossHit(): void; burrow(): void; golden(): void;
  /** Golpe que paran el escudo o las alas. */ guard(): void; flag(): void; hug(): void; cage(): void; bossDown(): void;
  ferry(): void; pounce(danger: 0 | 1 | 2): void; tease(): void; whoosh(): void; boom(): void; splash(): void; crack(): void; ink(): void; clock(slow: boolean): void; glass(): void; meow(): void;
}
export interface Events { onWin(): void; onGameOver(): void }

export const PW = 22;
export const PH = 30;
const GRAVITY = 1900;
/** Segundos que aguanta la plataforma viajera al llegar, antes de desplomarse. */
export const FERRY_REST = 1.3;
const JUMP_VEL = 735;
const RUN_SPEED = 305;
const MAX_PARTICLES = 260; // techo para cuidar el rendimiento en el celular

const BOSS_ATTACKS: Record<BossKind, Attack[]> = {
  cortacesped: ["charge", "charge", "volley"],
  gatojefe: ["hops", "volley"],
  murcielago: ["swoop", "volley"],
  galletero: ["volley", "hops"],
  pinata: ["hops", "rain"],
  guardian: ["hops", "armor", "charge", "rain"],
  pulpo: ["volley", "ink", "swoop", "rain"],
  reloj: ["charge", "time", "rain", "hops"],
  bruja: ["swoop", "potion", "rain", "volley"],
  reygato: ["hops", "charge", "swoop", "rain"], // y con media vida llama a los gatitos
};
const FLYING: BossKind[] = ["murcielago", "bruja"];
export const bossFlies = (k: BossKind) => FLYING.includes(k);

function makeBoss(data: LevelData): Boss | null {
  const a = data.arena;
  if (!a) return null;
  const hp = 3 + Math.floor((data.level - 1) / 30);
  const w = 84;
  const h = 78;
  return {
    kind: a.boss, x: a.x2 - w - 70, y: a.groundY - h, w, h, vx: 0, vy: 0, hp, maxHp: hp,
    state: "wait", t: 0, face: -1, turn: 0, next: BOSS_ATTACKS[a.boss][0]!, count: 0, squash: 0, power: 0,
  };
}

export function createEngine(level: number, fx = true, hero: Hero = "kira", friend = false): Engine {
  const data = generateLevel(level);
  if (friend && data.mission !== "equipo") hideFriend(data); // en los relevos ya van las dos
  return {
    data, px: data.startX, py: data.startY, vx: 0, vy: 0, face: 1, onGround: false, groundPlatform: null,
    coyote: 0, jumpBuffer: 0, jumpsUsed: 0, strokeT: 0, wingsT: 0, shieldT: 0, magnetT: 0, speedT: 0,
    mode: "normal", zonesDone: [], hearts: 3, gems: 0, starsGot: 0, golden: false, deaths: 0,
    time: 0, invuln: 0, area: 0, burrowT: 0, respawnX: data.startX, respawnY: data.startY,
    shots: [], m: startMission(data), boss: makeBoss(data), fighting: false, puddles: [], zaps: [], slowT: 0, stickT: 0, dizzyT: 0, iceT: 0, softT: 0, saidT: 0, inkT: 0, warpT: 0, warp: 1, won: false, seed: level * 31 + 7, fx,
    hero, friend, rescued: false, friendT: 0, buddy: null, hugT: 0, hugged: false,
    camX: 0, camY: 0, zoom: 1, shake: 0, runT: 0, squash: 0, skid: 0, dustT: 0, sparkleT: 0, zoneFlash: 0,
    fallVy: 0, hurtT: 0, flash: 0, particles: [], floats: [], gemCombo: 0, comboT: 0, slow: 0,
  };
}

/** Elige tres cajas repartidas por el recorrido para que se asome la amiga. */
function hideFriend(data: LevelData) {
  const boxes = data.solids.filter((s) => s.kind === "block" && (!data.arena || s.x < data.arena.x1));
  for (const k of [0.2, 0.5, 0.8]) {
    let best: Solid | undefined;
    for (const b of boxes) if (!b.friend && (!best || Math.abs(b.x - data.widthPx * k) < Math.abs(best.x - data.widthPx * k))) best = b;
    if (best) best.friend = true;
  }
}

/** Tras quedarse sin corazones: sigue desde el último bebedero. */
export function revive(eng: Engine) {
  eng.hearts = 3;
  eng.shots = []; eng.zaps = [];
  eng.slowT = eng.stickT = eng.dizzyT = eng.iceT = 0;
  if (eng.boss && eng.boss.state !== "gone") eng.boss = makeBoss(eng.data);
  eng.fighting = false;
  clearPowers(eng);
  respawn(eng);
  missionBack(eng, true);
}
/** Al terminar o repetir la pelea no queda nada de los poderes. */
function clearPowers(eng: Engine) {
  eng.puddles = []; eng.inkT = 0; eng.warpT = 0;
  for (const e of eng.data.enemies) if (e.minion && e.alive) { e.alive = false; burst(eng, e.x + e.w / 2, e.y + e.h / 2, "#c9b8ff", 10, 150); }
  eng.data.enemies = eng.data.enemies.filter((e) => !e.minion);
}

/* ---------- utilidades ---------- */

/** Azar del juego (reproducible), separado del azar visual. */
function rnd(eng: Engine): number {
  eng.seed = (Math.imul(eng.seed, 1103515245) + 12345) & 0x7fffffff;
  return eng.seed / 0x7fffffff;
}
function overlap(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
export function pushParticle(eng: Engine, p: Particle) {
  if (!eng.fx) return;
  if (eng.particles.length >= MAX_PARTICLES) eng.particles.shift();
  eng.particles.push(p);
}
export function say(eng: Engine, x: number, y: number, text: string, color = "#ffffff") {
  if (eng.fx) eng.floats.push({ x, y, text, life: 0, color });
}
export function burst(eng: Engine, x: number, y: number, color: string, n: number, speed = 160) {
  if (!eng.fx) return;
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = speed * (0.35 + Math.random() * 0.85);
    const roll = Math.random();
    pushParticle(eng, {
      x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - 60, life: 0, maxLife: 0.45 + Math.random() * 0.45,
      size: 2 + Math.random() * 3.5, color, gravity: 520,
      kind: roll < 0.3 ? "star" : roll < 0.62 ? "spark" : "dot", rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 14,
    });
  }
}
function ring(eng: Engine, x: number, y: number, color: string, size = 12) {
  pushParticle(eng, { x, y, vx: 0, vy: 0, life: 0, maxLife: 0.42, size, color, gravity: 0, kind: "ring", rot: 0, vr: 0 });
}
export function dust(eng: Engine, x: number, y: number, vx: number, color = "#fff3e0") {
  pushParticle(eng, {
    x, y, vx, vy: -14 - Math.random() * 26, life: 0, maxLife: 0.5 + Math.random() * 0.35,
    size: 4.5 + Math.random() * 5, color, gravity: -60, kind: "dust", rot: Math.random() * 3.14, vr: (Math.random() - 0.5) * 2,
  });
}
function confetti(eng: Engine, x: number, y: number, n: number) {
  const colors = ["#ffb627", "#ff6b4a", "#37e0c8", "#ff8fab", "#7ec8f7", "#c6e265"];
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
    const sp = 190 + Math.random() * 260;
    pushParticle(eng, {
      x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0, maxLife: 1.1 + Math.random() * 0.9,
      size: 3.4 + Math.random() * 3.4, color: colors[i % colors.length]!, gravity: 430,
      kind: Math.random() < 0.22 ? "heart" : "confetti", rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 18,
    });
  }
}

/** ¿Está presente la tabla intermitente? Devuelve 0..1 (1 = sólida). */
export function blinkOn(p: Platform, t: number): number {
  const k = (((t / p.speed + p.phase) % 1) + 1) % 1;
  if (k < 0.6) return 1;
  return k < 0.68 ? 1 - (k - 0.6) / 0.08 : k > 0.94 ? (k - 0.94) / 0.06 : 0;
}
export function fireHeight(hz: Hazard, t: number): number {
  const cycle = Math.sin(t * hz.speed + hz.phase);
  if (cycle < 0.05) return 0;
  return hz.range * Math.min(1, cycle * 1.8) * (0.92 + Math.sin(t * 23 + hz.phase) * 0.08);
}
export const DROP_TELL = 0.45;

/* ---------- paso de simulación ---------- */

/** Divide el paso para que la física sea igual a 60, 90 o 120 Hz. */
export function updateEngine(eng: Engine, dt: number, input: InputState, sfx: Sounds, viewW: number, viewH: number, ev: Events) {
  if (eng.warpT > 0) { eng.warpT -= dt; dt *= eng.warp; } // Don Tictac juega con el tiempo
  const n = Math.max(1, Math.ceil(dt / 0.0115));
  for (let i = 0; i < n; i++) {
    const over = step(eng, dt / n, input, sfx, viewW, ev);
    if (over) break;
  }
  if (eng.fx) updateVisuals(eng, dt, viewW, viewH);
}

function step(eng: Engine, dt: number, input: InputState, sfx: Sounds, viewW: number, ev: Events): boolean {
  const { data } = eng;
  const theme = data.theme;
  eng.time += dt;
  eng.invuln = Math.max(0, eng.invuln - dt);
  eng.wingsT = Math.max(0, eng.wingsT - dt);
  eng.shieldT = Math.max(0, eng.shieldT - dt);
  eng.magnetT = Math.max(0, eng.magnetT - dt);
  eng.speedT = Math.max(0, eng.speedT - dt);
  eng.strokeT = Math.max(0, eng.strokeT - dt);
  eng.slowT = Math.max(0, eng.slowT - dt); eng.stickT = Math.max(0, eng.stickT - dt); eng.softT = Math.max(0, eng.softT - dt);
  eng.dizzyT = Math.max(0, eng.dizzyT - dt); eng.iceT = Math.max(0, eng.iceT - dt);
  if (eng.dizzyT > 0 || eng.stickT > 0 || eng.iceT > 0) {
    // mareada: izquierda y derecha al revés; pegada: saltar la va soltando; congelada: no responde
    if (eng.stickT > 0 && input.jumpQueued) eng.stickT -= 0.35;
    const held = eng.stickT > 0 || eng.iceT > 0, real = input;
    input = { left: !held && (eng.dizzyT > 0 ? real.right : real.left), right: !held && (eng.dizzyT > 0 ? real.left : real.right), jump: !held && real.jump, jumpQueued: !held && real.jumpQueued };
    real.jumpQueued = false;
  }

  /* ----- abrazo del picnic: un momento quieta en brazos ----- */
  if (eng.hugT > 0) {
    eng.hugT -= dt;
    eng.vx = 0; eng.vy = 0; eng.invuln = Math.max(eng.invuln, 0.5);
    input.jumpQueued = false;
    updateBuddy(eng, dt, sfx);
    if (eng.hugT <= 0) {
      const nina = eng.hero === "nina";
      eng.hearts = 5;
      if (nina) eng.wingsT = 20; else eng.speedT = 20;
      say(eng, eng.px + PW / 2, eng.py - 60, tr(nina ? "¡Corazones llenos y alas!" : "¡Corazones llenos y turbo!"), "#ffd1e0");
      burst(eng, eng.px + PW / 2, eng.py, "#ff8fab", 18, 190);
      sfx.power();
    }
    return false;
  }
  if (data.picnic && !eng.hugged && eng.area === 0 && eng.onGround && Math.abs(eng.px + PW / 2 - seatX(data, FAVORITE[eng.hero])) < 24) {
    eng.hugged = true; eng.hugT = HUG_TIME;
    eng.respawnX = data.picnic.x - PW / 2; eng.respawnY = data.picnic.y - PH;
    eng.px = seatX(data, FAVORITE[eng.hero]) - PW / 2;
    sfx.hug();
  }

  /* ----- zona especial ----- */
  const cx0 = eng.px + PW / 2;
  const zone = eng.area === 0 ? data.zones.find((z) => cx0 >= z.x1 && cx0 < z.x2) : undefined;
  const mode: Mode = zone?.kind ?? "normal";
  if (mode !== eng.mode) {
    eng.zoneFlash = 1;
    ring(eng, cx0, eng.py + PH / 2, mode === "normal" ? "#ffffff" : mode === "dash" ? "#ffe8a3" : "#bfefff", 16);
    if (zone) {
      eng.respawnX = zone.entryX - PW / 2;
      eng.respawnY = zone.entryY - PH;
      if (mode !== "dash") eng.vy = Math.min(eng.vy, -320);
      say(eng, cx0 + 60, eng.py - 34, tr(mode === "flappy" ? "¡A volar! Toca para aletear" : mode === "jet" ? "¡Cohete! Mantén para subir" : "¡Carrera! Solo salta"), "#fff3b0");
      sfx.flag();
    } else {
      const done = data.zones.findIndex((z) => cx0 >= z.x2 && cx0 < z.x2 + TILE * 3);
      if (done >= 0 && !eng.zonesDone.includes(done)) {
        eng.zonesDone.push(done);
        eng.gems += ZONE_PRIZE;
        say(eng, cx0, eng.py - 30, tr("¡Zona superada! +{n} huesitos", { n: ZONE_PRIZE }), "#fff3d6");
        sfx.power();
        burst(eng, cx0, eng.py, "#fff3d6", 16, 180);
      }
    }
    eng.mode = mode;
  }
  for (const f of zone?.flags ?? []) {
    if (cx0 < f.x || eng.respawnX >= f.x - PW / 2) continue;
    eng.respawnX = f.x - PW / 2;
    eng.respawnY = f.y - (mode === "dash" ? PH : PH / 2);
    say(eng, cx0 + 50, eng.py - 30, tr("¡Banderita! Sigues desde aquí"));
    sfx.flag();
  }
  const env = mode === "normal" ? theme.env : "aire";
  const swim = env === "agua";
  const gk = swim ? 0.42 : env === "luna" ? 0.5 : 1;
  const trait = TRAITS[eng.hero];
  const jumpK = (swim ? 0.7 : env === "luna" ? 0.82 : 1) * (mode === "normal" ? trait.jump : 1);

  /* ----- plataformas ----- */
  for (const p of data.platforms) {
    if (p.kind === "static") continue;
    const ox = p.x;
    const oy = p.y;
    if (p.kind === "moving") {
      const k = (Math.sin(eng.time * p.speed * Math.PI + p.phase) + 1) / 2;
      if (p.axis === "x") p.x = p.baseX + k * p.range;
      else p.y = p.baseY + k * p.range;
    } else if (p.kind === "orbit") {
      const a = eng.time * p.speed + p.phase;
      p.x = p.baseX + Math.cos(a) * p.range;
      p.y = p.baseY + Math.sin(a) * p.range * 0.82;
    } else if (p.kind === "crumble") {
      if (p.fallenT > 0) {
        p.fallenT -= dt;
        if (p.fallenT > 1.9) p.y += 460 * dt;
        if (p.fallenT <= 0) { p.y = p.baseY; p.crumbleT = 0; burst(eng, p.x + p.w / 2, p.y, "#ffffff", 6, 80); }
      } else if (eng.groundPlatform === p) {
        p.crumbleT += dt;
        if (p.crumbleT > p.hold) { p.fallenT = 2.7; eng.groundPlatform = null; burst(eng, p.x + p.w / 2, p.y + 8, "#c9a876", 8, 90); }
      } else p.crumbleT = Math.max(0, p.crumbleT - dt * 2);
    } else if (p.kind === "ferry") {
      // phase: 0 espera, 1 en marcha; crumbleT: segundos parada al llegar
      if (p.fallenT > 0) {
        p.fallenT -= dt;
        if (p.fallenT > 1.9) p.y += 460 * dt;
        if (p.fallenT <= 0) { p.x = p.baseX; p.y = p.baseY; p.phase = 0; p.crumbleT = 0; burst(eng, p.x + p.w / 2, p.y, "#ffffff", 6, 80); }
      } else if (p.phase > 0) {
        p.phase = Math.min(2, p.phase + dt * 2.5); // arranca suave
        p.x = Math.min(p.baseX + p.range, p.x + p.speed * (p.phase - 1) * dt);
        if (p.x >= p.baseX + p.range) {
          p.crumbleT += dt;
          if (p.crumbleT > FERRY_REST) { p.fallenT = 2.7; if (eng.groundPlatform === p) eng.groundPlatform = null; burst(eng, p.x + p.w / 2, p.y + 8, "#c9a876", 8, 90); }
        }
      } else if (eng.groundPlatform === p) { p.phase = 1; sfx.ferry(); }
    } else if (eng.groundPlatform === p && blinkOn(p, eng.time) < 0.5) eng.groundPlatform = null;
    p.dx = p.x - ox;
    p.dy = p.y - oy;
    if (p.kind === "ferry" && p.fallenT > 0) { p.dx = 0; p.dy = 0; }
  }
  if (eng.groundPlatform) { eng.px += eng.groundPlatform.dx; eng.py += eng.groundPlatform.dy; }

  /* ----- movimiento horizontal ----- */
  const team = eng.m?.kind === "equipo"; // en los relevos se exagera lo que mejor hace cada una
  const run = RUN_SPEED * trait.run * (team && eng.hero === "kira" ? 1.14 : 1) * (eng.speedT > 0 ? 1.4 : 1) * (swim ? 0.86 : 1) * (eng.slowT > 0 ? 0.52 : 1);
  if (mode === "flappy" || mode === "jet") { eng.vx = zoneSpeed(mode, data.level); eng.face = 1; }
  else if (mode === "dash") { eng.vx = zoneSpeed(mode, data.level); eng.face = 1; }
  else {
    const accel = eng.onGround ? (theme.slick ? 1500 : 2800) : 1900;
    if (input.left && !input.right) { eng.vx = Math.max(-run, eng.vx - accel * dt); eng.face = -1; }
    else if (input.right && !input.left) { eng.vx = Math.min(run, eng.vx + accel * dt); eng.face = 1; }
    else {
      const f = (eng.onGround ? (theme.slick ? 620 : 2400) : 420) * dt;
      eng.vx = Math.abs(eng.vx) <= f ? 0 : eng.vx - Math.sign(eng.vx) * f;
    }
  }

  /* ----- salto, vuelo y nado ----- */
  eng.coyote = eng.onGround ? 0.1 : Math.max(0, eng.coyote - dt);
  if (input.jumpQueued) { eng.jumpBuffer = 0.13; input.jumpQueued = false; }
  else eng.jumpBuffer = Math.max(0, eng.jumpBuffer - dt);
  if (eng.onGround) eng.jumpsUsed = 0;
  if (mode === "flappy") {
    if (eng.jumpBuffer > 0) {
      eng.vy = -452; eng.jumpBuffer = 0; eng.squash = -0.18; sfx.doubleJump();
      for (let i = 0; i < 4; i++) feather(eng);
    }
    eng.vy = Math.min(640, eng.vy + GRAVITY * 0.68 * dt);
  } else if (mode === "jet") {
    eng.vy += (input.jump ? -1250 : 1050) * dt;
    eng.vy = Math.max(-340, Math.min(360, eng.vy));
    eng.jumpBuffer = 0;
    if (input.jump && Math.random() < 0.6) {
      pushParticle(eng, {
        x: eng.px - 4, y: eng.py + PH - 8, vx: -160 - Math.random() * 90, vy: 70 + Math.random() * 60, life: 0, maxLife: 0.4,
        size: 4 + Math.random() * 3, color: Math.random() < 0.5 ? "#ffd166" : "#ff8a4a", gravity: 0, kind: "dust", rot: 0, vr: 0,
      });
    }
  } else {
    if (mode === "dash" && input.jump && eng.onGround) eng.jumpBuffer = Math.max(eng.jumpBuffer, 0.05);
    if (eng.jumpBuffer > 0) {
      if (eng.onGround || eng.coyote > 0) {
        eng.vy = -JUMP_VEL * jumpK; eng.onGround = false; eng.coyote = 0; eng.jumpBuffer = 0; eng.jumpsUsed = 1;
        eng.squash = -0.22; eng.strokeT = 0.22; sfx.jump();
        for (let i = 0; i < 4; i++) dust(eng, eng.px + PW / 2, eng.py + PH, (Math.random() - 0.5) * 120);
      } else if (swim && eng.strokeT <= 0) {
        eng.vy = -385; eng.jumpBuffer = 0; eng.strokeT = 0.24; eng.squash = -0.16; sfx.swim();
        for (let i = 0; i < 4; i++) bubble(eng, eng.px + PW / 2, eng.py + PH);
      } else if (!swim && (eng.wingsT > 0 || (team && eng.hero === "nina")) && eng.jumpsUsed < 2) {
        eng.vy = -JUMP_VEL * 0.88 * jumpK; eng.jumpBuffer = 0; eng.jumpsUsed = 2; sfx.doubleJump();
        for (let i = 0; i < 5; i++) feather(eng);
      }
    }
    if (!input.jump && eng.vy < -300 * jumpK) eng.vy += GRAVITY * gk * 1.7 * dt;
    eng.vy = Math.min(swim ? 250 : 1050, eng.vy + GRAVITY * gk * dt);
    if (eng.wingsT > 0 && input.jump && !eng.onGround && eng.vy > 155) { eng.vy = 155; if (Math.random() < 0.2) feather(eng); }
    const fan = data.fans.find((f) => cx0 > f.x && cx0 < f.x + f.w && eng.py + PH > f.y && eng.py < f.y + f.h);
    if (fan && eng.vy > -270) eng.vy -= (GRAVITY * gk + 1500) * dt;
  }
  if (eng.py < TILE * 0.7 && (mode !== "normal" || swim)) { eng.py = TILE * 0.7; eng.vy = Math.max(eng.vy, 0); }

  /* ----- límites: zona de cámara y arena del jefe ----- */
  const area = data.areas[eng.area]!;
  let minX = area.x1;
  let maxX = area.x2 - PW;
  const boss = eng.boss;
  const arena = data.arena;
  if (boss && arena && eng.area === 0 && boss.state !== "gone") {
    if (!eng.fighting && eng.px > arena.x1 + 50) {
      eng.fighting = true;
      boss.state = "intro"; boss.t = 0;
      sfx.roar(true);
      if (data.level === RESCUE_LEVEL && !eng.friend) say(eng, cageX(data), arena.groundY - CAGE_HIGH + 24, tr("¡Nina está encerrada!"), "#ffd1e0");
    }
    if (eng.fighting) minX = arena.x1;
    maxX = arena.x2 - PW;
  }

  const [shutL, shutR] = missionLimits(eng);
  minX = Math.max(minX, shutL); maxX = Math.min(maxX, shutR);

  /* ----- choque en X ----- */
  const near: Solid[] = [];
  for (const s of data.solids) {
    if (s.x + s.w > eng.px - 60 && s.x < eng.px + PW + 60 && s.y < eng.py + PH + 90 && s.y + s.h > eng.py - 90) near.push(s);
  }
  eng.px += eng.vx * dt;
  for (const b of data.belts) {
    if (eng.onGround && !eng.groundPlatform && cx0 > b.x && cx0 < b.x + b.w && Math.abs(eng.py + PH - b.y) < 3) eng.px += b.dir * 115 * dt;
  }
  if (eng.px < minX) { eng.px = minX; eng.vx = Math.max(0, eng.vx); }
  if (eng.px > maxX) { eng.px = maxX; eng.vx = Math.min(0, eng.vx); }
  for (const s of near) {
    if (!overlap(eng.px, eng.py, PW, PH, s.x, s.y, s.w, s.h)) continue;
    // se empuja hacia el lado por el que menos se ha metido
    if (eng.px + PW / 2 < s.x + s.w / 2) eng.px = s.x - PW; else eng.px = s.x + s.w;
    eng.vx = 0;
  }

  /* ----- choque en Y ----- */
  const prevBottom = eng.py + PH;
  const wasGround = eng.onGround;
  eng.fallVy = eng.vy;
  eng.py += eng.vy * dt;
  eng.onGround = false;
  eng.groundPlatform = null;
  for (const s of near) {
    if (!overlap(eng.px, eng.py, PW, PH, s.x, s.y, s.w, s.h)) continue;
    if (eng.vy >= 0) { eng.py = s.y - PH; eng.vy = 0; eng.onGround = true; }
    else {
      eng.py = s.y + s.h; eng.vy = 10;
      if (s.kind === "block" && !s.used) bumpBlock(eng, s, sfx);
    }
  }
  if (eng.vy >= 0) {
    for (const p of data.platforms) {
      if (eng.px + PW <= p.x + 3 || eng.px >= p.x + p.w - 3 || prevBottom > p.y + 12 || eng.py + PH < p.y) continue;
      if (p.kind === "blink" && blinkOn(p, eng.time) < 0.5) continue;
      eng.py = p.y - PH; eng.vy = 0; eng.onGround = true; eng.groundPlatform = p;
    }
  }
  if (eng.onGround && !wasGround) {
    const hard = Math.min(1, Math.max(0, (eng.fallVy - 380) / 620));
    eng.squash = 0.2 + hard * 0.2;
    if (eng.fx) {
      for (let i = 0; i < 3 + hard * 7; i++) dust(eng, eng.px + PW / 2 + (Math.random() - 0.5) * 26, eng.py + PH - 1, (Math.random() - 0.5) * (90 + hard * 170));
    }
  }

  /* ----- trampolines ----- */
  for (const s of data.springs) {
    s.anim = Math.max(0, s.anim - dt * 3.2);
    if (eng.vy >= -60 && overlap(eng.px, eng.py, PW, PH, s.x + 2, s.y - 16, 28, 16)) {
      eng.vy = -s.power * Math.sqrt(gk); eng.onGround = false; eng.jumpsUsed = 1; s.anim = 1; eng.squash = -0.3;
      sfx.spring();
      burst(eng, s.x + 16, s.y - 10, "#ffd1dc", 8, 120);
    }
  }

  const pcx = eng.px + PW / 2;
  const pcy = eng.py + PH / 2;

  /* ----- espinas, tubos y peligros ----- */
  for (const s of data.spikes) {
    if (overlap(eng.px + 4, eng.py + 8, PW - 8, PH - 8, s.x + 3, s.y - 13, s.w - 6, 13)) {
      if (hurt(eng, sfx, ev, true, s.x + s.w / 2)) return true;
      break;
    }
  }
  if (mode === "flappy" || mode === "jet") {
    for (const p of data.pipes) {
      if (p.x > eng.px + 60 || p.x + p.w < eng.px - 40) continue;
      if (eng.py + 3 < p.gapY - p.gapH / 2 || eng.py + PH - 3 > p.gapY + p.gapH / 2) {
        if (overlap(eng.px + 3, 0, PW - 6, 1, p.x, 0, p.w, 1)) {
          if (hurt(eng, sfx, ev, false, p.x + p.w / 2)) return true;
          break;
        }
      }
    }
  }
  for (const hz of data.hazards) {
    if (Math.abs(hz.baseX - eng.px) > 420) continue;
    updateHazard(eng, hz, dt, pcx, sfx);
    let hit: boolean;
    if (hz.kind === "fire") {
      const jet = fireHeight(hz, eng.time);
      hit = jet > 34 && overlap(eng.px + 4, eng.py + 4, PW - 8, PH - 4, hz.x - 9, hz.y - jet, 18, jet);
    } else {
      const dx = pcx - hz.x;
      const dy = pcy - hz.y;
      hit = (hz.kind !== "drop" || hz.dropT < 9) && dx * dx + dy * dy < (hz.r + 11) * (hz.r + 11);
    }
    if (hit) {
      if (hurt(eng, sfx, ev, hz.kind === "fire", hz.x)) return true;
      break;
    }
  }

  /* ----- traviesos ----- */
  for (const e of data.enemies) {
    if (!e.alive || Math.abs(e.x - eng.px) > Math.max(460, viewW * 0.8)) continue;
    e.t += dt;
    e.squash = Math.max(0, e.squash - dt * 5);
    updateEnemy(e, eng, dt, sfx);
    const atk = attackOf(data.level, e);
    if (hidden(e, atk)) continue;
    const puff = (grown(e, atk) - 1) * 14; // la bola de nieve ocupa más cuanto más rueda
    if (!overlap(eng.px + 2, eng.py + 2, PW - 4, PH - 2, e.x + 3 - puff, e.y + 3 - puff, e.w - 6 + puff * 2, e.h - 3 + puff)) continue;
    const stomp = eng.vy > (gk < 1 ? 20 : 90) && eng.py + PH - e.y < 20;
    if (stomp && e.type !== "spiky" && !(atk.armor && e.act === 2)) {
      e.alive = false;
      eng.vy = (input.jump ? -780 : -560) * Math.sqrt(gk);
      eng.jumpsUsed = 1;
      sfx.stomp();
      burst(eng, e.x + e.w / 2, e.y + e.h / 2, "#ffd166", 12, 170);
      if (e.minion) continue; // los gatitos del Rey no dan huesitos
      eng.gems += 1;
      say(eng, e.x + e.w / 2, e.y - 8, tr("+1 huesito"), "#fff3d6");
    } else if (strike(eng, sfx, ev, (e.act === 2 && atk.body) || { d: 1 }, e.x + e.w / 2)) return true;
  }
  if (updateZaps(eng, dt, sfx, ev)) return true;

  /* ----- jefe y proyectiles ----- */
  if (boss?.state === "gone") boss.t += dt; // para que se vea cómo sale volando
  if (boss && eng.fighting && boss.state !== "gone") {
    updateBoss(eng, boss, dt, sfx);
    if (boss.state !== "intro" && overlap(eng.px + 2, eng.py + 2, PW - 4, PH - 2, boss.x + 8, boss.y + 6, boss.w - 16, boss.h - 6)) {
      const above = eng.vy > 20 && eng.py + PH - boss.y < 30;
      if (above) {
        eng.vy = -640 * Math.sqrt(gk);
        eng.jumpsUsed = 1;
        boss.squash = 1;
        if (boss.state === "tired") hitBoss(eng, boss, sfx);
        else { sfx.bump(); if (boss.state !== "hit") say(eng, boss.x + boss.w / 2, boss.y - 14, tr(boss.state === "armor" ? "¡Espera a que se agriete!" : "¡Espera a que se maree!"), "#ffffff"); }
      } else if (boss.state !== "tired" && boss.state !== "hit") {
        if (hurt(eng, sfx, ev, false, boss.x + boss.w / 2)) return true;
      }
    }
  }
  for (const s of eng.shots) {
    s.life += dt;
    if (s.warn > 0) { s.warn -= dt; continue; }
    if (s.kind === "trav") {
      flyShot(s, eng, dt, sfx);
      if (s.life < 90 && Math.hypot(pcx - s.x, pcy - s.y) < s.r + 10) {
        if (s.way !== "vuelve") s.life = 99;
        if (strike(eng, sfx, ev, s.fx ?? { d: 1 }, s.x)) return true;
      }
      continue;
    }
    s.vy += s.g * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.rot += s.vx * 0.03 * dt + dt * 4;
    const dx = pcx - s.x;
    const dy = pcy - s.y;
    const rr = s.r + 9;
    if (dx * dx + dy * dy < rr * rr && s.life < 90) {
      s.life = 99;
      if (hurt(eng, sfx, ev, false, s.x)) return true;
    }
    if (s.boss && arena && s.kind !== "wave" && s.y > arena.groundY - s.r) {
      s.life = 99;
      if (s.kind === "potion") {
        eng.puddles.push({ x: s.x, w: 66, t: 0 });
        sfx.glass();
        burst(eng, s.x, arena.groundY - 4, "#ff8a3c", 14, 170);
      } else burst(eng, s.x, s.y, "#ffe0b0", 6, 110);
    }
    if (s.boss && arena && (s.x < arena.x1 - 20 || s.x > arena.x2 + 20)) s.life = 99;
  }
  if (eng.shots.length) eng.shots = eng.shots.filter((s) => s.life < 6 && s.y < WORLD_H * TILE + 60);

  /* ----- charcos de poción y tinta ----- */
  for (const d of eng.puddles) {
    d.t += dt;
    // da un instante para apartarse, y al final ya no quema
    if (d.t < 0.3 || d.t > PUDDLE_LIFE - 0.4 || !arena) continue;
    if (eng.onGround && !eng.groundPlatform && eng.py + PH > arena.groundY - 6 && Math.abs(pcx - d.x) < d.w / 2) {
      if (hurt(eng, sfx, ev, true, d.x)) return true;
    }
  }
  if (eng.puddles.length) eng.puddles = eng.puddles.filter((d) => d.t < PUDDLE_LIFE);
  eng.inkT = Math.max(0, eng.inkT - dt);

  /* ----- recoger ----- */
  for (const p of data.pickups) {
    if (p.taken) continue;
    const dx = pcx - p.x;
    const dy = pcy - p.y;
    if (Math.abs(dx) > 200) continue;
    const reach = eng.magnetT > 0 ? 190 : trait.pull;
    if (reach > 0 && p.kind === "gem") {
      const dist = Math.hypot(dx, dy);
      if (dist > 4 && dist < reach) { const pull = Math.min(dist, 460 * dt); p.x += (dx / dist) * pull; p.y += (dy / dist) * pull; }
    }
    const r = p.kind === "gem" ? 26 : 30;
    if (Math.abs(dx) > r || Math.abs(dy) > r + 8) continue;
    p.taken = true;
    collect(eng, p, sfx);
  }

  updateBuddy(eng, dt, sfx);
  if (updateMission(eng, dt, sfx, ev)) return true;

  /* ----- bebederos ----- */
  for (const c of data.checkpoints) {
    if (c.active || Math.abs(pcx - c.x) > 30 || Math.abs(eng.py + PH - c.y) > 120) continue;
    c.active = true;
    missionCheck(eng);
    eng.respawnX = c.x - PW / 2;
    eng.respawnY = c.y - PH;
    sfx.checkpoint();
    say(eng, c.x, c.y - 74, tr("¡Bebedero! Punto de control"));
    burst(eng, c.x, c.y - 52, "#37e0c8", 14, 150);
  }

  /* ----- madrigueras ----- */
  const hole: Burrow | undefined = eng.onGround && Math.abs(eng.vx) < 30
    ? data.burrows.find((b) => Math.abs(pcx - b.x) < 24 && Math.abs(eng.py + PH - b.y) < 4) : undefined;
  eng.burrowT = hole ? eng.burrowT + dt : 0;
  if (hole && eng.burrowT > 0.75) {
    eng.area = hole.area;
    eng.px = hole.toX - PW / 2; eng.py = hole.toY - PH - 2; eng.vx = 0; eng.vy = 0; eng.burrowT = 0; eng.flash = 1;
    eng.camX = -1; // la cámara salta sin deslizarse
    regroup(eng);
    sfx.burrow();
    if (hole.area === 1) say(eng, hole.toX + 40, hole.toY - 70, tr("¡Madriguera secreta!"), "#ffe066");
    return false; // Kira ya está en otro sitio: lo calculado en este paso no vale
  }

  /* ----- caída ----- */
  if (eng.py > WORLD_H * TILE + 90) {
    eng.deaths += 1;
    if (eng.shieldT > 0) { eng.shieldT = 0; sfx.guard(); } else { eng.hearts -= 1; sfx.hurt(); }
    respawn(eng);
    if (eng.hearts <= 0) { eng.hearts = 0; ev.onGameOver(); return true; }
    say(eng, eng.respawnX + PW / 2, eng.respawnY - 30, tr("¡Cuidado!"));
  }

  /* ----- meta ----- */
  if (!eng.won && eng.area === 0 && eng.px + PW / 2 > data.goalX + 8 && eng.px < data.widthPx && eng.py + PH > data.goalY - 150 && missionAtGoal(eng, sfx)) {
    eng.won = true;
    sfx.win();
    confetti(eng, data.goalX + 22, data.goalY - 66, 90);
    ring(eng, data.goalX + 22, data.goalY - 56, "#ffd166", 22);
    ev.onWin();
    return true;
  }
  return false;
}

function feather(eng: Engine) {
  pushParticle(eng, {
    x: eng.px + PW / 2 - eng.face * 12, y: eng.py + 8 + Math.random() * 10, vx: -eng.face * (40 + Math.random() * 60), vy: 20 + Math.random() * 40,
    life: 0, maxLife: 0.8, size: 3.6, color: "#ffffff", gravity: 90, kind: "feather", rot: Math.random() * 3.14, vr: (Math.random() - 0.5) * 7,
  });
}
function bubble(eng: Engine, x: number, y: number) {
  pushParticle(eng, {
    x: x + (Math.random() - 0.5) * 18, y, vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 50, life: 0, maxLife: 0.9 + Math.random() * 0.6,
    size: 2 + Math.random() * 3.4, color: "#d8f6ff", gravity: -70, kind: "bubble", rot: 0, vr: 0,
  });
}

/** Tras un teletransporte la amiga aparece al lado, sin cruzar medio nivel. */
function regroup(eng: Engine) {
  const b = eng.buddy;
  if (b) { b.trail = []; b.prey = null; b.away = false; b.x = eng.px; b.y = eng.py; }
}

function respawn(eng: Engine) {
  eng.px = eng.respawnX; eng.py = eng.respawnY; eng.vx = 0; eng.vy = 0; eng.invuln = 1.6; eng.area = 0;
  eng.onGround = false; eng.groundPlatform = null;
  // en pleno vuelo se reaparece con un empujón hacia arriba
  const cx = eng.px + PW / 2;
  if (eng.data.zones.some((z) => z.kind !== "dash" && cx >= z.x1 && cx < z.x2)) eng.vy = -330;
  eng.camX = -1; eng.flash = 0.6;
  // al caer durante la pelea se vuelve a la arena, no fuera de ella
  if (eng.fighting && eng.data.arena && eng.boss?.state !== "gone") eng.px = eng.data.arena.x1 + 60;
  regroup(eng);
  missionBack(eng);
}

/** Devuelve true si la partida terminó. */
export function hurt(eng: Engine, sfx: Sounds, ev: Events, up: boolean, fromX: number, hearts = 1): boolean {
  if (eng.invuln > 0 || eng.won) return false;
  eng.shake = 7;
  eng.hurtT = 0.5;
  if (eng.shieldT > 0) {
    eng.shieldT = 0; sfx.guard();
    say(eng, eng.px + PW / 2, eng.py - 16, tr("¡El escudo te salvó!"), "#c7f9cc");
    burst(eng, eng.px + PW / 2, eng.py + PH / 2, "#c7f9cc", 14, 170);
  } else if (eng.wingsT > 0) {
    eng.wingsT = 0; sfx.guard();
    say(eng, eng.px + PW / 2, eng.py - 16, tr("¡Perdiste las alas!"), "#bfefff");
  } else {
    eng.hearts -= hearts; sfx.hurt();
    if (hearts > 1) { eng.shake = 12; say(eng, eng.px + PW / 2, eng.py - 30, tr("-2 corazones"), "#ff8a7a"); }
    if (eng.hearts <= 0) { eng.hearts = 0; eng.deaths += 1; ev.onGameOver(); return true; }
  }
  eng.invuln = 1.6;
  if (eng.mode !== "normal") {
    respawn(eng);
    say(eng, eng.respawnX + PW / 2, eng.respawnY - 34, tr("¡Otra vez desde aquí!"));
    return false;
  }
  eng.vx = (Math.sign(eng.px + PW / 2 - fromX) || 1) * 230;
  eng.vy = up ? -520 : -430;
  eng.onGround = false;
  burst(eng, eng.px + PW / 2, eng.py + PH / 2, "#ff5d73", 10, 150);
  return false;
}

function bumpBlock(eng: Engine, b: Solid, sfx: Sounds) {
  b.used = true; b.bumpT = 1;
  sfx.bump();
  const x = b.x + TILE / 2;
  const y = b.y - 12;
  if (b.friend) { b.friend = false; callFriend(eng, sfx, FRIEND_TIME); say(eng, x, y - 40, tr("¡{name} viene a ayudar!", { name: HERO_NAME[otherHero(eng.hero)] }), "#ffd1e0"); }
  if (b.content === "gems") {
    eng.gems += BLOCK_PRIZE; missionGem(eng, BLOCK_PRIZE);
    say(eng, x, y - 14, tr("+{n} huesitos", { n: BLOCK_PRIZE }), "#fff3d6"); burst(eng, x, y, "#fff3d6", 14, 170); sfx.gem(6);
  } else if (b.content === "heart") addHeart(eng, x, y, sfx);
  else applyPower(eng, b.content ?? "wings", x, y, sfx);
}
function addHeart(eng: Engine, x: number, y: number, sfx: Sounds) {
  eng.hearts = Math.min(5, eng.hearts + 1);
  say(eng, x, y - 16, tr("+1 corazón"), "#ffb3c6"); burst(eng, x, y, "#ff8fab", 14, 170); sfx.power();
}
function collect(eng: Engine, p: Pickup, sfx: Sounds) {
  if (p.kind === "gem") {
    eng.gems += 1; missionGem(eng); eng.gemCombo += 1; eng.comboT = 1.1;
    sfx.gem(eng.gemCombo); burst(eng, p.x, p.y, "#fff3d6", 5, 105); ring(eng, p.x, p.y, "#ffd166", 7);
  } else if (p.kind === "star") {
    eng.starsGot += 1;
    sfx.star(); say(eng, p.x, p.y - 26, tr("Estrella {n} de 3", { n: eng.starsGot }), "#ffd34d"); burst(eng, p.x, p.y, "#ffb627", 20, 200);
  } else if (p.kind === "golden") {
    eng.golden = true;
    sfx.golden(); say(eng, p.x, p.y - 30, tr("¡Hueso de oro!"), "#ffe066"); confetti(eng, p.x, p.y, 50);
  } else if (p.kind === "heart") addHeart(eng, p.x, p.y, sfx);
  else applyPower(eng, p.kind, p.x, p.y, sfx);
}
export const POWER_TEXT: Record<PowerKind, [Txt, string]> = {
  wings: ["¡Alas! Doble salto y planeo", "#bfefff"], shield: ["¡Escudo! Aguanta un golpe", "#c7f9cc"],
  magnet: ["¡Imán de huesitos!", "#ffd6d6"], speed: ["¡Turbo! A correr", "#ffe8a3"],
};
function applyPower(eng: Engine, k: PowerKind, x: number, y: number, sfx: Sounds) {
  sfx.power();
  const [text, color] = POWER_TEXT[k];
  ring(eng, x, y, color, 15); say(eng, x, y - 22, tr(text), color); burst(eng, x, y, color, 16, 180);
  if (k === "wings") eng.wingsT = 18; else if (k === "shield") eng.shieldT = 14;
  else if (k === "magnet") eng.magnetT = 16; else eng.speedT = 11;
}

/* ---------- peligros ---------- */

function updateHazard(eng: Engine, hz: Hazard, dt: number, pcx: number, sfx: Sounds) {
  const t = eng.time;
  if (hz.kind === "saw") {
    const off = Math.sin(t * hz.speed * Math.PI + hz.phase) * hz.range;
    if (hz.axis === "x") hz.x = hz.baseX + off; else hz.y = hz.baseY + off;
  } else if (hz.kind === "pendulum") {
    const a = Math.sin(t * hz.speed + hz.phase) * 0.85;
    hz.x = hz.baseX + Math.sin(a) * hz.range * 1.9;
    hz.y = hz.baseY + Math.cos(a) * hz.range * 1.9;
  } else if (hz.kind === "drop") {
    // tiembla, cae y vuelve a crecer
    if (hz.dropT === 0) { if (Math.abs(pcx - hz.x) < 62 && eng.py > hz.y) hz.dropT = 0.001; return; }
    if (hz.dropT >= 9) { hz.dropT += dt; if (hz.dropT > 11) { hz.dropT = 0; hz.y = hz.baseY; } return; }
    hz.dropT += dt;
    if (hz.dropT > DROP_TELL) {
      hz.y += (hz.dropT - DROP_TELL) * 1500 * dt;
      if (hz.y > hz.baseY + 6.0 * TILE) { hz.dropT = 9; burst(eng, hz.x, hz.y + 8, "#ffffff", 9, 130); sfx.thud(); }
    }
  }
}

/* ---------- traviesos ---------- */

/* ---------- jefes ---------- */

function setBoss(b: Boss, state: BossState) { b.state = state; b.t = 0; }
function tired(eng: Engine, b: Boss) {
  setBoss(b, "tired"); b.vx = 0;
  say(eng, b.x + b.w / 2, b.y - 22, tr("¡Ahora! Salta encima"), "#fff3b0");
}
function bossShot(eng: Engine, b: Boss, o: Partial<Shot>) {
  eng.shots.push({ kind: "toss", x: b.x + b.w / 2, y: b.y + 18, vx: 0, vy: 0, g: 0, r: 11, life: 0, rot: 0, warn: 0, boss: true, ...o });
}
function hitBoss(eng: Engine, b: Boss, sfx: Sounds) {
  b.hp -= 1;
  eng.shake = 10; eng.slow = 0.12;
  if (b.hp > 0) sfx.bossHit(); else sfx.bossDown();
  const x = b.x + b.w / 2;
  burst(eng, x, b.y + 16, "#ffd166", 24, 260);
  ring(eng, x, b.y + 20, "#ffffff", 26);
  if (b.hp > 0) { setBoss(b, "hit"); say(eng, x, b.y - 18, tr(b.hp === 1 ? "¡Solo queda uno!" : "¡Buen golpe!"), "#ffe066"); return; }
  setBoss(b, "gone");
  eng.shots = [];
  clearPowers(eng);
  eng.gems += BOSS_PRIZE;
  eng.slow = 0.7;
  say(eng, x, b.y - 24, tr("¡Jefe vencido! +{n} huesitos", { n: BOSS_PRIZE }), "#ffe066");
  confetti(eng, x, b.y + 20, 110);
  if (eng.data.level === RESCUE_LEVEL && !eng.friend) {
    eng.friend = true; eng.rescued = true;
    const cage = cageX(eng.data);
    callFriend(eng, sfx, 40);
    sfx.cage();
    Object.assign(eng.buddy!, { x: cage - PW / 2, y: eng.data.arena!.groundY - CAGE_HIGH - PH, away: true });
    say(eng, cage, eng.data.arena!.groundY - 120, tr("¡Nina está libre!"), "#ffd1e0");
    confetti(eng, cage, eng.data.arena!.groundY - 130, 60);
  }
}
/** La jaula de Nina cuelga sobre la arena, a la vista durante toda la pelea. */
export const cageX = (data: LevelData) => (data.arena?.x2 ?? 0) - 205;
export const CAGE_HIGH = 102;

/* ---------- la amiga ---------- */

function callFriend(eng: Engine, sfx: Sounds, seconds: number) {
  eng.friendT = Math.max(eng.friendT, seconds);
  sfx.bark(otherHero(eng.hero));
  eng.buddy ??= { x: eng.px, y: eng.py, vx: 0, vy: 0, face: eng.face, onGround: eng.onGround, runT: 0, prey: null, away: false, off: 0, trail: [] };
}
function updateBuddy(eng: Engine, dt: number, sfx: Sounds) {
  const b = eng.buddy;
  if (!b) return;
  if (!eng.won) eng.friendT -= dt;
  if (eng.friendT <= 0) {
    eng.buddy = null; eng.friendT = 0;
    for (let i = 0; i < 9; i++) dust(eng, b.x + PW / 2, b.y + PH / 2, (Math.random() - 0.5) * 160);
    say(eng, b.x + PW / 2, b.y - 16, tr("¡Te espero en la caseta!"), "#ffd1e0");
    return;
  }
  // repite el camino de la protagonista con un tercio de segundo de retraso
  b.trail.push({ t: eng.time, x: eng.px, y: eng.py, g: eng.onGround, f: eng.face });
  while (b.trail.length > 2 && b.trail[1]!.t < eng.time - 0.34) b.trail.shift();
  const spot = b.trail[0]!;
  b.off += ((Math.abs(eng.vx) < 40 && eng.onGround ? -eng.face * 32 : 0) - b.off) * Math.min(1, dt * 4);
  const ox = b.x, oy = b.y;
  const fly = (tx: number, ty: number, speed: number): number => {
    const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy), go = Math.min(d, speed * dt);
    if (d > 0.01) { b.x += (dx / d) * go; b.y += (dy / d) * go; }
    return d - go;
  };
  if (!b.prey && eng.mode === "normal") {
    let near = 250;
    for (const e of eng.data.enemies) {
      const d = Math.abs(e.x - eng.px);
      if (e.alive && d < near && Math.abs(e.y - eng.py) < 150) { near = d; b.prey = e; }
    }
    if (b.prey) sfx.bark(otherHero(eng.hero));
  }
  if (b.prey && b.prey.alive) {
    const e = b.prey;
    b.away = true;
    if (fly(e.x + e.w / 2 - PW / 2, e.y + e.h - PH, 640) < 16) {
      e.alive = false;
      const plain = e.type === "spiky" || e.minion;
      if (!plain) eng.gems += 1;
      say(eng, e.x + e.w / 2, e.y - 10, tr(plain ? "¡Guau!" : "¡Guau! +1 huesito"), "#ffd1e0");
      burst(eng, e.x + e.w / 2, e.y + e.h / 2, "#ffc2d6", 12, 170);
      sfx.stomp();
      b.prey = null;
    }
    b.onGround = false;
  } else {
    b.prey = null;
    if (b.away) { if (fly(spot.x + b.off, spot.y, 620) < 6) b.away = false; b.onGround = false; }
    else { b.x = spot.x + b.off; b.y = spot.y; b.onGround = spot.g; }
  }
  b.vx = (b.x - ox) / dt; b.vy = (b.y - oy) / dt;
  if (Math.abs(b.vx) > 25) b.face = b.vx > 0 ? 1 : -1; else if (!b.away) b.face = spot.f;
  if (b.onGround) b.runT += (dt * Math.abs(b.vx)) / 26;
  // huesitos cercanos
  const bx = b.x + PW / 2, by = b.y + PH / 2;
  for (const p of eng.data.pickups) {
    if (p.taken || p.kind !== "gem" || Math.abs(p.x - bx) > 130) continue;
    const dx = bx - p.x, dy = by - p.y, d = Math.hypot(dx, dy);
    if (d > 130) continue;
    if (d < 22) { p.taken = true; collect(eng, p, sfx); continue; }
    const pull = Math.min(d, 430 * dt);
    p.x += (dx / d) * pull; p.y += (dy / d) * pull;
  }
}

function updateBoss(eng: Engine, b: Boss, dt: number, sfx: Sounds) {
  const a = eng.data.arena!;
  const floor = a.groundY - b.h;
  const rage = 1 + (b.maxHp - b.hp) * 0.07 + eng.data.level * 0.0012; // se acelera al perder vida
  const flies = bossFlies(b.kind);
  const pcx = eng.px + PW / 2;
  const cx = b.x + b.w / 2;
  b.t += dt;
  b.squash = Math.max(0, b.squash - dt * 4);
  const turnToKira = () => { b.face = pcx < cx ? -1 : 1; };
  const minX = a.x1 + 6;
  const maxX = a.x2 - b.w - 6;
  const fall = () => {
    b.vy += 1900 * dt; b.y += b.vy * dt;
    if (b.y >= floor) { b.y = floor; b.vy = 0; return true; }
    return false;
  };
  const choose = () => {
    const list = BOSS_ATTACKS[b.kind];
    if (b.kind === "reygato" && b.hp <= b.maxHp / 2 && b.power-- <= 0 && eng.data.enemies.filter((e) => e.minion && e.alive).length < 2) { b.next = "cats"; b.power = 2; }
    else { b.next = list[b.turn % list.length]!; b.turn += 1; }
    b.count = 0;
    setBoss(b, "tell");
    turnToKira();
  };
  switch (b.state) {
    case "intro":
      if (flies) b.y += (floor - 120 - b.y) * Math.min(1, dt * 2);
      if (b.t > 1.3) choose();
      break;
    case "tell": {
      if (flies && b.next !== "swoop" && b.next !== "potion") b.y += (floor - 110 + Math.sin(eng.time * 3) * 8 - b.y) * Math.min(1, dt * 3);
      else if (!flies) fall();
      if (b.t < 0.75 / rage) break;
      turnToKira();
      if (b.next === "charge") { setBoss(b, "charge"); b.vx = b.face * 330 * rage; sfx.roar(); }
      else if (b.next === "hops") setBoss(b, "hop");
      else if (b.next === "volley") setBoss(b, "volley");
      else if (b.next === "swoop") setBoss(b, "hover");
      else { setBoss(b, b.next); sfx.roar(); }
      break;
    }
    case "charge":
      b.x += b.vx * dt;
      if (Math.random() < 0.4) dust(eng, cx - b.face * 30, a.groundY - 2, -b.face * 90);
      if (b.x <= minX || b.x >= maxX) {
        b.x = Math.max(minX, Math.min(maxX, b.x));
        eng.shake = 9; b.squash = 1; sfx.thud();
        tired(eng, b);
      }
      break;
    case "hop":
      // se agacha, salta hacia Kira y al caer lanza una onda por el suelo
      if (b.vy === 0 && b.y >= floor) {
        if (b.count >= 3) { tired(eng, b); break; }
        if (b.t > 0.38 / rage) {
          turnToKira();
          b.vy = -690; b.vx = Math.max(-250, Math.min(250, (pcx - cx) / 0.73)); b.y -= 1; b.count += 1; sfx.jump();
        }
      } else {
        b.x = Math.max(minX, Math.min(maxX, b.x + b.vx * dt));
        if (fall()) {
          b.t = 0; b.squash = 1; eng.shake = 7; sfx.thud();
          for (const s of [-1, 1]) bossShot(eng, b, { kind: "wave", x: b.x + b.w / 2 + s * 40, y: a.groundY - 9, vx: s * 215 * rage, r: 10 });
          for (let i = 0; i < 6; i++) dust(eng, b.x + Math.random() * b.w, a.groundY, (Math.random() - 0.5) * 220);
        }
      }
      break;
    case "volley": {
      if (!flies) fall();
      const shots = 3 + Math.floor((b.maxHp - b.hp) / 2);
      if (b.count < shots && b.t > 0.25 + b.count * (0.62 / rage)) {
        turnToKira();
        const time = 0.95;
        const tx = pcx + (b.count % 2 ? 60 * b.face : 0);
        bossShot(eng, b, { vx: (tx - cx) / time, vy: (a.groundY - 20 - (b.y + 18) - 0.5 * 760 * time * time) / time, g: 760 });
        b.count += 1; b.squash = 0.5; sfx.shot();
      }
      if (b.count >= shots && b.t > 0.25 + shots * (0.62 / rage) + 0.55) {
        if (flies) { setBoss(b, "dive"); b.vy = 120; } else tired(eng, b);
      }
      break;
    }
    case "hover": {
      b.y += (floor - 118 + Math.sin(eng.time * 4) * 10 - b.y) * Math.min(1, dt * 4);
      b.x += Math.max(-210, Math.min(210, (pcx - cx) * 2.2)) * rage * dt;
      b.x = Math.max(minX, Math.min(maxX, b.x));
      turnToKira();
      if (b.t > 0.7 + b.count * 0.65 && b.count < 2) {
        b.count += 1; sfx.shot();
        bossShot(eng, b, { y: b.y + b.h - 8, vy: 40, g: 520 });
      }
      if (b.t > 2.3 / rage) { setBoss(b, "dive"); b.vy = -140; sfx.roar(); }
      break;
    }
    case "dive":
      if (fall()) { eng.shake = 9; b.squash = 1; sfx.thud(); tired(eng, b); }
      break;
    case "rain": {
      if (!flies) fall();
      const n = 5 + Math.floor((b.maxHp - b.hp) / 2);
      if (b.count < n && b.t > b.count * (0.42 / rage)) {
        const x = b.count % 2 === 0 ? pcx : a.x1 + 40 + rnd(eng) * (a.x2 - a.x1 - 80);
        bossShot(eng, b, { kind: "rain", x, y: a.groundY - 330, vy: 120, g: 900, r: 12, warn: 0.7 });
        b.count += 1;
      }
      if (b.count >= n && b.t > n * (0.42 / rage) + 1.4) {
        if (flies) { setBoss(b, "dive"); b.vy = 0; } else tired(eng, b);
      }
      break;
    }
    /* ----- poderes propios ----- */
    case "armor": {
      // Guardián: se cubre de roca. Cada pisotón la agrieta, y al final revienta.
      fall();
      const step = ARMOR_STEP / rage;
      if (b.count === 0 && b.t < dt * 1.5) say(eng, cx, b.y - 30, tr("¡Coraza de roca!"), "#ffd9a0");
      if (b.t > step * (b.count + 1)) {
        b.count += 1; b.squash = 1; eng.shake = 7;
        sfx.crack();
        burst(eng, cx, b.y + 30, "#ffb14a", 10, 180);
        if (b.count < 4) for (const s of [-1, 1]) bossShot(eng, b, { kind: "wave", x: cx + s * 50, y: a.groundY - 9, vx: s * 205 * rage, r: 10 });
        else {
          for (const vx of [-250, -120, 120, 250]) bossShot(eng, b, { kind: "rock", x: cx, y: b.y + 10, vx, vy: -430, g: 950, r: 12 });
          burst(eng, cx, b.y + 30, "#a8a294", 26, 260);
          sfx.thud();
          tired(eng, b);
        }
      }
      break;
    }
    case "ink":
      // Pulpo: suelta una nube de tinta que tapa parte de la pantalla, y dispara a través de ella.
      fall();
      if (b.count === 0 && b.t > 0.45) {
        b.count = 1; b.squash = 1;
        eng.inkT = INK_TIME;
        sfx.ink();
        say(eng, cx, b.y - 24, tr("¡Tinta!"), "#b9c4ff");
        burst(eng, cx, b.y + 20, "#1c1a48", 26, 320);
      }
      if (b.t > 1.1) { setBoss(b, "volley"); b.count = 0; }
      break;
    case "time":
      // Don Tictac: una vez frena el tiempo y la siguiente lo acelera.
      fall();
      if (b.count === 0 && b.t > 0.6) {
        b.count = 1; b.power += 1;
        eng.warp = b.power % 2 ? 0.62 : 1.28; eng.warpT = 5.5;
        sfx.clock(eng.warp < 1);
        say(eng, cx, b.y - 30, tr(eng.warp < 1 ? "¡Tiempo lento!" : "¡Tiempo rápido!"), eng.warp < 1 ? "#bfe4ff" : "#ffd08a");
        ring(eng, cx, b.y + 30, "#ffd877", 40);
      }
      if (b.t > 1) choose();
      break;
    case "potion":
      // Bruja: pasa por encima y deja caer tres pociones que hacen charcos.
      b.y += (floor - 118 + Math.sin(eng.time * 4) * 10 - b.y) * Math.min(1, dt * 4);
      b.x += Math.max(-250, Math.min(250, (pcx - cx) * 2.6)) * rage * dt;
      b.x = Math.max(minX, Math.min(maxX, b.x));
      turnToKira();
      if (b.count < 3 && b.t > 0.75 + b.count * 0.62) {
        if (b.count === 0) say(eng, cx, b.y - 20, tr("¡No pises los charcos!"), "#ffc48a");
        b.count += 1; sfx.shot();
        bossShot(eng, b, { kind: "potion", y: b.y + b.h - 6, vx: b.face * 30, vy: 20, g: 620 });
      }
      if (b.t > 2.9) { setBoss(b, "dive"); b.vy = -140; sfx.roar(); }
      break;
    case "cats":
      // Rey Gato: con media vida o menos llama a dos gatitos, siempre lejos de la perrita.
      fall();
      if (b.count === 0 && b.t > 0.5) {
        b.count = 1;
        sfx.meow();
        say(eng, cx, b.y - 24, tr("¡A mí, gatitos!"), "#d9c8ff");
        const left = pcx - a.x1 > 190, right = a.x2 - pcx > 190;
        const spots = left && right ? [a.x1 + 12, a.x2 - 44] : left ? [a.x1 + 12, a.x1 + 92] : [a.x2 - 44, a.x2 - 124];
        for (const x of spots) {
          eng.data.enemies.push({ type: "walker", x, y: a.groundY - 24, w: 30, h: 24, vx: x < cx ? 105 : -105, vy: 0, minX: a.x1 + 4, maxX: a.x2 - 34, baseY: 0, alive: true, t: 0, squash: 1, cool: 1, minion: true, act: 0, actT: 0, rest: 0.8, homeY: a.groundY - 24, pace: 105, floor: a.groundY, dir: x < cx ? 1 : -1, hops: 0, ax: x, ay: 0, id: 9000 + Math.round(eng.time * 100) * 10 + Math.round(x) % 10 });
          burst(eng, x + 15, a.groundY - 12, "#c9b8ff", 12, 150);
        }
      }
      if (b.t > 1.3) choose();
      break;
    case "tired":
      fall();
      if (b.t > 2.7) { if (flies) b.vy = 0; choose(); }
      break;
    case "hit":
      fall();
      if (b.t > 0.8) choose();
      break;
  }
}

/* ---------- lo que solo se ve ---------- */

function updateVisuals(eng: Engine, dt: number, viewW: number, viewH: number) {
  const { data } = eng;
  eng.shake = Math.max(0, eng.shake - dt * 26);
  eng.squash *= Math.pow(0.0001, dt);
  if (Math.abs(eng.squash) < 0.01) eng.squash = 0;
  eng.comboT -= dt;
  if (eng.comboT <= 0) eng.gemCombo = 0;
  eng.zoneFlash = Math.max(0, eng.zoneFlash - dt * 1.5);
  eng.hurtT = Math.max(0, eng.hurtT - dt);
  eng.flash = Math.max(0, eng.flash - dt * 2.2);
  for (const s of data.solids) if (s.bumpT) s.bumpT = Math.max(0, s.bumpT - dt * 4);
  const speed = Math.abs(eng.vx);
  if (eng.onGround && speed > 30) eng.runT += (dt * speed) / 26;
  const feetY = eng.py + PH;
  const cx = eng.px + PW / 2;
  const skidding = eng.mode === "normal" && eng.onGround && speed > 150 && Math.sign(eng.vx) !== eng.face;
  eng.skid += ((skidding ? 1 : 0) - eng.skid) * Math.min(1, dt * 14);
  eng.dustT -= dt;
  const swim = data.theme.env === "agua" && eng.mode === "normal";
  if (eng.dustT <= 0) {
    if (swim) { eng.dustT = 0.35; bubble(eng, cx + eng.face * 16, eng.py + 2); }
    else if (eng.onGround && (skidding || speed > 235)) { eng.dustT = skidding ? 0.045 : 0.1; dust(eng, cx - Math.sign(eng.vx) * 12, feetY - 2, -Math.sign(eng.vx) * 55); }
  }
  eng.sparkleT -= dt;
  if (eng.sparkleT <= 0) {
    eng.sparkleT = 0.1;
    if (eng.speedT > 0 && speed > 200) {
      pushParticle(eng, { x: cx - eng.face * 14, y: feetY - 6 - Math.random() * 18, vx: -eng.face * 190, vy: 0, life: 0, maxLife: 0.34, size: 4, color: "#ffd166", gravity: 0, kind: "spark", rot: 0, vr: 0 });
    }
  }
  for (const p of eng.particles) {
    p.life += dt;
    p.rot += p.vr * dt;
    p.vy += p.gravity * dt;
    if (p.kind === "confetti" || p.kind === "feather" || p.kind === "heart") {
      p.vx *= Math.pow(0.12, dt);
      p.vy = Math.min(p.vy, p.kind === "feather" ? 85 : 230);
      p.x += Math.sin((p.life + p.rot) * 9) * 42 * dt;
    } else if (p.kind === "dust") p.vx *= Math.pow(0.02, dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  eng.particles = eng.particles.filter((p) => p.life < p.maxLife);
  for (const f of eng.floats) { f.life += dt; f.y -= 34 * dt; }
  eng.floats = eng.floats.filter((f) => f.life < 1.35);

  /* cámara */
  const base = viewW * eng.zoom;
  const fight = eng.fighting && eng.boss?.state !== "gone" && data.arena;
  // en las peleas la vista se aleja un poco: así se ve entero al jefe cuando vuela
  const want = fight ? Math.min(1, base / (17 * TILE), Math.max(0.86, (viewH * eng.zoom) / 400)) : 1;
  eng.zoom += (want - eng.zoom) * Math.min(1, dt * 2.5);
  const area = data.areas[eng.area]!;
  let x1 = area.x1;
  let x2 = area.x2;
  if (fight) { x1 = data.arena!.x1 - 20; x2 = data.arena!.x2 + 20; }
  const look = eng.mode === "normal" ? eng.face * 34 : 60;
  let tx = cx - viewW * 0.42 + look;
  tx = x2 - x1 < viewW ? (x1 + x2 - viewW) / 2 : Math.max(x1, Math.min(x2 - viewW, tx));
  const maxCamY = WORLD_H * TILE + 30 - viewH;
  const ty = maxCamY < -60 ? maxCamY + (-60 - maxCamY) * 0.42 : Math.max(-60, Math.min(maxCamY, eng.py - viewH * (fight ? 0.64 : 0.56)));
  if (eng.camX === -1) { eng.camX = tx; eng.camY = ty; }
  eng.camX += (tx - eng.camX) * (1 - Math.exp(-dt * 7));
  eng.camY += (ty - eng.camY) * (1 - Math.exp(-dt * 4.5));
}
