// Comprueba los 90 traviesos: que todos atacan de cerca, que su ataque llega a hacer algo
// y que no hay dos ataques iguales. Con "ver" enseña los que fallan.
import { hidden, attackOf } from "../src/ataques";
import { createEngine, PH, PW, type Sounds, updateEngine } from "../src/engine";
import { type EnemyType, generateLevel } from "../src/level";
import { ATTACKS, worst } from "../src/traviesos";

const mute = new Proxy({}, { get: () => () => {} }) as Sounds;
const TYPES: EnemyType[] = ["walker", "flyer", "spiky", "jumper", "charger", "swooper", "shooter", "roller", "bomber"];
const all = new Set(ATTACKS.flatMap((r) => TYPES.map((t) => JSON.stringify(r[t]))));
console.log(`ataques distintos: ${all.size} de 90`);
let bad = all.size === 90 ? 0 : 1;

const seen = new Map<string, { n: number; starts: number; hits: number; slow: number }>();
for (let level = 1; level <= 100; level++) {
  const count = generateLevel(level).enemies.length;
  for (let i = 0; i < count; i++) {
    const eng = createEngine(level, false), d = eng.data, e = d.enemies[i]!;
    d.enemies = [e]; d.hazards = []; d.pickups = []; d.spikes = []; d.arena = null; eng.boss = null; d.zones = []; d.checkpoints = []; d.picnic = null; d.platforms = []; d.burrows = [];
    const key = `${Math.floor((level - 1) / 10) + 1}-${e.type}`, r = seen.get(key) ?? { n: 0, starts: 0, hits: 0, slow: 0 };
    seen.set(key, r); r.n++;
    const a = attackOf(level, e), side = e.maxX - e.x > e.x - e.minX ? 1 : -1;
    let started = -1, hit = false;
    eng.gems = 50;
    for (let t = 0; t < 9 && !hit; t += 1 / 60) {
      // la perrita se queda quieta a media distancia, en el suelo
      if (!hit) { eng.px = (t < 0.02 ? e.x + e.w / 2 + side * Math.min(a.see * 0.55, 70) - PW / 2 : eng.px); }
      eng.py = e.floor - PH; eng.vx = 0; eng.vy = 0; eng.onGround = true; eng.hearts = 5; eng.gems = 50;
      const x = eng.px, flags = () => eng.slowT + eng.stickT + eng.dizzyT + eng.iceT + eng.inkT + eng.softT + eng.invuln;
      eng.slowT = eng.stickT = eng.dizzyT = eng.iceT = eng.inkT = eng.softT = eng.invuln = 0;
      updateEngine(eng, 1 / 60, { left: false, right: false, jump: false, jumpQueued: false }, mute, 782, 352, { onWin: () => {}, onGameOver: () => {} });
      if (started < 0 && e.act === 2) started = t;
      // chocar con él antes de que ataque no cuenta
      if (started >= 0 && (flags() > 0 || Math.abs(eng.vx) > 60) && !hidden(e, a)) hit = true;
      eng.px = x;
    }
    if (started >= 0) { r.starts++; r.slow = Math.max(r.slow, started); }
    if (hit) r.hits++;
  }
}
const grade = ["molesta", "1 corazón", "LETAL"];
let total = 0, starts = 0;
for (let c = 1; c <= 10; c++) for (const t of TYPES) {
  const r = seen.get(`${c}-${t}`);
  if (!r) { console.log(`--  ${c} ${t}: no aparece en ningún nivel`); continue; }
  total += r.n; starts += r.starts;
  const ok = r.starts === r.n && r.hits > 0;
  if (!ok) bad++;
  if (!ok || process.argv[2]) console.log(`${ok ? "ok " : "MAL"} ${c} ${t} (${grade[worst(ATTACKS[c - 1]![t])]}): atacan ${r.starts}/${r.n}, alcanzan a una perrita quieta ${r.hits}/${r.n}, tardan ${r.slow.toFixed(1)} s`);
}
console.log(`atacan ${starts} de ${total} traviesos`);
if (bad) process.exit(1);
