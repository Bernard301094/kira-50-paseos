// Compone el fotograma: fondo, luz, mundo, personajes, partículas y ambiente.
import { type Engine, INK_TIME, PH, PW } from "../engine";
import { type Burrow, TILE, WORLD_H, type Zone } from "../level";
import { getLang, tr } from "../i18n";
import type { Theme } from "../themes";
import {
  castFor, drawBoss, drawBuddy, drawCage, drawCheckpoint, drawCrate, drawEnemy, drawFamily, drawGoal, drawHero, drawPeek, drawPickup, drawPicnic, drawPuddle, drawShot, drawWaiting, inArms,
} from "./actors";
import { type Backdrop, backdropName, drawBackdrop, makeBackdrop } from "./backdrop";
import type { Zap } from "../ataques";
import { drawStatus, drawTravShot, drawZap } from "./ataques";
import { drawMission, drawMissionFront, freeMission, missionCast } from "./misiones";
import { keepOnly, loadImage } from "./images";
import { al, canvas, clearSprites, ctx2d, dark, el, type G, glow, hash, heart, hg, li, light, mix, pa, paw, po, put, resolution, rg, rr, setResolution, sprite, star, TAU, vg } from "./paint";
import { drawHazard, drawPlatform, drawSpring, drawWheel } from "./props";
import { Terrain } from "./terrain";

type Ambient = "hojas" | "petalos" | "burbujas" | "luciernagas" | "confeti" | "motas" | "nieve" | "ceniza" | "estrellas";

export class Scene {
  private terrain!: Terrain;
  private back!: Backdrop;
  private vignette: HTMLCanvasElement | null = null;
  private rays: HTMLCanvasElement | null = null;
  private ambient: Ambient = "motas";
  private res = 0;
  /** false en modo ahorro: sin rayos de luz ni plantas delante. */
  rich = true;

  private constructor(private eng: Engine) {}

  /** Carga ilustraciones y pinta el principio del nivel antes de jugar. */
  static async load(eng: Engine, w: number, h: number, dpr: number): Promise<Scene> {
    const s = new Scene(eng);
    const th = eng.data.theme;
    clearSprites();
    const cast = [backdropName(th), ...castFor(eng.data.level, eng.data.enemies, eng.data.arena?.boss ?? null, !!eng.data.arena || !!eng.data.picnic), ...missionCast(eng)];
    keepOnly(cast);
    await Promise.all(cast.map(loadImage));
    s.back = await makeBackdrop(eng.data.level);
    s.ambient = ambientOf(th, s.back.index);
    s.fit(w, h, dpr);
    const scale = baseScale(w, h);
    s.terrain.warm(0, w / scale);
    await new Promise((r) => setTimeout(r, 0));
    return s;
  }

  /** Al salir del nivel se devuelve toda la memoria de los dibujos. */
  free() {
    this.terrain.free(); freeMission(); clearSprites(); keepOnly([]);
    for (const c of [this.back.tile, this.vignette, this.rays, this.dark?.c, this.inkArt?.spots, this.inkArt?.mask]) if (c) c.width = c.height = 0;
  }

  /** Recalcula la nitidez si cambia el tamaño de la pantalla. */
  fit(w: number, h: number, dpr: number) {
    setResolution(Math.min(3, baseScale(w, h) * dpr));
    this.vignette = null;
    if (this.res !== resolution()) { this.res = resolution(); this.terrain?.free(); this.terrain = new Terrain(this.eng.data); }
    // en horizontal nunca se ve por debajo del borde del mundo: no hace falta pintarlo
    this.terrain.setBottom(h / baseScale(w, h) < 440 ? WORLD_H * TILE + 50 : 690);
  }

  draw(g: G, w: number, h: number, dpr: number) {
    const { eng } = this;
    const { data } = eng;
    const th = data.theme;
    const t = eng.time;
    const scale = baseScale(w, h) * eng.zoom;
    const vw = w / scale;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = 1;
    drawBackdrop(g, this.back, w, h, eng.camX, eng.camY, scale);
    const blind = eng.m?.kind === "oscuras" && eng.area === 0;
    if (this.rich && !blind) this.light(g, w, h, t);
    this.particlesBehind(g, w, h, t);

    /* ----- mundo ----- */
    g.save();
    g.scale(scale, scale);
    const sh = eng.shake;
    g.translate(-eng.camX + (sh ? (Math.random() - 0.5) * sh : 0), -eng.camY + (sh ? (Math.random() - 0.5) * sh : 0));
    const L = eng.camX - 80;
    const R = eng.camX + vw + 80;
    const seen = (x: number, w2 = 0) => x + w2 > L && x < R;

    this.pit(g, eng.camX, vw, t);
    for (const f of data.fans) if (seen(f.x, f.w)) drawFan(g, f, th, t);
    this.terrain.draw(g, eng.camX, vw);
    for (const b of data.belts) if (seen(b.x, b.w)) drawBelt(g, b, t);
    for (const z of data.zones) if (seen(z.entryX, z.x2 - z.entryX)) drawZone(g, z, th, t);
    for (const b of data.burrows) if (seen(b.x)) drawBurrow(g, b, t, eng.burrowT && Math.abs(eng.px + PW / 2 - b.x) < 24 ? eng.burrowT / 0.75 : 0);
    data.platforms.forEach((p, i) => { if (p.kind === "orbit" && data.platforms[i - 1]?.baseX !== p.baseX && seen(p.baseX - 120, 320)) drawWheel(g, p, th, t); });
    for (const p of data.platforms) if (p.kind === "moving" || p.kind === "ferry" ? seen(p.baseX, p.w + (p.axis === "x" ? p.range : 0)) : seen(p.x, p.w)) drawPlatform(g, p, th, t);
    for (const s of data.springs) if (seen(s.x)) drawSpring(g, s, th);
    for (const c of data.checkpoints) if (seen(c.x)) drawCheckpoint(g, c.x, c.y, c.active, t);
    if (data.picnic && seen(data.picnic.x - 130, 260)) drawPicnic(g, eng, t);
    if (data.arena && seen(data.goalX - 240, 260)) drawFamily(g, eng, data.goalX - 104, data.goalY, t);
    if (seen(data.goalX, 80)) drawGoal(g, data.goalX, data.goalY, t);
    if (eng.friend && !eng.buddy && eng.m?.kind !== "equipo" && seen(data.goalX - 40)) drawWaiting(g, eng, data.goalX - 40, data.goalY, t);
    for (const s of data.solids) if (s.kind === "block" && seen(s.x)) {
      if (s.friend) drawPeek(g, eng, s.x + 16, s.y, t);
      drawCrate(g, s.x, s.y, !!s.used, s.bumpT ?? 0, t);
    }
    for (const z of data.hazards) if (seen(z.x - 60, 120)) drawHazard(g, z, t, th);
    if (data.arena && seen(data.arena.x1, data.arena.x2 - data.arena.x1)) { drawGate(g, eng, th, t); drawCage(g, eng, t); }
    for (const p of data.pickups) if (!p.taken && seen(p.x)) drawPickup(g, p, t);
    // las ondas, estallidos y géiseres de un travieso van por detrás de él
    const back = (z: Zap) => z.warn <= 0 && (z.shape === "anillo" || (z.id > 0 && z.shape !== "chorro"));
    for (const z of eng.zaps) if (back(z) && seen(z.x - z.size, z.size * 2)) drawZap(g, z, t, z.y);
    for (const e of data.enemies) if (e.alive && seen(e.x, e.w)) drawEnemy(g, e, t, data.level);
    if (eng.boss && data.arena && seen(eng.boss.x, eng.boss.w)) drawBoss(g, eng.boss, t, data.arena.groundY);
    if (data.arena) for (const d of eng.puddles) drawPuddle(g, d, t, data.arena.groundY);
    for (const z of eng.zaps) if (!back(z) && seen(z.x - z.size, z.size * 2)) drawZap(g, z, t, z.y);
    for (const s of eng.shots) if (s.kind === "trav") drawTravShot(g, s, t); else drawShot(g, s, t, th, data.arena?.groundY ?? 0);
    drawMission(g, eng, t, seen);
    if (eng.buddy) drawBuddy(g, eng, eng.buddy, t);
    if (!inArms(eng)) { drawHero(g, eng, t); drawStatus(g, eng, t); }
    drawParticles(g, eng);
    g.restore();

    /* ----- delante de todo ----- */
    if (this.rich) this.foreground(g, w, h, t);
    if (!blind && (th.night || th.env !== "aire")) this.night(g, w, h, scale);
    drawMissionFront(g, eng, w, h, scale, t);
    if (eng.mode !== "normal") speedLines(g, w, h, t, eng.mode === "dash");
    if (eng.zoneFlash > 0) { g.fillStyle = `rgba(255,255,255,${eng.zoneFlash ** 2 * 0.22})`; g.fillRect(0, 0, w, h); }
    if (eng.flash > 0) { g.fillStyle = `rgba(28,14,40,${Math.min(1, eng.flash)})`; g.fillRect(0, 0, w, h); }
    if (eng.warpT > 0) timeWarp(g, w, h, eng.warp < 1, Math.min(1, eng.warpT * 2, (5.5 - eng.warpT) * 3), eng.warpT);
    if (eng.inkT > 0) this.ink(g, w, h, scale); else this.inkArt = null;
    this.vignette ??= makeVignette(w, h);
    g.drawImage(this.vignette, 0, 0, w, h);

    /* ----- textos flotantes, siempre nítidos ----- */
    g.textAlign = "center";
    g.font = "800 16px 'Grandstander Variable', sans-serif";
    g.lineJoin = "round";
    for (const f of eng.floats) {
      const k = Math.min(1, f.life * 9);
      const x = Math.max(110, Math.min(w - 110, (f.x - eng.camX) * scale));
      const y = Math.max(110, (f.y - eng.camY) * scale);
      g.save(); g.translate(x, y); g.scale(0.7 + k * 0.3, 0.7 + k * 0.3); g.globalAlpha = Math.min(1, (1.35 - f.life) * 2.5);
      g.lineWidth = 5; g.strokeStyle = "#2b1735"; g.strokeText(f.text, 0, 0); g.fillStyle = f.color; g.fillText(f.text, 0, 0); g.restore();
    }
    g.globalAlpha = 1;
  }

  /** Rayos de luz que entran por arriba a la derecha y se mecen despacio. */
  private light(g: G, w: number, h: number, t: number) {
    const th = this.eng.data.theme;
    if (!this.rays) {
      this.rays = canvas(256, 256);
      const r = ctx2d(this.rays);
      for (let i = 0; i < 6; i++) { const a = 30 + i * 38; po(r, [256 - a * 0.25, -10, 256 - a * 0.25 + 12, -10, 190 - a * 1.25 + 30 + hash(i) * 20, 256, 190 - a * 1.25 - hash(i) * 14, 256], vg(r, 0, 256, `rgba(255,255,255,${0.5 + hash(i * 3) * 0.3})`, "rgba(255,255,255,0)")); }
      r.globalCompositeOperation = "source-in"; r.fillStyle = th.night ? "#b8ccff" : th.env === "agua" ? "#c8fff4" : "#fff0b8"; r.fillRect(0, 0, 256, 256);
    }
    g.save(); g.globalCompositeOperation = "lighter";
    g.globalAlpha = (th.night ? 0.1 : 0.17) + Math.sin(t * 0.5) * 0.04;
    g.drawImage(this.rays, w * 0.12 + Math.sin(t * 0.22) * 18, -10, w * 0.98, h * 1.05);
    g.restore();
  }

  /** Lo que hay en el fondo de los huecos. */
  private pit(g: G, camX: number, vw: number, t: number) {
    const th = this.eng.data.theme;
    const y = 486;
    if (th.pit === "water" || th.pit === "lava") {
      const c = th.pit === "lava" ? "#ff7a22" : mix("#2f9fc8", th.skyTop, 0.25);
      if (th.pit === "lava") { g.fillStyle = vg(g, y - 110, y, "rgba(255,110,30,0)", "rgba(255,110,30,.45)"); g.fillRect(camX - 20, y - 110, vw + 40, 110); }
      for (const [d, k, s] of [[0, light(c, 0.35), 1], [9, c, -1.3]] as const) {
        g.beginPath(); g.moveTo(camX - 20, 700);
        for (let x = Math.floor(camX / 12) * 12 - 24; x < camX + vw + 24; x += 12) g.lineTo(x, y + d + Math.sin(x * 0.04 + t * 2.1 * s) * 3.4 + Math.sin(x * 0.013 - t) * 3);
        g.lineTo(camX + vw + 30, 700); g.closePath(); g.fillStyle = vg(g, y, y + 90, k, dark(c, 0.45)); g.globalAlpha = d ? 0.95 : 0.75; g.fill();
      }
      g.globalAlpha = 1;
      return;
    }
    const c = th.pit === "void" ? dark(th.skyTop, 0.5) : mix(th.skyBottom, th.mid, 0.35);
    g.fillStyle = vg(g, y - 90, y + 90, al(c, 0), al(c, 0.55), al(c, 0.95));
    g.fillRect(camX - 20, y - 90, vw + 40, 400);
  }

  private particlesBehind(g: G, w: number, h: number, t: number) {
    const { eng, ambient: k } = this;
    const span = w + 120;
    const N = k === "motas" ? 20 : 26;
    for (let i = 0; i < N; i++) {
      const s = i * 37 + eng.data.level * 11;
      const v = 14 + hash(s) * 26;
      const up = k === "burbujas" || k === "ceniza" || k === "motas" ? -0.8 : k === "luciernagas" || k === "estrellas" ? 0.15 : 1;
      const x = (((hash(s + 1) * span - eng.camX * (0.2 + hash(s) * 0.5) + Math.sin(t * 0.9 + i * 1.7) * 18) % span) + span) % span - 60;
      const y = (((hash(s + 2) * (h + 80) + t * v * up) % (h + 80)) + h + 80) % (h + 80) - 40;
      const z = 2.4 + hash(s + 3) * 4;
      if (k === "hojas" || k === "petalos" || k === "confeti") {
        const c = (k === "hojas" ? ["#7ab848", "#e0b040", "#4f9a48"] : k === "petalos" ? ["#ffc0d4", "#ffffff", "#ff9ab8"] : ["#ff5d8f", "#ffb627", "#37c8b8", "#7ec8f7"])[i % 3]!;
        g.save(); g.translate(x, y); g.rotate(t * (0.8 + hash(s)) + i); g.scale(1, 0.4 + Math.abs(Math.sin(t * 2 + i)) * 0.6);
        if (k === "confeti") rr(g, -z * 0.6, -z * 0.4, z * 1.2, z * 0.8, 0.6, c); else pa(g, `M${-z * 1.4} 0 Q0 ${-z * 0.9} ${z * 1.4} 0 Q0 ${z * 0.9} ${-z * 1.4} 0 Z`, c);
        g.restore();
      } else if (k === "burbujas") put(g, bubbleSprite(), x, y, z / 9, z / 9);
      else if (k === "nieve") el(g, x, y, z * 0.55, z * 0.55, "rgba(255,255,255,.9)");
      else { const c = k === "luciernagas" ? "#e8ff8a" : k === "ceniza" ? "#ff9a4a" : k === "estrellas" ? "#cfe4ff" : "#fff0c0"; glow(g, x, y, z * (k === "motas" ? 1.3 : 3), c, 0.25 + 0.6 * Math.abs(Math.sin(t * 1.6 + i * 2.3))); }
    }
  }

  /** Plantas oscuras y desenfocadas muy cerca de la cámara: dan profundidad. */
  private foreground(g: G, w: number, h: number, t: number) {
    const th = this.eng.data.theme;
    const green = ["grass", "dirt"].includes(th.ground) || th.backdrop === "templo";
    const sea = th.env === "agua";
    if (!green && !sea) return;
    const c = sea ? "#0c4a5c" : th.night ? "#140f34" : "#173a22";
    const s = sprite(`fg${c}`, 130, 90, 65, 84, (k) => {
      for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 9; i++) {
        const a = (i - 4) * 0.27 + (hash(i + pass * 9) - 0.5) * 0.2, q = (sea ? 62 : 46) + hash(i * 3 + pass) * 22 - pass * 6;
        k.globalAlpha = 0.34;
        pa(k, `M${(i - 4) * 5 - 5} 6 Q${(i - 4) * 5 + Math.sin(a) * q * 0.5 - 6} ${-q * 0.6} ${(i - 4) * 5 + Math.sin(a) * q} ${-q * Math.cos(a)} Q${(i - 4) * 5 + Math.sin(a) * q * 0.5 + 6} ${-q * 0.5} ${(i - 4) * 5 + 5} 6 Z`, c);
      }
    }, { raw: true });
    const off = this.eng.camX * 1.9;
    const gap = 330;
    const k = Math.min(1.25, h / 420);
    for (let i = Math.floor(off / gap); i * gap < off + w + 120; i++) { const q = hash(i * 7 + 3); if (q < 0.35) continue; put(g, s, i * gap - off + q * 130, h + 14, k * (0.8 + q * 0.4), k * (0.7 + q * 0.4), Math.sin(t * 1.2 + i) * 0.04); }
  }

  /** De noche se oscurece todo menos lo que rodea a Kira. */
  private inkArt: { spots: HTMLCanvasElement; mask: HTMLCanvasElement } | null = null;
  /** Manchas de tinta sobre la pantalla. Alrededor de la perrita siempre queda un claro. */
  private ink(g: G, w: number, h: number, scale: number) {
    const { eng } = this;
    const W = Math.ceil(w / 2), H = Math.ceil(h / 2); // a media resolución: son manchas
    if (!this.inkArt || this.inkArt.spots.width !== W || this.inkArt.spots.height !== H) {
      const spots = canvas(W, H), k = ctx2d(spots), n = eng.boss?.turn ?? 1, size = Math.min(W, H);
      const blob = (x: number, y: number, r: number, s: number) => {
        // borde ondulado: curvas suaves entre puntos a distinta distancia
        const n2 = 11, at = (i: number): [number, number] => { const q = ((i % n2) / n2) * TAU, d = r * (0.82 + hash(s + (i % n2) * 3) * 0.34); return [x + Math.cos(q) * d, y + Math.sin(q) * d]; };
        k.fillStyle = rg(k, x - r * 0.3, y - r * 0.3, r * 0.1, r * 1.2, "#2b2a66", "#14133a", "#0d0c2a");
        k.beginPath();
        for (let i = 0; i <= n2; i++) { const [x1, y1] = at(i), [x2, y2] = at(i + 1); const mx = (x1 + x2) / 2, my = (y1 + y2) / 2; if (i === 0) k.moveTo(mx, my); else k.quadraticCurveTo(x1, y1, mx, my); }
        k.fill();
        for (let i = 0; i < 3; i++) { const dx = (i - 1) * r * 0.5, len = r * (0.9 + hash(s + i) * 0.9); rr(k, x + dx - r * 0.07, y, r * 0.14, len, r * 0.07, "#0d0c2a"); el(k, x + dx, y + len, r * 0.11, r * 0.14, "#0d0c2a"); }
        for (let i = 0; i < 7; i++) { const a = hash(s + i * 5) * TAU, d = r * (1.15 + hash(s + i * 9) * 0.5); el(k, x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.09, r * 0.09, "#0d0c2a"); }
        el(k, x - r * 0.36, y - r * 0.4, r * 0.2, r * 0.09, "rgba(150,160,255,.5)", -0.6);
      };
      const places = [[0.14, 0.34], [0.36, 0.22], [0.6, 0.36], [0.84, 0.26], [0.26, 0.7], [0.5, 0.66], [0.76, 0.68]] as const;
      places.forEach(([x, y], i) => blob(W * (x + (hash(n * 7 + i) - 0.5) * 0.08), H * (y + (hash(n * 5 + i) - 0.5) * 0.08), size * (0.14 + hash(n + i * 3) * 0.08), n * 31 + i * 17));
      this.inkArt = { spots, mask: canvas(W, H) };
    }
    const { spots, mask } = this.inkArt, m = ctx2d(mask), age = INK_TIME - eng.inkT;
    const x = ((eng.px + PW / 2 - eng.camX) * scale) / 2, y = ((eng.py + PH / 2 - eng.camY) * scale) / 2;
    m.globalCompositeOperation = "source-over"; m.clearRect(0, 0, W, H);
    m.drawImage(spots, 0, age * H * 0.018); // resbala despacio
    m.globalCompositeOperation = "destination-out";
    m.fillStyle = rg(m, x, y, 24 * scale, 52 * scale, "rgba(0,0,0,1)", "rgba(0,0,0,0)"); m.fillRect(0, 0, W, H);
    g.globalAlpha = Math.min(1, age * 7) * Math.min(1, eng.inkT / 1.1) * 0.93;
    g.drawImage(mask, 0, 0, w, h);
    g.globalAlpha = 1;
  }

  private dark: { c: HTMLCanvasElement; key: string } | null = null;
  private night(g: G, w: number, h: number, scale: number) {
    const { eng } = this;
    const th = eng.data.theme;
    const x = (eng.px + PW / 2 - eng.camX) * scale;
    const y = (eng.py + PH / 2 - eng.camY) * scale;
    const c = th.env === "agua" ? "#062a48" : "#0e0a30";
    const a = th.night ? (th.env === "aire" ? 0.42 : 0.34) : 0.2;
    // El degradado se pinta una vez en una textura pequeña y se mueve: calcularlo en cada cuadro es caro.
    const r = Math.max(w, h) * 0.62, key = `${w}|${h}|${scale.toFixed(2)}`;
    if (!this.dark || this.dark.key !== key) {
      const S = 256, k = ctx2d(canvas(S, S));
      k.fillStyle = rg(k, S / 2, S / 2, (60 * scale / r) * (S / 4), S / 4, al(c, 0), al(c, a * 0.6), al(c, a)); k.fillRect(0, 0, S, S);
      this.dark = { c: k.canvas, key };
    }
    g.drawImage(this.dark.c, x - r * 2, y - r * 2, r * 4, r * 4);
  }
}

/** El poder de Don Tictac: un reloj enorme y transparente que gira despacio o deprisa. */
function timeWarp(g: G, w: number, h: number, slow: boolean, a: number, left: number) {
  const c = slow ? "#8fd0ff" : "#ffb04a", r = h * 0.4;
  g.globalAlpha = 0.2 * a; g.fillStyle = slow ? "#1c4a8a" : "#a84a10"; g.fillRect(0, 0, w, h);
  g.save(); g.translate(w / 2, h * 0.5); g.globalAlpha = 0.36 * a; g.strokeStyle = c; g.lineCap = "round";
  g.lineWidth = 7; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
  for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU; li(g, [Math.cos(q) * r * 0.84, Math.sin(q) * r * 0.84, Math.cos(q) * r * 0.93, Math.sin(q) * r * 0.93], c, i % 3 ? 4 : 8); }
  const turn = (5.5 - left) * (slow ? 0.7 : 7);
  li(g, [0, 0, Math.cos(turn) * r * 0.76, Math.sin(turn) * r * 0.76], c, 6); li(g, [0, 0, Math.cos(turn / 12 - 1) * r * 0.5, Math.sin(turn / 12 - 1) * r * 0.5], c, 10);
  g.restore(); g.globalAlpha = 1;
}

/** Unidades de pantalla por unidad de mundo: se ven al menos 11 tiles de alto o 12 de ancho. */
export const baseScale = (w: number, h: number) => Math.min(Math.max(280, w) / (12 * TILE), Math.max(240, h) / (11 * TILE));

function ambientOf(t: Theme, image: number): Ambient {
  if (t.env === "agua" || t.motif === "bubble") return "burbujas";
  if (t.pit === "lava") return "ceniza";
  if (t.env === "luna") return "estrellas";
  if (t.ground === "snow") return "nieve";
  if (["fiesta", "circo", "dulces", "arcoiris"].includes(t.backdrop)) return "confeti";
  if (t.night) return "luciernagas";
  if (t.backdrop === "kioto" || t.backdrop === "jardin" || t.backdrop === "gigante") return "petalos";
  if ([1, 3, 6, 8].includes(image) && t.ground !== "tiles") return "hojas";
  return "motas";
}
const bubbleSprite = () => sprite("bub", 24, 24, 12, 12, (k) => { el(k, 0, 0, 10, 10, rg(k, 0, 0, 4, 10, "rgba(220,250,255,.06)", "rgba(200,245,255,.5)")); k.strokeStyle = "rgba(255,255,255,.8)"; k.lineWidth = 0.9; k.beginPath(); k.arc(0, 0, 9.6, 0, TAU); k.stroke(); el(k, 3.4, -4.4, 2.6, 1.5, "#fff", -0.7); }, { raw: true });

function makeVignette(w: number, h: number): HTMLCanvasElement {
  const c = canvas(w / 3, h / 3);
  const g = ctx2d(c);
  const W = c.width, H = c.height;
  g.fillStyle = rg(g, W / 2, H / 2, Math.min(W, H) * 0.5, Math.hypot(W, H) * 0.56, "rgba(36,14,40,0)", "rgba(36,14,40,.05)", "rgba(36,14,40,.34)");
  g.fillRect(0, 0, W, H);
  g.fillStyle = rg(g, W, 0, 0, W * 0.7, "rgba(255,226,150,.16)", "rgba(255,226,150,0)");
  g.fillRect(0, 0, W, H);
  return c;
}

/* ---------- piezas con movimiento ---------- */
function drawFan(g: G, f: { x: number; y: number; w: number; h: number }, th: Theme, t: number) {
  g.fillStyle = hg(g, f.x, f.x + f.w, "rgba(255,255,255,0)", "rgba(255,255,255,.2)", "rgba(255,255,255,0)"); g.fillRect(f.x, f.y, f.w, 560 - f.y);
  for (let i = 0; i < 13; i++) { const k = (t * (0.55 + hash(i) * 0.3) + hash(i * 3)) % 1; const x = f.x + 10 + hash(i * 7) * (f.w - 20) + Math.sin(t * 3 + i) * 6, y = 540 - k * (540 - f.y); g.globalAlpha = Math.sin(k * Math.PI) * 0.8; li(g, [x, y + 30, x + Math.sin(t * 4 + i) * 5, y + 15, x, y], "#ffffff", 2.4); }
  g.globalAlpha = 1;
  const n = Math.max(1, Math.round(f.w / 90));
  for (let i = 0; i < n; i++) {
    const x = f.x + ((i + 0.5) * f.w) / n, y = 502;
    rr(g, x - 38, y, 76, 60, 8, vg(g, y, y + 60, "#a8b4c4", "#4a5464")); rr(g, x - 42, y - 4, 84, 9, 4, light(th.accent, 0.15));
    for (let j = 0; j < 3; j++) { const a = Math.cos(t * 17 + (j * TAU) / 3); el(g, x + a * 15, y - 6, Math.abs(a) * 15 + 2, 4, j % 2 ? "#eef4fa" : "#c8d2de"); }
    el(g, x, y - 7, 6, 5, th.accent);
  }
}
function drawBelt(g: G, b: { x: number; y: number; w: number; dir: number }, t: number) {
  rr(g, b.x - 4, b.y - 3, b.w + 8, 15, 7, vg(g, b.y - 3, b.y + 12, "#5c6474", "#2c303c"));
  g.save(); g.beginPath(); g.roundRect(b.x - 2, b.y - 2, b.w + 4, 8, 4); g.clip();
  const off = (((t * 115 * b.dir) % 26) + 26) % 26;
  for (let x = b.x - 30; x < b.x + b.w + 30; x += 26) { const k = x + off, d = b.dir * 6; g.strokeStyle = "#ffcf4a"; g.lineWidth = 3.4; g.lineJoin = "round"; g.beginPath(); g.moveTo(k - d, b.y - 1); g.lineTo(k, b.y + 2); g.lineTo(k - d, b.y + 5); g.stroke(); }
  g.restore();
  for (let x = b.x + 8; x < b.x + b.w; x += 22) { el(g, x, b.y + 9, 4, 4, "#9aa4b4"); const a = t * 9 * b.dir; li(g, [x, b.y + 9, x + Math.cos(a) * 3, b.y + 9 + Math.sin(a) * 3], "#3a4250", 1.2); }
}
function drawZone(g: G, z: Zone, th: Theme, t: number) {
  const y = 11 * TILE;
  const x = z.entryX - 14;
  put(g, sprite(`sign${z.kind}${th.accent}${getLang()}`, 120, 120, 60, 112, (k) => {
    rr(k, -4, -60, 8, 62, 2, hg(k, -4, 4, "#8a5a32", "#c08a54", "#7a4a28")); rr(k, -50, -104, 100, 50, 7, vg(k, -104, -54, "#d8a062", "#a86c36", "#85502a"));
    for (const d of [-90, -74]) li(k, [-46, d, 0, d + 1.5, 46, d], "rgba(70,36,12,.35)", 1); rr(k, -45, -99, 90, 40, 5, "rgba(255,246,222,.94)");
    k.fillStyle = "#3b2416"; k.textAlign = "center"; k.font = "800 15px 'Grandstander Variable', sans-serif"; k.fillText(tr(z.kind === "flappy" ? "¡A volar!" : z.kind === "jet" ? "¡Cohete!" : "¡Carrera!"), 0, -81);
    k.font = "700 10.5px 'Grandstander Variable', sans-serif"; k.fillStyle = "#8a4a2a"; k.fillText(tr(z.kind === "flappy" ? "toca para aletear" : z.kind === "jet" ? "mantén para subir" : "solo salta"), 0, -66);
  }), x, y);
  const b = Math.sin(t * 5) * 4;
  po(g, [x + 58 + b, y - 90, x + 76 + b, y - 78, x + 58 + b, y - 66], "#fff3c0");
  for (const f of z.flags) {
    // banderita clavada en el suelo, o colgada de un globo si es en el aire
    const air = z.kind !== "dash";
    const fy = air ? f.y - 40 + Math.sin(t * 2) * 4 : f.y;
    if (air) { li(g, [f.x, fy, f.x, fy - 46], "#5a3820", 1.6); el(g, f.x, fy - 66, 17, 20, rg(g, f.x + 5, fy - 74, 2, 24, light(th.accent, 0.6), th.accent, dark(th.accent, 0.3))); }
    rr(g, f.x - 2, fy - 58 * (air ? 0 : 1), 4, air ? 34 : 60, 2, "#7a4a28");
    const top = air ? fy : fy - 58;
    pa(g, `M${f.x + 2} ${top} Q${f.x + 16} ${top + 4 + Math.sin(t * 6) * 3} ${f.x + 32} ${top + 2 + Math.sin(t * 6 + 1) * 3} L${f.x + 30} ${top + 20 + Math.sin(t * 6 + 1) * 3} Q${f.x + 16} ${top + 22 + Math.sin(t * 6) * 3} ${f.x + 2} ${top + 20} Z`, "#ffc83d", "#3b2416", 1.6);
    paw(g, f.x + 16, top + 11, 5, "#3b2416");
  }
  // arco de salida
  for (let i = 0; i < 6; i++) { const c = ["#ff5d8f", "#ffc83d", "#37c8b8"][i % 3]!; el(g, z.x2 + Math.sin(t * 2 + i) * 2, y - 14 - i * 19, 6.5, 7.5, c); el(g, z.x2 + 2, y - 17 - i * 19, 2, 2, "rgba(255,255,255,.7)"); }
}
function drawBurrow(g: G, b: Burrow, t: number, k: number) {
  put(g, sprite("burrow", 90, 70, 45, 18, (c) => {
    pa(c, "M-33 48 C-31 30 -33 12 -31 2 L31 2 C33 12 31 30 33 48 Z", hg(c, -32, 32, "#5a3820", "#a87444", "#8a5a32", "#4e3018")); for (const x of [-20, -7, 8, 21]) li(c, [x, 8, x + 2, 24, x - 1, 44], "rgba(40,20,8,.45)", 1.8);
    el(c, 0, 2, 32, 8.5, "#d8a468"); el(c, 0, 2, 25, 6, "#2a1420"); el(c, 0, 4, 20, 3.6, "#120812"); for (const [x, r] of [[-27, 7], [-19, 5], [26, 6]] as const) el(c, x, 1, r, 3.6, "#77a84a"); paw(c, 0, 28, 8, "#f4d8a8");
  }), b.x, b.y);
  glow(g, b.x, b.y, 26 + Math.sin(t * 3) * 3, "#ffe27a", 0.45 + k * 0.5);
  if (k > 0) { g.strokeStyle = "#ffe27a"; g.lineWidth = 5; g.lineCap = "round"; g.beginPath(); g.arc(b.x, b.y - 24, 30, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.stroke(); }
}
function drawGate(g: G, eng: Engine, th: Theme, t: number) {
  const a = eng.data.arena!;
  const closed = eng.boss?.state !== "gone";
  for (const [x, on] of [[a.x1, eng.fighting && closed], [a.x2, closed]] as const) {
    for (const d of [-13, 13]) { rr(g, x + d - 6, a.groundY - 120, 12, 121, 3, hg(g, x + d - 6, x + d + 6, "#6a4426", "#c08a54", "#5a3820")); star(g, x + d, a.groundY - 124, 9, "#ffc83d", t * 0.6); }
    if (on) for (let i = 0; i < 5; i++) { const y = a.groundY - 12 - i * 23; rr(g, x - 20, y - 5, 40, 10, 4, vg(g, y - 5, y + 5, light(th.accent, 0.4), th.accent, dark(th.accent, 0.35))); }
  }
}

function drawParticles(g: G, eng: Engine) {
  for (const p of eng.particles) {
    const a = Math.max(0, 1 - p.life / p.maxLife);
    g.globalAlpha = a;
    if (p.kind === "ring") { const k = p.life / p.maxLife; g.strokeStyle = p.color; g.lineWidth = 3.4 * (1 - k) + 0.6; g.beginPath(); g.arc(p.x, p.y, p.size + k * 36, 0, TAU); g.stroke(); }
    else if (p.kind === "star") star(g, p.x, p.y, p.size * (0.7 + a * 0.8), p.color, p.rot);
    else if (p.kind === "spark") li(g, [p.x, p.y, p.x - p.vx * 0.045, p.y - p.vy * 0.045], p.color, Math.max(1.2, p.size * 0.55 * a));
    else if (p.kind === "dust") glow(g, p.x, p.y, p.size * (1.7 + (p.life / p.maxLife) * 2.6), p.color, 0.75);
    else if (p.kind === "confetti") { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.abs(Math.sin(p.life * 11 + p.rot)) * 0.8 + 0.2); g.fillStyle = p.color; g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); g.restore(); }
    else if (p.kind === "heart") heart(g, p.x, p.y, p.size * 0.9, p.color);
    else if (p.kind === "feather") el(g, p.x, p.y, p.size * 1.6, p.size * 0.55, p.color, p.rot);
    else if (p.kind === "bubble") put(g, bubbleSprite(), p.x, p.y, p.size / 9, p.size / 9);
    else el(g, p.x, p.y, p.size * a + 0.6, p.size * a + 0.6, p.color);
  }
  g.globalAlpha = 1;
}
function speedLines(g: G, w: number, h: number, t: number, dash: boolean) {
  for (let i = 0; i < 12; i++) {
    const span = w + 260;
    const x = span - (((hash(i * 31) * span + t * (dash ? 900 : 640)) % span) + span) % span;
    const y = hash(i * 47) * h, l = 50 + hash(i * 13) * 90;
    li(g, [x, y, x + l, y], dash ? "rgba(255,240,180,.4)" : "rgba(220,245,255,.4)", 2 + hash(i) * 1.6);
  }
}
