// Comprueba los 121 traviesos: que todos atacan de cerca, que su ataque llega a hacer algo
// y que no hay dos ataques iguales. Con "ver" enseña los que fallan.
import { hidden, attackOf } from "../src/ataques";
import { createEngine, PH, PW, type Sounds, updateEngine } from "../src/engine";
import { type EnemyType, generateLevel } from "../src/level";
import { chapterOf, placeOf, themeOf } from "../src/themes";
import { ATTACKS, cast, CLASSICS, HOMES } from "../src/traviesos";

const mute = new Proxy({}, { get: () => () => {} }) as Sounds;
const TYPES: EnemyType[] = ["walker", "flyer", "spiky", "jumper", "charger", "swooper", "shooter", "roller", "bomber"];
const made = [...ATTACKS.flatMap((r) => TYPES.map((t) => r[t])), ...CLASSICS.map((c) => c.make({ d: 1 }))];
const all = new Set(made.map((a) => JSON.stringify(a)));
console.log(`ataques distintos: ${all.size} de ${made.length}`);
let bad = all.size === 90 + 31 ? 0 : 1;

const seen = new Map<string, { n: number; starts: number; hits: number; slow: number }>();
for (let level = 1; level <= 100; level++) {
  const count = generateLevel(level).enemies.length;
  for (let i = 0; i < count; i++) {
    const eng = createEngine(level, false), d = eng.data, e = d.enemies[i]!;
    eng.m = null; d.enemies = [e]; d.hazards = []; d.pickups = []; d.spikes = []; d.arena = null; eng.boss = null; d.zones = []; d.checkpoints = []; d.picnic = null; d.platforms = []; d.burrows = [];
    const key = e.who ?? `${String(chapterOf(level) + 1).padStart(2, "0")}-${e.type}`, r = seen.get(key) ?? { n: 0, starts: 0, hits: 0, slow: 0 };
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
let total = 0, starts = 0;
for (const name of [...ATTACKS.flatMap((_, c) => TYPES.map((t) => `${String(c + 1).padStart(2, "0")}-${t}`)), ...CLASSICS.map((c) => c.name)]) {
  const r = seen.get(name);
  if (!r) { console.log(`--  ${name}: no aparece en ningún nivel`); bad++; continue; }
  total += r.n; starts += r.starts;
  const ok = r.starts === r.n && r.hits > 0;
  if (!ok) bad++;
  if (!ok || process.argv[2]) console.log(`${ok ? "ok " : "MAL"} ${name}: atacan ${r.starts}/${r.n}, alcanzan a una perrita quieta ${r.hits}/${r.n}, tardan ${r.slow.toFixed(1)} s`);
}
console.log(`atacan ${starts} de ${total} traviesos`);

// en cada fondo de cada capítulo tiene que haber alguien que encaje, de los nueve tipos
for (let level = 1; level <= 100; level++) for (const t of TYPES) {
  const c = chapterOf(level), place = placeOf(themeOf(level)), list = cast(t, c, place);
  if (list.length === 1 && !list[0] && !` ${HOMES[c]![t]} `.match(new RegExp(` (\\*|${place}) `))) { console.log(`MAL nivel ${level} (${place}): ningún ${t} encaja`); bad++; }
}
if (bad) process.exit(1);
