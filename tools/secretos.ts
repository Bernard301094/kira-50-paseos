// Entra y sale de la madriguera de cada nivel y comprueba que la partida sigue.
// Uso: bun run secretos
import { createEngine, type Engine, PH, PW, type Sounds, updateEngine } from "../src/engine";
import { TOTAL_LEVELS } from "../src/themes";

const mute = new Proxy({}, { get: () => () => {} }) as Sounds;
let bad = 0;
for (let level = 1; level <= TOTAL_LEVELS; level++) {
  const e: Engine = createEngine(level, false);
  let wins = 0;
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) {
      updateEngine(e, 1 / 60, { left: false, right: false, jump: false, jumpQueued: false }, mute, 782, 352, { onWin: () => { wins++; }, onGameOver: () => {} });
    }
  };
  const sit = (i: number) => { const b = e.data.burrows[i]!; e.px = b.x - PW / 2; e.py = b.y - PH - 4; e.vx = 0; e.vy = 0; e.invuln = 99; run(1.4); };
  const fail = (why: string) => { bad++; console.log(`MAL nivel ${level}: ${why}`); };
  if (e.data.burrows.length !== 2) { fail("no tiene madriguera"); continue; }
  if (e.m?.kind === "equipo") e.m.got = e.data.relays.filter((r) => r.gate < e.data.burrows[0]!.x).length; // como si hubiera llegado hasta ahí
  sit(0);
  if (e.area !== 1) fail("no entra en la sala secreta");
  sit(1);
  if (e.area !== 0) fail("no sale de la sala secreta");
  if (wins || e.won) fail("se da por terminado al salir de la madriguera");
  if (e.m) e.m.got = e.m.need; // con la misión cumplida
  e.px = e.data.goalX + 20; e.py = e.data.goalY - PH; if (e.boss) e.boss.state = "gone"; run(0.2);
  if (wins !== 1) fail(`al llegar a la caseta termina ${wins} veces`);
}
console.log(bad ? `${bad} fallos` : `Las ${TOTAL_LEVELS} madrigueras funcionan`);
if (bad) process.exit(1);
