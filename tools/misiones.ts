// Comprueba los paseos con misión: que tienen todo lo que necesitan y que no se alargan de más.
import { createEngine, PH } from "../src/engine";
import { generateLevel, TILE } from "../src/level";
import { CHASER, MISSIONS, pathY } from "../src/misiones";
import { isBossLevel } from "../src/themes";

let bad = 0;
const no = (l: number, why: string) => { console.log(`MAL nivel ${l}: ${why}`); bad++; };
for (const [key, kind] of Object.entries(MISSIONS)) {
  const l = Number(key), d = generateLevel(l), e = createEngine(l, false);
  if (isBossLevel(l) || d.picnic) no(l, "es de jefe o de picnic");
  if (d.zones.length) no(l, "tiene zona especial");
  if (kind === "rescate") {
    if (d.pups.length !== 5) no(l, `tiene ${d.pups.length} cachorros`);
    for (const p of d.pups) if (p.y < TILE || !d.platforms.some((q) => q.kind === "static" && p.x > q.x && p.x < q.x + q.w && Math.abs(q.y - p.y) < 2)) no(l, "un cachorro está en el aire");
  }
  if (kind === "equipo") {
    if (d.relays.length !== 5) no(l, `tiene ${d.relays.length} relevos`);
    for (const r of d.relays) if (d.enemies.some((q) => q.minX < r.gate + 90 && q.maxX + q.w > r.plate - 60) || d.hazards.some((h) => Math.abs(h.baseX - r.gate) < 90)) no(l, "hay un peligro junto a una huella");
  }
  if (kind === "huida" && !CHASER[l]) no(l, "no tiene perseguidor");
  for (let x = 0; x < d.widthPx - 20; x += 8) { const y = pathY(d, x); if (!Number.isFinite(y) || y < 0) { no(l, `el camino se rompe en ${x}`); break; } }
  if (!e.m || e.py + PH < 0) no(l, "la misión no empieza");
}
const count: Record<string, number> = {};
for (const k of Object.values(MISSIONS)) count[k] = (count[k] ?? 0) + 1;
console.log(`${Object.keys(MISSIONS).length} paseos con misión:`, count);
if (bad) process.exit(1);
