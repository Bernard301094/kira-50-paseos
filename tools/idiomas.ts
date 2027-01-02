// Comprueba que todos los niveles, capítulos y jefes tengan su texto en portugués.
import { LEVELS_PT } from "../src/i18n-niveles";
import { BOSS_NAMES, CHAPTERS, themeOf, TOTAL_LEVELS } from "../src/themes";

const used = new Set<string>();
for (let l = 1; l <= TOTAL_LEVELS; l++) { const t = themeOf(l); used.add(t.name).add(t.tagline); }
for (const c of CHAPTERS) used.add(c.name).add(c.tagline);
for (const b of Object.values(BOSS_NAMES)) used.add(b);

const missing = [...used].filter((t) => !LEVELS_PT[t]);
const extra = Object.keys(LEVELS_PT).filter((t) => !used.has(t));
for (const t of missing) console.log("falta en portugués:", t);
for (const t of extra) console.log("ya no se usa:", t);
if (missing.length || extra.length) process.exit(1);
console.log(`Los ${used.size} textos de niveles, capítulos y jefes están en portugués`);
