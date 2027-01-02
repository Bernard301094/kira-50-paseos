// Bot que juega cada nivel con el motor real para comprobar que se puede
// completar. Uso: bun tools/bot.ts [desde] [hasta] [salto] [kira|nina]
import { createEngine, type Engine, type Hero, type InputState, PH, PW, type Sounds, updateEngine } from "../src/engine";

const mute = new Proxy({}, { get: () => () => {} }) as Sounds;
const ACTIONS: [number, number][] = [[1, 0], [1, 1], [0, 0], [-1, 0], [0, 1], [-1, 1]];
const HOLD = 8; // fotogramas por decisión

interface Node { e: Engine; jump: boolean; score: number }

function clone(e: Engine): Engine {
  const d = e.data;
  const lo = e.px - 900;
  const hi = e.px + 900;
  const near = <T extends { x: number }>(list: T[]) => list.map((o) => (o.x > lo && o.x < hi ? { ...o } : o));
  const platforms = near(d.platforms);
  return {
    ...e, zonesDone: [...e.zonesDone], shots: e.shots.map((s) => ({ ...s })), boss: e.boss ? { ...e.boss } : null, puddles: e.puddles.map((d) => ({ ...d })), zaps: e.zaps.map((z) => ({ ...z })),
    buddy: null, friendT: 0, m: e.m && { ...e.m, found: [...e.m.found], trail: [] },
    groundPlatform: e.groundPlatform ? platforms[d.platforms.indexOf(e.groundPlatform)]! : null,
    data: {
      ...d, platforms, enemies: near(d.enemies), hazards: near(d.hazards), springs: near(d.springs), pickups: near(d.pickups),
      checkpoints: near(d.checkpoints), solids: d.solids.map((s) => (s.kind === "block" && s.x > lo && s.x < hi ? { ...s } : s)),
    },
  };
}

function score(e: Engine): number {
  let s = e.px + e.hearts * 260 - e.deaths * 300 + (e.mode === "normal" && e.onGround ? 12 : 0);
  if (e.won) s += 1e6;
  // en las misiones cuenta más acercarse al objetivo que avanzar
  if (e.m) s += e.m.got * 2600 + e.m.trips * 6000;
  const b = e.boss;
  if (b) {
    s += (b.maxHp - b.hp) * 2500 + (b.state === "gone" ? 4000 : 0);
    if (e.fighting && b.state !== "gone") {
      s -= e.px;
      const dx = Math.abs(e.px + PW / 2 - b.x - b.w / 2);
      s += e.data.arena!.x1 + (b.state === "tired" ? 400 - dx + (e.py + PH < b.y ? 160 : 0) : Math.min(260, dx));
    }
  }
  return s;
}

export function play(level: number, hero: Hero = "kira", width = 22, maxSec = 420) {
  let over = false;
  const ev = { onWin: () => {}, onGameOver: () => { over = true; } };
  const start = createEngine(level, false, hero);
  let beam: Node[] = [{ e: start, jump: false, score: 0 }];
  let best = 0;
  let stuck = 0;
  for (let t = 0; t < (maxSec * 60) / HOLD; t++) {
    const next = new Map<string, Node>();
    for (const n of beam) {
      const acts = n.e.mode === "normal" ? ACTIONS : ([[0, 0], [0, 1]] as [number, number][]);
      for (const [dir, j] of acts) {
        const variants = j && n.jump && n.e.mode !== "jet" ? [false, true] : [true];
        for (const press of variants) {
          const e = clone(n.e);
          over = false;
          const input: InputState = { left: dir < 0, right: dir > 0, jump: !!j, jumpQueued: !!j && press };
          for (let f = 0; f < HOLD && !e.won && !over; f++) updateEngine(e, 1 / 60, input, mute, 782, 352, ev);
          if (over) continue;
          if (e.won) return { ok: true, time: e.time, hearts: e.hearts, deaths: e.deaths, x: e.px };
          const sc = score(e);
          const key = `${Math.round(e.px / 14)},${Math.round(e.py / 14)},${Math.round(e.vy / 220)},${e.onGround},${e.hearts},${e.boss?.hp}`;
          const old = next.get(key);
          if (!old || old.score < sc) next.set(key, { e, jump: !!j, score: sc });
        }
      }
    }
    // se guarda a los mejores y unos cuantos variados para no atascarse
    const all = [...next.values()].sort((a, b) => b.score - a.score);
    const w = stuck > 25 ? width * 5 : width;
    beam = all.slice(0, w);
    for (let i = w; i < all.length && beam.length < w * 1.5; i += Math.ceil(all.length / w)) beam.push(all[i]!);
    if (!beam.length) return { ok: false, time: 0, hearts: 0, deaths: 0, x: best, why: "sin corazones" };
    const top = beam[0]!.score;
    if (top > best + 4) { best = top; stuck = 0; } else if (++stuck > 190) {
      const e = beam[0]!.e;
      return { ok: false, time: e.time, hearts: e.hearts, deaths: e.deaths, x: e.px, why: `atascada en y=${Math.round(e.py)} modo=${e.mode} jefe=${e.boss?.hp}` };
    }
  }
  return { ok: false, time: maxSec, hearts: 0, deaths: 0, x: best, why: "tiempo agotado" };
}

if (import.meta.main) {
  const [from = 1, to = 100, step = 1] = process.argv.slice(2, 5).map(Number);
  const hero = (process.argv[5] ?? "kira") as Hero;
  let bad = 0;
  for (let l = from; l <= to; l += step) {
    const r = play(l, hero);
    if (!r.ok) bad++;
    console.log(`${r.ok ? "ok " : "MAL"} nivel ${l}: ${r.time.toFixed(0)}s, corazones ${r.hearts}, caídas ${r.deaths}${r.ok ? "" : ` · x=${Math.round(r.x)} tile=${(r.x / 32).toFixed(1)} ${r.why}`}`);
  }
  if (bad) process.exit(1);
}
