// Generador determinista de niveles: la misma semilla produce siempre el mismo
// recorrido. Un nivel es una cadena de «piezas» (huecos, norias, ventiladores,
// cintas…) elegidas al azar entre las que su dificultad permite.
import { type BossKind, CHAPTERS, chapterOf, isBossLevel, placeOf, type Theme, themeOf } from "./themes";
import { MISSION_PRIZE, MISSION_TILES, MISSIONS, type MissionKind } from "./misiones";
import { cast } from "./traviesos";

export const TILE = 32;
export const WORLD_H = 16; // alto del mundo en tiles

export type PowerKind = "wings" | "shield" | "magnet" | "speed";

export interface Solid {
  x: number; y: number; w: number; h: number;
  kind: "ground" | "pillar" | "block" | "step";
  used?: boolean;
  content?: "gems" | "heart" | PowerKind;
  /** La amiga se asoma por esta caja: además del premio, sale a ayudar. */
  friend?: boolean;
  bumpT?: number;
}
export interface Platform {
  x: number; y: number; w: number;
  /** orbit = noria; blink = aparece y desaparece al ritmo; ferry = arranca al subirse, cruza el hueco y se desploma. */
  kind: "static" | "moving" | "crumble" | "orbit" | "blink" | "ferry";
  axis: "x" | "y";
  range: number; speed: number; phase: number;
  baseX: number; baseY: number;
  dx: number; dy: number;
  crumbleT: number; fallenT: number;
  /** Segundos que aguanta con alguien encima antes de caer (crumble). */
  hold: number;
}
export type EnemyType =
  | "walker" | "flyer" | "spiky" | "jumper" | "charger" | "swooper" | "shooter" | "roller" | "bomber";
export interface Enemy {
  type: EnemyType;
  x: number; y: number; w: number; h: number;
  vx: number; vy: number;
  minX: number; maxX: number; baseY: number;
  alive: boolean; t: number; squash: number;
  /** Enfriamiento del disparo o fase de la voltereta. */
  cool: number;
  /** Ataque de cerca: 0 nada, 1 avisa, 2 ataca; actT es el tiempo en esa fase y rest el descanso. */
  act: 0 | 1 | 2; actT: number; rest: number;
  /** Altura de su suelo y velocidad de paseo, para volver tras el ataque. */
  homeY: number; pace: number;
  /** Suelo que tiene debajo, hacia dónde mira, botes dados y dónde empezó el ataque. */
  floor: number; dir: 1 | -1; hops: number; ax: number; ay: number; id: number;
  /** Si no es el de su capítulo, quién es: uno de los 31 (ver CLASSICS) o un suplente como "03-walker". */
  who?: string;
  /** Gatito que llamó el Rey Gato durante la pelea. */
  minion?: boolean;
}
export interface Pickup {
  x: number; y: number;
  kind: "gem" | "star" | "heart" | "golden" | PowerKind;
  taken: boolean; phase: number;
}
export interface Spike { x: number; y: number; w: number }
export interface Hazard {
  kind: "saw" | "fire" | "pendulum" | "drop";
  x: number; y: number; baseX: number; baseY: number;
  r: number; axis: "x" | "y"; range: number; speed: number; phase: number;
  /** Solo "drop": 0 colgado, >0 temblando o cayendo. */
  dropT: number;
}
export interface Pipe { x: number; w: number; gapY: number; gapH: number }
export type ZoneKind = "flappy" | "dash" | "jet";
export interface Zone {
  kind: ZoneKind; x1: number; x2: number; entryX: number; entryY: number;
  /** Banderitas intermedias: tras un golpe se vuelve a la última. */
  flags: { x: number; y: number }[];
}
/** Velocidad automática de Kira en cada zona (px/s); también decide su largo. */
export const zoneSpeed = (kind: ZoneKind, level: number) =>
  kind === "dash" ? Math.min(395, 318 + level * 0.9) : Math.min(305, 225 + level * 0.9);
export interface Spring { x: number; y: number; anim: number; power: number }
export interface Checkpoint { x: number; y: number; active: boolean }
export interface Belt { x: number; y: number; w: number; dir: 1 | -1 }
export interface Fan { x: number; y: number; w: number; h: number }
/** Madriguera: quedarse quieta encima lleva a la sala secreta (y de vuelta). */
export interface Burrow { x: number; y: number; toX: number; toY: number; area: number }
/** Parada a mitad de capítulo: los humanos esperan en una manta. */
export interface Picnic { x: number; y: number }
/** Zona por la que se mueve la cámara: 0 = recorrido, 1 = sala secreta. */
export interface Area { x1: number; x2: number }
export interface Arena { x1: number; x2: number; groundY: number; boss: BossKind }

export interface LevelData {
  level: number; theme: Theme; widthPx: number;
  solids: Solid[]; platforms: Platform[]; enemies: Enemy[]; pickups: Pickup[]; spikes: Spike[];
  hazards: Hazard[]; pipes: Pipe[]; zones: Zone[]; springs: Spring[]; checkpoints: Checkpoint[];
  belts: Belt[]; fans: Fan[]; burrows: Burrow[]; areas: Area[]; arena: Arena | null; picnic: Picnic | null;
  startX: number; startY: number; goalX: number; goalY: number;
  /** Misión del paseo, si tiene (misiones.ts). */
  mission: MissionKind | null;
  /** Cachorros perdidos: dónde están y el suelo que tienen debajo. */
  pups: { x: number; y: number; gx: number; gy: number }[];
  /** Relevos: la huella que hay que pisar y la verja que abre. */
  relays: { plate: number; gate: number; y: number }[];
  /** Todos los huesitos que se pueden conseguir, incluidos premios y la sala secreta. */
  totalGems: number;
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ZONE_PRIZE = 15;
export const BLOCK_PRIZE = 5;
export const BOSS_PRIZE = 20;

export function generateLevel(level: number): LevelData {
  const theme = themeOf(level);
  const rng = mulberry32(level * 7919 + 104729);
  const d = Math.min(1, (level - 1) / 90); // dificultad 0..1
  const ri = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
  const chance = (p: number) => rng() < p;
  const clampTop = (v: number) => Math.max(8, Math.min(12, v));
  const boss = isBossLevel(level);
  const mission = MISSIONS[level] ?? null;
  // De ~390 a ~730 casillas, más una zona especial. No crece más: lo que cambia es lo que
  // hay que hacer. Los de jefe y los de misión son más cortos.
  const long = level <= 40 ? 390 + level * 4 : 550 + (level - 40) * 3;
  const targetTiles = mission ? MISSION_TILES[mission] : Math.round(long * (boss ? 0.62 : 1));

  const solids: Solid[] = [];
  const platforms: Platform[] = [];
  const enemies: Enemy[] = [];
  const pickups: Pickup[] = [];
  const spikes: Spike[] = [];
  const hazards: Hazard[] = [];
  const pipes: Pipe[] = [];
  const zones: Zone[] = [];
  const springs: Spring[] = [];
  const belts: Belt[] = [];
  const fans: Fan[] = [];
  const burrows: Burrow[] = [];
  const checkpoints: Checkpoint[] = [];

  let cursor = 0;
  let top = 11;

  /* ---------- ladrillos básicos (todo en tiles) ---------- */
  const ground = (x: number, w: number, y: number, kind: "ground" | "step" = "ground") =>
    solids.push({ x: x * TILE, y: y * TILE, w: w * TILE, h: (WORLD_H - y + 2) * TILE, kind });
  const pick = (kind: Pickup["kind"], x: number, y: number) =>
    pickups.push({ x: x * TILE, y: y * TILE, kind, taken: false, phase: rng() * Math.PI * 2 });
  const gemLine = (x: number, y: number, n: number) => {
    for (let i = 0; i < n; i++) pick("gem", x + i + 0.5, y);
  };
  const gemArc = (x: number, w: number, baseTop: number, lift = 2.1) => {
    const n = Math.max(3, Math.round(w));
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      pick("gem", x + t * w, baseTop - 1.4 - Math.sin(t * Math.PI) * lift);
    }
  };
  const plat = (x: number, y: number, w: number, kind: Platform["kind"] = "static", o: Partial<Platform> = {}) =>
    platforms.push({
      x: x * TILE, y: y * TILE, w: w * TILE, kind, axis: "x", range: 0, speed: 0, phase: 0,
      baseX: x * TILE, baseY: y * TILE, dx: 0, dy: 0, crumbleT: 0, fallenT: 0, hold: 0.6, ...o,
    });
  const pillar = (x: number, h: number, t: number) =>
    solids.push({ x: x * TILE, y: (t - h) * TILE, w: TILE, h: h * TILE, kind: "pillar" });
  const hazard = (kind: Hazard["kind"], x: number, y: number, o: Partial<Hazard>) =>
    hazards.push({
      kind, x: x * TILE, y: y * TILE, baseX: x * TILE, baseY: y * TILE, r: 15, axis: "x", range: 0, speed: 1,
      phase: rng() * Math.PI * 2, dropT: 0, ...o,
    });
  const enemy = (type: EnemyType, x: number, gTop: number, minX: number, maxX: number) => {
    const sizes: Record<EnemyType, [number, number]> = {
      walker: [30, 24], flyer: [30, 22], spiky: [28, 26], jumper: [28, 26], charger: [38, 28],
      swooper: [30, 22], shooter: [28, 32], roller: [30, 26], bomber: [34, 24],
    };
    const [w, h] = sizes[type];
    const air = type === "flyer" || type === "swooper" || type === "bomber";
    const lift = type === "bomber" ? 5.2 : 3.4;
    const y = air ? (gTop - lift) * TILE : gTop * TILE - h;
    const vx = (chance(0.5) ? 1 : -1) * (type === "shooter" ? 22 : (44 + d * 62) * (type === "flyer" ? 1.25 : 1));
    enemies.push({
      type, w, h, x: x * TILE, y, vx, act: 0, actT: 0, rest: 0, homeY: y, pace: Math.abs(vx), floor: gTop * TILE, dir: vx < 0 ? -1 : 1, hops: 0, ax: 0, ay: 0, id: enemies.length + 1,
      vy: 0, minX: minX * TILE, maxX: maxX * TILE - w, baseY: (gTop - lift) * TILE,
      alive: true, t: rng() * 10, squash: 0, cool: 1 + rng() * 1.5,
    });
  };
  const enemyType = (): EnemyType => {
    // en casa se presentan uno por nivel; desde el segundo capítulo salen todos
    const order: EnemyType[] = ["walker", "flyer", "jumper", "roller", "charger", "shooter", "swooper", "bomber", "spiky"];
    const pool: EnemyType[] = [...order.slice(0, level), level < 11 ? order[Math.min(8, level - 1)]! : "walker"];
    if (level >= 55) pool.push("shooter", "swooper", "charger");
    return pool[ri(0, pool.length - 1)]!;
  };
  const block = (x: number, gTop: number) => {
    const r = rng();
    solids.push({
      x: x * TILE, y: (gTop - 3) * TILE, w: TILE, h: TILE, kind: "block", used: false, bumpT: 0,
      content: r < 0.12 ? "heart" : r < 0.22 ? "wings" : r < 0.33 ? "shield" : r < 0.44 ? "magnet" : r < 0.53 ? "speed" : "gems",
    });
  };
  const POWERS: PowerKind[] = ["wings", "shield", "magnet", "speed"];
  /** Detalles de un tramo plano: huesitos, cajas, peligros y traviesos. */
  const dress = (x: number, w: number, t: number, enemyP: number) => {
    if (w >= 6 && chance(0.55)) gemLine(x + ri(1, Math.max(1, w - 5)), t - 1.6, ri(3, 5));
    if (chance(0.38)) block(x + ri(1, Math.max(1, w - 2)), t);
    if (chance(0.1)) pick(POWERS[ri(0, 3)]!, x + ri(2, Math.max(2, w - 2)), t - 1.9);
    let busy = false;
    if (level >= 5 && w >= 8 && chance(0.14 + d * 0.2)) {
      busy = true;
      const hx = x + ri(4, w - 3);
      const r = rng();
      if (r < 0.4) hazard("fire", hx, t, { r: 13, axis: "y", range: (2.1 + d * 0.8) * TILE, speed: 1.5 + d * 0.7 });
      else if (r < 0.75 || level < 16) hazard("saw", hx, t - 0.5, { r: 14, range: ri(2, 3) * TILE, speed: 0.55 + d * 0.5 });
      else hazard("pendulum", hx, t - 6.2, { range: 2.5 * TILE, speed: 1.2 + d * 0.6 });
    }
    if (w >= 5 && chance(busy ? enemyP * 0.5 : enemyP)) {
      enemy(enemyType(), x + ri(3, w - 2), t, x + 0.5, x + w - 0.5);
      if (d > 0.5 && !busy && w >= 10 && chance(0.4)) enemy(enemyType(), x + ri(4, w - 2), t, x + 0.5, x + w - 0.5);
    }
  };
  /** Suelo de llegada tras un hueco. */
  const land = (min: number, max: number, enemyP: number, newTop = clampTop(top + ri(-1, 1))) => {
    top = newTop;
    const w = ri(min, max);
    ground(cursor, w, top);
    dress(cursor, w, top, enemyP);
    cursor += w;
  };

  /* ---------- piezas ---------- */
  interface Piece { name: string; min: number; weight: number; make: () => void }
  const pieces: Piece[] = [
    { name: "llano", min: 1, weight: 3, make: () => {
      const w = ri(8, 14);
      ground(cursor, w, top);
      dress(cursor, w, top, 0.75);
      if (chance(0.35)) {
        const px = cursor + ri(3, w - 3);
        const h = ri(1, 2);
        pillar(px, h, top);
        pick("gem", px + 0.5, top - h - 1.4);
      }
      cursor += w;
    } },
    { name: "hueco", min: 1, weight: 3, make: () => {
      const gap = ri(2, 3 + Math.round(d * 2));
      const nt = clampTop(top + ri(-1, 1));
      gemArc(cursor + 0.3, gap - 0.6, Math.min(top, nt));
      cursor += gap;
      land(6, 10, 0.55, nt);
    } },
    { name: "escalera", min: 1, weight: 2, make: () => {
      const steps = ri(3, 4);
      const dir = top > 10 || (top > 9 && chance(0.6)) ? -1 : 1;
      for (let i = 0; i < steps; i++) {
        const st = clampTop(top + dir * (i + 1));
        ground(cursor + i, 1, st, "step");
        pick("gem", cursor + i + 0.5, st - 1.6);
      }
      cursor += steps;
      land(6, 9, 0.5, clampTop(top + dir * steps));
    } },
    { name: "piramide", min: 2, weight: 1, make: () => {
      const n = ri(2, 3);
      const base = Math.max(top, 11);
      ground(cursor, 2, base); cursor += 2;
      for (let i = 1; i <= n; i++) ground(cursor++, 1, base - i, "step");
      const w = ri(3, 5);
      ground(cursor, w, base - n);
      gemLine(cursor, base - n - 1.6, w);
      if (w >= 4) enemy("walker", cursor + 2, base - n, cursor, cursor + w);
      cursor += w;
      for (let i = n - 1; i >= 1; i--) ground(cursor++, 1, base - i, "step");
      land(5, 7, 0.3, base);
    } },
    { name: "flotantes", min: 1, weight: 2, make: () => {
      const n = ri(2, 4);
      const step = 3.3;
      let py = top - 1;
      for (let i = 0; i < n; i++) {
        const px = cursor + 1 + i * step;
        py = Math.max(7, Math.min(11, py + ri(-1, 1)));
        plat(px, py, 2.2, level >= 7 && chance(0.25 + d * 0.3) ? "crumble" : "static");
        pick("gem", px + 1.1, py - 1.3);
      }
      const gap = Math.round(1 + n * step);
      if (level >= 5 && chance(0.35)) enemy("flyer", cursor + gap / 2, top, cursor, cursor + gap);
      cursor += gap;
      land(6, 9, 0.5, clampTop(py + ri(0, 2)));
    } },
    { name: "islotes", min: 2, weight: 2, make: () => {
      const n = ri(2, 4);
      for (let i = 0; i < n; i++) {
        const gap = ri(2, 3 + Math.round(d * 1.4));
        cursor += gap;
        top = clampTop(top + ri(-1, 1));
        const w = ri(2, 3);
        ground(cursor, w, top);
        pick("gem", cursor + w / 2, top - 1.5);
        cursor += w;
      }
      cursor += ri(2, 3);
      land(6, 9, 0.45);
    } },
    { name: "espinas", min: 4, weight: 2, make: () => {
      const sw = ri(2, 3 + (d > 0.5 ? 1 : 0));
      const w = sw + ri(6, 8);
      ground(cursor, w, top);
      const sx = cursor + 3;
      spikes.push({ x: sx * TILE, y: top * TILE, w: sw * TILE });
      plat(sx - 0.4, top - 2.4, sw + 0.8);
      gemLine(sx, top - 3.8, sw);
      if (chance(0.4)) enemy(enemyType(), cursor + w - 2, top, sx + sw + 1, cursor + w - 0.5);
      cursor += w;
    } },
    { name: "trampolin", min: 1, weight: 2, make: () => {
      const w = ri(6, 8);
      ground(cursor, w, top);
      springs.push({ x: (cursor + w - 2) * TILE, y: top * TILE, anim: 0, power: 1180 });
      const highY = Math.max(5, top - 5.5);
      plat(cursor + w + 0.6, highY, 3.4);
      gemLine(cursor + w + 1, highY - 1.4, 3);
      // ruta alta: un par de nubes con premio para quien sube
      if (chance(0.55)) {
        plat(cursor + w + 6, highY - 0.5, 2.6);
        plat(cursor + w + 10.4, highY, 2.6);
        gemLine(cursor + w + 6, highY - 2, 2);
        pick(chance(0.4) ? "heart" : POWERS[ri(0, 3)]!, cursor + w + 11.6, highY - 1.4);
      }
      cursor += w + ri(3, 5);
      land(8, 11, 0.5);
    } },
    { name: "movil", min: 6, weight: 2, make: () => {
      const gap = ri(8, 10);
      plat(cursor + 0.6, top - 1, 2.8, "moving", { range: (gap - 3.8) * TILE, speed: 0.34 + d * 0.2, phase: rng() * 6.28 });
      gemArc(cursor + 1, gap - 2, top - 1);
      cursor += gap;
      land(6, 9, 0.5);
    } },
    { name: "ascensor", min: 8, weight: 2, make: () => {
      const gap = ri(6, 7);
      const low = Math.max(top, 11);
      if (low !== top) { ground(cursor, 3, low); cursor += 3; }
      plat(cursor + gap / 2 - 1.5, 6.5, 3, "moving", {
        axis: "y", range: 5 * TILE, speed: 0.3 + d * 0.16, phase: rng() * 6.28,
      });
      for (let i = 0; i < 4; i++) pick("gem", cursor + gap / 2, 5 + i * 1.3);
      cursor += gap;
      land(7, 10, 0.5, 8);
    } },
    { name: "noria", min: 12, weight: 2, make: () => {
      const gap = 10;
      const n = 4;
      const turn = chance(0.5) ? 1 : -1;
      for (let i = 0; i < n; i++) {
        plat(cursor + gap / 2 - 1.1, top - 1.4, 2.2, "orbit", {
          range: 2.9 * TILE, speed: turn * (0.62 + d * 0.25), phase: (i / n) * Math.PI * 2,
        });
      }
      pick("gem", cursor + gap / 2, top - 1.4);
      gemArc(cursor + 1.5, gap - 3, top - 2.4, 1.6);
      cursor += gap;
      land(7, 9, 0.4, clampTop(top));
    } },
    { name: "intermitentes", min: 16, weight: 2, make: () => {
      const n = ri(2, 4);
      for (let i = 0; i < n; i++) {
        const px = cursor + 1 + i * 3.6;
        plat(px, top - 0.5, 2.4, "blink", { speed: 2.9 - d * 0.5, phase: i % 2 ? 0.5 : 0 });
        pick("gem", px + 1.2, top - 2);
      }
      cursor += Math.round(1 + n * 3.6);
      land(6, 9, 0.45);
    } },
    { name: "rebotes", min: 9, weight: 2, make: () => {
      const n = ri(2, 3);
      for (let i = 0; i < n; i++) {
        cursor += i === 0 ? 3 : ri(5, 6);
        const t = clampTop(11 + ri(-1, 1));
        ground(cursor, 2, t);
        springs.push({ x: (cursor + 0.5) * TILE, y: t * TILE, anim: 0, power: 900 });
        pick("gem", cursor + 1, t - 3.4);
        pick("gem", cursor + 1, t - 5);
        cursor += 2;
      }
      cursor += 4;
      land(8, 10, 0.4, 11);
    } },
    { name: "cinta", min: 13, weight: 2, make: () => {
      const w = ri(9, 13);
      ground(cursor, w, top);
      const dir = chance(0.5) ? 1 : -1;
      belts.push({ x: (cursor + 1) * TILE, y: top * TILE, w: (w - 2) * TILE, dir });
      const n = d > 0.35 ? 2 : 1;
      for (let i = 0; i < n; i++) spikes.push({ x: (cursor + 4 + i * 5) * TILE, y: top * TILE, w: TILE });
      gemLine(cursor + 2, top - 2.6, w - 4);
      cursor += w;
      if (chance(0.5)) { cursor += 3; land(6, 8, 0.5); }
    } },
    { name: "ventilador", min: 17, weight: 2, make: () => {
      const gap = ri(7, 10);
      fans.push({ x: (cursor + 1) * TILE, y: 4.5 * TILE, w: (gap - 2) * TILE, h: (WORLD_H - 4.5) * TILE });
      for (let i = 0; i < gap - 2; i++) pick("gem", cursor + 1.5 + i, 7 - Math.sin((i / (gap - 3)) * Math.PI) * 1.2);
      if (d > 0.3) hazard("saw", cursor + gap / 2, 5.4, { r: 15, axis: "y", range: 1.2 * TILE, speed: 0.6 + d * 0.4 });
      cursor += gap;
      land(7, 9, 0.45);
    } },
    { name: "caidas", min: 15, weight: 2, make: () => {
      const n = ri(2, 3);
      const w = 4 + n * 4;
      ground(cursor, w, top);
      for (let i = 0; i < n; i++) hazard("drop", cursor + 4 + i * 4, top - 6.4, { r: 13 });
      gemLine(cursor + 3, top - 1.5, w - 5);
      cursor += w;
    } },
    { name: "vallas", min: 5, weight: 1.5, make: () => {
      const n = ri(2, 3);
      const w = 3 + n * 4;
      ground(cursor, w, top);
      for (let i = 0; i < n; i++) {
        const h = ri(1, 2 + (d > 0.3 ? 1 : 0));
        pillar(cursor + 3 + i * 4, h, top);
        pick("gem", cursor + 3.5 + i * 4, top - h - 1.3);
      }
      if (chance(0.5)) enemy("walker", cursor + 5, top, cursor + 4.1, cursor + 6.9);
      cursor += w;
    } },
    { name: "doble ruta", min: 10, weight: 2, make: () => {
      const w = ri(14, 17);
      ground(cursor, w, top);
      const y = top - 3;
      plat(cursor + 3, y + 0.6, 2.4);
      plat(cursor + 6.4, y, 3);
      plat(cursor + 10.6, y - 0.3, 3);
      gemLine(cursor + 6.4, y - 1.4, 3);
      gemLine(cursor + 10.6, y - 1.7, 3);
      spikes.push({ x: (cursor + 6) * TILE, y: top * TILE, w: 2 * TILE });
      if (d > 0.3) spikes.push({ x: (cursor + 11) * TILE, y: top * TILE, w: 2 * TILE });
      enemy(enemyType(), cursor + 9.5, top, cursor + 8.4, cursor + (d > 0.3 ? 10.9 : w - 0.5));
      cursor += w;
    } },
    { name: "desfile", min: 3, weight: 1.5, make: () => {
      const n = ri(3, 4);
      const w = 5 + n * 3;
      ground(cursor, w, top);
      for (let i = 0; i < n; i++) enemy(level >= 30 && i % 2 ? "jumper" : "walker", cursor + 4 + i * 3, top, cursor + 3, cursor + w - 0.5);
      gemArc(cursor + 4, w - 6, top - 1.5, 1.4);
      cursor += w;
    } },
    { name: "pendulos", min: 20, weight: 1.5, make: () => {
      for (let i = 0; i < 3; i++) {
        plat(cursor + 1 + i * 4.2, top - 0.4, 2.6);
        pick("gem", cursor + 2.3 + i * 4.2, top - 1.8);
        if (i < 2) hazard("pendulum", cursor + 4.4 + i * 4.2, top - 6.6, { range: 2.4 * TILE, speed: 1.2 + d * 0.5 });
      }
      cursor += 13;
      land(7, 9, 0.4);
    } },
    { name: "tablas rotas", min: 14, weight: 1.5, make: () => {
      const n = ri(3, 5);
      for (let i = 0; i < n; i++) {
        plat(cursor + 0.6 + i * 2.9, top - (i % 2) * 0.5, 2, "crumble");
        pick("gem", cursor + 1.6 + i * 2.9, top - 2);
      }
      cursor += Math.round(0.8 + n * 2.9);
      land(7, 9, 0.5);
    } },
    { name: "balsa", min: 11, weight: 1.6, make: () => {
      // una plataforma que espera: al subirse cruza el hueco, y al llegar se desploma
      const gap = ri(11, 14);
      plat(cursor + 0.5, top - 0.3, 3, "ferry", { range: (gap - 4) * TILE, speed: 125 + d * 45 });
      gemArc(cursor + 3, gap - 6, top - 1.9, 1.3);
      if (d > 0.25 && chance(0.6)) hazard("saw", cursor + gap / 2 + 1, top - 3.6, { r: 14, axis: "y", range: 1.4 * TILE, speed: 0.45 + d * 0.2 });
      cursor += gap;
      land(7, 10, 0.4, clampTop(top));
    } },
    { name: "puente que cae", min: 15, weight: 1.5, make: () => {
      // tablones anchos uno tras otro: aguantan un poco, pero no dejan pararse
      const n = ri(3, 5);
      for (let i = 0; i < n; i++) plat(cursor + i * 3.05, top, 3, "crumble", { hold: 1.1 - d * 0.25 });
      gemLine(cursor + 1, top - 1.5, Math.round(n * 3) - 2);
      cursor += Math.round(n * 3.05);
      land(7, 10, 0.4, clampTop(top));
    } },
    { name: "islas que se hunden", min: 8, weight: 1.5, make: () => {
      const n = ri(2, 3);
      let py = top - 0.4;
      for (let i = 0; i < n; i++) {
        plat(cursor + 1.2 + i * 5.2, py, 3.4, "crumble", { hold: 1.9 - d * 0.5 });
        gemLine(cursor + 1.8 + i * 5.2, py - 1.5, 3);
        py = Math.max(7.5, Math.min(11, py + ri(-1, 1)));
      }
      if (chance(0.3)) pick("heart", cursor + 2.9 + (n - 1) * 5.2, py - 3);
      cursor += Math.round(0.6 + n * 5.2);
      land(7, 9, 0.45);
    } },
    { name: "cruce movil", min: 20, weight: 1.5, make: () => {
      // tres móviles seguidas: de lado, de arriba abajo y de lado
      const ph = rng() * 6.28;
      plat(cursor + 0.8, top - 0.6, 2.8, "moving", { range: 2.6 * TILE, speed: 0.34 + d * 0.14, phase: ph });
      plat(cursor + 8, top - 3, 2.8, "moving", { axis: "y", range: 2.6 * TILE, speed: 0.32 + d * 0.14, phase: ph + 1.5 });
      plat(cursor + 12.4, top - 0.9, 2.8, "moving", { range: 2.6 * TILE, speed: 0.34 + d * 0.14, phase: ph + 3 });
      gemLine(cursor + 2, top - 2.4, 3); gemLine(cursor + 8.4, top - 4.6, 2); gemLine(cursor + 13.4, top - 2.6, 3);
      cursor += 18;
      land(7, 9, 0.4, clampTop(top));
    } },
  ];

  /* ---------- zonas especiales ---------- */
  const fractions = mission ? [] : [boss ? 0.5 : 0.36 + (level % 4) * 0.09]; // una por paseo, y no siempre en el mismo sitio
  let zoneIdx = 0;
  let zoneTiles = 0; // no cuentan para el largo del resto del recorrido
  const addCheckpoint = (x: number, y: number) => checkpoints.push({ x: x * TILE, y: y * TILE, active: false });
  const addZone = () => {
    const kinds: ZoneKind[] = level >= 25 ? ["flappy", "dash", "jet"] : ["flappy", "dash"];
    const kind = kinds[(level + zoneIdx) % kinds.length]!;
    zoneIdx += 1;
    const entry = cursor;
    ground(cursor, 8, 11);
    addCheckpoint(cursor + 1.5, 11);
    gemLine(cursor + 2, 9.4, 3);
    pick(kind === "flappy" ? "wings" : "shield", cursor + 6.8, 9.1);
    cursor += 8;
    const z0 = cursor;
    // Duran de ~18 s (nivel 1) a ~30 s (nivel 100), en tres partes separadas
    // por banderitas. Cada parte encadena «frases» distintas.
    const seconds = 18 + d * 12;
    const part = Math.round((seconds * zoneSpeed(kind, level)) / TILE / 3);
    const flags: Zone["flags"] = [];
    if (kind === "dash") {
      let from = z0; // principio del suelo que aún no se ha puesto
      let x = z0 + 7;
      const pit = (w: number) => { ground(from, x - from, 11); from = x + w; };
      const spike = (at: number, w: number, y = 11) => spikes.push({ x: at * TILE, y: y * TILE, w: w * TILE });
      const wide = level < 4 ? 1 : d > 0.5 ? 3 : 2;
      const phrases: [number, () => number][] = [
        [1, () => { const w = ri(1, wide); spike(x, w); gemArc(x - 0.6, w + 1.2, 11); return w; }],
        [1, () => { // dos saltos seguidos al mismo ritmo
          spike(x, 1); spike(x + 10, 1); gemArc(x - 0.6, 2.2, 11); gemArc(x + 9.4, 2.2, 11); return 11;
        }],
        [2, () => { // tarima: subir, correr por encima y bajar
          const w = ri(7, 10); ground(x, w, 10, "step"); gemLine(x + 1, 8.5, w - 2); return w;
        }],
        [6, () => { const h = ri(1, 2); pillar(x, h, 11); pick("gem", x + 0.5, 9.6 - h); return 1; }],
        [8, () => { // escalera de tres peldaños
          for (let i = 0; i < 3; i++) { ground(x + i * 6, 6, 10 - i, "step"); gemLine(x + i * 6 + 2, 8.5 - i, 3); }
          return 18;
        }],
        [10, () => { // trampolín sobre una cama de espinas
          springs.push({ x: x * TILE, y: 11 * TILE, anim: 0, power: 960 }); spike(x + 2.5, 5); gemArc(x + 1.5, 7, 9.5, 3); return 9;
        }],
        [12, () => { // puente sobre espinas
          spike(x + 1, 8); plat(x - 0.6, 9, 5); plat(x + 5.6, 9, 5); gemLine(x + 1, 7.5, 3); gemLine(x + 6.5, 7.5, 3); return 11;
        }],
        [15, () => { const w = ri(3, 4); pit(w); gemArc(x + 0.2, w - 0.4, 11); return w; }],
        [30, () => { // tarima con espina arriba
          ground(x, 15, 10, "step"); spike(x + 7, 1, 10); gemArc(x + 6.4, 2.2, 10); return 15;
        }],
      ];
      const usable = phrases.filter((p) => p[0] <= level);
      let last = -1;
      for (let i = 0; i < 3; i++) {
        const end = z0 + part * (i + 1);
        while (x < end - 20) {
          let k = ri(0, usable.length - 1);
          if (k === last) k = (k + 1) % usable.length;
          last = k;
          x += usable[k]![1]() + ri(7, 9);
        }
        x = Math.max(x, end - 8);
        if (i < 2) { flags.push({ x: x * TILE, y: 11 * TILE }); pick(i ? "heart" : "shield", x + 3, 9.2); x += 9; }
      }
      cursor = x + 3;
      ground(from, cursor - from, 11);
    } else {
      const jet = kind === "jet";
      const gapH = (5.5 - d * 1) * TILE;
      const step = jet ? 7 : 6;
      const k = jet ? 0.85 : 1;
      const lo = 5.7;
      const hi = 10.9;
      let c = 8.2;
      let x = z0 + 7;
      const pipe = (to: number, extra = 0) => {
        c = Math.max(lo, Math.min(hi, to));
        pipes.push({ x: x * TILE, w: 1.55 * TILE, gapY: c * TILE, gapH: gapH + extra * TILE });
        pick("gem", x + 0.78, c);
      };
      // frases: altura de cada hueco respecto al anterior
      const phrases: (() => void)[] = [
        () => { for (let i = 0; i < 5; i++) { pipe(c + (rng() - 0.5) * 2.8 * k); pick("gem", x - 2.6, c); x += step; } },
        () => { const dir = c > 8.2 ? -1 : 1; for (let i = 0; i < 4; i++) { pipe(c + dir * 1.05 * k); pick("gem", x - 2.6, c - dir * 0.5); x += step; } }, // rampa
        () => { const mid = Math.max(lo + 1, Math.min(hi - 1, c)); for (let i = 0; i < 6; i++) { pipe(mid + (i % 2 ? 0.95 : -0.95) * k); x += step; } }, // zigzag
        () => { for (let i = 0; i < 4; i++) { pipe(c, 0.5); x += 2.6; } x += step - 2.6; }, // túnel
        () => { for (let i = 0; i < 7; i++) { pipe(8.3 + Math.sin(i * 0.9) * 1.7 * k); pick("gem", x - 2.6, c); x += step; } }, // ola
        () => { const y = c; for (let i = 0; i < 6; i++) pick("gem", x - 2 + i * 1.3, y + Math.sin(i * 1.2) * 0.9); x += 7; }, // respiro con huesitos
      ];
      let last = -1;
      for (let i = 0; i < 3; i++) {
        const end = z0 + part * (i + 1);
        while (x < end - 16) {
          let n = ri(0, i === 0 && level < 6 ? 1 : phrases.length - 1);
          if (n === last) n = (n + 1) % phrases.length;
          last = n;
          phrases[n]!();
        }
        if (i < 2) { flags.push({ x: (x - 1) * TILE, y: c * TILE }); pick(i ? "heart" : "shield", x + 2.5, c); x += 8; }
      }
      cursor = Math.round(x);
    }
    zones.push({ kind, x1: z0 * TILE, x2: cursor * TILE, entryX: (entry + 4) * TILE, entryY: 11 * TILE, flags });
    zoneTiles += cursor - z0;
    ground(cursor, 9, 11);
    gemLine(cursor + 2, 9.4, 4);
    cursor += 9;
    top = 11;
  };

  /* ---------- recorrido ---------- */
  ground(0, 12, top);
  gemLine(5, top - 1.6, 4);
  cursor = 12;
  // en la huida no caben las piezas en las que hay que esperar
  const WAITS = ["ascensor", "noria", "intermitentes", "balsa", "cruce movil", "movil"];
  const available = pieces.filter((p) => p.min <= level && !(mission === "huida" && WAITS.includes(p.name)));
  const relays: LevelData["relays"] = [];
  const pups: LevelData["pups"] = [];
  const recent: string[] = [];
  const burrowAt = targetTiles * (0.34 + rng() * 0.25);
  let burrow: { x: number; top: number } | null = null;
  let picnic: Picnic | null = null;
  let lastCheck = 0;
  while (cursor - zoneTiles < targetTiles) {
    const walked = cursor - zoneTiles;
    const nextZone = fractions[zoneIdx];
    if (nextZone !== undefined && walked >= targetTiles * nextZone) { addZone(); lastCheck = cursor; continue; }
    if (!burrow && walked >= burrowAt) {
      // La madriguera: un tocón hueco fácil de pasar por alto.
      ground(cursor, 9, top);
      pillar(cursor + 4, 1, top);
      pillar(cursor + 5, 1, top);
      burrow = { x: cursor + 5, top: top - 1 };
      cursor += 9;
      continue;
    }
    if (mission === "equipo" && relays.length < 5 && walked >= targetTiles * (0.15 + relays.length * 0.17)) {
      ground(cursor, 13, top);
      relays.push({ plate: (cursor + 4) * TILE, gate: (cursor + 7.5) * TILE, y: top * TILE });
      gemLine(cursor + 9.5, top - 1.6, 3);
      cursor += 13;
      lastCheck = cursor;
      continue;
    }
    if (mission === "rescate" && pups.length < 5 && walked >= targetTiles * (0.08 + pups.length * 0.19)) {
      // cada cachorro espera en lo alto de dos tablas
      ground(cursor, 12, top);
      plat(cursor + 3, top - 2.7, 2.4); plat(cursor + 6, top - 5.1, 2.6);
      pick("gem", cursor + 4.2, top - 4); gemLine(cursor + 9.5, top - 1.6, 2);
      pups.push({ x: (cursor + 7.3) * TILE, y: (top - 5.1) * TILE, gx: (cursor + 1.5) * TILE, gy: top * TILE });
      cursor += 12;
      continue;
    }
    if (level % 10 === 5 && !picnic && walked >= targetTiles * 0.56) {
      ground(cursor, 13, top);
      picnic = { x: (cursor + 6.5) * TILE, y: top * TILE };
      cursor += 13;
      lastCheck = cursor;
      continue;
    }
    if (cursor - lastCheck > 85) {
      ground(cursor, 6, top);
      addCheckpoint(cursor + 2.5, top);
      if (chance(0.5)) pick("heart", cursor + 4.4, top - 1.5);
      cursor += 6;
      lastCheck = cursor;
      continue;
    }
    const pool = available.filter((p) => !recent.includes(p.name));
    const sum = pool.reduce((a, p) => a + p.weight, 0);
    let r = rng() * sum;
    let piece = pool[0]!;
    for (const p of pool) { r -= p.weight; if (r <= 0) { piece = p; break; } }
    piece.make();
    recent.push(piece.name);
    if (recent.length > Math.min(4, available.length - 3)) recent.shift();
  }

  /* ---------- jefe ---------- */
  let arena: Arena | null = null;
  if (boss) {
    ground(cursor, 7, 11);
    addCheckpoint(cursor + 2, 11);
    pick("heart", cursor + 4, 9.4);
    pick("heart", cursor + 5, 9.4);
    cursor += 7;
    const w = 19;
    ground(cursor, w, 11);
    plat(cursor + 1.6, 8.3, 3);
    plat(cursor + w - 4.6, 8.3, 3);
    arena = { x1: cursor * TILE, x2: (cursor + w) * TILE, groundY: 11 * TILE, boss: CHAPTERS[chapterOf(level)]!.boss };
    cursor += w;
    top = 11;
  }

  /* ---------- meta ---------- */
  const finalW = 13;
  ground(cursor, finalW, top);
  gemLine(cursor + 2, top - 1.6, 4);
  const goalX = (cursor + finalW - 4.2) * TILE;
  const goalY = top * TILE;
  const widthPx = (cursor + finalW) * TILE;
  const areas: Area[] = [{ x1: 0, x2: widthPx }];

  /* ---------- sala secreta ---------- */
  if (burrow) {
    const bx = cursor + finalW + 30;
    const w = 22;
    ground(bx, w, 12);
    ground(bx, 1, 4);
    ground(bx + w - 1, 1, 4);
    for (let r = 0; r < 2; r++) gemLine(bx + 5, 10.4 - r * 1.3, 11);
    plat(bx + 4, 9.2, 3); plat(bx + 9, 7.6, 4); plat(bx + 15, 9.2, 3);
    gemLine(bx + 4, 7.7, 3); gemLine(bx + 15, 7.7, 3);
    pick("golden", bx + 11, 6);
    pillar(bx + 18, 1, 12); pillar(bx + 19, 1, 12);
    areas.push({ x1: bx * TILE, x2: (bx + w) * TILE });
    burrows.push({ x: burrow.x * TILE, y: burrow.top * TILE, toX: (bx + 2.5) * TILE, toY: 12 * TILE, area: 1 });
    burrows.push({ x: (bx + 19) * TILE, y: 11 * TILE, toX: (burrow.x + 2) * TILE, toY: (burrow.top + 1) * TILE, area: 0 });
  }

  /* ---------- tres estrellas grandes ---------- */
  const usedStars: Solid[] = [];
  for (const frac of [0.18, 0.5, 0.84]) {
    let best: Solid | undefined;
    let bestDist = Infinity;
    for (const s of solids) {
      if (s.kind !== "ground" || s.w < TILE * 5 || s.x > goalX - 400 || usedStars.includes(s)) continue;
      if (zones.some((z) => s.x + s.w > z.x1 && s.x < z.x2)) continue;
      if (arena && s.x >= arena.x1 - 10) continue;
      if (picnic && s.x < picnic.x && s.x + s.w > picnic.x) continue;
      const dist = Math.abs(s.x + s.w / 2 - widthPx * frac);
      if (dist < bestDist) { bestDist = dist; best = s; }
    }
    if (best) {
      usedStars.push(best);
      let sx = best.x + best.w / 2;
      // que la estrella no quede dentro de una caja, una tabla o un obstáculo
      const blocked = (x: number) =>
        solids.some((o) => o !== best && o.kind !== "ground" && o.kind !== "step" && Math.abs(o.x + o.w / 2 - x) < 40) ||
        platforms.some((p) => x > p.x - 16 && x < p.x + p.w + 16);
      for (const off of [0, 48, -48, 80, -80, 112, -112]) {
        const x = best.x + best.w / 2 + off;
        if (x > best.x + 20 && x < best.x + best.w - 20 && !blocked(x)) { sx = x; break; }
      }
      pickups.push({ x: sx, y: best.y - 2.7 * TILE, kind: "star", taken: false, phase: rng() * 6.28 });
    }
  }

  /* ---------- sin sustos: se quitan peligros si el nivel se pasa de la cuenta ---------- */
  // La cuenta son peligros por cada 100 casillas, y el tope sube despacio con el nivel.
  const span = Math.max(1, (goalX / TILE - zoneTiles) / 100);
  const limit = (4.4 + Math.sqrt(level) * 0.31) * span * (mission === "huida" ? 0.6 : mission === "oscuras" ? 0.8 : 1);
  const risks = () => [
    ...enemies.map((e) => ({ x: e.x, w: ["walker", "flyer", "roller", "jumper"].includes(e.type) ? 1 : 1.9, drop: () => enemies.splice(enemies.indexOf(e), 1) })),
    ...hazards.map((h) => ({ x: h.baseX, w: 1.5, drop: () => hazards.splice(hazards.indexOf(h), 1) })),
  ];
  for (let list = risks(); list.reduce((a, r) => a + r.w, 0) > limit; list = risks()) {
    // sale el que tiene más compañía alrededor: así se aclaran los amontonamientos
    const crowd = (r: { x: number }) => list.reduce((a, q) => a + (Math.abs(q.x - r.x) < 12 * TILE ? q.w : 0), 0);
    list.reduce((a, r) => (crowd(r) > crowd(a) ? r : a)).drop();
  }

  /* ---------- quién es cada travieso: solo los que encajan con el fondo ---------- */
  // Van por turnos desde un punto distinto en cada nivel, así salen todos y el mapa no cambia.
  const turn: Partial<Record<EnemyType, number>> = {};
  for (const e of enemies) {
    const list = cast(e.type, chapterOf(level), placeOf(theme));
    const n = (turn[e.type] = (turn[e.type] ?? level) + 1);
    e.who = list[n % list.length];
  }

  const totalGems =
    pickups.filter((p) => p.kind === "gem").length +
    zones.length * ZONE_PRIZE +
    solids.filter((s) => s.content === "gems").length * BLOCK_PRIZE +
    enemies.filter((e) => e.type !== "spiky").length +
    (mission ? MISSION_PRIZE : 0) +
    (arena ? BOSS_PRIZE : 0);

  return {
    level, theme, widthPx, solids, platforms, enemies, pickups, spikes, hazards, pipes, zones, springs, checkpoints,
    belts, fans, burrows, areas, arena, picnic,
    startX: 2.2 * TILE, startY: 11 * TILE - 30, goalX, goalY, totalGems,
    mission, pups, relays,
  };
}
