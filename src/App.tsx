import { useCallback, useEffect, useRef, useState } from "react";
import {
  TILE, WORLD_H, WORLDS, generateLevel, levelName, themeOf,
  type Enemy, type Hazard, type LevelData, type Pickup, type Platform, type Solid, type Theme, type Zone,
} from "./game";
import kiraPhoto from "./assets/kira.webp";

/* ---------- tipos y constantes ---------- */

type Screen = "menu" | "map" | "game";
type Overlay = "none" | "pause" | "complete" | "gameover" | "help";

interface LevelRecord { stars: number; bestGems: number; bestTimeMs: number | null }
type Progress = Record<number, LevelRecord>;

type ParticleKind = "dot" | "spark" | "star" | "ring" | "confetti" | "dust" | "feather" | "heart";
interface Particle {
  x: number; y: number; vx: number; vy: number;
  life: number; maxLife: number; size: number; color: string; gravity: number;
  kind: ParticleKind; rot: number; vr: number;
}
interface FloatText { x: number; y: number; text: string; life: number; color: string }

type Mode = "normal" | "flappy" | "dash";

interface Engine {
  data: LevelData;
  px: number; py: number; vx: number; vy: number;
  face: 1 | -1;
  onGround: boolean;
  groundPlatform: Platform | null;
  coyote: number; jumpBuffer: number; jumpsUsed: number;
  wingsT: number; shieldT: number; magnetT: number; speedT: number;
  mode: Mode;
  zonesDone: number[];
  hearts: number; gems: number; starsGot: number; deaths: number;
  time: number; camX: number; camY: number;
  invuln: number; shake: number; runT: number; squash: number;
  respawnX: number; respawnY: number;
  particles: Particle[]; floats: FloatText[];
  gemCombo: number; comboT: number;
  won: boolean;
  // estado solo visual (no afecta a la jugabilidad)
  skid: number; dustT: number; sparkleT: number; zoneFlash: number; fallVy: number;
}

const PW = 22;
const PH = 30;
const GRAVITY = 1900;
const JUMP_VEL = 735;
const RUN_SPEED = 305;
const LS_KEY = "kira-50-paseos-progress-v1";
const LS_MUTE = "kira-50-paseos-muted";

function loadLocalProgress(): Progress {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Progress;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function mergeProgress(a: Progress, b: Progress): Progress {
  const out: Progress = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const level = Number(k);
    const prev = out[level];
    out[level] = {
      stars: Math.max(prev?.stars ?? 0, v.stars),
      bestGems: Math.max(prev?.bestGems ?? 0, v.bestGems),
      bestTimeMs:
        prev?.bestTimeMs == null ? v.bestTimeMs
        : v.bestTimeMs == null ? prev.bestTimeMs
        : Math.min(prev.bestTimeMs, v.bestTimeMs),
    };
  }
  return out;
}

function fmtTime(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/* ---------- sonido sintetizado ---------- */

class Sfx {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  tone(freq: number, dur: number, type: OscillatorType = "sine", vol = 0.12, slideTo?: number, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  jump() { this.tone(320, 0.16, "square", 0.05, 640); }
  doubleJump() { this.tone(520, 0.16, "square", 0.05, 920); }
  gem(combo: number) { this.tone(880 + Math.min(combo, 12) * 45, 0.12, "sine", 0.09); }
  star() { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.18, "triangle", 0.11, undefined, i * 0.07)); }
  stomp() { this.tone(220, 0.14, "square", 0.09, 70); }
  hurt() { this.tone(300, 0.25, "sawtooth", 0.08, 110); }
  spring() { this.tone(240, 0.28, "square", 0.07, 980); }
  checkpoint() { [587, 880].forEach((f, i) => this.tone(f, 0.2, "triangle", 0.1, undefined, i * 0.09)); }
  bump() { this.tone(180, 0.1, "square", 0.07, 120); }
  power() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.16, "triangle", 0.1, undefined, i * 0.06)); }
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.26, "triangle", 0.11, undefined, i * 0.13)); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.3, "triangle", 0.1, undefined, i * 0.16)); }
}

/* ---------- componente principal ---------- */

export function App() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [overlay, setOverlay] = useState<Overlay>("none");
  const [level, setLevel] = useState(1);
  const [progress, setProgress] = useState<Progress>(() => loadLocalProgress());
  const [muted, setMuted] = useState(() => {
    try { return localStorage.getItem(LS_MUTE) === "1"; } catch { return false; }
  });
  const [hud, setHud] = useState({
    hearts: 3, gems: 0, totalGems: 0, stars: 0, timeSec: 0,
    mode: "normal" as Mode,
    powers: { wings: 0, shield: 0, magnet: 0, speed: 0 },
  });
  const [result, setResult] = useState<{ stars: number; gems: number; totalGems: number; bigStars: number; timeMs: number; deaths: number } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const inputRef = useRef({ left: false, right: false, jump: false, jumpQueued: false });
  const overlayRef = useRef<Overlay>("none");
  overlayRef.current = overlay;
  const sfxRef = useRef<Sfx | null>(null);
  if (!sfxRef.current) sfxRef.current = new Sfx();
  sfxRef.current.muted = muted;

  // Sin servidor: el progreso se guarda solo en localStorage de este navegador.

  const completedCount = Object.keys(progress).length;
  const totalStars = Object.values(progress).reduce((acc, r) => acc + r.stars, 0);
  const highestCompleted = Object.keys(progress).reduce((m, k) => Math.max(m, Number(k)), 0);
  const unlocked = Math.min(50, Math.max(1, highestCompleted + 1));
  const continueLevel = completedCount >= 50 ? 50 : unlocked;

  const initEngine = useCallback((lvl: number) => {
    const data = generateLevel(lvl);
    engineRef.current = {
      data,
      px: data.startX, py: data.startY, vx: 0, vy: 0,
      face: 1, onGround: false, groundPlatform: null,
      coyote: 0, jumpBuffer: 0, jumpsUsed: 0,
      wingsT: 0, shieldT: 0, magnetT: 0, speedT: 0,
      mode: "normal", zonesDone: [],
      hearts: 3, gems: 0, starsGot: 0, deaths: 0,
      time: 0, camX: 0, camY: 0, invuln: 0, shake: 0, runT: 0, squash: 0,
      respawnX: data.startX, respawnY: data.startY,
      particles: [], floats: [], gemCombo: 0, comboT: 0, won: false,
      skid: 0, dustT: 0, sparkleT: 0, zoneFlash: 0, fallVy: 0,
    };
    inputRef.current = { left: false, right: false, jump: false, jumpQueued: false };
    setHud({
      hearts: 3, gems: 0, totalGems: data.totalGems, stars: 0, timeSec: 0,
      mode: "normal", powers: { wings: 0, shield: 0, magnet: 0, speed: 0 },
    });
    setResult(null);
  }, []);

  const startLevel = useCallback((lvl: number) => {
    setLevel(lvl);
    initEngine(lvl);
    setOverlay("none");
    setScreen("game");
  }, [initEngine]);

  const finishLevel = useCallback((eng: Engine) => {
    const gemRatio = eng.data.totalGems > 0 ? eng.gems / eng.data.totalGems : 0;
    const stars = 1 + (gemRatio >= 0.55 ? 1 : 0) + (eng.starsGot >= 3 ? 1 : 0);
    const timeMs = Math.round(eng.time * 1000);
    setResult({
      stars, gems: eng.gems, totalGems: eng.data.totalGems,
      bigStars: eng.starsGot, timeMs, deaths: eng.deaths,
    });
    setProgress((prev) => {
      const merged = mergeProgress(prev, {
        [eng.data.level]: { stars, bestGems: eng.gems, bestTimeMs: timeMs },
      });
      try { localStorage.setItem(LS_KEY, JSON.stringify(merged)); } catch { /* sin almacenamiento */ }
      return merged;
    });
    setOverlay("complete");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ----- teclado ----- */
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(k)) e.preventDefault();
      if (k === "arrowleft" || k === "a") inputRef.current.left = true;
      if (k === "arrowright" || k === "d") inputRef.current.right = true;
      if (k === "arrowup" || k === "w" || k === " ") {
        if (!inputRef.current.jump) inputRef.current.jumpQueued = true;
        inputRef.current.jump = true;
      }
      if ((k === "p" || k === "escape") && screen === "game") {
        setOverlay((o) => (o === "none" ? "pause" : o === "pause" ? "none" : o));
      }
      if (k === "m") setMuted((m) => !m);
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "arrowleft" || k === "a") inputRef.current.left = false;
      if (k === "arrowright" || k === "d") inputRef.current.right = false;
      if (k === "arrowup" || k === "w" || k === " ") inputRef.current.jump = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [screen]);

  useEffect(() => {
    try { localStorage.setItem(LS_MUTE, muted ? "1" : "0"); } catch { /* sin almacenamiento */ }
  }, [muted]);

  /* ----- bucle del juego ----- */
  useEffect(() => {
    if (screen !== "game") return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (!engineRef.current || engineRef.current.data.level !== level) initEngine(level);

    let raf = 0;
    let last = performance.now();
    let viewW = 800;
    let viewH = 450;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      viewW = Math.max(280, rect.width);
      viewH = Math.max(240, rect.height);
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
      last = now;
      const eng = engineRef.current;
      if (!eng) return;
      const scale = Math.min(viewW / (11 * TILE), viewH / (11 * TILE));
      const worldViewW = viewW / scale;
      const worldViewH = viewH / scale;
      if (overlayRef.current === "none") {
        updateEngine(eng, dt, inputRef.current, sfxRef.current!, worldViewW, worldViewH, {
          onWin: () => finishLevel(eng),
          onGameOver: () => { sfxRef.current!.lose(); setOverlay("gameover"); },
        });
        const timeSec = Math.floor(eng.time);
        const powers = {
          wings: Math.ceil(eng.wingsT), shield: Math.ceil(eng.shieldT),
          magnet: Math.ceil(eng.magnetT), speed: Math.ceil(eng.speedT),
        };
        setHud((prev) => {
          if (
            prev.hearts === eng.hearts && prev.gems === eng.gems &&
            prev.stars === eng.starsGot && prev.timeSec === timeSec &&
            prev.mode === eng.mode && prev.totalGems === eng.data.totalGems &&
            prev.powers.wings === powers.wings && prev.powers.shield === powers.shield &&
            prev.powers.magnet === powers.magnet && prev.powers.speed === powers.speed
          ) return prev;
          return {
            hearts: eng.hearts, gems: eng.gems, totalGems: eng.data.totalGems,
            stars: eng.starsGot, timeSec, mode: eng.mode, powers,
          };
        });
      }
      drawScene(ctx, eng, viewW, viewH, scale);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [screen, level, initEngine, finishLevel]);

  const theme = themeOf(level);

  /* ================= pantallas ================= */

  if (screen === "game") {
    return (
      <div className="anim-screen fixed inset-0 overflow-hidden bg-[#1d2440]">
          <div
            ref={containerRef}
            className="absolute inset-0"
            onPointerDown={() => {
              if (hud.mode === "normal") return;
              if (!inputRef.current.jump) inputRef.current.jumpQueued = true;
              inputRef.current.jump = true;
            }}
            onPointerUp={() => { if (hud.mode !== "normal") inputRef.current.jump = false; }}
            onPointerCancel={() => { if (hud.mode !== "normal") inputRef.current.jump = false; }}
          >
            <canvas ref={canvasRef} aria-label={`Nivel ${level}: ${levelName(level)} con Kira`} role="img" />
          </div>

          {/* HUD superior */}
          <div className="pointer-events-none absolute inset-x-0 top-0 pt-safe">
          <div className="flex items-start justify-between gap-2 p-3">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1" aria-label={`Corazones: ${hud.hearts}`}>
                {Array.from({ length: Math.max(3, hud.hearts) }).map((_, i) => (
                  <span key={i} className={`text-xl leading-none drop-shadow ${i < hud.hearts ? "text-[#ff5d73]" : "text-white/35"}`}>♥</span>
                ))}
              </div>
              {(hud.powers.wings > 0 || hud.powers.shield > 0 || hud.powers.magnet > 0 || hud.powers.speed > 0) && (
                <div className="flex flex-wrap gap-1" aria-label="Poderes activos">
                  {hud.powers.wings > 0 && <span className="rounded-full bg-[#bfefff]/90 px-2 py-0.5 text-xs font-black text-[#1d2440]">Alas {hud.powers.wings}s</span>}
                  {hud.powers.shield > 0 && <span className="rounded-full bg-[#c7f9cc]/90 px-2 py-0.5 text-xs font-black text-[#1d2440]">Escudo {hud.powers.shield}s</span>}
                  {hud.powers.magnet > 0 && <span className="rounded-full bg-[#ffd6d6]/90 px-2 py-0.5 text-xs font-black text-[#1d2440]">Imán {hud.powers.magnet}s</span>}
                  {hud.powers.speed > 0 && <span className="rounded-full bg-[#ffe8a3]/90 px-2 py-0.5 text-xs font-black text-[#1d2440]">Turbo {hud.powers.speed}s</span>}
                </div>
              )}
              <div className="flex items-center gap-3 rounded-full bg-black/35 px-3 py-1 text-sm font-bold text-white backdrop-blur-sm">
                <span className="flex items-center gap-1" aria-label={`Huesitos ${hud.gems} de ${hud.totalGems}`}>
                  <BoneIcon className="h-4 w-4" />
                  {hud.gems}/{hud.totalGems}
                </span>
                <span aria-label={`Estrellas grandes ${hud.stars} de 3`} className="text-[#ffb627]">★ {hud.stars}/3</span>
                <span aria-label={`Tiempo ${fmtTime(hud.timeSec * 1000)}`}>{fmtTime(hud.timeSec * 1000)}</span>
              </div>
            </div>
            <div className="pointer-events-auto flex gap-2">
              <button
                type="button"
                aria-label={muted ? "Activar sonido" : "Silenciar sonido"}
                onClick={() => setMuted((m) => !m)}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-black/40 text-lg text-white backdrop-blur-sm active:bg-black/60"
              >
                {muted ? "🔇" : "🔊"}
              </button>
              <button
                type="button"
                aria-label="Pausar el juego"
                onClick={() => setOverlay("pause")}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-black/40 text-base font-black text-white backdrop-blur-sm active:bg-black/60"
              >
                ❚❚
              </button>
            </div>
          </div>
          <div className="flex justify-center px-3">
            <p className="max-w-full truncate rounded-full bg-black/35 px-3.5 py-1 text-center text-[13px] font-bold text-white backdrop-blur-sm sm:text-sm">
              Nivel {level} · {levelName(level)}
              <span className="hidden font-semibold text-white/75 md:inline"> · {theme.tagline}</span>
            </p>
          </div>
          </div>

          {hud.mode !== "normal" && (
            <div className="pointer-events-none absolute inset-x-0 top-36 flex justify-center px-4">
              <p key={hud.mode} className="anim-banner rounded-full bg-[#1d2440]/80 px-4 py-1.5 text-center text-sm font-black text-white shadow-lg backdrop-blur-sm">
                {hud.mode === "flappy"
                  ? "¡Zona de vuelo! Toca la pantalla o SALTAR para aletear entre los obstáculos"
                  : "¡Carrera automática! Solo salta: toca la pantalla o SALTAR sobre las espinas"}
              </p>
            </div>
          )}

          {/* Controles táctiles */}
          <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-4 pb-safe" style={{ touchAction: "none" }}>
            <div className={`flex gap-3 ${hud.mode !== "normal" ? "invisible" : ""}`} aria-hidden={hud.mode !== "normal"}>
              <HoldButton
                label="Moverse a la izquierda"
                className="h-[72px] w-[72px] text-3xl"
                onChange={(v) => { inputRef.current.left = v; }}
              >
                ◀
              </HoldButton>
              <HoldButton
                label="Moverse a la derecha"
                className="h-[72px] w-[72px] text-3xl"
                onChange={(v) => { inputRef.current.right = v; }}
              >
                ▶
              </HoldButton>
            </div>
            <HoldButton
              label={hud.mode === "flappy" ? "Aletear" : "Saltar"}
              className={`${hud.mode !== "normal" ? "h-[104px] w-[104px]" : "h-[88px] w-[88px]"} !bg-[#ff6b4a]/90 text-sm font-black tracking-wide`}
              onChange={(v) => {
                if (v && !inputRef.current.jump) inputRef.current.jumpQueued = true;
                inputRef.current.jump = v;
              }}
            >
              {hud.mode === "flappy" ? "ALETEAR" : "SALTAR"}
            </HoldButton>
          </div>

          {/* Capas */}
          {overlay === "pause" && (
            <OverlayCard title="Pausa" subtitle={`Nivel ${level} · ${levelName(level)}`}>
              <MenuButton primary onClick={() => setOverlay("none")}>Seguir jugando</MenuButton>
              <MenuButton onClick={() => { initEngine(level); setOverlay("none"); }}>Reiniciar nivel</MenuButton>
              <MenuButton onClick={() => { setOverlay("none"); setScreen("map"); }}>Mapa de niveles</MenuButton>
              <MenuButton onClick={() => { setOverlay("none"); setScreen("menu"); }}>Menú principal</MenuButton>
            </OverlayCard>
          )}
          {overlay === "gameover" && (
            <OverlayCard title="¡Ay! Kira se quedó sin corazones" subtitle="No pasa nada: el nivel sigue ahí, esperándote.">
              <MenuButton primary onClick={() => { initEngine(level); setOverlay("none"); }}>Intentarlo de nuevo</MenuButton>
              <MenuButton onClick={() => { setOverlay("none"); setScreen("map"); }}>Mapa de niveles</MenuButton>
              <MenuButton onClick={() => { setOverlay("none"); setScreen("menu"); }}>Menú principal</MenuButton>
            </OverlayCard>
          )}
          {overlay === "complete" && result && (
            <OverlayCard
              title={level >= 50 ? "¡A dormir, Kira!" : "¡Nivel completado!"}
              subtitle={level >= 50 ? "Completaste los 50 paseos y Kira duerme en su camita soñada. ¡Felicidades, Bernard!" : `${levelName(level)} · ${theme.tagline}`}
            >
              <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
                {Array.from({ length: 26 }, (_, i) => (
                  <span
                    key={i}
                    className="anim-confetti absolute top-0 block h-2.5 w-1.5 rounded-[2px]"
                    style={{
                      left: `${(i * 37 + 6) % 96}%`,
                      background: ["#ffb627", "#ff6b4a", "#37e0c8", "#ff8fab", "#7ec8f7"][i % 5],
                      animationDelay: `${(i % 9) * 0.14}s`,
                      animationDuration: `${1.5 + (i % 5) * 0.28}s`,
                    }}
                  />
                ))}
              </div>
              <img
                src={kiraPhoto}
                alt="Kira celebrando el nivel completado"
                className="anim-bounce-soft mx-auto -mt-1 h-20 w-20 rounded-full border-4 border-white object-cover shadow-lg"
              />
              <div className="flex justify-center gap-2 py-1" aria-label={`${result.stars} de 3 estrellas`}>
                {[1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className={`text-5xl leading-none ${i <= result.stars ? "text-[#ffb627]" : "text-black/15"}`}
                    style={i <= result.stars ? { animation: `starPop 0.5s ${0.15 * i}s both` } : undefined}
                  >
                    ★
                  </span>
                ))}
              </div>
              <dl className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-black/5 px-2 py-2">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-[#6b7280]">Huesitos</dt>
                  <dd className="text-lg font-black">{result.gems}/{result.totalGems}</dd>
                </div>
                <div className="rounded-2xl bg-black/5 px-2 py-2">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-[#6b7280]">Estrellas</dt>
                  <dd className="text-lg font-black">{result.bigStars}/3</dd>
                </div>
                <div className="rounded-2xl bg-black/5 px-2 py-2">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-[#6b7280]">Tiempo</dt>
                  <dd className="text-lg font-black">{fmtTime(result.timeMs)}</dd>
                </div>
              </dl>
              <p className="text-center text-xs text-[#6b7280]">
                Estrellas: llegar a la caseta · recoger el 55% de huesitos · encontrar las 3 estrellas grandes.
              </p>
              {level < 50 ? (
                <MenuButton primary onClick={() => startLevel(level + 1)}>
                  Siguiente nivel: {level + 1} · {levelName(level + 1)}
                </MenuButton>
              ) : (
                <MenuButton primary onClick={() => { setOverlay("none"); setScreen("map"); }}>Ver el mapa completo</MenuButton>
              )}
              <MenuButton onClick={() => { initEngine(level); setOverlay("none"); }}>Repetir para mejorar</MenuButton>
              <MenuButton onClick={() => { setOverlay("none"); setScreen("map"); }}>Mapa de niveles</MenuButton>
            </OverlayCard>
          )}
          <style>{`@keyframes starPop { 0% { transform: scale(0) rotate(-40deg); } 70% { transform: scale(1.35) rotate(8deg); } 100% { transform: scale(1) rotate(0); } }`}</style>
      </div>
    );
  }

  if (screen === "map") {
    return (
      <div className="anim-screen mx-auto h-dvh w-full max-w-4xl overflow-y-auto bg-[#fff6e9] px-4 pb-8 pt-safe text-[#1d2440]">
          <header className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <h1 className="text-2xl font-black">Mapa de los 50 paseos de Kira</h1>
              <p className="text-sm text-[#6b7280]">
                {completedCount}/50 niveles · <span className="font-bold text-[#d97706]">★ {totalStars}/150</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setScreen("menu")}
              className="min-h-11 rounded-full bg-[#1d2440] px-5 font-bold text-white active:opacity-80"
            >
              Menú
            </button>
          </header>

          <div className="mb-5 h-3 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-valuenow={completedCount} aria-valuemin={0} aria-valuemax={50} aria-label="Niveles completados">
            <div className="h-full rounded-full bg-gradient-to-r from-[#19b8a6] to-[#ff6b4a]" style={{ width: `${(completedCount / 50) * 100}%` }} />
          </div>

          {WORLDS.map((world, wi) => (
            <section key={world.name} className="mb-6">
              <div
                className="mb-3 flex items-baseline justify-between gap-2 rounded-2xl px-4 py-3 text-white"
                style={{ background: `linear-gradient(120deg, ${world.skyTop}, ${world.accent})` }}
              >
                <div>
                  <h2 className="text-lg font-black drop-shadow-sm">Capítulo {wi + 1} · {world.name}</h2>
                  <p className="text-xs opacity-90">{world.tagline}</p>
                </div>
                <span className="shrink-0 rounded-full bg-black/25 px-2.5 py-1 text-xs font-bold">
                  ★ {Array.from({ length: 10 }, (_, i) => progress[wi * 10 + i + 1]?.stars ?? 0).reduce((a, b) => a + b, 0)}/30
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2.5">
                {Array.from({ length: 10 }, (_, i) => {
                  const lvl = wi * 10 + i + 1;
                  const rec = progress[lvl];
                  const locked = lvl > unlocked;
                  const isNext = lvl === unlocked && !rec;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      disabled={locked}
                      aria-label={locked ? `Nivel ${lvl} bloqueado` : `Jugar nivel ${lvl}: ${levelName(lvl)}${rec ? `, ${rec.stars} estrellas` : ""}`}
                      onClick={() => startLevel(lvl)}
                      className={`flex min-h-[96px] flex-col items-center justify-center gap-0.5 rounded-2xl border-2 px-1 py-2 transition active:scale-95 ${
                        locked
                          ? "border-black/5 bg-black/5 text-black/30"
                          : rec
                            ? "border-[#19b8a6]/50 bg-white text-[#1d2440] shadow-sm"
                            : "border-[#ff6b4a] bg-[#ff6b4a] text-white shadow-md"
                      } ${isNext ? "ring-4 ring-[#ffb627]/60" : ""}`}
                    >
                      <span className="text-xl font-black leading-none">{locked ? "🔒" : lvl}</span>
                      <span className="line-clamp-3 min-h-[36px] break-words text-center text-[9.5px] font-bold leading-tight">{levelName(lvl)}</span>
                      <span className="text-[11px] leading-none" aria-hidden>
                        {[1, 2, 3].map((s) => (
                          <span key={s} className={rec && s <= rec.stars ? "text-[#ffb627]" : locked ? "text-black/15" : rec ? "text-black/15" : "text-white/50"}>★</span>
                        ))}
                      </span>
                      {rec?.bestTimeMs != null && (
                        <span className="text-[10px] font-semibold text-[#6b7280]">{fmtTime(rec.bestTimeMs)}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          ))}

          <div className="mt-2 text-center">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="min-h-11 rounded-full px-4 text-sm font-semibold text-[#b91c1c] underline underline-offset-4"
              >
                Borrar todo el progreso
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="text-sm font-semibold">¿Seguro? Se pierden estrellas y niveles desbloqueados.</span>
                <button
                  type="button"
                  onClick={() => {
                    setProgress({});
                    try { localStorage.removeItem(LS_KEY); } catch { /* sin almacenamiento */ }
                    setConfirmReset(false);
                  }}
                  className="min-h-11 rounded-full bg-[#b91c1c] px-4 font-bold text-white"
                >
                  Sí, borrar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-11 rounded-full bg-black/10 px-4 font-bold"
                >
                  Cancelar
                </button>
              </div>
            )}
          </div>
      </div>
    );
  }

  /* ----- menú principal ----- */
  return (
    <div className="anim-screen relative mx-auto h-dvh w-full max-w-4xl overflow-y-auto bg-[#fff6e9] text-[#1d2440]">
        <div
          className="relative overflow-hidden px-5 pb-10 pt-safe"
          style={{ background: "linear-gradient(180deg,#35507a 0%,#7ec8f7 42%,#ffe3c2 78%,#fff6e9 100%)" }}
        >
          {/* patio decorativo: cerca, caseta y pelota */}
          <svg className="pointer-events-none absolute inset-x-0 bottom-0 w-full" viewBox="0 0 800 220" preserveAspectRatio="none" aria-hidden>
            <path d="M0 168 Q 200 138 420 162 T 800 164 V220 H0 Z" fill="#2f9e63" opacity="0.85" />
            <g fill="#fff6e9" opacity="0.9">
              {Array.from({ length: 16 }, (_, i) => (
                <path key={i} d={`M${i * 52 + 6} 168 v-44 l10 -12 l10 12 v44 Z`} />
              ))}
              <rect x="0" y="140" width="800" height="7" />
            </g>
            <g>
              <path d="M628 168 v-52 h84 v52 Z" fill="#c98a4b" />
              <path d="M614 120 L670 82 L726 120 Z" fill="#ff6b4a" />
              <path d="M650 168 v-34 a20 20 0 0 1 40 0 v34 Z" fill="#5c3a2b" />
            </g>
            <circle cx="120" cy="176" r="17" fill="#ff6b4a" />
            <path d="M104 166 Q120 176 136 166 M104 188 Q120 178 136 188" stroke="#fff6e9" strokeWidth="4" fill="none" />
            <g fill="#1d2440" opacity="0.18">
              <ellipse cx="300" cy="196" rx="10" ry="7" /><circle cx="288" cy="186" r="4" /><circle cx="298" cy="182" r="4" /><circle cx="308" cy="186" r="4" />
              <ellipse cx="380" cy="206" rx="10" ry="7" /><circle cx="368" cy="196" r="4" /><circle cx="378" cy="192" r="4" /><circle cx="388" cy="196" r="4" />
            </g>
          </svg>
          <BoneIcon className="anim-floaty pointer-events-none absolute right-4 top-16 h-8 w-8 rotate-12 drop-shadow-lg" />
          <BoneIcon className="anim-floaty-late pointer-events-none absolute left-4 top-28 h-6 w-6 -rotate-12 drop-shadow-lg" />

          <div className="relative mx-auto max-w-xl pt-10 text-center">
            <img
              src={kiraPhoto}
              alt="Kira, la cachorra negra, marrón y blanca protagonista del juego"
              className="anim-floaty mx-auto h-36 w-36 rounded-full border-4 border-white object-cover shadow-2xl sm:h-44 sm:w-44"
            />
            <p className="mt-4 text-sm font-black uppercase tracking-[0.25em] text-white drop-shadow">Una cachorra valiente y</p>
            <h1 className="mt-1 text-5xl font-black leading-[1.02] text-white drop-shadow-md sm:text-6xl">
              Kira y sus<br />50 paseos
            </h1>
            <p className="mx-auto mt-3 max-w-md text-base font-semibold text-[#1d2440]/80">
              50 niveles largos, cada uno con su propio tema canino único: el patio,
              la cocina, el parque, la playa de Ceará, el veterinario, su cumpleaños,
              Halloween y muchos más. Corre con Kira, recoge huesitos, vuela entre
              los obstáculos de cada lugar, supera carreras automáticas y llega a su
              caseta con la camita al final de cada paseo.
            </p>

            <div className="mx-auto mt-6 flex max-w-sm flex-col gap-3">
              <button
                type="button"
                onClick={() => startLevel(continueLevel)}
                className="min-h-[60px] rounded-full bg-[#ff6b4a] px-6 text-xl font-black text-white shadow-xl transition active:scale-95"
              >
                {completedCount === 0
                  ? "▶ Empezar la aventura"
                  : completedCount >= 50
                    ? "▶ Jugar el nivel 50 otra vez"
                    : `▶ Seguir en el nivel ${continueLevel}`}
              </button>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setScreen("map")}
                  className="min-h-[52px] flex-1 rounded-full bg-[#1d2440] px-4 font-black text-white shadow-lg transition active:scale-95"
                >
                  Mapa de niveles
                </button>
                <button
                  type="button"
                  onClick={() => setOverlay("help")}
                  className="min-h-[52px] flex-1 rounded-full bg-white/90 px-4 font-black text-[#1d2440] shadow-lg transition active:scale-95"
                >
                  Cómo jugar
                </button>
              </div>
            </div>

            <div className="mx-auto mt-6 flex max-w-md flex-wrap items-center justify-center gap-2 text-sm font-bold">
              <span className="rounded-full bg-white/85 px-3 py-1.5 shadow">Niveles: {completedCount}/50</span>
              <span className="rounded-full bg-white/85 px-3 py-1.5 shadow text-[#d97706]">★ {totalStars}/150 estrellas</span>
              <button
                type="button"
                aria-label={muted ? "Activar sonido" : "Silenciar sonido"}
                onClick={() => setMuted((m) => !m)}
                className="min-h-9 rounded-full bg-white/85 px-3 py-1.5 shadow"
              >
                {muted ? "🔇 Sin sonido" : "🔊 Con sonido"}
              </button>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-xl px-5 py-6">
          <h2 className="mb-3 text-lg font-black">Los 5 capítulos · 50 temas únicos</h2>
          <ul className="flex flex-col gap-2.5">
            {WORLDS.map((world, wi) => {
              const done = Array.from({ length: 10 }, (_, i) => progress[wi * 10 + i + 1]).filter(Boolean).length;
              return (
                <li key={world.name}>
                  <button
                    type="button"
                    disabled={wi * 10 + 1 > unlocked}
                    onClick={() => startLevel(Math.min(unlocked, wi * 10 + 10))}
                    aria-label={`Capítulo ${wi + 1}: ${world.name}, niveles ${wi * 10 + 1} al ${wi * 10 + 10}${wi * 10 + 1 > unlocked ? ", bloqueado" : ""}`}
                    className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-sm transition enabled:active:scale-[0.98] disabled:opacity-55"
                  >
                    <span
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg font-black text-white"
                      style={{ background: `linear-gradient(135deg, ${world.skyTop}, ${world.accent})` }}
                    >
                      {wi + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-black">{world.name}</span>
                      <span className="block text-sm leading-snug text-[#6b7280]">{world.tagline}</span>
                    </span>
                    <span className="shrink-0 text-sm font-bold text-[#6b7280]">
                      {wi * 10 + 1 > unlocked ? "🔒" : `${done}/10`}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-5 text-center text-sm text-[#6b7280]">
            En el teléfono usa los botones grandes en pantalla. Con teclado: flechas o A/D para
            moverte, espacio o ↑ para saltar, P para pausar.
          </p>
        </div>

        {overlay === "help" && (
          <OverlayCard title="Cómo jugar" subtitle="Todo lo que Kira sabe hacer">
            <ul className="flex flex-col gap-2.5 text-left text-[15px] leading-snug">
              <li><strong>Correr:</strong> botones ◀ ▶ en pantalla, o flechas / A y D.</li>
              <li><strong>Saltar:</strong> botón SALTAR o espacio / ↑. Mantén pulsado para saltar más alto.</li>
              <li><strong>Aplastar traviesos:</strong> cae encima de los gatos, abejas, palomas y ranas. Cuidado con el erizo (no se puede aplastar) y con el cartero en bicicleta, que acelera cuando te acercas.</li>
              <li><strong>Huesitos y estrellas:</strong> recoge huesitos y busca las 3 estrellas grandes de cada nivel para ganar las 3 estrellas de la valoración.</li>
              <li><strong>Cajas de juguetes:</strong> golpéalas desde abajo; esconden huesitos, corazones y poderes.</li>
              <li><strong>Poderes (con segundos visibles arriba):</strong> alas = doble salto y planeo manteniendo SALTAR; escudo = aguanta un golpe; imán = los huesitos vuelan hacia Kira; turbo = corre mucho más rápido.</li>
              <li><strong>Zona de vuelo:</strong> al entrar, Kira vuela sola hacia adelante. Toca la pantalla o ALETEAR para subir y pasa por los huecos entre cercas, aros, sombrillas, postes o estanterías, como en Flappy Bird.</li>
              <li><strong>Carrera automática:</strong> Kira corre sola sin parar; tú solo saltas las espinas y los obstáculos al ritmo, como en Geometry Dash. Superar cada zona especial da +5 huesitos.</li>
              <li><strong>Obstáculos:</strong> aspiradoras que patrullan, chorros de agua de la manguera que se encienden y apagan, pelotas colgantes que se balancean y tablas que se desmoronan si te quedas encima.</li>
              <li><strong>Pelotas saltarinas y bebederos:</strong> las pelotas, flotadores y cojines te lanzan muy alto; los bebederos con banderita de hueso son puntos de control.</li>
              <li><strong>Meta:</strong> llega a la caseta con la camita y la banderita de hueso al final de cada nivel largo. Son 50 paseos, cada uno con su propio tema canino único, cada vez más difíciles.</li>
            </ul>
            <MenuButton primary onClick={() => setOverlay("none")}>¡A jugar!</MenuButton>
          </OverlayCard>
        )}
    </div>
  );
}

/* ---------- piezas de UI ---------- */

function BoneIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="#fff3d6" stroke="#d9a05b" strokeWidth="1.4">
      <path d="M7.2 10.1a2.9 2.9 0 1 1 2.9-4.2c.5.5 1.2.5 1.7 0a2.9 2.9 0 1 1 4.1 4.1c-.5.5-.5 1.2 0 1.8a2.9 2.9 0 1 1-4.1 4.1c-.5-.5-1.2-.5-1.8 0a2.9 2.9 0 1 1-4.1-4.1c.5-.5.5-1.2 0-1.7z" transform="rotate(45 12 12)" />
    </svg>
  );
}

function HoldButton({
  children, label, className = "", onChange,
}: {
  children: React.ReactNode;
  label: string;
  className?: string;
  onChange: (pressed: boolean) => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`flex select-none items-center justify-center rounded-full bg-black/35 text-white shadow-lg backdrop-blur-sm active:bg-black/55 ${className}`}
      style={{ touchAction: "none", WebkitUserSelect: "none" }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        onChange(true);
      }}
      onPointerUp={(e) => { e.preventDefault(); onChange(false); }}
      onPointerCancel={() => onChange(false)}
      onLostPointerCapture={() => onChange(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}

function OverlayCard({
  title, subtitle, children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#1d2440]/60 p-4 backdrop-blur-[2px]">
      <div className="anim-pop relative max-h-full w-full max-w-sm overflow-y-auto rounded-3xl bg-[#fff6e9] p-5 text-[#1d2440] shadow-2xl">
        <h2 className="text-center text-2xl font-black leading-tight">{title}</h2>
        {subtitle && <p className="mt-1 text-center text-sm font-semibold text-[#6b7280]">{subtitle}</p>}
        <div className="mt-4 flex flex-col gap-2.5">{children}</div>
      </div>
    </div>
  );
}

function MenuButton({
  children, onClick, primary = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[52px] w-full rounded-full px-5 text-base font-black transition active:scale-95 ${
        primary ? "bg-[#ff6b4a] text-white shadow-lg" : "bg-black/8 text-[#1d2440] hover:bg-black/12"
      }`}
    >
      {children}
    </button>
  );
}

/* ---------- motor del juego ---------- */

interface InputState { left: boolean; right: boolean; jump: boolean; jumpQueued: boolean }

function overlap(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

const MAX_PARTICLES = 280; // techo para cuidar el rendimiento en el A55

function pushParticle(eng: Engine, p: Particle) {
  if (eng.particles.length >= MAX_PARTICLES) eng.particles.splice(0, eng.particles.length - MAX_PARTICLES + 1);
  eng.particles.push(p);
}

function burst(eng: Engine, x: number, y: number, color: string, n: number, speed = 160) {
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * Math.PI * 2;
    const sp = speed * (0.35 + Math.random() * 0.85);
    const roll = Math.random();
    pushParticle(eng, {
      x, y,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp - 60,
      life: 0, maxLife: 0.45 + Math.random() * 0.45,
      size: 2 + Math.random() * 3.5,
      color, gravity: 520,
      kind: roll < 0.3 ? "star" : roll < 0.62 ? "spark" : "dot",
      rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 14,
    });
  }
}

/** Anillo expansivo (recoger poder, aterrizar, entrar en una zona). */
function ringBurst(eng: Engine, x: number, y: number, color: string, size = 12) {
  pushParticle(eng, {
    x, y, vx: 0, vy: 0, life: 0, maxLife: 0.42, size, color, gravity: 0,
    kind: "ring", rot: 0, vr: 0,
  });
}

/** Nubecita de polvo suave (correr, derrapar, aterrizar). */
function dustPuff(eng: Engine, x: number, y: number, vx: number, color = "rgba(255,248,235,0.75)") {
  pushParticle(eng, {
    x, y, vx, vy: -14 - Math.random() * 26,
    life: 0, maxLife: 0.5 + Math.random() * 0.35,
    size: 4.5 + Math.random() * 5, color, gravity: -60,
    kind: "dust", rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 2,
  });
}

/** Confeti de celebración con rotación y balanceo. */
function confettiBurst(eng: Engine, x: number, y: number, n: number) {
  const colors = ["#ffb627", "#ff6b4a", "#37e0c8", "#ff8fab", "#7ec8f7", "#c6e265"];
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
    const sp = 190 + Math.random() * 260;
    pushParticle(eng, {
      x, y,
      vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
      life: 0, maxLife: 1.1 + Math.random() * 0.9,
      size: 3.4 + Math.random() * 3.4,
      color: colors[i % colors.length] ?? "#ffb627", gravity: 430,
      kind: Math.random() < 0.22 ? "heart" : "confetti",
      rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 18,
    });
  }
}

function updateEngine(
  eng: Engine,
  dt: number,
  input: InputState,
  sfx: Sfx,
  viewW: number,
  viewH: number,
  events: { onWin: () => void; onGameOver: () => void },
) {
  const data = eng.data;
  eng.time += dt;
  eng.invuln = Math.max(0, eng.invuln - dt);
  eng.shake = Math.max(0, eng.shake - dt * 26);
  eng.squash *= Math.pow(0.0001, dt); // vuelve a 0 rápido
  if (Math.abs(eng.squash) < 0.01) eng.squash = 0;
  eng.comboT -= dt;
  if (eng.comboT <= 0) eng.gemCombo = 0;
  eng.zoneFlash = Math.max(0, eng.zoneFlash - dt * 1.5);
  eng.wingsT = Math.max(0, eng.wingsT - dt);
  eng.shieldT = Math.max(0, eng.shieldT - dt);
  eng.magnetT = Math.max(0, eng.magnetT - dt);
  eng.speedT = Math.max(0, eng.speedT - dt);

  /* zona especial en la que está Kira (vuelo / carrera automática) */
  const pcxNow = eng.px + PW / 2;
  const zoneIdx = data.zones.findIndex((z) => pcxNow >= z.x1 && pcxNow < z.x2);
  const newMode: Mode = zoneIdx >= 0 ? (data.zones[zoneIdx]?.kind ?? "normal") : "normal";
  if (newMode !== eng.mode) {
    eng.zoneFlash = 1;
    ringBurst(eng, pcxNow, eng.py + PH / 2, newMode === "flappy" ? "#bfefff" : newMode === "dash" ? "#ffe8a3" : "#ffffff", 16);
    if (newMode !== "normal") {
      const zone = data.zones[zoneIdx]!;
      eng.respawnX = zone.entryX - PW / 2;
      eng.respawnY = zone.entryY - PH;
      if (newMode === "flappy") {
        eng.vy = Math.min(eng.vy, -320);
        eng.floats.push({ x: pcxNow + 60, y: eng.py - 34, text: "¡A volar! Toca para aletear", life: 0, color: "#bfefff" });
      } else {
        eng.floats.push({ x: pcxNow + 60, y: eng.py - 34, text: "¡Carrera! Solo salta", life: 0, color: "#ffe8a3" });
      }
      sfx.checkpoint();
    } else if (eng.mode !== "normal") {
      // Salió por el final de la zona: recompensa una sola vez por zona.
      const doneIdx = data.zones.findIndex((z) => pcxNow >= z.x2 && pcxNow < z.x2 + TILE * 3);
      if (doneIdx >= 0 && !eng.zonesDone.includes(doneIdx)) {
        eng.zonesDone.push(doneIdx);
        eng.gems += 5;
        eng.floats.push({ x: pcxNow, y: eng.py - 30, text: "¡Zona superada! +5 huesitos", life: 0, color: "#fff3d6" });
        sfx.power();
        burst(eng, pcxNow, eng.py, "#fff3d6", 16, 180);
      }
    }
    eng.mode = newMode;
  }

  /* plataformas móviles y desmoronables */
  for (const p of data.platforms) {
    const oldX = p.x;
    const oldY = p.y;
    if (p.kind === "moving") {
      const t = (Math.sin(eng.time * p.speed * Math.PI + p.phase) + 1) / 2;
      if (p.axis === "x") p.x = p.baseX + t * p.range;
      else p.y = p.baseY + t * p.range;
    } else if (p.kind === "crumble") {
      if ((p.fallenT ?? 0) > 0) {
        p.fallenT = (p.fallenT ?? 0) - dt;
        if ((p.fallenT ?? 0) > 2.2) p.y += 460 * dt; // cae
        if ((p.fallenT ?? 0) <= 0) {
          p.y = p.baseY;
          p.crumbleT = 0;
          burst(eng, p.x + p.w / 2, p.y, "rgba(255,255,255,0.7)", 6, 80);
        }
      } else if (eng.groundPlatform === p) {
        p.crumbleT = (p.crumbleT ?? 0) + dt;
        if ((p.crumbleT ?? 0) > 0.55) {
          p.fallenT = 3;
          if (eng.groundPlatform === p) eng.groundPlatform = null;
          burst(eng, p.x + p.w / 2, p.y + 8, "#c9a876", 8, 90);
        }
      } else {
        p.crumbleT = Math.max(0, (p.crumbleT ?? 0) - dt * 2);
      }
    }
    p.dx = p.x - oldX;
    p.dy = p.y - oldY;
  }
  if (eng.groundPlatform) {
    eng.px += eng.groundPlatform.dx;
    eng.py += eng.groundPlatform.dy;
  }

  /* entrada y movimiento horizontal según el modo */
  const runSpeed = RUN_SPEED * (eng.speedT > 0 ? 1.45 : 1);
  if (eng.mode === "flappy") {
    eng.vx = Math.min(315, 228 + data.level * 1.7);
    eng.face = 1;
  } else if (eng.mode === "dash") {
    eng.vx = Math.min(420, 322 + data.level * 1.9);
    eng.face = 1;
  } else {
    const accel = eng.onGround ? 2800 : 1900;
    if (input.left && !input.right) {
      eng.vx = Math.max(-runSpeed, eng.vx - accel * dt);
      eng.face = -1;
    } else if (input.right && !input.left) {
      eng.vx = Math.min(runSpeed, eng.vx + accel * dt);
      eng.face = 1;
    } else if (eng.onGround) {
      const friction = 2400 * dt;
      eng.vx = Math.abs(eng.vx) <= friction ? 0 : eng.vx - Math.sign(eng.vx) * friction;
    }
  }
  if (eng.onGround && Math.abs(eng.vx) > 30) eng.runT += dt * Math.abs(eng.vx) / 26;
  // derrape: cambiar de dirección a toda velocidad levanta polvo
  const skidding =
    eng.mode === "normal" && eng.onGround && Math.abs(eng.vx) > 150 &&
    ((input.left && eng.vx > 0) || (input.right && eng.vx < 0));
  eng.skid += ((skidding ? 1 : 0) - eng.skid) * Math.min(1, dt * 14);
  eng.dustT -= dt;
  if (eng.onGround && eng.dustT <= 0 && (skidding || Math.abs(eng.vx) > 235)) {
    eng.dustT = skidding ? 0.045 : 0.11;
    dustPuff(
      eng,
      eng.px + PW / 2 + Math.sign(eng.vx) * (skidding ? 12 : -12),
      eng.py + PH - 2,
      Math.sign(eng.vx) * (skidding ? 120 : -55),
    );
  }
  if (eng.speedT > 0 && Math.abs(eng.vx) > 200 && Math.random() < 0.75) {
    pushParticle(eng, {
      x: eng.px + PW / 2 - eng.face * 14, y: eng.py + PH - 6 - Math.random() * 18,
      vx: -eng.face * (150 + Math.random() * 90), vy: (Math.random() - 0.5) * 30,
      life: 0, maxLife: 0.34,
      size: 3 + Math.random() * 2, color: Math.random() < 0.5 ? "#ffe8a3" : "#ffb627",
      gravity: 0, kind: "spark", rot: 0, vr: 0,
    });
  }
  // destellos orbitando con escudo o imán activos
  eng.sparkleT -= dt;
  if (eng.sparkleT <= 0 && (eng.shieldT > 0 || eng.magnetT > 0)) {
    eng.sparkleT = 0.14;
    const ang = eng.time * 5.2;
    const rad = eng.shieldT > 0 ? 30 : 40;
    pushParticle(eng, {
      x: eng.px + PW / 2 + Math.cos(ang) * rad,
      y: eng.py + PH / 2 - 4 + Math.sin(ang) * rad * 0.82,
      vx: 0, vy: -18, life: 0, maxLife: 0.45,
      size: 3.4, color: eng.shieldT > 0 ? "#86efac" : "#fca5a5",
      gravity: 0, kind: "star", rot: ang, vr: 6,
    });
  }

  /* salto (con coyote, buffer y doble salto con alas) */
  eng.coyote = eng.onGround ? 0.1 : Math.max(0, eng.coyote - dt);
  if (input.jumpQueued) {
    eng.jumpBuffer = 0.13;
    input.jumpQueued = false;
  } else {
    eng.jumpBuffer = Math.max(0, eng.jumpBuffer - dt);
  }
  if (eng.onGround) eng.jumpsUsed = 0;
  if (eng.mode === "flappy") {
    // Aleteo: cada toque impulsa hacia arriba, como en Flappy Bird.
    if (eng.jumpBuffer > 0) {
      eng.vy = -452;
      eng.jumpBuffer = 0;
      eng.squash = -0.18;
      sfx.doubleJump();
      burst(eng, eng.px + PW / 2, eng.py + PH, "#bfefff", 5, 80);
      for (let i = 0; i < 3; i++) {
        pushParticle(eng, {
          x: eng.px + PW / 2 - 10 + Math.random() * 8, y: eng.py + 12 + Math.random() * 10,
          vx: -70 - Math.random() * 50, vy: 30 + Math.random() * 40,
          life: 0, maxLife: 0.8, size: 3.6, color: "#ffffff", gravity: 90,
          kind: "feather", rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 7,
        });
      }
    }
    eng.vy = Math.min(640, eng.vy + GRAVITY * 0.68 * dt);
    if (eng.py < TILE * 0.7) {
      eng.py = TILE * 0.7;
      eng.vy = Math.max(eng.vy, 0);
    }
  } else {
    // En carrera automática, mantener pulsado salta en cuanto toca el suelo.
    if (eng.mode === "dash" && input.jump && eng.onGround) eng.jumpBuffer = Math.max(eng.jumpBuffer, 0.05);
    if (eng.jumpBuffer > 0) {
      if (eng.onGround || eng.coyote > 0) {
        eng.vy = -JUMP_VEL;
        eng.onGround = false;
        eng.coyote = 0;
        eng.jumpBuffer = 0;
        eng.jumpsUsed = 1;
        eng.squash = -0.22;
        sfx.jump();
        burst(eng, eng.px + PW / 2, eng.py + PH, "rgba(255,255,255,0.8)", 5, 70);
      } else if (eng.wingsT > 0 && eng.jumpsUsed < 2) {
        eng.vy = -JUMP_VEL * 0.88;
        eng.jumpBuffer = 0;
        eng.jumpsUsed = 2;
        sfx.doubleJump();
        burst(eng, eng.px + PW / 2, eng.py + PH, "#bfefff", 10, 110);
      }
    }
    // salto variable: soltar pronto = salto corto
    if (!input.jump && eng.vy < -300) eng.vy += GRAVITY * 1.7 * dt;
    eng.vy = Math.min(1050, eng.vy + GRAVITY * dt);
    // planeo con alas: mantener SALTAR cayendo frena la caída
    if (eng.wingsT > 0 && input.jump && !eng.onGround && eng.vy > 155) {
      eng.vy = 155;
      if (Math.random() < 0.3) {
        pushParticle(eng, {
          x: eng.px + PW / 2 - eng.face * 12, y: eng.py + 8,
          vx: -eng.face * 40, vy: 26, life: 0, maxLife: 0.5,
          size: 3.4, color: "#ffffff", gravity: 90, kind: "feather", rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 7,
        });
      }
    }
  }

  const nearSolids = data.solids.filter(
    (s) => s.x + s.w > eng.px - 140 && s.x < eng.px + PW + 140 && s.y + s.h > eng.py - 180 && s.y < eng.py + PH + 180,
  );

  /* mover en X y resolver */
  eng.px += eng.vx * dt;
  eng.px = Math.max(0, Math.min(data.widthPx - PW, eng.px));
  for (const s of nearSolids) {
    if (!overlap(eng.px, eng.py, PW, PH, s.x, s.y, s.w, s.h)) continue;
    if (eng.vx > 0) eng.px = s.x - PW;
    else if (eng.vx < 0) eng.px = s.x + s.w;
    eng.vx = 0;
  }

  /* mover en Y y resolver */
  const prevBottom = eng.py + PH;
  const wasGround = eng.onGround;
  eng.fallVy = eng.vy;
  eng.py += eng.vy * dt;
  eng.onGround = false;
  eng.groundPlatform = null;
  for (const s of nearSolids) {
    if (!overlap(eng.px, eng.py, PW, PH, s.x, s.y, s.w, s.h)) continue;
    if (eng.vy > 0 && prevBottom <= s.y + 14) {
      eng.py = s.y - PH;
      eng.vy = 0;
      eng.onGround = true;
    } else if (eng.vy < 0 && eng.py + 16 >= s.y + s.h - 6) {
      eng.py = s.y + s.h;
      eng.vy = 10;
      if (s.kind === "block" && !s.used) bumpBlock(eng, s, sfx);
    } else if (eng.vy >= 0) {
      eng.py = s.y - PH;
      eng.vy = 0;
      eng.onGround = true;
    }
  }
  /* plataformas de un solo sentido */
  if (eng.vy >= 0) {
    for (const p of data.platforms) {
      if (p.x > eng.px + PW + 60 || p.x + p.w < eng.px - 60) continue;
      if (
        eng.px + PW > p.x + 3 && eng.px < p.x + p.w - 3 &&
        prevBottom <= p.y + 12 && eng.py + PH >= p.y
      ) {
        eng.py = p.y - PH;
        eng.vy = 0;
        eng.onGround = true;
        eng.groundPlatform = p;
      }
    }
  }
  if (eng.onGround && !wasGround) {
    const hard = Math.min(1, Math.max(0, (eng.fallVy - 380) / 620));
    eng.squash = 0.2 + hard * 0.22;
    const n = 3 + Math.round(hard * 7);
    for (let i = 0; i < n; i++) {
      dustPuff(eng, eng.px + PW / 2 + (Math.random() - 0.5) * 26, eng.py + PH - 1, (Math.random() - 0.5) * (90 + hard * 170));
    }
    if (hard > 0.35) ringBurst(eng, eng.px + PW / 2, eng.py + PH - 2, "rgba(255,248,235,0.8)", 9 + hard * 8);
  }

  /* pelotas y trampolines */
  for (const spring of data.springs) {
    spring.anim = Math.max(0, spring.anim - dt * 3.2);
    if (
      eng.vy >= -60 &&
      overlap(eng.px, eng.py, PW, PH, spring.x + 2, spring.y - 16, 28, 16)
    ) {
      eng.vy = -1180;
      eng.onGround = false;
      eng.jumpsUsed = 1;
      spring.anim = 1;
      eng.squash = -0.3;
      sfx.spring();
      burst(eng, spring.x + 16, spring.y - 10, "#ff8fab", 8, 120);
    }
  }

  /* espinas */
  for (const spike of data.spikes) {
    if (overlap(eng.px + 4, eng.py + 8, PW - 8, PH - 8, spike.x + 3, spike.y - 13, spike.w - 6, 13)) {
      hurt(eng, sfx, events, true, spike.x + spike.w / 2);
      break;
    }
  }

  /* obstáculos de la zona de vuelo */
  if (eng.mode === "flappy") {
    for (const pipe of data.pipes) {
      if (pipe.x > eng.px + PW + 40 || pipe.x + pipe.w < eng.px - 40) continue;
      const gapTop = pipe.gapY - pipe.gapH / 2;
      const gapBottom = pipe.gapY + pipe.gapH / 2;
      if (
        overlap(eng.px + 3, eng.py + 3, PW - 6, PH - 6, pipe.x, -200, pipe.w, gapTop + 200) ||
        overlap(eng.px + 3, eng.py + 3, PW - 6, PH - 6, pipe.x, gapBottom, pipe.w, WORLD_H * TILE + 300)
      ) {
        hurt(eng, sfx, events, false, pipe.x + pipe.w / 2);
        break;
      }
    }
  }

  /* aspiradoras, chorros de agua y pelotas colgantes */
  for (const hz of data.hazards) {
    updateHazard(hz, eng.time);
    if (Math.abs(hz.x - eng.px) > viewW) continue;
    if (hz.kind === "fire") {
      const jetH = fireHeight(hz, eng.time);
      if (jetH > 34 && overlap(eng.px + 4, eng.py + 4, PW - 8, PH - 4, hz.x - 10, hz.y - jetH, 20, jetH)) {
        hurt(eng, sfx, events, true, hz.x);
        break;
      }
    } else {
      const dx = eng.px + PW / 2 - hz.x;
      const dy = eng.py + PH / 2 - hz.y;
      if (dx * dx + dy * dy < (hz.r + 12) * (hz.r + 12)) {
        hurt(eng, sfx, events, false, hz.x);
        break;
      }
    }
  }

  /* enemigos */
  for (const e of data.enemies) {
    if (!e.alive) continue;
    e.t += dt;
    e.squash = Math.max(0, e.squash - dt * 5);
    if (Math.abs(e.x - eng.px) > viewW) continue;
    updateEnemy(e, eng, dt);
    if (!overlap(eng.px + 2, eng.py + 2, PW - 4, PH - 2, e.x + 2, e.y + 2, e.w - 4, e.h - 2)) continue;
    const stomping = eng.vy > 90 && eng.py + PH - e.y < 20;
    if (stomping && e.type !== "spiky") {
      e.alive = false;
      eng.vy = input.jump ? -780 : -560;
      eng.jumpsUsed = 1;
      eng.gems += 1;
      sfx.stomp();
      burst(eng, e.x + e.w / 2, e.y + e.h / 2, "#ffd166", 12, 170);
      eng.floats.push({ x: e.x + e.w / 2, y: e.y - 8, text: "+1 huesito", life: 0, color: "#fff3d6" });
    } else {
      hurt(eng, sfx, events, false, e.x + e.w / 2);
    }
  }

  /* coleccionables */
  const pcx = eng.px + PW / 2;
  const pcy = eng.py + PH / 2;
  for (const p of data.pickups) {
    if (p.taken) continue;
    // Imán: los huesitos cercanos vuelan hacia Kira.
    if (eng.magnetT > 0 && p.kind === "gem") {
      const dx = pcx - p.x;
      const dy = pcy - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4 && dist < 190) {
        const pull = Math.min(dist, 460 * dt);
        p.x += (dx / dist) * pull;
        p.y += (dy / dist) * pull;
      }
    }
    if (Math.abs(p.x - pcx) > 70 || Math.abs(p.y - pcy) > 80) continue;
    const r = p.kind === "star" ? 30 : 26;
    if (Math.abs(p.x - pcx) > r || Math.abs(p.y - pcy) > r + 8) continue;
    p.taken = true;
    collectPickup(eng, p, sfx);
  }

  /* puntos de control: bebederos */
  for (const cp of data.checkpoints) {
    if (cp.active) continue;
    if (Math.abs(pcx - cp.x) < 30 && Math.abs(eng.py + PH - cp.y) < 90) {
      cp.active = true;
      eng.respawnX = cp.x - PW / 2;
      eng.respawnY = cp.y - PH;
      sfx.checkpoint();
      eng.floats.push({ x: cp.x, y: cp.y - 74, text: "¡Bebedero! Punto de control", life: 0, color: "#ffffff" });
      burst(eng, cp.x, cp.y - 52, "#37e0c8", 14, 150);
    }
  }

  /* caída al vacío */
  if (eng.py > WORLD_H * TILE + 90) {
    eng.deaths += 1;
    if (eng.shieldT > 0) eng.shieldT = 0;
    else eng.hearts -= 1;
    sfx.hurt();
    if (eng.hearts <= 0) {
      events.onGameOver();
      eng.hearts = 0;
      respawn(eng);
      return;
    }
    eng.floats.push({ x: eng.respawnX + PW / 2, y: eng.respawnY - 30, text: "¡Cuidado!", life: 0, color: "#ffffff" });
    respawn(eng);
  }

  /* meta: la caseta */
  if (!eng.won && pcx > data.goalX - 6 && eng.py + PH > data.goalY - 150) {
    eng.won = true;
    sfx.win();
    confettiBurst(eng, data.goalX + 22, data.goalY - 66, 90);
    confettiBurst(eng, eng.px + PW / 2, eng.py - 8, 40);
    for (let i = 0; i < 5; i++) {
      burst(eng, data.goalX + 20, data.goalY - 70 - i * 22, ["#ffb627", "#ff6b4a", "#37e0c8", "#ff8fab", "#bfefff"][i] ?? "#fff", 16, 240);
    }
    ringBurst(eng, data.goalX + 22, data.goalY - 56, "#ffd166", 22);
    events.onWin();
    return;
  }

  /* partículas y textos */
  for (const p of eng.particles) {
    p.life += dt;
    p.rot += p.vr * dt;
    if (p.kind === "confetti" || p.kind === "feather" || p.kind === "heart") {
      p.vx *= Math.pow(0.12, dt);
      p.vy = Math.min(p.vy + p.gravity * dt, p.kind === "feather" ? 85 : 230);
      p.x += (p.vx + Math.sin((p.life + p.rot) * 9) * 42) * dt;
    } else if (p.kind === "dust") {
      p.vx *= Math.pow(0.02, dt);
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
    } else {
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
    }
    p.y += p.vy * dt;
  }
  eng.particles = eng.particles.filter((p) => p.life < p.maxLife);
  for (const f of eng.floats) {
    f.life += dt;
    f.y -= 34 * dt;
  }
  eng.floats = eng.floats.filter((f) => f.life < 1.25);

  /* cámara */
  const targetX = Math.max(0, Math.min(Math.max(0, data.widthPx - viewW), pcx - viewW * 0.38 + eng.face * 26));
  const maxCamY = WORLD_H * TILE + 40 - viewH;
  const targetY = Math.max(-190, Math.min(maxCamY, eng.py - viewH * 0.56));
  const kx = 1 - Math.exp(-dt * 7);
  const ky = 1 - Math.exp(-dt * 4.5);
  eng.camX += (targetX - eng.camX) * kx;
  eng.camY += (targetY - eng.camY) * ky;
}

function respawn(eng: Engine) {
  eng.px = eng.respawnX;
  eng.py = eng.respawnY;
  eng.vx = 0;
  eng.vy = 0;
  eng.invuln = 1.6;
  eng.camX = Math.max(0, eng.px - 240);
  eng.camY = Math.max(-190, eng.py - 300);
}

function hurt(
  eng: Engine,
  sfx: Sfx,
  events: { onGameOver: () => void },
  bounceUp: boolean,
  fromX?: number,
) {
  if (eng.invuln > 0 || eng.won) return;
  eng.shake = 7;
  sfx.hurt();
  if (eng.shieldT > 0) {
    eng.shieldT = 0;
    eng.invuln = 1.6;
    eng.floats.push({ x: eng.px + PW / 2, y: eng.py - 16, text: "¡El escudo te salvó!", life: 0, color: "#c7f9cc" });
    burst(eng, eng.px + PW / 2, eng.py + PH / 2, "#c7f9cc", 14, 170);
  } else if (eng.wingsT > 0) {
    eng.wingsT = 0;
    eng.invuln = 1.6;
    eng.floats.push({ x: eng.px + PW / 2, y: eng.py - 16, text: "¡Perdiste las alas!", life: 0, color: "#bfefff" });
  } else {
    eng.hearts -= 1;
    eng.invuln = 1.6;
    if (eng.hearts <= 0) {
      eng.hearts = 0;
      events.onGameOver();
      respawn(eng);
      return;
    }
  }
  if (eng.mode !== "normal") {
    // En vuelo/carrera el golpe devuelve a Kira a la entrada del tramo.
    eng.floats.push({ x: eng.respawnX + PW / 2, y: eng.respawnY - 34, text: "¡Otra vez el tramo!", life: 0, color: "#ffffff" });
    respawn(eng);
    return;
  }
  const dir = fromX !== undefined ? Math.sign(eng.px + PW / 2 - fromX) || 1 : -eng.face;
  eng.vx = dir * 230;
  eng.vy = bounceUp ? -520 : -430;
  eng.onGround = false;
  burst(eng, eng.px + PW / 2, eng.py + PH / 2, "#ff5d73", 10, 150);
}

function bumpBlock(eng: Engine, block: Solid, sfx: Sfx) {
  block.used = true;
  block.bumpT = 1;
  sfx.bump();
  const cx = block.x + TILE / 2;
  const cy = block.y - 12;
  if (block.content === "gems") {
    eng.gems += 5;
    eng.floats.push({ x: cx, y: cy - 14, text: "+5 huesitos", life: 0, color: "#fff3d6" });
    burst(eng, cx, cy, "#fff3d6", 14, 170);
    sfx.gem(6);
  } else if (block.content === "heart") {
    eng.hearts = Math.min(5, eng.hearts + 1);
    eng.floats.push({ x: cx, y: cy - 14, text: "+1 ♥", life: 0, color: "#ff8fab" });
    burst(eng, cx, cy, "#ff8fab", 14, 170);
    sfx.power();
  } else {
    applyPower(eng, block.content ?? "wings", cx, cy, sfx);
  }
}

function collectPickup(eng: Engine, p: Pickup, sfx: Sfx) {
  if (p.kind === "gem") {
    eng.gems += 1;
    eng.gemCombo += 1;
    eng.comboT = 1.1;
    sfx.gem(eng.gemCombo);
    burst(eng, p.x, p.y, "#fff3d6", 7, 115);
    ringBurst(eng, p.x, p.y, "rgba(255,209,102,0.9)", 8);
  } else if (p.kind === "star") {
    eng.starsGot += 1;
    sfx.star();
    eng.floats.push({ x: p.x, y: p.y - 26, text: `★ ${eng.starsGot}/3`, life: 0, color: "#ffb627" });
    burst(eng, p.x, p.y, "#ffb627", 20, 200);
  } else if (p.kind === "heart") {
    eng.hearts = Math.min(5, eng.hearts + 1);
    sfx.power();
    eng.floats.push({ x: p.x, y: p.y - 22, text: "+1 ♥", life: 0, color: "#ff8fab" });
    burst(eng, p.x, p.y, "#ff8fab", 14, 160);
  } else {
    applyPower(eng, p.kind, p.x, p.y, sfx);
  }
}

function applyPower(
  eng: Engine,
  kind: "wings" | "shield" | "magnet" | "speed",
  x: number,
  y: number,
  sfx: Sfx,
) {
  sfx.power();
  ringBurst(eng, x, y, kind === "wings" ? "#bfefff" : kind === "shield" ? "#86efac" : kind === "magnet" ? "#fca5a5" : "#ffe8a3", 15);
  if (kind === "wings") {
    eng.wingsT = 18;
    eng.floats.push({ x, y: y - 22, text: "¡Alas! Doble salto y planeo", life: 0, color: "#bfefff" });
    burst(eng, x, y, "#bfefff", 16, 180);
  } else if (kind === "shield") {
    eng.shieldT = 14;
    eng.floats.push({ x, y: y - 22, text: "¡Escudo! Aguanta un golpe", life: 0, color: "#c7f9cc" });
    burst(eng, x, y, "#c7f9cc", 16, 180);
  } else if (kind === "magnet") {
    eng.magnetT = 16;
    eng.floats.push({ x, y: y - 22, text: "¡Imán de huesitos!", life: 0, color: "#ffd6d6" });
    burst(eng, x, y, "#ffd6d6", 16, 180);
  } else {
    eng.speedT = 11;
    eng.floats.push({ x, y: y - 22, text: "¡Turbo! A correr", life: 0, color: "#ffe8a3" });
    burst(eng, x, y, "#ffe8a3", 16, 180);
  }
}

/* ---------- obstáculos con movimiento propio ---------- */

function updateHazard(hz: Hazard, t: number) {
  if (hz.kind === "saw") {
    const off = Math.sin(t * hz.speed * Math.PI + hz.phase) * hz.range;
    if (hz.axis === "x") { hz.x = hz.baseX + off; hz.y = hz.baseY; }
    else { hz.x = hz.baseX; hz.y = hz.baseY + off; }
  } else if (hz.kind === "pendulum") {
    const ang = Math.sin(t * hz.speed + hz.phase) * 0.85;
    hz.x = hz.baseX + Math.sin(ang) * hz.range * 1.9;
    hz.y = hz.baseY + Math.cos(ang) * hz.range * 1.9;
  }
}

function fireHeight(hz: Hazard, t: number): number {
  const cycle = Math.sin(t * hz.speed + hz.phase);
  if (cycle < 0.05) return 0;
  return hz.range * Math.min(1, cycle * 1.8) * (0.92 + Math.sin(t * 23 + hz.phase) * 0.08);
}

function updateEnemy(e: Enemy, eng: Engine, dt: number) {
  if (e.type === "charger") {
    const dx = eng.px - e.x;
    const sameHeight = Math.abs(eng.py - e.y) < 70;
    if (sameHeight && Math.abs(dx) < 270 && Math.abs(dx) > 8) {
      // Embiste hacia Kira cuando la tiene cerca.
      const speed = 185 + eng.data.level * 1.6;
      e.vx += (Math.sign(dx) * speed - e.vx) * Math.min(1, dt * 4.5);
      if (Math.random() < 0.4) {
        pushParticle(eng, {
          x: e.x + e.w / 2, y: e.y + e.h - 2,
          vx: -Math.sign(dx) * 60, vy: -30, life: 0, maxLife: 0.4,
          size: 3, color: "rgba(200,170,130,0.8)", gravity: 200, kind: "dot", rot: 0, vr: 0,
        });
      }
    } else if (Math.abs(e.vx) > 60) {
      e.vx *= Math.pow(0.02, dt);
      if (Math.abs(e.vx) < 48) e.vx = Math.sign(e.vx || 1) * 48;
    }
    e.x += e.vx * dt;
    if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); }
    if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
    return;
  }
  if (e.type === "swooper") {
    const dx = eng.px + PW / 2 - (e.x + e.w / 2);
    if (Math.abs(dx) < 280) {
      // Se lanza en picado hacia Kira.
      e.vx += (Math.sign(dx || 1) * 215 - e.vx) * Math.min(1, dt * 2.6);
      const targetY = eng.py - 6;
      e.y += (targetY - e.y) * Math.min(1, dt * 2.2);
    } else {
      e.y += (e.baseY + Math.sin(e.t * 2.2) * 13 - e.y) * Math.min(1, dt * 2);
    }
    e.x += e.vx * dt;
    if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); }
    if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
    return;
  }
  if (e.type === "flyer") {
    e.x += e.vx * dt;
    if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); }
    if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
    e.y = e.baseY + Math.sin(e.t * 2.4) * 15;
    return;
  }
  if (e.type === "jumper") {
    const groundY = e.baseY + 3.4 * TILE - e.h;
    e.vy = Math.min(900, e.vy + GRAVITY * 0.92 * dt);
    e.y += e.vy * dt;
    e.x += e.vx * dt;
    if (e.y >= groundY) {
      e.y = groundY;
      e.vy = 0;
      e.squash = 1;
      const dist = eng.px - e.x;
      if (Math.abs(dist) < 300) e.vx = Math.sign(dist || 1) * (95 + Math.random() * 40);
      if (e.x < e.minX) e.vx = Math.abs(e.vx);
      if (e.x > e.maxX) e.vx = -Math.abs(e.vx);
      e.vy = -(520 + Math.random() * 130);
    }
    e.x = Math.max(e.minX, Math.min(e.maxX, e.x));
    return;
  }
  // walker y spiky: patrulla sobre el suelo
  e.x += e.vx * dt;
  if (e.x < e.minX) { e.x = e.minX; e.vx = Math.abs(e.vx); }
  if (e.x > e.maxX) { e.x = e.maxX; e.vx = -Math.abs(e.vx); }
}

/* ---------- dibujo ---------- */

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.48;
    const ang = rot + (i * Math.PI) / 5 - Math.PI / 2;
    const x = cx + Math.cos(ang) * rad;
    const y = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function heartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.85);
  ctx.bezierCurveTo(cx - s * 1.5, cy, cx - s * 0.85, cy - s * 1.15, cx, cy - s * 0.35);
  ctx.bezierCurveTo(cx + s * 0.85, cy - s * 1.15, cx + s * 1.5, cy, cx, cy + s * 0.85);
  ctx.closePath();
}

function drawScene(ctx: CanvasRenderingContext2D, eng: Engine, w: number, h: number, scale: number) {
  const data = eng.data;
  const pal = data.palette;
  const dpr = ctx.canvas.width / w;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  /* cielo / pared del tema: degradado con brillo de horizonte */
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, pal.skyTop);
  sky.addColorStop(0.55, pal.skyBottom);
  sky.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  if (!data.theme.night) {
    const horizon = ctx.createLinearGradient(0, h * 0.45, 0, h);
    horizon.addColorStop(0, "rgba(255,240,200,0)");
    horizon.addColorStop(1, "rgba(255,214,150,0.28)");
    ctx.fillStyle = horizon;
    ctx.fillRect(0, h * 0.45, w, h * 0.55);
  }

  drawBackdrop(ctx, eng, w, h, pal, data.theme, eng.time);
  drawAmbient(ctx, eng, w, h, data.theme, eng.time);

  /* mundo */
  const shakeX = eng.shake > 0 ? (Math.random() - 0.5) * eng.shake : 0;
  const shakeY = eng.shake > 0 ? (Math.random() - 0.5) * eng.shake : 0;
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-eng.camX + shakeX, -eng.camY + shakeY);
  const viewLeft = eng.camX - 90;
  const viewRight = eng.camX + w / scale + 90;
  const t = eng.time;

  for (const s of data.solids) {
    if (s.x + s.w < viewLeft || s.x > viewRight) continue;
    if (s.kind === "ground" || s.kind === "step") drawGround(ctx, s, pal, data.level, data.theme);
    else if (s.kind === "pillar") drawPillarObstacle(ctx, s, pal, data.theme);
    else drawBlock(ctx, s, t);
  }
  for (const p of data.platforms) {
    if (p.x + p.w < viewLeft || p.x > viewRight) continue;
    drawPlatform(ctx, p, pal, t, data.theme);
  }
  for (const spike of data.spikes) {
    if (spike.x + spike.w < viewLeft || spike.x > viewRight) continue;
    drawSpikes(ctx, spike, data.theme);
  }
  for (const zone of data.zones) {
    if (zone.x2 < viewLeft || zone.x1 > viewRight) continue;
    drawZoneMarkers(ctx, zone, pal, t);
  }
  for (const pipe of data.pipes) {
    if (pipe.x + pipe.w < viewLeft || pipe.x > viewRight) continue;
    drawPipe(ctx, pipe.x, pipe.w, pipe.gapY, pipe.gapH, pal, data.theme);
  }
  for (const hz of data.hazards) {
    if (hz.x < viewLeft - 80 || hz.x > viewRight + 80) continue;
    drawHazard(ctx, hz, t, data.theme);
  }
  for (const spring of data.springs) {
    if (spring.x < viewLeft || spring.x > viewRight) continue;
    drawSpring(ctx, spring.x, spring.y, spring.anim, data.theme, t);
  }
  for (const cp of data.checkpoints) {
    if (cp.x < viewLeft || cp.x > viewRight) continue;
    drawCheckpoint(ctx, cp.x, cp.y, cp.active, t);
  }
  drawGoal(ctx, data.goalX, data.goalY, pal, t);
  for (const p of data.pickups) {
    if (p.taken || p.x < viewLeft || p.x > viewRight) continue;
    drawPickup(ctx, p, t);
  }
  for (const e of data.enemies) {
    if (!e.alive || e.x + e.w < viewLeft || e.x > viewRight) continue;
    drawEnemy(ctx, e, t, data.theme);
  }
  drawPlayer(ctx, eng, t);

  /* partículas con forma según su tipo */
  for (const p of eng.particles) {
    const a = Math.max(0, 1 - p.life / p.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    if (p.kind === "ring") {
      const grow = p.life / p.maxLife;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3 * (1 - grow) + 0.6;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size + grow * 34, (p.size + grow * 34) * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === "star") {
      starPath(ctx, p.x, p.y, p.size * (0.6 + a * 0.7), p.rot);
      ctx.fill();
    } else if (p.kind === "spark") {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.2, p.size * 0.55 * a);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045);
      ctx.stroke();
      ctx.lineCap = "butt";
    } else if (p.kind === "dust") {
      const grow = 1 + (p.life / p.maxLife) * 1.7;
      ctx.globalAlpha = a * 0.5;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.size * grow, p.size * grow * 0.62, p.rot, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === "confetti") {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.abs(Math.sin(p.life * 11 + p.rot)) * 0.8 + 0.2);
      ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      ctx.restore();
    } else if (p.kind === "heart") {
      heartPath(ctx, p.x, p.y, p.size * 0.8);
      ctx.fill();
    } else if (p.kind === "feather") {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size * 1.5, p.size * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(150,190,220,0.8)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-p.size * 1.5, 0);
      ctx.lineTo(p.size * 1.5, 0);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a + 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  /* textos flotantes */
  ctx.textAlign = "center";
  ctx.font = "800 15px ui-rounded, system-ui, sans-serif";
  for (const f of eng.floats) {
    ctx.globalAlpha = Math.min(1, 1.6 - f.life);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = "rgba(29,36,64,0.65)";
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  drawForeground(ctx, eng, w, h, data.theme);

  /* líneas de velocidad en carrera/vuelo y destello al cambiar de zona */
  if (eng.mode !== "normal") {
    ctx.strokeStyle = eng.mode === "dash" ? "rgba(255,232,163,0.35)" : "rgba(191,239,255,0.35)";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    for (let i = 0; i < 9; i++) {
      const span = w + 220;
      const lx = span - (((hash(i * 31) * span + eng.time * (eng.mode === "dash" ? 640 : 470)) % span) + span) % span;
      const ly = hash(i * 47) * h;
      const len = 34 + hash(i * 13) * 60;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + len, ly);
      ctx.stroke();
    }
    ctx.lineCap = "butt";
  }
  if (eng.zoneFlash > 0) {
    const pxS = (eng.px + PW / 2 - eng.camX) * scale;
    const pyS = (eng.py + PH / 2 - eng.camY) * scale;
    const grow = 1 - eng.zoneFlash;
    ctx.strokeStyle = eng.mode === "flappy"
      ? `rgba(150,225,255,${eng.zoneFlash * 0.75})`
      : eng.mode === "dash"
        ? `rgba(255,214,120,${eng.zoneFlash * 0.75})`
        : `rgba(255,255,255,${eng.zoneFlash * 0.6})`;
    ctx.lineWidth = 4 * eng.zoneFlash + 1;
    ctx.beginPath();
    ctx.arc(pxS, pyS, 26 + grow * Math.max(w, h) * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,255,255,${eng.zoneFlash * eng.zoneFlash * 0.16})`;
    ctx.fillRect(0, 0, w, h);
  }

  /* viñeta suave para dar profundidad (sin oscurecer los controles) */
  const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.55, w / 2, h / 2, Math.max(w, h) * 0.78);
  vig.addColorStop(0, "rgba(20,16,40,0)");
  vig.addColorStop(1, "rgba(20,16,40,0.16)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

/** Sombra suave y difuminada bajo personajes y objetos. */
function softShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, alpha = 0.26) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
  g.addColorStop(0, `rgba(24,18,32,${alpha})`);
  g.addColorStop(0.65, `rgba(24,18,32,${alpha * 0.45})`);
  g.addColorStop(1, "rgba(24,18,32,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, rx * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Ambiente animado según el tema: hojas, mariposas, burbujas, pétalos,
 * motas de polvo, luciérnagas extra, espuma o confeti flotando.
 * Posiciones deterministas (hash + tiempo): sin estado ni coste por frame.
 */
function drawAmbient(
  ctx: CanvasRenderingContext2D,
  eng: Engine,
  w: number,
  h: number,
  theme: Theme,
  t: number,
) {
  const bd = theme.backdrop;
  const level = eng.data.level;
  const kind: "leaves" | "bubbles" | "petals" | "motes" | "fireflies" | "confetti" | "foam" | "pollen" =
    bd === "guarderia" || theme.motif === "bubble" ? "bubbles"
    : bd === "rio" || bd === "playa" ? "foam"
    : theme.night ? "fireflies"
    : bd === "fiesta" || bd === "circo" ? "confetti"
    : bd === "jardin" || bd === "campo" ? "petals"
    : bd === "bosque" || bd === "parque" || bd === "patio" ? "leaves"
    : bd === "interior" || bd === "cocina" || bd === "veterinario" || bd === "mercado" || bd === "calle" ? "motes"
    : "pollen";
  const N = kind === "motes" ? 22 : 26;
  const spanX = w + 120;
  for (let i = 0; i < N; i++) {
    const seed = i * 37 + level * 11;
    const speed = 14 + hash(seed) * 26;
    const drift = kind === "bubbles" || kind === "foam" ? -speed * 0.7 : speed;
    const x = (((hash(seed + 1) * spanX - eng.camX * 0.32 + Math.sin(t * 0.9 + i * 1.7) * 16) % spanX) + spanX) % spanX - 60;
    const y = (((hash(seed + 2) * (h + 80) + t * drift) % (h + 80)) + h + 80) % (h + 80) - 40;
    const sz = 2.4 + hash(seed + 3) * 4.6;
    if (kind === "leaves" || kind === "petals") {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * (0.8 + hash(seed) * 1.4) + i);
      ctx.fillStyle = kind === "leaves"
        ? ["rgba(88,168,92,0.75)", "rgba(126,196,106,0.7)", "rgba(240,180,84,0.65)"][i % 3] ?? "rgba(88,168,92,0.75)"
        : ["rgba(255,168,196,0.8)", "rgba(255,209,102,0.75)", "rgba(255,255,255,0.8)"][i % 3] ?? "rgba(255,168,196,0.8)";
      ctx.beginPath();
      ctx.ellipse(0, 0, sz * 1.25, sz * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (kind === "bubbles" || kind === "foam") {
      ctx.fillStyle = "rgba(220,245,255,0.4)";
      ctx.beginPath(); ctx.arc(x, y, sz * 1.35, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath(); ctx.arc(x - sz * 0.45, y - sz * 0.45, sz * 0.34, 0, Math.PI * 2); ctx.fill();
    } else if (kind === "fireflies") {
      const tw = 0.3 + 0.7 * Math.abs(Math.sin(t * 1.8 + i * 2.3));
      ctx.globalAlpha = tw;
      const g = ctx.createRadialGradient(x, y, 0.5, x, y, sz * 3.4);
      g.addColorStop(0, "rgba(240,255,170,0.95)");
      g.addColorStop(1, "rgba(240,255,170,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, sz * 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    } else if (kind === "confetti") {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 2.2 + i * 1.3);
      ctx.fillStyle = ["rgba(255,93,143,0.75)", "rgba(255,182,39,0.75)", "rgba(25,184,166,0.7)", "rgba(126,200,247,0.75)"][i % 4] ?? "rgba(255,182,39,0.75)";
      ctx.fillRect(-sz / 2, -sz / 3.4, sz, sz * 0.6);
      ctx.restore();
    } else {
      // motas de polvo / polen brillando a la luz
      ctx.globalAlpha = 0.25 + 0.45 * Math.abs(Math.sin(t * 1.3 + i * 1.9));
      ctx.fillStyle = kind === "motes" ? "rgba(255,240,210,0.9)" : "rgba(255,236,170,0.95)";
      ctx.beginPath(); ctx.arc(x, y, sz * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  // mariposas extra en lugares verdes de día
  if ((bd === "parque" || bd === "campo" || bd === "patio") && !theme.night) {
    for (let i = 0; i < 4; i++) {
      const span = w + 160;
      const bx = (((hash(i * 19 + level) * span - eng.camX * 0.55 + Math.sin(t * 1.1 + i * 2) * 30) % span) + span) % span - 80;
      const by = h * 0.45 + hash(i * 23) * h * 0.28 + Math.sin(t * 2.7 + i * 2.4) * 10;
      const flap = Math.abs(Math.sin(t * 11 + i * 1.7)) * 0.75 + 0.25;
      ctx.fillStyle = ["rgba(255,143,171,0.9)", "rgba(126,200,247,0.9)", "rgba(255,182,39,0.9)", "rgba(179,136,255,0.9)"][i % 4] ?? "#ff8fab";
      ctx.beginPath();
      ctx.ellipse(bx - 7 * flap, by, 8 * flap, 5.4, -0.5, 0, Math.PI * 2);
      ctx.ellipse(bx + 7 * flap, by, 8 * flap, 5.4, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(60,40,60,0.9)";
      ctx.beginPath(); ctx.ellipse(bx, by + 1, 1.8, 4.6, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  // pajaritos lejanos en exteriores de día
  if (!theme.night && (bd === "parque" || bd === "playa" || bd === "campo" || bd === "rio" || bd === "montana" || bd === "calle")) {
    ctx.strokeStyle = "rgba(50,60,90,0.55)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (let i = 0; i < 5; i++) {
      const span = w + 240;
      const bx = (((hash(i * 41 + level) * span + t * (22 + i * 5) - eng.camX * 0.08) % span) + span) % span - 120;
      const by = h * (0.12 + hash(i * 29) * 0.18) + Math.sin(t * 2 + i * 2.6) * 5;
      const flap = Math.sin(t * 7 + i * 2.1) * 3.4;
      ctx.beginPath();
      ctx.moveTo(bx - 8, by + flap);
      ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 3, bx + 8, by + flap);
      ctx.stroke();
    }
    ctx.lineCap = "butt";
  }
}

/** Primer plano con parallax rápido: hierba, hojas o espuma desenfocada abajo. */
function drawForeground(
  ctx: CanvasRenderingContext2D,
  eng: Engine,
  w: number,
  h: number,
  theme: Theme,
) {
  const bd = theme.backdrop;
  const off = eng.camX * 1.28;
  const spacing = 54;
  const base = Math.floor(off / spacing);
  const indoor = bd === "interior" || bd === "cocina" || bd === "guarderia" || bd === "veterinario";
  for (let i = -1; i < w / spacing + 2; i++) {
    const x = i * spacing - (off % spacing);
    const idx = base + i;
    const hh = 16 + hash(idx * 7 + eng.data.level) * 26;
    if (indoor) {
      // borde inferior suave tipo alfombra desenfocada
      ctx.fillStyle = "rgba(40,30,60,0.10)";
      ctx.beginPath();
      ctx.ellipse(x + spacing / 2, h + 8, spacing * 0.72, hh * 0.55, 0, Math.PI, 0);
      ctx.fill();
    } else if (bd === "playa" || bd === "rio") {
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.beginPath();
      ctx.ellipse(x + spacing / 2, h + 6, spacing * 0.66, hh * 0.5, 0, Math.PI, 0);
      ctx.fill();
    } else if (bd === "nieve" || bd === "montana") {
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.beginPath();
      ctx.ellipse(x + spacing / 2, h + 8, spacing * 0.7, hh * 0.55, 0, Math.PI, 0);
      ctx.fill();
    } else {
      // briznas de hierba / hojas en primer plano
      ctx.strokeStyle = theme.night ? "rgba(24,34,44,0.4)" : "rgba(28,92,58,0.32)";
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      for (let b = 0; b < 3; b++) {
        const bx = x + 10 + b * 17 + hash(idx * 3 + b) * 8;
        const sway = Math.sin(eng.time * 1.8 + idx + b) * 4;
        ctx.beginPath();
        ctx.moveTo(bx, h + 2);
        ctx.quadraticCurveTo(bx + sway * 0.4, h - hh * 0.6, bx + sway + (b - 1) * 7, h - hh);
        ctx.stroke();
      }
      ctx.lineCap = "butt";
    }
  }
}

function drawPaw(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.35, s * 0.62, s * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy] of [[-0.72, -0.28], [-0.26, -0.55], [0.26, -0.55], [0.72, -0.28]] as const) {
    ctx.beginPath();
    ctx.ellipse(x + dx * s, y + dy * s, s * 0.24, s * 0.32, dx * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}


/** Iconito decorativo del tema: pelota, hueso, flor, globo, calabaza… */
function drawMotif(ctx: CanvasRenderingContext2D, kind: Theme["motif"], x: number, y: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === "paw") drawPaw(ctx, 0, 0, size * 0.7, color);
  else if (kind === "bone") drawBone(ctx, 0, 0, size / 13, Math.PI / 4);
  else if (kind === "star" || kind === "snow") { ctx.fillStyle = color; starPath(ctx, 0, 0, size * 0.75, 0.3); ctx.fill(); }
  else if (kind === "heart" || kind === "cross") {
    if (kind === "heart") { ctx.fillStyle = color; heartPath(ctx, 0, 0, size * 0.62); ctx.fill(); }
    else { ctx.fillStyle = "#19b87a"; ctx.fillRect(-size * 0.22, -size * 0.7, size * 0.44, size * 1.4); ctx.fillRect(-size * 0.7, -size * 0.22, size * 1.4, size * 0.44); }
  } else if (kind === "flower") {
    ctx.fillStyle = color;
    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5;
      ctx.beginPath(); ctx.arc(Math.cos(ang) * size * 0.45, Math.sin(ang) * size * 0.45, size * 0.38, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#fff3b0";
    ctx.beginPath(); ctx.arc(0, 0, size * 0.32, 0, Math.PI * 2); ctx.fill();
  } else if (kind === "balloon") {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(0, -size * 0.2, size * 0.62, size * 0.78, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(90,60,40,0.6)"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, size * 0.58); ctx.quadraticCurveTo(size * 0.3, size * 1.1, 0, size * 1.5); ctx.stroke();
  } else if (kind === "pumpkin") {
    ctx.fillStyle = "#f07f13";
    ctx.beginPath(); ctx.ellipse(0, 0, size * 0.85, size * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(160,80,10,0.7)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, size * 0.45, size * 0.68, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#2f7a4d"; ctx.fillRect(-2.5, -size * 0.95, 5, size * 0.35);
  } else if (kind === "gift") {
    ctx.fillStyle = color;
    roundRect(ctx, -size * 0.7, -size * 0.45, size * 1.4, size * 1.05, 4); ctx.fill();
    ctx.fillStyle = "#fff6e9";
    ctx.fillRect(-size * 0.14, -size * 0.45, size * 0.28, size * 1.05);
    ctx.fillRect(-size * 0.7, -size * 0.62, size * 1.4, size * 0.3);
  } else if (kind === "egg") {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(0, 0, size * 0.58, size * 0.78, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath(); ctx.ellipse(0, -size * 0.1, size * 0.58, size * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  } else if (kind === "bubble") {
    ctx.fillStyle = "rgba(220,245,255,0.55)";
    ctx.beginPath(); ctx.arc(0, 0, size * 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath(); ctx.arc(-size * 0.25, -size * 0.25, size * 0.2, 0, Math.PI * 2); ctx.fill();
  } else if (kind === "car") {
    ctx.fillStyle = color;
    roundRect(ctx, -size * 1.15, -size * 0.35, size * 2.3, size * 0.72, 7); ctx.fill();
    roundRect(ctx, -size * 0.7, -size * 0.95, size * 1.35, size * 0.68, 8); ctx.fill();
    ctx.fillStyle = "rgba(220,245,255,0.95)";
    roundRect(ctx, -size * 0.55, -size * 0.85, size * 0.5, size * 0.45, 4); ctx.fill();
    roundRect(ctx, size * 0.08, -size * 0.85, size * 0.45, size * 0.45, 4); ctx.fill();
    ctx.fillStyle = "#2b2f36";
    for (const wx of [-size * 0.72, size * 0.72]) { ctx.beginPath(); ctx.arc(wx, size * 0.42, size * 0.34, 0, Math.PI * 2); ctx.fill(); }
  } else if (kind === "shell") {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, size * 0.3, size * 0.75, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 2;
    for (const dx of [-0.45, 0, 0.45]) { ctx.beginPath(); ctx.moveTo(0, size * 0.3); ctx.lineTo(dx * size, -size * 0.38); ctx.stroke(); }
  } else {
    // pelota
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(0, 0, size * 0.72, size * 0.3, 0, 0.2, Math.PI - 0.2); ctx.stroke();
  }
  ctx.restore();
}

/** Fondo con parallax según el tema único del nivel. */
function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  eng: Engine,
  w: number,
  h: number,
  pal: (typeof WORLDS)[number],
  theme: Theme,
  t: number,
) {
  const level = eng.data.level;
  const bd = theme.backdrop;
  const indoorBd = bd === "interior" || bd === "cocina" || bd === "guarderia" || bd === "veterinario";
  /* sol fuera (o luna en temas nocturnos); dentro no entra el sol */
  const sunX = w * 0.78 - (eng.camX * 0.02) % 60;
  const sunY = h * 0.2;
  if (!indoorBd) {
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
  halo.addColorStop(0, pal.sun);
  halo.addColorStop(0.35, pal.sun + "55");
  halo.addColorStop(1, pal.sun + "00");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
  }
  if (theme.night && !indoorBd) {
    // luna creciente de los temas nocturnos
    ctx.fillStyle = pal.skyTop;
    ctx.beginPath();
    ctx.arc(sunX + 16, sunY - 8, 29, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 60; i++) {
      const sx = ((hash(i * 3 + level) * (w + 200) - eng.camX * 0.05) % (w + 40) + w + 40) % (w + 40);
      const sy = hash(i * 7 + 1) * h * 0.5;
      ctx.globalAlpha = 0.35 + (0.5 + 0.5 * Math.sin(t * 2 + i)) * 0.6;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  /* nubes fuera, guirnalda de estrellitas dentro o de noche */
  if (!indoorBd && !theme.night) {
    ctx.fillStyle = pal.cloud;
    for (let i = 0; i < 9; i++) {
      const span = w + 320;
      const cx = ((hash(i * 13 + level * 3) * span - eng.camX * 0.12 - t * 4) % span + span) % span - 160;
      const cy = 26 + hash(i * 29) * h * 0.3;
      const s = 0.7 + hash(i * 41) * 0.9;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 52 * s, 17 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 34 * s, cy + 5 * s, 34 * s, 13 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 36 * s, cy + 5 * s, 38 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.night || bd === "guarderia") {
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 2;
    for (let row = 0; row < 2; row++) {
      const y0 = 34 + row * 52;
      ctx.beginPath();
      ctx.moveTo(-10, y0);
      for (let x = -10; x <= w + 10; x += 30) ctx.lineTo(x, y0 + Math.sin((x + eng.camX * 0.15) * 0.012 + row) * 12 + 12);
      ctx.stroke();
      for (let i = 0; i < Math.ceil(w / 64) + 1; i++) {
        const x = ((i * 64 - eng.camX * 0.15) % (w + 64) + w + 64) % (w + 64) - 32;
        const y = y0 + Math.sin((x + eng.camX * 0.15) * 0.012 + row) * 12 + 16;
        ctx.fillStyle = ["#ffd166", "#ff8fab", "#7fd4c1"][i % 3] ?? "#ffd166";
        starPath(ctx, x, y, 7, 0);
        ctx.fill();
      }
    }
  }

  const farOff = eng.camX * 0.25;
  const midOff = eng.camX * 0.5;
  const repeat = (spacing: number, off: number, fn: (x: number, idx: number) => void) => {
    const base = Math.floor(off / spacing);
    for (let i = -1; i < w / spacing + 2; i++) fn(i * spacing - (off % spacing), base + i);
  };

  if (bd === "patio") {
    // Patio: pared de la casa con ventanas y cerca de madera
    ctx.fillStyle = pal.far;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(0, h * 0.34, w, h * 0.4);
    ctx.globalAlpha = 1;
    repeat(300, farOff, (x, idx) => {
      ctx.fillStyle = "#c96f4a";
      ctx.beginPath();
      ctx.moveTo(x - 14, h * 0.36);
      ctx.lineTo(x + 130, h * 0.2);
      ctx.lineTo(x + 274, h * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      roundRect(ctx, x + 36 + hash(idx * 7) * 60, h * 0.46, 54, 64, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(122,74,43,0.7)";
      ctx.lineWidth = 4;
      roundRect(ctx, x + 36 + hash(idx * 7) * 60, h * 0.46, 54, 64, 6);
      ctx.stroke();
    });
    ctx.fillStyle = "#fff6e9";
    ctx.globalAlpha = 0.92;
    repeat(46, midOff, (x) => {
      ctx.beginPath();
      ctx.moveTo(x + 4, h * 0.94);
      ctx.lineTo(x + 4, h * 0.74);
      ctx.lineTo(x + 17, h * 0.7);
      ctx.lineTo(x + 30, h * 0.74);
      ctx.lineTo(x + 30, h * 0.94);
      ctx.closePath();
      ctx.fill();
    });
    ctx.fillRect(0, h * 0.79, w, 8);
    ctx.globalAlpha = 1;
    // arbustos con flores
    ctx.fillStyle = pal.mid;
    repeat(170, midOff * 1.15, (x, idx) => {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(x + i * 38, h * 0.96 - hash(idx * 3 + i) * 14, 30, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#ff8fab";
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(x + hash(idx * 11 + i) * 130, h * 0.92 - hash(idx * 5 + i) * 22, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = pal.mid;
    });
  } else if (bd === "parque") {
    // Parque: árboles grandes y aros de agility a lo lejos
    repeat(240, farOff, (x, idx) => {
      ctx.fillStyle = "#6b4a2f";
      ctx.fillRect(x + 104, h * 0.52, 22, h * 0.42);
      ctx.fillStyle = pal.far;
      for (const [dx, dy, r] of [[70, 0.42, 62], [128, 0.34, 74], [182, 0.44, 58]] as const) {
        ctx.beginPath();
        ctx.arc(x + dx, h * dy + hash(idx + dx) * 10, r, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.strokeStyle = "rgba(255,182,39,0.75)";
    ctx.lineWidth = 9;
    repeat(420, midOff, (x) => {
      ctx.beginPath();
      ctx.arc(x + 90, h * 0.8, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(56,150,200,0.8)";
      ctx.beginPath();
      ctx.arc(x + 270, h * 0.88, 34, Math.PI, 0);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,182,39,0.75)";
    });
    // colina de césped con bancos
    ctx.fillStyle = pal.mid;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(-10, h);
    for (let x = -10; x <= w + 10; x += 24) {
      const wx = x + midOff;
      ctx.lineTo(x, h * 0.93 - Math.sin(wx * 0.006 + level) * h * 0.04);
    }
    ctx.lineTo(w + 10, h);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#7a4a2b";
    repeat(360, midOff * 1.1, (x) => {
      ctx.fillRect(x + 40, h * 0.88, 92, 9);
      ctx.fillRect(x + 40, h * 0.845, 92, 7);
      ctx.fillRect(x + 48, h * 0.895, 8, h * 0.05);
      ctx.fillRect(x + 116, h * 0.895, 8, h * 0.05);
    });
  } else if (bd === "playa") {
    // Playa de Ceará: mar con olas, veleros y duna con palmeras
    const sea = ctx.createLinearGradient(0, h * 0.4, 0, h * 0.74);
    sea.addColorStop(0, pal.far);
    sea.addColorStop(1, pal.mid);
    ctx.fillStyle = sea;
    ctx.fillRect(0, h * 0.42, w, h * 0.34);
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 3;
    for (let r = 0; r < 4; r++) {
      ctx.beginPath();
      for (let x = -10; x <= w + 10; x += 18) {
        const y = h * (0.48 + r * 0.07) + Math.sin((x + farOff + t * 26) * 0.03 + r * 2) * 3.5;
        if (x === -10) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    repeat(520, farOff, (x, idx) => {
      const bx = x + 120 + hash(idx * 9) * 160;
      const by = h * 0.52 + Math.sin(t * 1.4 + idx) * 3;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(bx, by - 44);
      ctx.lineTo(bx, by);
      ctx.lineTo(bx + 34, by);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ff6b4a";
      ctx.beginPath();
      ctx.moveTo(bx - 4, by - 34);
      ctx.lineTo(bx - 4, by);
      ctx.lineTo(bx - 28, by);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#7a4a2b";
      ctx.fillRect(bx - 30, by + 2, 68, 8);
    });
    ctx.fillStyle = "#f7e3ae";
    ctx.beginPath();
    ctx.moveTo(-10, h);
    for (let x = -10; x <= w + 10; x += 24) {
      const wx = x + midOff;
      ctx.lineTo(x, h * 0.86 - Math.sin(wx * 0.005 + level) * h * 0.035);
    }
    ctx.lineTo(w + 10, h);
    ctx.closePath();
    ctx.fill();
    // palmeras y sombrillas
    repeat(430, midOff, (x, idx) => {
      const px = x + 80;
      ctx.strokeStyle = "#8a5a3b";
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(px, h * 0.94);
      ctx.quadraticCurveTo(px + 16, h * 0.72, px + 44, h * 0.56);
      ctx.stroke();
      ctx.strokeStyle = "#2f9e63";
      ctx.lineWidth = 7;
      for (let i = 0; i < 6; i++) {
        const ang = -0.25 - i * 0.5;
        ctx.beginPath();
        ctx.moveTo(px + 44, h * 0.56);
        ctx.quadraticCurveTo(px + 44 + Math.cos(ang) * 52, h * 0.56 + Math.sin(ang) * 40 - 16, px + 44 + Math.cos(ang) * 88, h * 0.56 + Math.sin(ang) * 58 + 18);
        ctx.stroke();
      }
      const ux = x + 270 + hash(idx * 3) * 60;
      ctx.strokeStyle = "#7a4a2b";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ux, h * 0.94);
      ctx.lineTo(ux + 8, h * 0.74);
      ctx.stroke();
      ctx.fillStyle = idx % 2 === 0 ? "#ff6b4a" : "#19b8a6";
      ctx.beginPath();
      ctx.moveTo(ux - 52, h * 0.76);
      ctx.quadraticCurveTo(ux + 8, h * 0.64, ux + 68, h * 0.76);
      ctx.quadraticCurveTo(ux + 38, h * 0.72, ux + 8, h * 0.76);
      ctx.quadraticCurveTo(ux - 22, h * 0.72, ux - 52, h * 0.76);
      ctx.fill();
    });
  } else if (bd === "calle") {
    // Calle del barrio: edificios con toldos y muro con gatos
    repeat(210, farOff, (x, idx) => {
      const bh = h * (0.42 + hash(idx * 7) * 0.24);
      ctx.fillStyle = ["#e8a87c", "#d98c6a", "#c97b6a", "#e5b98a"][Math.abs(idx) % 4] ?? pal.far;
      ctx.globalAlpha = 0.92;
      ctx.fillRect(x + 8, h * 0.86 - bh, 190, bh);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(255,246,220,0.85)";
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          if (hash(idx * 31 + r * 7 + c) > 0.3) ctx.fillRect(x + 30 + c * 56, h * 0.86 - bh + 26 + r * 56, 34, 40);
        }
      }
      ctx.fillStyle = idx % 2 === 0 ? "#e4572e" : "#19b8a6";
      ctx.beginPath();
      ctx.moveTo(x + 16, h * 0.86 - 66);
      ctx.lineTo(x + 190, h * 0.86 - 66);
      ctx.lineTo(x + 178, h * 0.86 - 40);
      ctx.lineTo(x + 28, h * 0.86 - 40);
      ctx.closePath();
      ctx.fill();
    });
    // muro y acera
    ctx.fillStyle = pal.mid;
    ctx.fillRect(0, h * 0.86, w, h * 0.05);
    ctx.fillStyle = "#b9c0c7";
    ctx.fillRect(0, h * 0.91, w, h * 0.09);
    ctx.strokeStyle = "rgba(90,90,90,0.35)";
    ctx.lineWidth = 2;
    repeat(90, midOff, (x) => {
      ctx.beginPath();
      ctx.moveTo(x, h * 0.91);
      ctx.lineTo(x - 12, h);
      ctx.stroke();
    });
    // gato sentado en el muro + hidrante
    repeat(560, midOff, (x, idx) => {
      const gx = x + 150 + hash(idx * 5) * 120;
      ctx.fillStyle = "#3a3f4a";
      ctx.beginPath();
      ctx.ellipse(gx, h * 0.845, 15, 11, 0, 0, Math.PI * 2);
      ctx.arc(gx + 12, h * 0.82, 9, 0, Math.PI * 2);
      ctx.fill();
      for (const ex of [6, 16]) {
        ctx.beginPath();
        ctx.moveTo(gx + ex - 4, h * 0.812);
        ctx.lineTo(gx + ex, h * 0.79);
        ctx.lineTo(gx + ex + 4, h * 0.812);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = "#3a3f4a";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx - 13, h * 0.85);
      ctx.quadraticCurveTo(gx - 26, h * 0.82, gx - 20, h * 0.79);
      ctx.stroke();
      const hx = x + 400;
      ctx.fillStyle = "#d93b3b";
      roundRect(ctx, hx, h * 0.9, 22, h * 0.07, 7);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(hx + 11, h * 0.9, 11, Math.PI, 0);
      ctx.fill();
    });
  } else if (bd === "interior" || bd === "cocina" || bd === "veterinario") {
    // Interior: pared, ventana, estanterías o armarios según el lugar
    ctx.fillStyle = pal.far;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, h * 0.16, w, h * 0.72);
    ctx.globalAlpha = 1;
    if (bd === "cocina") {
      // azulejos y armarios con ollas
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 2;
      for (let y = h * 0.2; y < h * 0.62; y += 34) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      repeat(120, farOff, (x) => {
        ctx.beginPath(); ctx.moveTo(x, h * 0.18); ctx.lineTo(x, h * 0.62); ctx.stroke();
      });
      repeat(300, midOff, (x, idx) => {
        ctx.fillStyle = "#a9714b";
        roundRect(ctx, x + 46, h * 0.26, 188, h * 0.16, 8); ctx.fill();
        ctx.fillStyle = "#c98a5a";
        roundRect(ctx, x + 54, h * 0.275, 80, h * 0.13, 6); ctx.fill();
        roundRect(ctx, x + 146, h * 0.275, 80, h * 0.13, 6); ctx.fill();
        ctx.fillStyle = "#5c3a1f";
        ctx.beginPath(); ctx.arc(x + 126, h * 0.34, 4, 0, Math.PI * 2); ctx.arc(x + 154, h * 0.34, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#e8eef2";
        for (let i = 0; i < 3; i++) {
          const px = x + 70 + i * 62 + hash(idx * 7 + i) * 16;
          roundRect(ctx, px - 16, h * 0.58, 32, 22, 5); ctx.fill();
          ctx.fillRect(px - 18, h * 0.58 - 5, 36, 6);
        }
        ctx.fillStyle = pal.accent;
        ctx.beginPath(); ctx.arc(x + 140, h * 0.52, 7, 0, Math.PI * 2); ctx.fill();
      });
    } else {
      repeat(340, farOff, (x, idx) => {
        // ventana con luz
        ctx.fillStyle = theme.night ? "#2b3350" : "rgba(220,245,255,0.9)";
        roundRect(ctx, x + 40, h * 0.24, 110, h * 0.34, 10); ctx.fill();
        ctx.strokeStyle = "rgba(122,74,43,0.8)"; ctx.lineWidth = 6;
        roundRect(ctx, x + 40, h * 0.24, 110, h * 0.34, 10); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + 95, h * 0.24); ctx.lineTo(x + 95, h * 0.58);
        ctx.moveTo(x + 40, h * 0.41); ctx.lineTo(x + 150, h * 0.41);
        ctx.stroke();
        if (theme.night) {
          ctx.fillStyle = "#f5f0ff";
          ctx.beginPath(); ctx.arc(x + 122, h * 0.33, 13, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#2b3350";
          ctx.beginPath(); ctx.arc(x + 129, h * 0.315, 11, 0, Math.PI * 2); ctx.fill();
        }
        // estantería con juguetes / frascos
        ctx.fillStyle = pal.mid;
        roundRect(ctx, x + 190, h * 0.3, 120, h * 0.42, 8); ctx.fill();
        for (let r = 0; r < 3; r++) {
          const sy = h * (0.42 + r * 0.13);
          ctx.fillStyle = "#8a5a44"; ctx.fillRect(x + 198, sy, 104, 7);
          for (let i = 0; i < 3; i++) {
            const ix = x + 222 + i * 36 + hash(idx * 11 + r * 5 + i) * 8;
            ctx.fillStyle = ["#ff8fab", "#7fd4c1", "#ffd166"][i % 3] ?? "#ffd166";
            if (bd === "veterinario") roundRect(ctx, ix - 8, sy - 24, 16, 24, 4);
            else { ctx.beginPath(); ctx.arc(ix, sy - 12, 11, 0, Math.PI * 2); }
            ctx.fill();
          }
        }
      });
      if (bd === "veterinario") {
        // cruz verde del veterinario
        repeat(680, midOff, (x) => {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(x + 200, h * 0.3, 34, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#19b87a";
          ctx.fillRect(x + 192, h * 0.3 - 20, 16, 40);
          ctx.fillRect(x + 180, h * 0.3 - 8, 40, 16);
        });
      }
    }
    ctx.fillStyle = pal.mid;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(0, h * 0.88, w, h * 0.12);
    ctx.globalAlpha = 1;
  } else if (bd === "jardin" || bd === "campo" || bd === "bosque" || bd === "granja") {
    // Verde: colinas, árboles y (en la granja) el granero
    if (bd === "granja") {
      repeat(620, farOff, (x) => {
        ctx.fillStyle = "#c0392b";
        ctx.fillRect(x + 90, h * 0.48, 210, h * 0.4);
        ctx.fillStyle = "#8a2f24";
        ctx.beginPath();
        ctx.moveTo(x + 72, h * 0.5); ctx.lineTo(x + 195, h * 0.3); ctx.lineTo(x + 318, h * 0.5);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 6;
        ctx.strokeRect(x + 160, h * 0.62, 70, h * 0.26);
        ctx.beginPath();
        ctx.moveTo(x + 160, h * 0.62); ctx.lineTo(x + 230, h * 0.88);
        ctx.moveTo(x + 230, h * 0.62); ctx.lineTo(x + 160, h * 0.88);
        ctx.stroke();
      });
    }
    repeat(bd === "bosque" ? 150 : 260, farOff, (x, idx) => {
      ctx.fillStyle = "#5c4033";
      ctx.fillRect(x + 56, h * 0.55, 18, h * 0.38);
      ctx.fillStyle = pal.far;
      const r = bd === "bosque" ? 66 : 52;
      for (const [dx, dy, rr] of [[40, 0.46, r], [86, 0.36, r + 12], [128, 0.48, r - 6]] as const) {
        ctx.beginPath();
        ctx.arc(x + dx, h * dy + hash(idx + dx) * 12, rr, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.fillStyle = pal.mid;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.moveTo(-10, h);
    for (let x = -10; x <= w + 10; x += 24) {
      const wx = x + midOff;
      ctx.lineTo(x, h * 0.92 - Math.sin(wx * 0.006 + level) * h * 0.045);
    }
    ctx.lineTo(w + 10, h);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    if (bd === "campo" || bd === "granja") {
      // cerca del campo y pacas de heno
      ctx.fillStyle = "#a9714b";
      repeat(120, midOff, (x) => ctx.fillRect(x + 20, h * 0.82, 10, h * 0.1));
      ctx.fillRect(0, h * 0.845, w, 7);
      ctx.fillRect(0, h * 0.885, w, 7);
      repeat(430, midOff * 1.1, (x) => {
        ctx.fillStyle = "#e8c96a";
        ctx.beginPath(); ctx.arc(x + 160, h * 0.9, 30, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(160,120,40,0.7)"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x + 160, h * 0.9, 19, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + 160, h * 0.9, 9, 0, Math.PI * 2); ctx.stroke();
      });
    }
    if (bd === "jardin") {
      // flores y mariposas
      repeat(90, midOff * 1.1, (x, idx) => {
        ctx.fillStyle = ["#ff5d8f", "#ffb627", "#ff8fab", "#b388ff"][Math.abs(idx) % 4] ?? "#ff5d8f";
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.arc(x + hash(idx * 7 + i) * 70, h * 0.93 - hash(idx * 3 + i) * 18, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      for (let i = 0; i < 5; i++) {
        const bx = ((hash(i * 19 + level) * (w + 160) - midOff * 0.8 + Math.sin(t * 1.3 + i) * 26) % (w + 160) + w + 160) % (w + 160) - 80;
        const by = h * 0.42 + hash(i * 23) * h * 0.3 + Math.sin(t * 3 + i * 2) * 9;
        const flap = Math.abs(Math.sin(t * 10 + i)) * 0.7 + 0.3;
        ctx.fillStyle = ["#ff8fab", "#7ec8f7", "#ffb627"][i % 3] ?? "#ff8fab";
        ctx.beginPath();
        ctx.ellipse(bx - 8 * flap, by, 9 * flap, 6, -0.5, 0, Math.PI * 2);
        ctx.ellipse(bx + 8 * flap, by, 9 * flap, 6, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (bd === "rio") {
    // Río o piscina: banda de agua con orillas verdes
    repeat(280, farOff, (x, idx) => {
      ctx.fillStyle = "#5c4033";
      ctx.fillRect(x + 120, h * 0.5, 16, h * 0.3);
      ctx.fillStyle = pal.mid;
      ctx.beginPath(); ctx.arc(x + 128, h * 0.44 + hash(idx) * 10, 54, 0, Math.PI * 2); ctx.fill();
    });
    const water = ctx.createLinearGradient(0, h * 0.58, 0, h * 0.9);
    water.addColorStop(0, pal.far);
    water.addColorStop(1, pal.mid);
    ctx.fillStyle = water;
    ctx.fillRect(0, h * 0.6, w, h * 0.3);
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.lineWidth = 3;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath();
      for (let x = -10; x <= w + 10; x += 18) {
        const y = h * (0.66 + r * 0.08) + Math.sin((x + farOff + t * 30) * 0.03 + r * 2) * 3.5;
        if (x === -10) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.fillStyle = pal.mid;
    ctx.fillRect(0, h * 0.9, w, h * 0.1);
  } else if (bd === "montana" || bd === "nieve") {
    // Picos con nieve y pinos
    repeat(300, farOff, (x, idx) => {
      const peakH = h * (0.42 + hash(idx * 7) * 0.22);
      ctx.fillStyle = pal.far;
      ctx.beginPath();
      ctx.moveTo(x - 30, h * 0.92);
      ctx.lineTo(x + 130, h * 0.92 - peakH);
      ctx.lineTo(x + 290, h * 0.92);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(x + 130, h * 0.92 - peakH);
      ctx.lineTo(x + 102, h * 0.92 - peakH + 44);
      ctx.lineTo(x + 122, h * 0.92 - peakH + 34);
      ctx.lineTo(x + 140, h * 0.92 - peakH + 46);
      ctx.lineTo(x + 160, h * 0.92 - peakH + 42);
      ctx.closePath(); ctx.fill();
    });
    ctx.fillStyle = pal.mid;
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.moveTo(-10, h);
    for (let x = -10; x <= w + 10; x += 24) {
      const wx = x + midOff;
      ctx.lineTo(x, h * 0.93 - Math.sin(wx * 0.007 + level) * h * 0.04);
    }
    ctx.lineTo(w + 10, h);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    repeat(170, midOff, (x) => {
      ctx.fillStyle = bd === "nieve" ? "#3d7a5c" : "#2d6a4f";
      for (let i = 0; i < 3; i++) {
        const tw = 34 - i * 8;
        ctx.beginPath();
        ctx.moveTo(x + 40 - tw / 2, h * (0.92 - i * 0.07));
        ctx.lineTo(x + 40, h * (0.92 - i * 0.07) - 34);
        ctx.lineTo(x + 40 + tw / 2, h * (0.92 - i * 0.07));
        ctx.closePath(); ctx.fill();
      }
    });
    if (bd === "nieve") {
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      for (let i = 0; i < 46; i++) {
        const sx = ((hash(i * 13 + level) * (w + 80) - midOff * 0.4 + Math.sin(t + i) * 14) % (w + 80) + w + 80) % (w + 80) - 40;
        const sy = (hash(i * 29) * h + t * 26 * (0.5 + hash(i))) % h;
        ctx.beginPath(); ctx.arc(sx, sy, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (bd === "desierto") {
    // Dunas y cactus
    repeat(360, farOff, (x, idx) => {
      ctx.fillStyle = pal.far;
      ctx.beginPath();
      ctx.ellipse(x + 180, h * 0.9, 230, h * (0.2 + hash(idx) * 0.1), 0, Math.PI, 0);
      ctx.fill();
    });
    ctx.fillStyle = "#f2d08a";
    ctx.beginPath();
    ctx.moveTo(-10, h);
    for (let x = -10; x <= w + 10; x += 24) {
      const wx = x + midOff;
      ctx.lineTo(x, h * 0.9 - Math.sin(wx * 0.005 + level) * h * 0.05);
    }
    ctx.lineTo(w + 10, h);
    ctx.closePath(); ctx.fill();
    repeat(300, midOff, (x, idx) => {
      const cx = x + 90 + hash(idx * 5) * 110;
      ctx.fillStyle = "#2f9e63";
      roundRect(ctx, cx - 11, h * 0.66, 22, h * 0.26, 11); ctx.fill();
      roundRect(ctx, cx - 34, h * 0.74, 16, 12, 6); ctx.fill();
      roundRect(ctx, cx - 34, h * 0.68, 13, h * 0.1, 6); ctx.fill();
      roundRect(ctx, cx + 18, h * 0.78, 16, 12, 6); ctx.fill();
      roundRect(ctx, cx + 21, h * 0.72, 13, h * 0.1, 6); ctx.fill();
      ctx.fillStyle = "#ff5d8f";
      ctx.beginPath(); ctx.arc(cx, h * 0.655, 6, 0, Math.PI * 2); ctx.fill();
    });
  } else if (bd === "mercado") {
    // Puestos con toldos de colores
    repeat(260, farOff, (x, idx) => {
      ctx.fillStyle = ["#e8a87c", "#d98c6a", "#e5b98a"][Math.abs(idx) % 3] ?? pal.far;
      ctx.globalAlpha = 0.9;
      ctx.fillRect(x + 20, h * 0.34, 220, h * 0.52);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(255,246,220,0.85)";
      for (let c = 0; c < 3; c++) ctx.fillRect(x + 44 + c * 64, h * 0.42, 40, 46);
    });
    repeat(300, midOff, (x, idx) => {
      ctx.fillStyle = "#8a5a3b";
      ctx.fillRect(x + 36, h * 0.78, 200, h * 0.14);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = ["#ff6b4a", "#ffb627", "#7ac74f", "#ff5d8f"][i % 4] ?? "#ffb627";
        ctx.beginPath();
        ctx.arc(x + 62 + i * 30, h * 0.765, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 === 0 ? pal.accent : "#fff6e9";
        ctx.beginPath();
        ctx.moveTo(x + 22 + i * 29, h * 0.66);
        ctx.lineTo(x + 51 + i * 29, h * 0.66);
        ctx.lineTo(x + 44 + i * 29, h * 0.73);
        ctx.lineTo(x + 29 + i * 29, h * 0.73);
        ctx.closePath(); ctx.fill();
      }
      void idx;
    });
    ctx.fillStyle = "#b9a88f";
    ctx.fillRect(0, h * 0.92, w, h * 0.08);
  } else if (bd === "fiesta" || bd === "circo") {
    // Guirnaldas, globos y (circo) carpa de rayas
    if (bd === "circo") {
      repeat(560, farOff, (x) => {
        for (let i = 0; i < 9; i++) {
          ctx.fillStyle = i % 2 === 0 ? "#d93b3b" : "#fff6e9";
          ctx.beginPath();
          ctx.moveTo(x + 230, h * 0.3);
          ctx.lineTo(x + 60 + i * 42, h * 0.9);
          ctx.lineTo(x + 102 + i * 42, h * 0.9);
          ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = "#7a2d2d";
        ctx.beginPath();
        ctx.ellipse(x + 230, h * 0.9, 42, h * 0.13, 0, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = "#ffd166";
        starPath(ctx, x + 230, h * 0.26, 16, 0); ctx.fill();
      });
    } else {
      ctx.fillStyle = pal.mid;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(-10, h);
      for (let x = -10; x <= w + 10; x += 24) {
        const wx = x + midOff;
        ctx.lineTo(x, h * 0.93 - Math.sin(wx * 0.006 + level) * h * 0.04);
      }
      ctx.lineTo(w + 10, h);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
    }
    for (let row = 0; row < 2; row++) {
      const y0 = h * (0.16 + row * 0.13);
      ctx.strokeStyle = "rgba(90,60,40,0.55)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-10, y0);
      for (let x = -10; x <= w + 10; x += 30) ctx.lineTo(x, y0 + Math.sin((x + midOff) * 0.011 + row * 2) * 13 + 13);
      ctx.stroke();
      repeat(58, midOff, (x, idx) => {
        const y = y0 + Math.sin((x + midOff) * 0.011 + row * 2) * 13 + 15;
        ctx.fillStyle = ["#ff5d8f", "#ffb627", "#19b8a6", "#7ec8f7"][(Math.abs(idx) + row) % 4] ?? "#ffb627";
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.lineTo(x + 26, y); ctx.lineTo(x + 13, y + 30);
        ctx.closePath(); ctx.fill();
      });
    }
    for (let i = 0; i < 6; i++) {
      const bx = ((hash(i * 23 + level) * (w + 140) - midOff * 0.7) % (w + 140) + w + 140) % (w + 140) - 70;
      const by = h * 0.4 + hash(i * 31) * h * 0.3 + Math.sin(t * 1.8 + i * 2) * 8;
      ctx.fillStyle = ["#ff5d8f", "#ffb627", "#19b8a6", "#b388ff"][i % 4] ?? "#ffb627";
      ctx.beginPath(); ctx.ellipse(bx, by, 17, 21, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(90,60,40,0.6)"; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(bx, by + 21);
      ctx.quadraticCurveTo(bx + 6, by + 40, bx - 3, by + 58);
      ctx.stroke();
    }
  } else if (bd === "noche") {
    // Noche: siluetas de árboles y colinas bajo la luna
    repeat(240, farOff, (x, idx) => {
      ctx.fillStyle = pal.far;
      ctx.fillRect(x + 108, h * 0.56, 18, h * 0.36);
      for (const [dx, dy, r] of [[76, 0.48, 56], [128, 0.38, 68], [178, 0.5, 50]] as const) {
        ctx.beginPath();
        ctx.arc(x + dx, h * dy + hash(idx + dx) * 10, r, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.fillStyle = pal.mid;
    ctx.beginPath();
    ctx.moveTo(-10, h);
    for (let x = -10; x <= w + 10; x += 24) {
      const wx = x + midOff;
      ctx.lineTo(x, h * 0.92 - Math.sin(wx * 0.006 + level) * h * 0.045);
    }
    ctx.lineTo(w + 10, h);
    ctx.closePath(); ctx.fill();
    // luciérnagas
    ctx.fillStyle = "rgba(230,255,160,0.9)";
    for (let i = 0; i < 22; i++) {
      const fx = ((hash(i * 17 + level) * (w + 100) - midOff * 0.8) % (w + 100) + w + 100) % (w + 100) - 50;
      const fy = h * 0.55 + hash(i * 23) * h * 0.36 + Math.sin(t * 2.2 + i * 1.7) * 10;
      ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + i));
      ctx.beginPath(); ctx.arc(fx, fy, 2.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    // Guardería: estanterías con juguetes, ventana y camitas al fondo
    repeat(340, farOff, (x, idx) => {
      ctx.fillStyle = pal.far;
      roundRect(ctx, x + 30, h * 0.3, 250, h * 0.52, 12);
      ctx.fill();
      for (let r = 0; r < 3; r++) {
        const sy = h * (0.44 + r * 0.15);
        ctx.fillStyle = "#8a5a44";
        ctx.fillRect(x + 42, sy, 226, 9);
        for (let i = 0; i < 4; i++) {
          const ix = x + 66 + i * 56 + hash(idx * 13 + r * 7 + i) * 14;
          const kind = Math.floor(hash(idx * 7 + r * 3 + i) * 3);
          if (kind === 0) {
            ctx.fillStyle = ["#ff8fab", "#7fd4c1", "#ffd166"][i % 3] ?? "#ffd166";
            ctx.beginPath();
            ctx.arc(ix, sy - 15, 14, 0, Math.PI * 2);
            ctx.fill();
          } else if (kind === 1) {
            ctx.fillStyle = ["#7ec8f7", "#ffb627", "#ff6b4a"][i % 3] ?? "#ffb627";
            roundRect(ctx, ix - 14, sy - 32, 28, 32, 4);
            ctx.fill();
          } else {
            drawBone(ctx, ix, sy - 16, 0.85, Math.PI / 4);
          }
        }
      }
    });
    ctx.fillStyle = pal.mid;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(0, h * 0.88, w, h * 0.12);
    ctx.globalAlpha = 1;
    // camitas y burbujas de espuma flotando
    repeat(390, midOff, (x, idx) => {
      ctx.fillStyle = idx % 2 === 0 ? "#ff8fab" : "#7fd4c1";
      ctx.beginPath();
      ctx.ellipse(x + 110, h * 0.945, 74, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.beginPath();
      ctx.ellipse(x + 110, h * 0.935, 52, 13, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = "rgba(220,245,255,0.5)";
    for (let i = 0; i < 16; i++) {
      const span = w + 120;
      const bx = ((hash(i * 17 + level) * span - midOff * 0.7) % span + span) % span - 60;
      const by = h * 0.55 + hash(i * 23) * h * 0.34 + Math.sin(t * 1.6 + i) * 6;
      ctx.beginPath();
      ctx.arc(bx, by, 5 + hash(i * 31) * 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // motivos decorativos propios del tema, en el fondo
  ctx.globalAlpha = 0.5;
  repeat(210, midOff * 0.85, (x, idx) => {
    const mx = x + 60 + hash(idx * 7 + level) * 90;
    const my = h * (0.6 + hash(idx * 13) * 0.22);
    drawMotif(ctx, theme.motif, mx, my, 13 + hash(idx * 3) * 6, pal.accent);
  });
  ctx.globalAlpha = 1;
}

function drawGround(ctx: CanvasRenderingContext2D, s: Solid, pal: (typeof WORLDS)[number], level: number, theme: Theme) {
  const gk = theme.ground;
  const bodyGrad = ctx.createLinearGradient(0, s.y, 0, s.y + 210);
  bodyGrad.addColorStop(0, pal.body);
  bodyGrad.addColorStop(1, pal.bodyDark);
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(s.x, s.y + 8, s.w, s.h);
  // textura del cuerpo según el lugar
  if (gk === "sidewalk") {
    // ladrillos bajo la acera
    ctx.strokeStyle = "rgba(0,0,0,0.16)";
    ctx.lineWidth = 2;
    for (let r = 1; r <= 4; r++) {
      ctx.beginPath();
      ctx.moveTo(s.x, s.y + r * TILE + 8);
      ctx.lineTo(s.x + s.w, s.y + r * TILE + 8);
      ctx.stroke();
      for (let x = s.x + (r % 2) * 24; x < s.x + s.w; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, s.y + (r - 1) * TILE + 8);
        ctx.lineTo(x, s.y + r * TILE + 8);
        ctx.stroke();
      }
    }
  } else if (gk === "wood" || gk === "floor") {
    // tablones de madera
    ctx.strokeStyle = "rgba(0,0,0,0.2)";
    ctx.lineWidth = 2;
    for (let x = s.x + 26; x < s.x + s.w; x += 52) {
      ctx.beginPath();
      ctx.moveTo(x, s.y + 10);
      ctx.lineTo(x, s.y + Math.min(s.h, 190));
      ctx.stroke();
    }
    for (let r = 1; r <= 3; r++) ctx.fillRect(s.x, s.y + r * TILE + 6, s.w, 3);
  } else if (gk === "tiles") {
    // baldosas de cocina/baño/veterinario
    ctx.strokeStyle = "rgba(90,110,120,0.35)";
    ctx.lineWidth = 2;
    for (let r = 1; r <= 4; r++) {
      ctx.beginPath(); ctx.moveTo(s.x, s.y + r * TILE + 8); ctx.lineTo(s.x + s.w, s.y + r * TILE + 8); ctx.stroke();
    }
    for (let x = s.x + TILE; x < s.x + s.w; x += TILE) {
      ctx.beginPath(); ctx.moveTo(x, s.y + 8); ctx.lineTo(x, s.y + Math.min(s.h, 170)); ctx.stroke();
    }
  } else if (gk === "stone") {
    ctx.strokeStyle = "rgba(0,0,0,0.22)";
    ctx.lineWidth = 2.2;
    for (let i = 0; i < Math.floor(s.w / 46); i++) {
      const cx0 = s.x + 20 + i * 46 + hash(i + s.x) * 18;
      ctx.beginPath();
      ctx.moveTo(cx0, s.y + 34 + hash(i * 3 + s.x) * 60);
      ctx.lineTo(cx0 + 14, s.y + 58 + hash(i * 7) * 50);
      ctx.lineTo(cx0 + 4, s.y + 92 + hash(i * 11) * 40);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = "rgba(0,0,0,0.09)";
    for (let r = 1; r <= 3; r++) ctx.fillRect(s.x, s.y + r * TILE + 6, s.w, 3);
  }
  const tiles = Math.floor(s.w / TILE);
  for (let i = 0; i < tiles; i++) {
    const h1 = hash(level * 1000 + (s.x / TILE) * 7 + i * 13);
    const tx = s.x + i * TILE;
    if (h1 > 0.6) {
      // huellitas en la tierra/arena, conchas en la playa
      if (gk === "sand") {
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tx + 10 + h1 * 12, s.y + 44 + hash(i + s.x) * 70, 5.5, Math.PI, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tx + 4 + h1 * 12, s.y + 44 + hash(i + s.x) * 70);
        ctx.lineTo(tx + 16 + h1 * 12, s.y + 44 + hash(i + s.x) * 70);
        ctx.stroke();
      } else if (gk === "grass" || gk === "dirt" || gk === "snow") {
        drawPaw(ctx, tx + 10 + h1 * 12, s.y + 46 + hash(i + s.x) * 76, 6.5, gk === "snow" ? "rgba(110,150,190,0.4)" : "rgba(0,0,0,0.16)");
      } else if (gk === "rug" || gk === "wood" || gk === "floor") {
        drawPaw(ctx, tx + 12 + h1 * 10, s.y + 48 + hash(i + s.x) * 60, 6, "rgba(255,255,255,0.14)");
      }
    }
    // decoración sobre la superficie
    const h2 = hash(level * 77 + (s.x / TILE) * 3 + i * 29);
    if (h2 > 0.64 && gk === "grass") {
      ctx.strokeStyle = pal.grass;
      ctx.lineWidth = 2.2;
      const gx = tx + 6 + h2 * 18;
      ctx.beginPath();
      ctx.moveTo(gx, s.y + 2);
      ctx.quadraticCurveTo(gx - 3, s.y - 8, gx - 5, s.y - 11);
      ctx.moveTo(gx + 4, s.y + 2);
      ctx.quadraticCurveTo(gx + 5, s.y - 9, gx + 8, s.y - 12);
      ctx.stroke();
      if (h2 > 0.88) {
        ctx.fillStyle = pal.accent;
        ctx.beginPath();
        ctx.arc(gx + 8, s.y - 13, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff3b0";
        ctx.beginPath();
        ctx.arc(gx + 8, s.y - 13, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (h2 > 0.7 && gk === "sand") {
      // estrellita de mar en la arena
      ctx.fillStyle = "#ff9e6b";
      starPath(ctx, tx + 10 + h2 * 14, s.y - 2, 5, h2 * 3);
      ctx.fill();
    } else if (h2 > 0.78 && (gk === "sidewalk" || gk === "snow")) {
      drawPaw(ctx, tx + 14, s.y - 1, 5, "rgba(90,80,70,0.35)");
    }
  }
  // volumen: laterales en sombra y sombra proyectada bajo el borde
  const sideShade = ctx.createLinearGradient(s.x, 0, s.x + s.w, 0);
  sideShade.addColorStop(0, "rgba(0,0,0,0.20)");
  sideShade.addColorStop(0.06, "rgba(0,0,0,0)");
  sideShade.addColorStop(0.94, "rgba(0,0,0,0)");
  sideShade.addColorStop(1, "rgba(0,0,0,0.20)");
  ctx.fillStyle = sideShade;
  ctx.fillRect(s.x, s.y + 8, s.w, Math.min(s.h, 200));
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.fillRect(s.x, s.y + 14, s.w, 5);
  // borde superior: césped, arena, acera o alfombra
  ctx.fillStyle = pal.grass;
  roundRect(ctx, s.x - 1, s.y - 3, s.w + 2, 17, 7);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  roundRect(ctx, s.x - 1, s.y - 3, s.w + 2, 6, 3);
  ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,0.14)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(s.x - 1, s.y + 13.5);
  ctx.lineTo(s.x + s.w + 1, s.y + 13.5);
  ctx.stroke();
  if (gk === "sidewalk" || gk === "tiles") {
    // juntas de las losas
    ctx.strokeStyle = "rgba(90,90,90,0.4)";
    ctx.lineWidth = 2;
    for (let x = s.x + TILE; x < s.x + s.w; x += TILE) {
      ctx.beginPath();
      ctx.moveTo(x, s.y - 2);
      ctx.lineTo(x, s.y + 13);
      ctx.stroke();
    }
  } else if (gk === "rug") {
    // huellitas de la alfombra
    for (let x = s.x + 22; x < s.x + s.w - 10; x += 64) {
      drawPaw(ctx, x, s.y + 5, 5.5, "rgba(255,255,255,0.55)");
    }
  }
}

/** Obstáculo saltable de cada lugar: maceta, cono, castillo, hidrante o camitas. */
function drawPillarObstacle(ctx: CanvasRenderingContext2D, s: Solid, pal: (typeof WORLDS)[number], theme: Theme) {
  const pk = theme.pillar;
  const cx = s.x + s.w / 2;
  const baseY = s.y + s.h;
  softShadow(ctx, cx, baseY + 2, s.w * 0.72, 0.3);
  if (pk === "pot" || pk === "plant") {
    // maceta de terracota con plantita
    ctx.fillStyle = "#b85c38";
    ctx.beginPath();
    ctx.moveTo(s.x + 3, s.y + 8);
    ctx.lineTo(s.x + s.w - 3, s.y + 8);
    ctx.lineTo(s.x + s.w - 7, baseY);
    ctx.lineTo(s.x + 7, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d97b4f";
    roundRect(ctx, s.x, s.y, s.w, 12, 4);
    ctx.fill();
    ctx.fillStyle = "#5c4033";
    roundRect(ctx, s.x + 3, s.y + 2, s.w - 6, 7, 3);
    ctx.fill();
    ctx.strokeStyle = "#2f9e63";
    ctx.lineWidth = 3;
    for (const dx of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * 0.4, s.y + 3);
      ctx.quadraticCurveTo(cx + dx, s.y - 6, cx + dx * 1.5, s.y - 9);
      ctx.stroke();
    }
    drawPaw(ctx, cx, s.y + s.h * 0.58, 6, "rgba(255,246,233,0.8)");
  } else if (pk === "cone") {
    // cono de agility
    ctx.fillStyle = "#e4572e";
    ctx.beginPath();
    ctx.moveTo(cx - 13, baseY - 6);
    ctx.lineTo(cx - 4, s.y + 4);
    ctx.quadraticCurveTo(cx, s.y - 2, cx + 4, s.y + 4);
    ctx.lineTo(cx + 13, baseY - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    const stripeY = s.y + s.h * 0.42;
    ctx.beginPath();
    ctx.moveTo(cx - 9.5, stripeY + 12);
    ctx.lineTo(cx - 7, stripeY);
    ctx.lineTo(cx + 7, stripeY);
    ctx.lineTo(cx + 9.5, stripeY + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#c2410c";
    roundRect(ctx, s.x - 2, baseY - 7, s.w + 4, 7, 3);
    ctx.fill();
  } else if (pk === "sandcastle") {
    // castillo de arena con banderita
    ctx.fillStyle = "#e8c078";
    roundRect(ctx, s.x + 1, s.y + 8, s.w - 2, s.h - 8, 5);
    ctx.fill();
    ctx.fillStyle = "#f4d58d";
    roundRect(ctx, s.x - 1, s.y, s.w + 2, 13, 5);
    ctx.fill();
    for (let i = 0; i < 3; i++) ctx.fillRect(s.x + 2 + i * 10, s.y - 5, 7, 7);
    ctx.fillStyle = "rgba(160,110,50,0.55)";
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 9, 6, 8, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = "#7a4a2b";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, s.y - 4);
    ctx.lineTo(cx, s.y - 20);
    ctx.stroke();
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.moveTo(cx, s.y - 20);
    ctx.lineTo(cx + 13, s.y - 16);
    ctx.lineTo(cx, s.y - 12);
    ctx.closePath();
    ctx.fill();
  } else if (pk === "hydrant") {
    // hidrante rojo
    ctx.fillStyle = "#d93b3b";
    roundRect(ctx, s.x + 5, s.y + 10, s.w - 10, s.h - 10, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, s.y + 12, 12, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#b91c1c";
    roundRect(ctx, s.x + 1, baseY - 8, s.w - 2, 8, 3);
    ctx.fill();
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath();
    ctx.arc(cx, s.y + 4, 4.5, 0, Math.PI * 2);
    ctx.arc(s.x + 5, s.y + s.h * 0.45, 5, 0, Math.PI * 2);
    ctx.arc(s.x + s.w - 5, s.y + s.h * 0.45, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    roundRect(ctx, s.x + 9, s.y + 14, 6, s.h - 26, 3);
    ctx.fill();
  } else if (pk === "chair") {
    // silla de cocina / veterinario
    ctx.fillStyle = "#a9714b";
    roundRect(ctx, s.x + 2, s.y, s.w - 4, 10, 4); ctx.fill();
    roundRect(ctx, s.x + 2, s.y, 8, s.h, 3); ctx.fill();
    ctx.fillRect(s.x + s.w - 9, s.y + 10, 7, s.h - 10);
    ctx.fillStyle = pal.accent;
    roundRect(ctx, s.x + 4, s.y + 2, s.w - 8, 7, 3); ctx.fill();
  } else if (pk === "barrel") {
    ctx.fillStyle = "#9c6644";
    roundRect(ctx, s.x + 2, s.y + 3, s.w - 4, s.h - 3, 9); ctx.fill();
    ctx.fillStyle = "#b57f52";
    roundRect(ctx, s.x + 6, s.y + 3, s.w - 12, s.h - 6, 7); ctx.fill();
    ctx.fillStyle = "#5c4033";
    ctx.fillRect(s.x + 2, s.y + s.h * 0.3, s.w - 4, 6);
    ctx.fillRect(s.x + 2, s.y + s.h * 0.72, s.w - 4, 6);
    drawPaw(ctx, cx, s.y + s.h * 0.55, 6, "rgba(255,246,233,0.85)");
  } else if (pk === "stump") {
    ctx.fillStyle = "#7a5230";
    roundRect(ctx, s.x + 1, s.y + 6, s.w - 2, s.h - 6, 6); ctx.fill();
    ctx.fillStyle = "#d9b878";
    ctx.beginPath(); ctx.ellipse(cx, s.y + 7, s.w / 2, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(140,100,50,0.8)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, s.y + 7, s.w / 3.2, 5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#2f9e63";
    ctx.beginPath(); ctx.ellipse(cx + 9, s.y - 3, 6, 3.6, -0.5, 0, Math.PI * 2); ctx.fill();
  } else if (pk === "rock") {
    ctx.fillStyle = "#8a949e";
    ctx.beginPath();
    ctx.moveTo(s.x + 2, baseY);
    ctx.lineTo(s.x + 4, s.y + 14);
    ctx.lineTo(cx - 4, s.y + 2);
    ctx.lineTo(s.x + s.w - 5, s.y + 10);
    ctx.lineTo(s.x + s.w - 2, baseY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.beginPath();
    ctx.moveTo(cx - 4, s.y + 2); ctx.lineTo(s.x + s.w - 5, s.y + 10); ctx.lineTo(cx + 2, s.y + 20); ctx.lineTo(cx - 8, s.y + 14);
    ctx.closePath(); ctx.fill();
  } else if (pk === "snowman") {
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(cx, baseY - 13, 15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, s.y + 13, 11.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2b2f36";
    ctx.beginPath(); ctx.arc(cx - 4, s.y + 10, 1.9, 0, Math.PI * 2); ctx.arc(cx + 4, s.y + 10, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f07f13";
    ctx.beginPath(); ctx.moveTo(cx, s.y + 13); ctx.lineTo(cx + 13, s.y + 15.5); ctx.lineTo(cx, s.y + 17); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#d93b3b";
    roundRect(ctx, cx - 10, s.y + 21, 20, 6, 3); ctx.fill();
  } else if (pk === "cactus") {
    ctx.fillStyle = "#2f9e63";
    roundRect(ctx, cx - 10, s.y + 2, 20, s.h - 2, 10); ctx.fill();
    roundRect(ctx, s.x - 2, s.y + s.h * 0.42, 13, 10, 5); ctx.fill();
    roundRect(ctx, s.x - 2, s.y + s.h * 0.28, 11, s.h * 0.24, 5); ctx.fill();
    roundRect(ctx, s.x + s.w - 11, s.y + s.h * 0.55, 13, 10, 5); ctx.fill();
    roundRect(ctx, s.x + s.w - 9, s.y + s.h * 0.4, 11, s.h * 0.24, 5); ctx.fill();
    ctx.fillStyle = "#ff5d8f";
    ctx.beginPath(); ctx.arc(cx, s.y + 1, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 5 + (i % 2) * 10, s.y + 14 + i * (s.h / 5));
      ctx.lineTo(cx - 8 + (i % 2) * 16, s.y + 10 + i * (s.h / 5));
      ctx.stroke();
    }
  } else if (pk === "hay") {
    ctx.fillStyle = "#e8c96a";
    roundRect(ctx, s.x - 2, s.y + 4, s.w + 4, s.h - 4, 10); ctx.fill();
    ctx.strokeStyle = "rgba(160,120,40,0.75)"; ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, s.y + 8 + i * (s.h / 3.2), s.w / 2.4, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (pk === "gift") {
    ctx.fillStyle = pal.accent;
    roundRect(ctx, s.x + 1, s.y + 8, s.w - 2, s.h - 8, 5); ctx.fill();
    ctx.fillStyle = "#fff6e9";
    ctx.fillRect(cx - 4, s.y + 8, 8, s.h - 8);
    ctx.fillRect(s.x - 1, s.y + 2, s.w + 2, 10);
    ctx.strokeStyle = "#fff6e9"; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(cx - 7, s.y - 2, 7, 4.6, -0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx + 7, s.y - 2, 7, 4.6, 0.5, 0, Math.PI * 2); ctx.stroke();
  } else if (pk === "cake") {
    ctx.fillStyle = "#fff6e9";
    roundRect(ctx, s.x - 2, s.y + s.h * 0.45, s.w + 4, s.h * 0.55, 6); ctx.fill();
    ctx.fillStyle = "#ffb3c6";
    roundRect(ctx, s.x + 2, s.y + 10, s.w - 4, s.h * 0.42, 6); ctx.fill();
    ctx.fillStyle = "#ff5d8f";
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(s.x + 6 + i * 8, s.y + 12, 4.4, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#7ec8f7";
    ctx.fillRect(cx - 2.5, s.y - 8, 5, 16);
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.ellipse(cx, s.y - 12, 3.6, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (pk === "pumpkin") {
    ctx.fillStyle = "#f07f13";
    ctx.beginPath(); ctx.ellipse(cx, s.y + s.h / 2 + 3, s.w / 2 + 3, s.h / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(160,80,10,0.7)"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(cx, s.y + s.h / 2 + 3, s.w / 3.4, s.h / 2 - 2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#2f7a4d";
    roundRect(ctx, cx - 3, s.y - 4, 6, 11, 3); ctx.fill();
    ctx.fillStyle = "#3a2410";
    ctx.beginPath();
    ctx.moveTo(cx - 9, s.y + s.h * 0.42); ctx.lineTo(cx - 3, s.y + s.h * 0.34); ctx.lineTo(cx - 2, s.y + s.h * 0.46); ctx.closePath();
    ctx.moveTo(cx + 9, s.y + s.h * 0.42); ctx.lineTo(cx + 3, s.y + s.h * 0.34); ctx.lineTo(cx + 2, s.y + s.h * 0.46); ctx.closePath();
    ctx.fill();
  } else if (pk === "sign") {
    ctx.fillStyle = "#7a4a2b";
    ctx.fillRect(cx - 3.5, s.y + 14, 7, s.h - 14);
    ctx.fillStyle = pal.accent;
    roundRect(ctx, s.x - 4, s.y, s.w + 8, 24, 7); ctx.fill();
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, s.x, s.y + 4, s.w, 16, 5); ctx.fill();
    drawPaw(ctx, cx, s.y + 12, 6.5, pal.accent);
  } else if (pk === "egg") {
    ctx.fillStyle = pal.accent;
    ctx.beginPath(); ctx.ellipse(cx, s.y + s.h / 2 + 2, s.w / 2, s.h / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath(); ctx.ellipse(cx, s.y + s.h * 0.42, s.w / 2, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffd166";
    for (const [dx, dy] of [[-8, 0.62], [7, 0.72], [0, 0.84]] as const) {
      ctx.beginPath(); ctx.arc(cx + dx, s.y + s.h * dy, 3.6, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // pila de camitas mullidas
    const layers = Math.max(1, Math.round(s.h / TILE));
    for (let i = 0; i < layers; i++) {
      const ly = baseY - (i + 1) * TILE;
      ctx.fillStyle = i % 2 === 0 ? "#ff8fab" : "#7fd4c1";
      roundRect(ctx, s.x - 2 + (i % 2) * 3, ly + 4, s.w + 4 - (i % 2) * 6, TILE - 5, 11);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      roundRect(ctx, s.x + 4 + (i % 2) * 3, ly + 8, s.w - 8 - (i % 2) * 6, 9, 5);
      ctx.fill();
    }
    drawPaw(ctx, cx, s.y + 17, 6, "rgba(255,255,255,0.85)");
  }
}

function drawBlock(ctx: CanvasRenderingContext2D, s: Solid, t: number) {
  if (s.bumpT && s.bumpT > 0) s.bumpT = Math.max(0, s.bumpT - 0.06);
  const lift = s.bumpT ? Math.sin(s.bumpT * Math.PI) * -7 : 0;
  const y = s.y + lift;
  softShadow(ctx, s.x + TILE / 2 + 3, s.y + TILE + 7, TILE * 0.52, 0.22);
  if (!s.used) {
    const glow = ctx.createRadialGradient(s.x + TILE / 2, y + TILE / 2, 2, s.x + TILE / 2, y + TILE / 2, 34);
    glow.addColorStop(0, `rgba(255,209,102,${0.32 + Math.sin(t * 4 + s.x) * 0.12})`);
    glow.addColorStop(1, "rgba(255,209,102,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(s.x + TILE / 2, y + TILE / 2, 34, 0, Math.PI * 2);
    ctx.fill();
  }
  // caja de juguetes con huellita
  ctx.fillStyle = s.used ? "#8a7a68" : "#d99a55";
  roundRect(ctx, s.x + 1, y + 1, TILE - 2, TILE - 2, 6);
  ctx.fill();
  ctx.strokeStyle = s.used ? "#6d5f4f" : "#a96f2e";
  ctx.lineWidth = 2.4;
  roundRect(ctx, s.x + 3.5, y + 3.5, TILE - 7, TILE - 7, 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s.x + 2, y + 9);
  ctx.lineTo(s.x + TILE - 2, y + 9);
  ctx.stroke();
  if (!s.used) {
    const pulse = 1 + Math.sin(t * 4 + s.x) * 0.14;
    drawBone(ctx, s.x + TILE / 2, y + TILE / 2 + 3, pulse * 0.92, Math.PI / 4 + Math.sin(t * 3 + s.x) * 0.16);
  } else {
    drawPaw(ctx, s.x + TILE / 2, y + TILE / 2 + 2, 7, "rgba(70,55,40,0.55)");
  }
}

function drawPlatform(ctx: CanvasRenderingContext2D, p: Platform, pal: (typeof WORLDS)[number], t: number, theme: Theme) {
  if (p.kind === "crumble" && (p.fallenT ?? 0) > 0 && (p.fallenT ?? 0) < 2.2) return; // ya cayó
  if (p.kind === "crumble" && (p.crumbleT ?? 0) > 0.12) {
    ctx.save();
    ctx.translate((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2);
    drawPlatformBody(ctx, p, pal, t, theme);
    ctx.restore();
    return;
  }
  drawPlatformBody(ctx, p, pal, t, theme);
}

function drawPlatformBody(ctx: CanvasRenderingContext2D, p: Platform, pal: (typeof WORLDS)[number], t: number, theme: Theme) {
  const pk = theme.platform;
  softShadow(ctx, p.x + p.w / 2, p.y + 30, p.w * 0.46, 0.24);
  if (pk === "plank") {
    // tabla / banco / banco del jardín
    ctx.fillStyle = "#a96f2e";
    roundRect(ctx, p.x, p.y + 4, p.w, 13, 5);
    ctx.fill();
    ctx.fillStyle = "#c98a4b";
    roundRect(ctx, p.x - 2, p.y - 3, p.w + 4, 11, 5);
    ctx.fill();
    ctx.strokeStyle = "rgba(90,55,20,0.5)";
    ctx.lineWidth = 1.8;
    for (let x = p.x + 16; x < p.x + p.w - 6; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, p.y - 2);
      ctx.lineTo(x, p.y + 7);
      ctx.stroke();
    }
  } else if (pk === "ramp") {
    // rampa de agility azul y amarilla
    ctx.fillStyle = "#2563eb";
    roundRect(ctx, p.x, p.y + 4, p.w, 13, 5);
    ctx.fill();
    ctx.save();
    roundRect(ctx, p.x - 2, p.y - 3, p.w + 4, 11, 5);
    ctx.clip();
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(p.x - 2, p.y - 3, p.w + 4, 11);
    ctx.fillStyle = "#fbbf24";
    for (let x = p.x - 8; x < p.x + p.w + 8; x += 26) {
      ctx.save();
      ctx.translate(x, p.y + 2);
      ctx.rotate(0.5);
      ctx.fillRect(-4, -10, 8, 20);
      ctx.restore();
    }
    ctx.restore();
  } else if (pk === "surf") {
    // tabla de surf / flotador
    ctx.fillStyle = "#0e7490";
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, p.y + 7, p.w / 2 + 4, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#22d3ee";
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, p.y + 3, p.w / 2 + 4, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff6b4a";
    ctx.beginPath();
    ctx.ellipse(p.x + p.w / 2, p.y + 3, p.w * 0.3, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (pk === "awning") {
    // toldo de puesto de comida
    ctx.save();
    roundRect(ctx, p.x - 3, p.y - 4, p.w + 6, 13, 6);
    ctx.clip();
    for (let i = 0; i * 18 < p.w + 24; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#e4572e" : "#fff6e9";
      ctx.fillRect(p.x - 3 + i * 18, p.y - 4, 18, 13);
    }
    ctx.restore();
    ctx.fillStyle = "#c2410c";
    for (let x = p.x + 6; x < p.x + p.w; x += 18) {
      ctx.beginPath();
      ctx.arc(x, p.y + 9, 6, 0, Math.PI);
      ctx.fill();
    }
  } else if (pk === "log") {
    // tronco tumbado
    ctx.fillStyle = "#7a5230";
    roundRect(ctx, p.x - 3, p.y - 4, p.w + 6, 17, 8); ctx.fill();
    ctx.fillStyle = "#96683c";
    roundRect(ctx, p.x - 3, p.y - 4, p.w + 6, 8, 4); ctx.fill();
    ctx.fillStyle = "#d9b878";
    ctx.beginPath(); ctx.ellipse(p.x + 2, p.y + 4.5, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(p.x + p.w - 2, p.y + 4.5, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(90,55,20,0.55)"; ctx.lineWidth = 2;
    for (let x = p.x + 18; x < p.x + p.w - 8; x += 24) {
      ctx.beginPath(); ctx.moveTo(x, p.y - 1); ctx.lineTo(x + 8, p.y + 9); ctx.stroke();
    }
  } else if (pk === "table") {
    // mesa de cocina / camilla
    ctx.fillStyle = "#8a5a3b";
    ctx.fillRect(p.x + 6, p.y + 8, 7, 15);
    ctx.fillRect(p.x + p.w - 13, p.y + 8, 7, 15);
    ctx.fillStyle = "#c98a4b";
    roundRect(ctx, p.x - 3, p.y - 4, p.w + 6, 13, 5); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    roundRect(ctx, p.x - 3, p.y - 4, p.w + 6, 5, 2.5); ctx.fill();
  } else if (pk === "shelf") {
    // estantería con juguetes encima
    ctx.fillStyle = "#8a5a44";
    roundRect(ctx, p.x - 2, p.y + 2, p.w + 4, 12, 4); ctx.fill();
    ctx.fillStyle = "#a9714b";
    roundRect(ctx, p.x - 2, p.y - 3, p.w + 4, 8, 4); ctx.fill();
    for (let x = p.x + 14; x < p.x + p.w - 6; x += 30) {
      drawMotif(ctx, theme.motif, x, p.y - 11, 8, pal.accent);
    }
  } else if (pk === "cloud") {
    // nubecita mullida
    ctx.fillStyle = "rgba(255,255,255,0.96)";
    for (let x = p.x + 12; x < p.x + p.w; x += 24) {
      ctx.beginPath(); ctx.arc(x, p.y + 4, 13, 0, Math.PI * 2); ctx.fill();
    }
    roundRect(ctx, p.x, p.y - 2, p.w, 13, 7); ctx.fill();
  } else if (pk === "ice") {
    // bloque de hielo
    ctx.fillStyle = "#a8dcf2";
    roundRect(ctx, p.x - 2, p.y - 3, p.w + 4, 16, 6); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    roundRect(ctx, p.x - 2, p.y - 3, p.w + 4, 7, 3.5); ctx.fill();
    ctx.strokeStyle = "rgba(90,160,200,0.7)"; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(p.x + p.w * 0.3, p.y); ctx.lineTo(p.x + p.w * 0.42, p.y + 10);
    ctx.moveTo(p.x + p.w * 0.66, p.y); ctx.lineTo(p.x + p.w * 0.58, p.y + 10);
    ctx.stroke();
  } else if (pk === "hay") {
    // paca de heno
    ctx.fillStyle = "#e8c96a";
    roundRect(ctx, p.x - 2, p.y - 4, p.w + 4, 17, 8); ctx.fill();
    ctx.strokeStyle = "rgba(160,120,40,0.8)"; ctx.lineWidth = 2.2;
    for (let x = p.x + 12; x < p.x + p.w; x += 22) {
      ctx.beginPath(); ctx.moveTo(x, p.y - 3); ctx.lineTo(x, p.y + 12); ctx.stroke();
    }
  } else if (pk === "gift") {
    // caja de regalo grande
    ctx.fillStyle = pal.accent;
    roundRect(ctx, p.x - 2, p.y - 2, p.w + 4, 16, 5); ctx.fill();
    ctx.fillStyle = "#fff6e9";
    ctx.fillRect(p.x + p.w / 2 - 5, p.y - 2, 10, 16);
    ctx.fillRect(p.x - 2, p.y + 3, p.w + 4, 5);
  } else {
    // camita mullida
    ctx.fillStyle = "#e56b8c";
    roundRect(ctx, p.x - 2, p.y - 2, p.w + 4, 16, 8);
    ctx.fill();
    ctx.fillStyle = "#ffb3c6";
    roundRect(ctx, p.x + 3, p.y - 4, p.w - 6, 11, 6);
    ctx.fill();
    drawPaw(ctx, p.x + p.w / 2, p.y + 2, 5.5, "rgba(255,255,255,0.8)");
  }
  // luz cenital y sombra inferior: volumen en cualquier plataforma
  ctx.fillStyle = "rgba(255,255,255,0.30)";
  roundRect(ctx, p.x - 1, p.y - 4, p.w + 2, 4, 2);
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  roundRect(ctx, p.x, p.y + 11, p.w, 4.5, 2);
  ctx.fill();
  if (p.kind === "crumble") {
    ctx.strokeStyle = "rgba(90,60,30,0.75)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x + p.w * 0.3, p.y - 2);
    ctx.lineTo(p.x + p.w * 0.42, p.y + 6);
    ctx.lineTo(p.x + p.w * 0.34, p.y + 12);
    ctx.moveTo(p.x + p.w * 0.68, p.y - 2);
    ctx.lineTo(p.x + p.w * 0.58, p.y + 7);
    ctx.stroke();
  }
  if (p.kind === "moving") {
    // pelotitas de tenis colgando
    for (const fx of [p.x + 11, p.x + p.w - 11]) {
      const sway = Math.sin(t * 3 + fx) * 2.5;
      ctx.strokeStyle = "rgba(0,0,0,0.4)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fx, p.y + 14);
      ctx.lineTo(fx + sway, p.y + 24);
      ctx.stroke();
      ctx.fillStyle = "#c6e265";
      ctx.beginPath();
      ctx.arc(fx + sway, p.y + 30, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(fx + sway - 5, p.y + 30, 5, -1.1, 1.1);
      ctx.arc(fx + sway + 5, p.y + 30, 5, Math.PI - 1.1, Math.PI + 1.1);
      ctx.stroke();
    }
  }
  void pal;
}

/** Espinas de cada lugar: rosal, estacas, conchas, rejilla o juguetes. */
function drawSpikes(ctx: CanvasRenderingContext2D, spike: { x: number; y: number; w: number }, theme: Theme) {
  const colors: Record<Theme["spike"], [string, string]> = {
    thorn: ["#2f7a4d", "#1e5c38"],
    stakes: ["#c98a4b", "#8a5a2b"],
    shell: ["#a78bfa", "#7c5cbf"],
    grate: ["#94a3b8", "#64748b"],
    toy: ["#ff8fab", "#d95d84"],
    ice: ["#bfe9f7", "#6ab8d9"],
    cactus: ["#37b26a", "#1e7a46"],
  };
  const [fill, stroke] = colors[theme.spike];
  ctx.fillStyle = stroke;
  roundRect(ctx, spike.x - 2, spike.y - 4, spike.w + 4, 6, 3);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.4;
  const n = Math.round(spike.w / 13);
  for (let i = 0; i < n; i++) {
    const x = spike.x + (i * spike.w) / n;
    const sw = spike.w / n;
    ctx.beginPath();
    ctx.moveTo(x, spike.y - 2);
    ctx.lineTo(x + sw / 2, spike.y - 17);
    ctx.lineTo(x + sw, spike.y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (theme.spike === "thorn" || theme.spike === "cactus") {
    ctx.fillStyle = "#ff5d73";
    for (let i = 0; i < n; i += 2) {
      ctx.beginPath();
      ctx.arc(spike.x + ((i + 0.5) * spike.w) / n, spike.y - 6, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.spike === "shell" || theme.spike === "ice") {
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.arc(spike.x + ((i + 0.5) * spike.w) / n, spike.y - 8, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Saltarín de cada lugar: pelota, trampolín, flotador, neumático o cojín. */
function drawSpring(ctx: CanvasRenderingContext2D, x: number, groundY: number, anim: number, theme: Theme, t = 0) {
  const sk = theme.spring;
  const idle = anim > 0 ? 0 : Math.sin(t * 3.2 + x * 0.05) * 0.035;
  const squash = 1 - anim * 0.45 + idle;
  const cx = x + 16;
  softShadow(ctx, cx, groundY + 2, 21, 0.28);
  if (anim > 0.25) {
    ctx.strokeStyle = `rgba(255,143,171,${anim * 0.7})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(cx, groundY - 4, 22 + (1 - anim) * 20, 7 + (1 - anim) * 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (sk === "trampoline") {
    // trampolín de agility
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 13, groundY);
    ctx.lineTo(cx - 9, groundY - 10 * squash);
    ctx.moveTo(cx + 13, groundY);
    ctx.lineTo(cx + 9, groundY - 10 * squash);
    ctx.stroke();
    ctx.fillStyle = "#2563eb";
    ctx.beginPath();
    ctx.ellipse(cx, groundY - 12 * squash, 20 + anim * 4, 7 * squash, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.ellipse(cx, groundY - 14 * squash, 16, 5 * squash, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (sk === "float") {
    // flotador
    ctx.fillStyle = "#19b8a6";
    ctx.beginPath();
    ctx.ellipse(cx, groundY - 9 * squash, 20 + anim * 4, 10 * squash, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    for (const dx of [-13, 0, 13]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx, groundY - 11 * squash, 5.5, 7 * squash, dx * 0.03, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(14,116,144,0.55)";
    ctx.beginPath();
    ctx.ellipse(cx, groundY - 10 * squash, 8, 4 * squash, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (sk === "tire") {
    // neumático viejo
    ctx.fillStyle = "#2b2f36";
    ctx.beginPath();
    ctx.ellipse(cx, groundY - 10 * squash, 19 + anim * 4, 11 * squash, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4b5563";
    ctx.beginPath();
    ctx.ellipse(cx, groundY - 11 * squash, 10, 5.5 * squash, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (sk === "cushion") {
    // cojín elástico
    ctx.fillStyle = "#ff8fab";
    roundRect(ctx, cx - 20 - anim * 3, groundY - 17 * squash, 40 + anim * 6, 17 * squash, 9);
    ctx.fill();
    ctx.fillStyle = "#ffb3c6";
    roundRect(ctx, cx - 15, groundY - 17 * squash, 30, 8 * squash, 5);
    ctx.fill();
    drawPaw(ctx, cx, groundY - 8 * squash, 5.5, "rgba(255,255,255,0.85)");
    return;
  }
  if (sk === "mushroom") {
    // hongo saltarín del bosque/jardín
    ctx.fillStyle = "#fff3e0";
    roundRect(ctx, cx - 6, groundY - 13 * squash, 12, 13 * squash, 4); ctx.fill();
    ctx.fillStyle = "#e4572e";
    ctx.beginPath();
    ctx.ellipse(cx, groundY - 13 * squash, 19 + anim * 5, 12 * squash, 0, Math.PI, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    for (const [dx, dy, r] of [[-9, -19, 3.4], [2, -23, 4.2], [11, -17, 2.8]] as const) {
      ctx.beginPath(); ctx.arc(cx + dx, groundY + dy * squash, r, 0, Math.PI * 2); ctx.fill();
    }
    return;
  }
  if (sk === "hay" || sk === "snowball") {
    // paca de heno o bola de nieve elástica
    ctx.fillStyle = sk === "hay" ? "#e8c96a" : "#ffffff";
    ctx.beginPath();
    ctx.ellipse(cx, groundY - 12 * squash, 19 + anim * 4, 13 * squash, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = sk === "hay" ? "rgba(160,120,40,0.8)" : "rgba(140,180,215,0.8)";
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(cx, groundY - 12 * squash, 12, 8 * squash, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(cx, groundY - 12 * squash, 5.5, 4 * squash, 0, 0, Math.PI * 2); ctx.stroke();
    return;
  }
  // pelota grande
  ctx.fillStyle = "#ff6b4a";
  ctx.beginPath();
  ctx.ellipse(cx, groundY - 13 * squash, 18 + anim * 5, 14 * squash, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff6e9";
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.ellipse(cx, groundY - 13 * squash, 18 + anim * 5, 6 * squash, 0, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, groundY - 13 * squash, 8, 14 * squash, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** Punto de control: bebedero con banderita de hueso. */
function drawCheckpoint(ctx: CanvasRenderingContext2D, x: number, groundY: number, active: boolean, t: number) {
  softShadow(ctx, x, groundY + 2, 22, 0.28);
  ctx.strokeStyle = "#7a4a2b";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, groundY);
  ctx.lineTo(x, groundY - 64);
  ctx.stroke();
  const wave = Math.sin(t * 5 + x) * 3;
  ctx.fillStyle = active ? "#19b8a6" : "#9aa5b1";
  ctx.beginPath();
  ctx.moveTo(x, groundY - 64);
  ctx.quadraticCurveTo(x + 17, groundY - 60 + wave, x + 32, groundY - 55 + wave);
  ctx.quadraticCurveTo(x + 16, groundY - 49 + wave, x, groundY - 45);
  ctx.closePath();
  ctx.fill();
  drawBone(ctx, x + 13, groundY - 55 + wave * 0.6, 0.62, Math.PI / 4);
  if (active) {
    const glow = ctx.createRadialGradient(x, groundY - 66, 2, x, groundY - 66, 26);
    glow.addColorStop(0, "rgba(55,224,200,0.55)");
    glow.addColorStop(1, "rgba(55,224,200,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, groundY - 66, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = active ? "#ffd166" : "#cbd5e1";
  ctx.beginPath();
  ctx.arc(x, groundY - 66, 4.5, 0, Math.PI * 2);
  ctx.fill();
  // bebedero con agua fresca
  ctx.fillStyle = active ? "#e4572e" : "#8a94a6";
  ctx.beginPath();
  ctx.moveTo(x - 17, groundY - 11);
  ctx.lineTo(x + 17, groundY - 11);
  ctx.lineTo(x + 12, groundY);
  ctx.lineTo(x - 12, groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = active ? "#7dd3fc" : "#b6c2cf";
  ctx.beginPath();
  ctx.ellipse(x, groundY - 11, 17, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  if (active) {
    // onditas en el agua y gotitas que saltan
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 2; i++) {
      const ph = (t * 0.9 + i * 0.5) % 1;
      ctx.globalAlpha = 1 - ph;
      ctx.beginPath();
      ctx.ellipse(x, groundY - 11, 4 + ph * 12, 1.2 + ph * 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = "rgba(190,235,255,0.95)";
    for (let i = 0; i < 3; i++) {
      const ph = (t * 1.6 + i * 0.33) % 1;
      ctx.beginPath();
      ctx.arc(x + Math.sin(i * 2.4) * 8, groundY - 13 - Math.sin(ph * Math.PI) * 11, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Meta: la caseta de Kira con su camita y banderita de hueso. */
function drawGoal(ctx: CanvasRenderingContext2D, goalX: number, groundY: number, pal: (typeof WORLDS)[number], t: number) {
  const cx = goalX + 22;
  // resplandor cálido de casa
  const glow = ctx.createRadialGradient(cx, groundY - 52, 6, cx, groundY - 52, 92);
  glow.addColorStop(0, "rgba(255,209,102,0.5)");
  glow.addColorStop(1, "rgba(255,209,102,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, groundY - 52, 92, 0, Math.PI * 2);
  ctx.fill();
  // banderita de hueso
  ctx.strokeStyle = "#7a4a2b";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(goalX - 20, groundY);
  ctx.lineTo(goalX - 20, groundY - 92);
  ctx.stroke();
  const wave = Math.sin(t * 5.5) * 3;
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.moveTo(goalX - 20, groundY - 92);
  ctx.quadraticCurveTo(goalX - 2, groundY - 88 + wave, goalX + 14, groundY - 83 + wave);
  ctx.quadraticCurveTo(goalX - 3, groundY - 77 + wave, goalX - 20, groundY - 73);
  ctx.closePath();
  ctx.fill();
  drawBone(ctx, goalX - 6, groundY - 83 + wave * 0.6, 0.66, Math.PI / 4);
  // paredes de madera
  ctx.fillStyle = "#c98a4b";
  roundRect(ctx, goalX - 8, groundY - 78, 62, 78, 7);
  ctx.fill();
  ctx.strokeStyle = "rgba(90,55,20,0.45)";
  ctx.lineWidth = 2.2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(goalX - 8 + i * 15.5, groundY - 74);
    ctx.lineTo(goalX - 8 + i * 15.5, groundY - 4);
    ctx.stroke();
  }
  // tejado
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.moveTo(goalX - 18, groundY - 74);
  ctx.lineTo(cx, groundY - 116);
  ctx.lineTo(goalX + 64, groundY - 74);
  ctx.quadraticCurveTo(cx, groundY - 64, goalX - 18, groundY - 74);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.3)";
  ctx.beginPath();
  ctx.moveTo(goalX - 18, groundY - 74);
  ctx.lineTo(cx, groundY - 116);
  ctx.lineTo(cx + 12, groundY - 104);
  ctx.lineTo(goalX - 4, groundY - 72);
  ctx.closePath();
  ctx.fill();
  // puerta en arco con la camita dentro
  ctx.fillStyle = "#4a2f1d";
  ctx.beginPath();
  ctx.moveTo(cx - 17, groundY);
  ctx.lineTo(cx - 17, groundY - 34);
  ctx.arc(cx, groundY - 34, 17, Math.PI, 0);
  ctx.lineTo(cx + 17, groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ff8fab";
  ctx.beginPath();
  ctx.ellipse(cx, groundY - 5, 16, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffb3c6";
  ctx.beginPath();
  ctx.ellipse(cx, groundY - 7, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  softShadow(ctx, cx, groundY + 3, 46, 0.3);
  drawPaw(ctx, cx, groundY - 66, 7, "rgba(255,246,233,0.9)");
  // guirnalda de banderitas sobre la puerta
  ctx.strokeStyle = "rgba(90,55,20,0.65)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(goalX - 10, groundY - 70);
  ctx.quadraticCurveTo(cx, groundY - 58, goalX + 56, groundY - 70);
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const fx = goalX - 4 + i * 13;
    const fy = groundY - 68 + Math.sin((i / 4) * Math.PI) * 7;
    ctx.fillStyle = ["#ff5d8f", "#ffb627", "#19b8a6", "#7ec8f7", "#ff6b4a"][i] ?? "#ffb627";
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + 10, fy + 1);
    ctx.lineTo(fx + 5, fy + 11 + Math.sin(t * 5 + i * 1.6) * 1.6);
    ctx.closePath();
    ctx.fill();
  }
  // lucecitas del tejado parpadeando
  for (let i = 0; i < 7; i++) {
    const lx = goalX - 12 + i * 12.5;
    const ly = groundY - 76 - Math.sin((i / 6) * Math.PI) * 30;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 3.4 + i * 1.9));
    ctx.globalAlpha = tw;
    ctx.fillStyle = ["#ffd166", "#ff8fab", "#7fd4c1"][i % 3] ?? "#ffd166";
    ctx.beginPath();
    ctx.arc(lx, ly, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // estrella sobre el tejado
  const bob = Math.sin(t * 2.6) * 4;
  ctx.fillStyle = "#ffb627";
  starPath(ctx, cx, groundY - 132 + bob, 14, Math.sin(t * 2) * 0.18);
  ctx.fill();
  ctx.strokeStyle = "#d97706";
  ctx.lineWidth = 2;
  ctx.stroke();
  // corazoncitos flotando
  for (let i = 0; i < 5; i++) {
    const hx = cx + Math.sin(t * 1.7 + i * 1.9) * 44;
    const hy = groundY - 46 - ((t * 16 + i * 23) % 62);
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = "#ff8fab";
    heartPath(ctx, hx, hy, 5.5);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPickup(ctx: CanvasRenderingContext2D, p: Pickup, t: number) {
  const bob = Math.sin(t * 3 + p.phase) * 3.5;
  const y = p.y + bob;
  if (p.kind === "gem") {
    // Huesito coleccionable de Kira, con halo cálido y destello.
    const halo = ctx.createRadialGradient(p.x, y, 1, p.x, y, 21);
    halo.addColorStop(0, `rgba(255,224,150,${0.5 + Math.sin(t * 4 + p.phase) * 0.16})`);
    halo.addColorStop(1, "rgba(255,224,150,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(p.x, y, 21, 0, Math.PI * 2);
    ctx.fill();
    softShadow(ctx, p.x, p.y + 17, 10, 0.16);
    const squeeze = Math.abs(Math.cos(t * 3.4 + p.phase)) * 0.45 + 0.55;
    drawBone(ctx, p.x, y, squeeze, Math.PI / 4 + Math.sin(t * 2.6 + p.phase) * 0.22);
    const tw = Math.abs(Math.sin(t * 3.1 + p.phase * 2));
    if (tw > 0.72) {
      ctx.strokeStyle = `rgba(255,255,255,${(tw - 0.72) * 3})`;
      ctx.lineWidth = 1.8;
      ctx.lineCap = "round";
      const sx = p.x + 10, sy = y - 9, r = 4.5 * tw;
      ctx.beginPath();
      ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy);
      ctx.moveTo(sx, sy - r); ctx.lineTo(sx, sy + r);
      ctx.stroke();
      ctx.lineCap = "butt";
    }
  } else if (p.kind === "star") {
    const glow = ctx.createRadialGradient(p.x, y, 2, p.x, y, 34);
    glow.addColorStop(0, "rgba(255,182,39,0.65)");
    glow.addColorStop(1, "rgba(255,182,39,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, y, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffb627";
    starPath(ctx, p.x, y, 16, Math.sin(t * 2.4 + p.phase) * 0.22);
    ctx.fill();
    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = "#7a4a12";
    ctx.beginPath();
    ctx.arc(p.x - 4, y - 1, 1.8, 0, Math.PI * 2);
    ctx.arc(p.x + 4, y - 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#7a4a12";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(p.x, y + 2, 4.5, 0.3, Math.PI - 0.3);
    ctx.stroke();
  } else if (p.kind === "heart") {
    const pulse = 1 + Math.sin(t * 5 + p.phase) * 0.1;
    ctx.save();
    ctx.translate(p.x, y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = "#ff5d73";
    heartPath(ctx, 0, 0, 11);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.beginPath();
    ctx.arc(-4.5, -4.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Poderes en burbuja de colores.
    const bubble: Record<string, string> = {
      wings: "rgba(191,239,255,0.45)",
      shield: "rgba(167,243,180,0.5)",
      magnet: "rgba(255,190,190,0.5)",
      speed: "rgba(255,232,163,0.55)",
    };
    softShadow(ctx, p.x, p.y + 21, 13, 0.18);
    const pulse = 1 + Math.sin(t * 4.2 + p.phase) * 0.07;
    ctx.fillStyle = bubble[p.kind] ?? "rgba(255,255,255,0.4)";
    ctx.beginPath();
    ctx.arc(p.x, y, 17 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // anillo de destellos girando alrededor de la burbuja
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 7]);
    ctx.lineDashOffset = -t * 26;
    ctx.beginPath();
    ctx.arc(p.x, y, 21.5 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.ellipse(p.x - 7, y - 8, 5, 3.2, -0.6, 0, Math.PI * 2);
    ctx.fill();
    if (p.kind === "wings") {
      drawWing(ctx, p.x - 2, y + 3, 1, t);
      drawWing(ctx, p.x + 2, y + 3, -1, t);
    } else if (p.kind === "shield") {
      ctx.fillStyle = "#22c55e";
      ctx.beginPath();
      ctx.moveTo(p.x, y - 11);
      ctx.quadraticCurveTo(p.x + 10, y - 8, p.x + 10, y - 2);
      ctx.quadraticCurveTo(p.x + 10, y + 7, p.x, y + 12);
      ctx.quadraticCurveTo(p.x - 10, y + 7, p.x - 10, y - 2);
      ctx.quadraticCurveTo(p.x - 10, y - 8, p.x, y - 11);
      ctx.fill();
      ctx.strokeStyle = "#15803d";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(p.x - 4.5, y);
      ctx.lineTo(p.x - 1, y + 4);
      ctx.lineTo(p.x + 5, y - 4.5);
      ctx.stroke();
    } else if (p.kind === "magnet") {
      ctx.strokeStyle = "#dc2626";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(p.x, y - 1, 8, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(p.x - 11.5, y - 1, 7, 9);
      ctx.fillRect(p.x + 4.5, y - 1, 7, 9);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.4;
      ctx.strokeRect(p.x - 11.5, y - 1, 7, 9);
      ctx.strokeRect(p.x + 4.5, y - 1, 7, 9);
    } else {
      // rayo turbo
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.moveTo(p.x + 3, y - 13);
      ctx.lineTo(p.x - 7, y + 2);
      ctx.lineTo(p.x - 0.5, y + 2);
      ctx.lineTo(p.x - 3, y + 13);
      ctx.lineTo(p.x + 8, y - 3);
      ctx.lineTo(p.x + 1.5, y - 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
}

function drawBone(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#fff3d6";
  ctx.strokeStyle = "#d9a05b";
  ctx.lineWidth = 1.6;
  // eje del hueso
  roundRect(ctx, -9, -3.4, 18, 6.8, 3.4);
  ctx.fill();
  ctx.stroke();
  // nudillos de los extremos
  for (const [kx, ky] of [[-9, -4.6], [-9, 4.6], [9, -4.6], [9, 4.6]] as const) {
    ctx.beginPath();
    ctx.arc(kx, ky, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath();
  ctx.ellipse(-3, -1.6, 4.4, 1.7, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Obstáculo del tramo de vuelo según el lugar: cerca, túnel, palmera, poste o estantería. */
function drawPipe(
  ctx: CanvasRenderingContext2D,
  x: number, w: number, gapY: number, gapH: number,
  pal: (typeof WORLDS)[number],
  theme: Theme,
) {
  const pk = theme.pipe;
  const gapTop = gapY - gapH / 2;
  const gapBottom = gapY + gapH / 2;
  const bottom = WORLD_H * TILE + 160;
  for (const [py, ph, capAtBottom] of [[-160, gapTop + 160, true], [gapBottom, bottom - gapBottom, false]] as const) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, py, w, ph);
    ctx.clip();
    if (pk === "fence") {
      // cerca alta del patio
      ctx.fillStyle = "#fff6e9";
      ctx.fillRect(x, py, w, ph);
      ctx.fillStyle = "rgba(190,150,100,0.5)";
      for (let px = x + 12; px < x + w; px += 17) ctx.fillRect(px, py, 3, ph);
      ctx.fillStyle = "#e8d3ae";
      for (let ry = py + 26; ry < py + ph; ry += 74) ctx.fillRect(x, ry, w, 12);
    } else if (pk === "tunnel") {
      // túnel de agility azul y amarillo
      for (let ry = py - 20, i = 0; ry < py + ph + 20; ry += 34, i++) {
        ctx.fillStyle = i % 2 === 0 ? "#2563eb" : "#fbbf24";
        ctx.fillRect(x, ry, w, 34);
      }
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(x + 6, py, 9, ph);
    } else if (pk === "palm" || pk === "tree") {
      // tronco de palmera
      const grad = ctx.createLinearGradient(x, 0, x + w, 0);
      grad.addColorStop(0, "#7a4a2b");
      grad.addColorStop(0.5, "#a9714b");
      grad.addColorStop(1, "#7a4a2b");
      ctx.fillStyle = grad;
      ctx.fillRect(x, py, w, ph);
      ctx.strokeStyle = "rgba(70,40,18,0.55)";
      ctx.lineWidth = 3;
      for (let ry = py + 18; ry < py + ph; ry += 30) {
        ctx.beginPath();
        ctx.moveTo(x + 3, ry);
        ctx.quadraticCurveTo(x + w / 2, ry + 8, x + w - 3, ry);
        ctx.stroke();
      }
    } else if (pk === "building") {
      // poste / esquina de edificio con ladrillos
      ctx.fillStyle = "#b5654a";
      ctx.fillRect(x, py, w, ph);
      ctx.strokeStyle = "rgba(90,40,25,0.45)";
      ctx.lineWidth = 2;
      for (let ry = py + 20; ry < py + ph; ry += 26) {
        ctx.beginPath();
        ctx.moveTo(x, ry);
        ctx.lineTo(x + w, ry);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(255,246,220,0.85)";
      for (let ry = py + 34; ry < py + ph - 30; ry += 104) {
        roundRect(ctx, x + w / 2 - 13, ry, 26, 34, 4);
        ctx.fill();
      }
    } else if (pk === "cloud" || pk === "ice") {
      // columna de nubes o de hielo
      ctx.fillStyle = pk === "cloud" ? "rgba(255,255,255,0.96)" : "#a8dcf2";
      ctx.fillRect(x, py, w, ph);
      ctx.fillStyle = pk === "cloud" ? "rgba(200,225,245,0.8)" : "rgba(255,255,255,0.75)";
      for (let ry = py + 24; ry < py + ph; ry += 52) {
        ctx.beginPath(); ctx.ellipse(x + w / 2, ry, w / 2, 15, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (pk === "tent") {
      // lona de carpa / feria a rayas
      for (let i = 0; i * 16 < w + 16; i++) {
        ctx.fillStyle = i % 2 === 0 ? pal.accent : "#fff6e9";
        ctx.fillRect(x + i * 16, py, 16, ph);
      }
      ctx.fillStyle = "rgba(0,0,0,0.08)";
      ctx.fillRect(x, py, 8, ph);
    } else if (pk === "cactus") {
      // cactus gigante
      ctx.fillStyle = "#2f9e63";
      ctx.fillRect(x, py, w, ph);
      ctx.strokeStyle = "rgba(20,90,50,0.6)"; ctx.lineWidth = 3;
      for (let px = x + 12; px < x + w; px += 16) {
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.stroke();
      }
      ctx.fillStyle = "#ff5d8f";
      for (let ry = py + 40; ry < py + ph; ry += 110) {
        ctx.beginPath(); ctx.arc(x + w / 2, ry, 6, 0, Math.PI * 2); ctx.fill();
      }
    } else if (pk === "arch") {
      // arco de la piscina / entrada
      ctx.fillStyle = pal.accent;
      ctx.fillRect(x, py, w, ph);
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      for (let ry = py + 26; ry < py + ph; ry += 56) {
        drawPaw(ctx, x + w / 2, ry, 8, "rgba(255,255,255,0.9)");
      }
    } else {
      // estantería de juguetes
      ctx.fillStyle = "#8a5a44";
      ctx.fillRect(x, py, w, ph);
      for (let ry = py + 44, i = 0; ry < py + ph + 44; ry += 58, i++) {
        ctx.fillStyle = "#6f4530";
        ctx.fillRect(x, ry, w, 8);
        ctx.fillStyle = ["#ff8fab", "#7fd4c1", "#ffd166", "#7ec8f7"][i % 4] ?? "#ffd166";
        ctx.beginPath();
        ctx.arc(x + w / 2 - 11, ry - 13, 11, 0, Math.PI * 2);
        ctx.fill();
        drawBone(ctx, x + w / 2 + 13, ry - 14, 0.8, Math.PI / 4);
      }
    }
    // volumen: luz a la izquierda, sombra a la derecha y junto al hueco
    const vol = ctx.createLinearGradient(x, 0, x + w, 0);
    vol.addColorStop(0, "rgba(255,255,255,0.20)");
    vol.addColorStop(0.35, "rgba(255,255,255,0)");
    vol.addColorStop(1, "rgba(0,0,0,0.22)");
    ctx.fillStyle = vol;
    ctx.fillRect(x, py, w, ph);
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    if (capAtBottom) ctx.fillRect(x, gapTop - 26, w, 10);
    else ctx.fillRect(x, gapBottom + 16, w, 10);
    ctx.restore();
    // borde del hueco, bien visible y temático
    const capY = capAtBottom ? gapTop - 16 : gapBottom;
    if (pk === "palm" || pk === "tree") {
      // hojas de palmera / copa del árbol en el borde del hueco
      ctx.strokeStyle = "#2f9e63";
      ctx.lineWidth = 6;
      const ly = capAtBottom ? gapTop - 4 : gapBottom + 4;
      const dirY = capAtBottom ? -1 : 1;
      for (const dx of [-w / 2, -w / 4, 0, w / 4, w / 2]) {
        ctx.beginPath();
        ctx.moveTo(x + w / 2, ly);
        ctx.quadraticCurveTo(x + w / 2 + dx, ly + dirY * 20, x + w / 2 + dx * 1.5, ly + dirY * 8);
        ctx.stroke();
      }
    }
    ctx.fillStyle = pal.accent;
    roundRect(ctx, x - 4, capY, w + 8, 16, 6);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    roundRect(ctx, x - 4, capY, w + 8, 6, 3);
    ctx.fill();
    drawPaw(ctx, x + w / 2, capY + 8, 5, "rgba(255,255,255,0.9)");
  }
}

function drawZoneMarkers(
  ctx: CanvasRenderingContext2D,
  zone: Zone,
  pal: (typeof WORLDS)[number],
  t: number,
) {
  const groundY = 11 * TILE;
  // huellitas de salida y llegada
  for (const lx of [zone.x1, zone.x2]) {
    for (let r = 0; r < 5; r++) {
      drawPaw(ctx, lx + (r % 2 === 0 ? -7 : 7), groundY - 12 - r * 15, 6, r % 2 === 0 ? "#1d2440" : pal.accent);
    }
  }
  // cartel de aviso en la entrada
  const sx = zone.entryX + TILE * 1.6;
  ctx.fillStyle = "#7a4a2b";
  ctx.fillRect(sx - 3, groundY - 56, 6, 56);
  ctx.fillStyle = "#fff6e9";
  roundRect(ctx, sx - 46, groundY - 102, 92, 50, 10);
  ctx.fill();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 3.5;
  roundRect(ctx, sx - 46, groundY - 102, 92, 50, 10);
  ctx.stroke();
  drawPaw(ctx, sx - 34, groundY - 90, 6, pal.accent);
  drawPaw(ctx, sx + 34, groundY - 90, 6, pal.accent);
  ctx.fillStyle = "#1d2440";
  ctx.textAlign = "center";
  ctx.font = "900 17px ui-rounded, system-ui, sans-serif";
  ctx.fillText(zone.kind === "flappy" ? "¡A VOLAR!" : "¡CARRERA!", sx, groundY - 79);
  ctx.font = "800 11.5px ui-rounded, system-ui, sans-serif";
  ctx.fillStyle = "#6b7280";
  ctx.fillText(zone.kind === "flappy" ? "toca para aletear" : "salta las espinas", sx, groundY - 62);
  const bob = Math.sin(t * 5) * 3;
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.moveTo(sx + 56 + bob, groundY - 86);
  ctx.lineTo(sx + 70 + bob, groundY - 77);
  ctx.lineTo(sx + 56 + bob, groundY - 68);
  ctx.closePath();
  ctx.fill();
}

function drawHazard(ctx: CanvasRenderingContext2D, hz: Hazard, t: number, theme: Theme) {
  if (hz.kind === "fire") {
    // chorro de agua: manguera, aspersor, fuente, hidrante o ducha
    ctx.fillStyle = theme.accent;
    roundRect(ctx, hz.x - 14, hz.y - 12, 28, 12, 5);
    ctx.fill();
    ctx.fillStyle = "#475569";
    roundRect(ctx, hz.x - 6, hz.y - 19, 12, 9, 3);
    ctx.fill();
    if (theme.backdrop === "patio" || theme.backdrop === "jardin") {
      // la manguera enrollada junto a la boquilla
      ctx.strokeStyle = "#2f9e63";
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(hz.x - 20, hz.y - 6, 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    const jetH = fireHeight(hz, t);
    if (jetH > 4) {
      const wob = Math.sin(t * 17 + hz.phase) * 3.5;
      const grad = ctx.createLinearGradient(0, hz.y, 0, hz.y - jetH);
      grad.addColorStop(0, "rgba(56,150,220,0.92)");
      grad.addColorStop(0.6, "rgba(125,211,252,0.9)");
      grad.addColorStop(1, "rgba(224,248,255,0.95)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(hz.x - 11, hz.y - 8);
      ctx.quadraticCurveTo(hz.x - 13, hz.y - jetH * 0.55, hz.x + wob, hz.y - jetH);
      ctx.quadraticCurveTo(hz.x + 13, hz.y - jetH * 0.55, hz.x + 11, hz.y - 8);
      ctx.closePath();
      ctx.fill();
      // gotas y espuma
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      for (let i = 0; i < 7; i++) {
        const fy = hz.y - 14 - ((t * 190 + i * 37 + hz.phase * 40) % Math.max(20, jetH - 8));
        const fx = hz.x + Math.sin(t * 9 + i * 2.4) * 8;
        ctx.beginPath();
        ctx.arc(fx, fy, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(hz.x, hz.y - 6, 17, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // aviso: gotitas antes de que salga el chorro
      ctx.fillStyle = "rgba(125,211,252,0.85)";
      const puff = (t * 0.9 + hz.phase) % 1;
      ctx.beginPath();
      ctx.arc(hz.x, hz.y - 24 - puff * 12, 3 + puff * 2.5, 0, Math.PI * 2);
      ctx.arc(hz.x - 7, hz.y - 18 - puff * 8, 2.2, 0, Math.PI * 2);
      ctx.arc(hz.x + 7, hz.y - 18 - puff * 8, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (hz.kind === "pendulum") {
    // pelota de tenis colgando de una cuerda
    ctx.strokeStyle = "rgba(122,74,43,0.9)";
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(hz.baseX, hz.baseY);
    ctx.lineTo(hz.x, hz.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#7a4a2b";
    ctx.beginPath();
    ctx.arc(hz.baseX, hz.baseY, 6, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createRadialGradient(hz.x - 5, hz.y - 5, 2, hz.x, hz.y, hz.r + 3);
    grad.addColorStop(0, "#e2f59b");
    grad.addColorStop(1, "#a3c93e");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(hz.x, hz.y, hz.r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(hz.x - hz.r - 2, hz.y, hz.r * 0.85, -1.05, 1.05);
    ctx.arc(hz.x + hz.r + 2, hz.y, hz.r * 0.85, Math.PI - 1.05, Math.PI + 1.05);
    ctx.stroke();
    return;
  }
  // kind === "saw"
  if (hz.axis === "x") {
    // aspiradora robot patrullando: ¡el terror de Kira!
    const dir = Math.cos(t * hz.speed * Math.PI + hz.phase) >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(hz.x, hz.y + 6);
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.beginPath();
    ctx.ellipse(0, 13, 19, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createLinearGradient(0, -14, 0, 12);
    grad.addColorStop(0, "#e2e8f0");
    grad.addColorStop(1, "#94a3b8");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.ellipse(0, -6, 11, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // ojito luminoso enfadado
    ctx.fillStyle = "#dc2626";
    ctx.beginPath();
    ctx.arc(dir * 11, -2, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(dir * 5, -8);
    ctx.lineTo(dir * 14, -5.5);
    ctx.stroke();
    // cepillos girando
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2.6;
    for (const bx of [-13, 13]) {
      const rot = t * 16 + bx;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const ang = rot + (i * Math.PI * 2) / 3;
        ctx.moveTo(bx, 11);
        ctx.lineTo(bx + Math.cos(ang) * 8, 11 + Math.sin(ang) * 4);
      }
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  // pelota erizo de juguete rodando en el aire
  const rot = t * 7 + hz.phase;
  ctx.save();
  ctx.translate(hz.x, hz.y);
  ctx.rotate(rot);
  ctx.fillStyle = "#ff8fab";
  const teeth = 12;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const ang = (i * Math.PI) / teeth;
    const rad = i % 2 === 0 ? hz.r + 2 : hz.r * 0.72;
    const x = Math.cos(ang) * rad;
    const y = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffb3c6";
  ctx.beginPath();
  ctx.arc(0, 0, hz.r * 0.66, 0, Math.PI * 2);
  ctx.fill();
  drawPaw(ctx, 0, 0, 6, "rgba(255,255,255,0.9)");
  ctx.restore();
}

function drawWing(ctx: CanvasRenderingContext2D, x: number, y: number, dir: number, t: number, big = false) {
  const flap = Math.sin(t * (big ? 17 : 14)) * (big ? 0.5 : 0.35);
  const sc = big ? 1.35 : 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir * sc, sc);
  ctx.rotate(-0.5 + flap);
  // plumas en tres capas, de atrás hacia adelante
  const layers: Array<[string, number]> = [["#cfe9f7", 1], ["#eaf7ff", 0.8], ["#ffffff", 0.58]];
  for (const [color, k] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(14 * k, -15 * k, 26 * k, -12 * k);
    ctx.quadraticCurveTo(17 * k, -5 * k, 19 * k, 1 * k);
    ctx.quadraticCurveTo(10 * k, -1 * k, 11 * k, 5 * k);
    ctx.quadraticCurveTo(4 * k, 3 * k, 0, 4 * k);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(120,170,210,0.65)";
  ctx.lineWidth = 1.3;
  for (const k of [0.42, 0.68, 0.94]) {
    ctx.beginPath();
    ctx.moveTo(2, 1);
    ctx.quadraticCurveTo(12 * k, -8 * k, 23 * k, -10 * k);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, t: number, theme: Theme) {
  const crit = theme.critters;
  const cx = e.x + e.w / 2;
  const dir = e.vx >= 0 ? 1 : -1;
  const flyingE = e.type === "flyer" || e.type === "swooper";
  softShadow(ctx, cx, e.y + e.h + (flyingE ? 26 : 3), e.w * (flyingE ? 0.42 : 0.58), flyingE ? 0.16 : 0.28);
  ctx.save();
  ctx.translate(cx, e.y + e.h);
  ctx.scale(dir, 1);
  if (e.type === "walker") {
    // gato atigrado que araña
    const step = Math.sin(e.t * 13) * 5;
    ctx.strokeStyle = "#d97b2f";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-13, -14);
    ctx.quadraticCurveTo(-24, -22, -20 + Math.sin(e.t * 6) * 3, -34);
    ctx.stroke();
    ctx.lineCap = "butt";
    ctx.fillStyle = "#c96a24";
    for (const [lx, ph] of [[-10, 0], [-4, Math.PI], [7, Math.PI], [12, 0]] as const) {
      const lift = Math.max(0, Math.sin(e.t * 13 + ph)) * 3.5;
      roundRect(ctx, lx - 3 + Math.sin(e.t * 13 + ph) * 2.5, -10 - lift, 6, 10, 3);
      ctx.fill();
    }
    void step;
    const grad = ctx.createLinearGradient(0, -27, 0, -4);
    grad.addColorStop(0, "#f2a24b");
    grad.addColorStop(1, "#d97b2f");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(-1, -16, 16, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(140,70,15,0.65)";
    ctx.lineWidth = 2.6;
    for (const sx of [-10, -3, 4]) {
      ctx.beginPath();
      ctx.moveTo(sx, -25);
      ctx.quadraticCurveTo(sx + 2, -17, sx, -9);
      ctx.stroke();
    }
    ctx.fillStyle = "#fff3e0";
    ctx.beginPath();
    ctx.ellipse(9, -12, 6.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // cabeza con orejas puntiagudas
    ctx.fillStyle = "#f2a24b";
    ctx.beginPath();
    ctx.arc(13, -24, 9.5, 0, Math.PI * 2);
    ctx.fill();
    for (const ex of [6.5, 16]) {
      ctx.beginPath();
      ctx.moveTo(ex - 4, -30);
      ctx.lineTo(ex, -40);
      ctx.lineTo(ex + 4.5, -30);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffb3c6";
      ctx.beginPath();
      ctx.moveTo(ex - 1.8, -31.5);
      ctx.lineTo(ex + 0.4, -36.5);
      ctx.lineTo(ex + 2.6, -31.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#f2a24b";
    }
    // ojos verdes enfadados y bigotes
    ctx.fillStyle = "#1e7a46";
    ctx.beginPath();
    ctx.ellipse(16.5, -25, 2.6, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#12261a";
    ctx.beginPath();
    ctx.ellipse(17.2, -25, 1.1, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8a4a12";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(12, -30.5);
    ctx.lineTo(20, -28.5);
    ctx.stroke();
    ctx.fillStyle = "#e56b8c";
    ctx.beginPath();
    ctx.moveTo(20.5, -21);
    ctx.lineTo(23.5, -21);
    ctx.lineTo(22, -18.8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 1.4;
    for (const wy of [-21, -18.5]) {
      ctx.beginPath();
      ctx.moveTo(20, wy);
      ctx.lineTo(29, wy - 1.5);
      ctx.stroke();
    }
    // garra lista para arañar
    ctx.strokeStyle = "#fff3e0";
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(15 + i * 2.4, -3.5);
      ctx.lineTo(17 + i * 2.4, -0.5);
      ctx.stroke();
    }
  } else if (e.type === "flyer" && crit === "garden") {
    // mariposa traviesa del jardín/bosque
    const flap = Math.abs(Math.sin(t * 16 + e.t * 4)) * 0.75 + 0.25;
    for (const sd of [-1, 1]) {
      ctx.fillStyle = sd < 0 ? "#ff8fab" : "#ffb3c6";
      ctx.beginPath();
      ctx.ellipse(sd * 11 * flap, -19, 12 * flap, 8, sd * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#b388ff";
      ctx.beginPath();
      ctx.ellipse(sd * 9 * flap, -8, 9 * flap, 6, sd * -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(sd * 12 * flap, -20, 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#4a3560";
    ctx.beginPath(); ctx.ellipse(0, -13, 4.6, 10, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4, -22, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#4a3560"; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(5, -26); ctx.quadraticCurveTo(10, -32, 14, -31); ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(5.5, -22.5, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1d2440";
    ctx.beginPath(); ctx.arc(6.3, -22.5, 1.2, 0, Math.PI * 2); ctx.fill();
  } else if ((e.type === "flyer" || e.type === "swooper") && crit === "night") {
    // murciélago de la noche
    const flap = Math.sin(t * 20 + e.t * 4) * 0.6;
    ctx.fillStyle = "#3b2d5c";
    for (const sd of [-1, 1]) {
      ctx.save();
      ctx.translate(sd * 5, -15);
      ctx.rotate(sd * (0.35 + flap));
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(sd * 14, -9, sd * 24, -4);
      ctx.quadraticCurveTo(sd * 17, 1, sd * 19, 6);
      ctx.quadraticCurveTo(sd * 11, 3, sd * 10, 8);
      ctx.quadraticCurveTo(sd * 4, 4, 0, 5);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    const grad = ctx.createLinearGradient(0, -24, 0, 0);
    grad.addColorStop(0, "#5b4a8a");
    grad.addColorStop(1, "#3b2d5c");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(0, -12, 11, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3b2d5c";
    for (const ex of [-6, 5]) {
      ctx.beginPath();
      ctx.moveTo(ex - 3.6, -20); ctx.lineTo(ex, -30); ctx.lineTo(ex + 3.6, -20);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#ff8fab";
    ctx.beginPath(); ctx.ellipse(1, -7.5, 5.6, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    for (const fx of [-2.5, 4.5]) {
      ctx.beginPath();
      ctx.moveTo(fx - 1.6, -8.5); ctx.lineTo(fx, -4); ctx.lineTo(fx + 1.6, -8.5);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(5, -15, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1d2440";
    ctx.beginPath(); ctx.arc(6.2, -15, 1.7, 0, Math.PI * 2); ctx.fill();
  } else if (e.type === "flyer") {
    // abeja zumbona
    const flap = Math.sin(t * 34 + e.t * 4) * 0.5;
    ctx.fillStyle = "rgba(220,245,255,0.85)";
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(s * 2, -19);
      ctx.rotate(s * (0.55 + flap));
      ctx.beginPath();
      ctx.ellipse(s * 9, -3, 11, 5, s * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = "#3a2f1d";
    ctx.beginPath();
    ctx.moveTo(-13, -11);
    ctx.lineTo(-20, -8.5);
    ctx.lineTo(-13, -6);
    ctx.closePath();
    ctx.fill();
    const grad = ctx.createLinearGradient(0, -22, 0, 0);
    grad.addColorStop(0, "#ffd94d");
    grad.addColorStop(1, "#f2b01e");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, -11, 14, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, -11, 14, 10.5, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#3a2f1d";
    ctx.fillRect(-9, -22, 5.5, 22);
    ctx.fillRect(0.5, -22, 5.5, 22);
    ctx.restore();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(9.5, -14, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1d2440";
    ctx.beginPath();
    ctx.arc(11.2, -14, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#3a2f1d";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(5, -19.5);
    ctx.lineTo(13, -17.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(7, -20);
    ctx.quadraticCurveTo(11, -27, 15, -26);
    ctx.stroke();
    ctx.fillStyle = "#3a2f1d";
    ctx.beginPath();
    ctx.arc(15.5, -26, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === "spiky") {
    // erizo: no se puede aplastar
    const roll = e.t * 2.2 * dir;
    ctx.translate(0, -14);
    ctx.fillStyle = "#6b4a2f";
    for (let i = 0; i < 14; i++) {
      const ang = (i * Math.PI) / 7 + roll * 0.22;
      const x1 = Math.cos(ang) * 9;
      const y1 = Math.sin(ang) * 9;
      const x2 = Math.cos(ang) * 17.5;
      const y2 = Math.sin(ang) * 17.5;
      ctx.beginPath();
      ctx.moveTo(x1 - 3.6, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x1 + 3.6, y1);
      ctx.closePath();
      ctx.fill();
    }
    const grad = ctx.createRadialGradient(-4, -5, 2, 0, 0, 14);
    grad.addColorStop(0, "#a97a4b");
    grad.addColorStop(1, "#6b4a2f");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f2d5a7";
    ctx.beginPath();
    ctx.ellipse(9, 1, 7.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2b1d12";
    ctx.beginPath();
    ctx.arc(15.5, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(7, -3.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1d2440";
    ctx.beginPath();
    ctx.arc(8.4, -3.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === "charger" && (crit === "farm" || crit === "snow")) {
    // oveja (campo/granja) o reno (nieve/Navidad) que embiste
    const gallop = Math.sin(e.t * (Math.abs(e.vx) > 90 ? 20 : 9)) * 4;
    ctx.fillStyle = crit === "snow" ? "#8a5a3b" : "#5c4a3a";
    for (const [lx, ph] of [[-11, 0], [-4, Math.PI], [7, Math.PI], [13, 0]] as const) {
      roundRect(ctx, lx - 3, -10 + Math.max(0, Math.sin(e.t * 17 + ph)) * 3.5, 6, 10, 2.5);
      ctx.fill();
    }
    void gallop;
    if (crit === "farm") {
      // lana esponjosa
      ctx.fillStyle = "#ffffff";
      for (const [dx, dy, r] of [[-12, -18, 10], [-3, -23, 12], [7, -22, 11], [13, -16, 9], [0, -14, 12]] as const) {
        ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = "#5c4a3a";
      ctx.beginPath(); ctx.ellipse(17, -19, 7.5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(13, -25, 5, 3, -0.6, 0, Math.PI * 2); ctx.fill();
    } else {
      const grad = ctx.createLinearGradient(0, -28, 0, -4);
      grad.addColorStop(0, "#a9714b");
      grad.addColorStop(1, "#7a4a2b");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(0, -17, 17, 11.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff3e0";
      ctx.beginPath(); ctx.ellipse(4, -12, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#a9714b";
      ctx.beginPath(); ctx.ellipse(16, -23, 8, 7, 0.3, 0, Math.PI * 2); ctx.fill();
      // cuernos de reno y nariz roja
      ctx.strokeStyle = "#6f4525"; ctx.lineWidth = 3; ctx.lineCap = "round";
      for (const bx of [11, 17]) {
        ctx.beginPath();
        ctx.moveTo(bx, -29);
        ctx.quadraticCurveTo(bx - 2, -40, bx + 3, -46);
        ctx.moveTo(bx - 1, -37); ctx.lineTo(bx - 8, -41);
        ctx.moveTo(bx + 1, -42); ctx.lineTo(bx + 8, -45);
        ctx.stroke();
      }
      ctx.lineCap = "butt";
      ctx.fillStyle = "#d93b3b";
      ctx.beginPath(); ctx.arc(23.5, -21, 3.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(18, -21, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1d2440";
    ctx.beginPath(); ctx.arc(19.4, -21, 1.9, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#3a2a1a"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(13.5, -26.5); ctx.lineTo(21, -24.5); ctx.stroke();
  } else if (e.type === "charger") {
    // cartero en bicicleta: acelera cuando Kira se acerca
    const pedal = e.t * (Math.abs(e.vx) > 90 ? 15 : 7);
    ctx.strokeStyle = "#2b2f36";
    ctx.lineWidth = 3.4;
    for (const wx of [-15, 15]) {
      ctx.beginPath();
      ctx.arc(wx, -9, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 3; i++) {
        const ang = pedal + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(wx, -9);
        ctx.lineTo(wx + Math.cos(ang) * 8.4, -9 + Math.sin(ang) * 8.4);
        ctx.stroke();
      }
      ctx.lineWidth = 3.4;
    }
    ctx.strokeStyle = "#0e7490";
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(-15, -9);
    ctx.lineTo(-3, -21);
    ctx.lineTo(11, -21);
    ctx.lineTo(15, -9);
    ctx.moveTo(-3, -21);
    ctx.lineTo(1, -9);
    ctx.lineTo(15, -9);
    ctx.moveTo(11, -21);
    ctx.lineTo(13, -27);
    ctx.stroke();
    // piernas pedaleando
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    for (const ph of [0, Math.PI]) {
      const fx = 1 + Math.cos(pedal + ph) * 6;
      const fy = -9 + Math.sin(pedal + ph) * 6;
      ctx.beginPath();
      ctx.moveTo(-2, -27);
      ctx.lineTo((fx - 2) / 2 + 3, -19);
      ctx.lineTo(fx, fy);
      ctx.stroke();
    }
    ctx.lineCap = "butt";
    // torso con uniforme y mochila de cartas
    ctx.fillStyle = "#2563eb";
    ctx.beginPath();
    ctx.ellipse(0, -33, 9, 11, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f59e0b";
    roundRect(ctx, -15, -40, 12, 15, 4);
    ctx.fill();
    ctx.fillStyle = "#fff6e9";
    roundRect(ctx, -13, -45, 10, 7, 2);
    ctx.fill();
    ctx.strokeStyle = "#d9a05b";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-13, -45);
    ctx.lineTo(-8, -41);
    ctx.lineTo(-3, -45);
    ctx.stroke();
    // brazo al manillar
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(5, -38);
    ctx.lineTo(13, -28);
    ctx.stroke();
    ctx.lineCap = "butt";
    // cabeza con gorra
    ctx.fillStyle = "#f2c49b";
    ctx.beginPath();
    ctx.arc(8, -47, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1d4ed8";
    ctx.beginPath();
    ctx.arc(8, -49, 8.4, Math.PI, 0);
    ctx.fill();
    roundRect(ctx, 11, -50, 11, 3.6, 2);
    ctx.fill();
    ctx.fillStyle = "#1d2440";
    ctx.beginPath();
    ctx.arc(11.5, -46.5, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#8a5a3b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(11, -42.5, 3.4, 0.2, Math.PI * 0.7);
    ctx.stroke();
  } else if (e.type === "swooper") {
    // paloma (gaviota en la playa) que se lanza en picado
    const flap = Math.sin(t * 19 + e.t * 4) * 0.55;
    const body = crit === "beach" ? "#f8fafc" : "#9aa5b1";
    const wing = crit === "beach" ? "#cbd5e1" : "#6b7686";
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.moveTo(-11, -13);
    ctx.lineTo(-23, -18);
    ctx.lineTo(-21, -10);
    ctx.lineTo(-23, -5);
    ctx.lineTo(-11, -7);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.translate(-2, -15);
    ctx.rotate(-0.45 - flap);
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.ellipse(-9, -4, 15, 6, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const grad = ctx.createLinearGradient(0, -24, 0, 0);
    grad.addColorStop(0, body);
    grad.addColorStop(1, wing);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, -12, 13.5, 10, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crit === "beach" ? "#ffffff" : "#7d8aa0";
    ctx.beginPath();
    ctx.arc(11, -19, 7.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.moveTo(17.5, -20);
    ctx.lineTo(25, -17.5);
    ctx.lineTo(17.5, -15.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(12.5, -20.5, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#b91c1c";
    ctx.beginPath();
    ctx.arc(13.8, -20.5, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(8.5, -25);
    ctx.lineTo(15.5, -23.5);
    ctx.stroke();
    ctx.strokeStyle = "#e4572e";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(2, -3);
    ctx.lineTo(4, 0);
    ctx.moveTo(8, -3.5);
    ctx.lineTo(10, 0);
    ctx.stroke();
  } else if (crit === "farm") {
    // conejo saltarín del campo / Pascua
    const sq = e.squash > 0 ? 1 - e.squash * 0.22 : 1;
    ctx.scale(1 / Math.sqrt(sq), sq);
    ctx.fillStyle = "#e8e2da";
    ctx.beginPath();
    ctx.ellipse(-10, -3, 8, 4.2, 0, 0, Math.PI * 2);
    ctx.ellipse(11, -3, 8, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath(); ctx.arc(-14, -14, 5.5, 0, Math.PI * 2); ctx.fill();
    const grad = ctx.createLinearGradient(0, -26, 0, 0);
    grad.addColorStop(0, "#f7f2ea");
    grad.addColorStop(1, "#d9d0c2");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(0, -13, 14, 11.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(11, -20, 8.6, 0, Math.PI * 2); ctx.fill();
    for (const ex of [6, 12]) {
      ctx.save();
      ctx.translate(ex, -27);
      ctx.rotate(ex === 6 ? -0.22 : 0.14);
      ctx.fillStyle = "#f7f2ea";
      ctx.beginPath(); ctx.ellipse(0, -8, 3.8, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffb3c6";
      ctx.beginPath(); ctx.ellipse(0, -8, 1.9, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(13.5, -21.5, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#1d2440";
    ctx.beginPath(); ctx.arc(14.8, -21.5, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff8fab";
    ctx.beginPath(); ctx.arc(19, -18, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(16.5, -16, 4.4, 5);
  } else if (crit === "beach") {
    // cangrejo saltarín de la playa
    const sq = e.squash > 0 ? 1 - e.squash * 0.22 : 1;
    ctx.scale(1 / Math.sqrt(sq), sq);
    ctx.strokeStyle = "#c2410c";
    ctx.lineWidth = 3.4;
    ctx.lineCap = "round";
    for (const lx of [-11, -5, 5, 11]) {
      ctx.beginPath();
      ctx.moveTo(lx, -7);
      ctx.lineTo(lx + Math.sign(lx) * 6, -1);
      ctx.stroke();
    }
    ctx.lineCap = "butt";
    const grad = ctx.createLinearGradient(0, -24, 0, -2);
    grad.addColorStop(0, "#fb7c4a");
    grad.addColorStop(1, "#e4572e");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, -13, 14.5, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // pinzas
    for (const px of [-16, 16]) {
      ctx.beginPath();
      ctx.arc(px, -19, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff0d0";
      ctx.beginPath();
      ctx.moveTo(px, -19);
      ctx.lineTo(px + Math.sign(px) * 8, -23);
      ctx.lineTo(px + Math.sign(px) * 8, -15);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = grad;
    }
    for (const ex of [-5, 5]) {
      ctx.strokeStyle = "#c2410c";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ex, -21);
      ctx.lineTo(ex, -28);
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(ex, -29.5, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1d2440";
      ctx.beginPath();
      ctx.arc(ex + 1.4, -29.5, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#9a3412";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -12, 5, 0.3, Math.PI - 0.3);
    ctx.stroke();
  } else {
    // ranita saltarina
    const sq = e.squash > 0 ? 1 - e.squash * 0.22 : 1;
    ctx.scale(2 - sq > 1.2 ? 1.12 : 1 / Math.sqrt(sq), sq);
    ctx.fillStyle = "#2f9e63";
    ctx.beginPath();
    ctx.ellipse(-9, -3, 7.5, 4.5, 0, 0, Math.PI * 2);
    ctx.ellipse(10, -3, 7.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createLinearGradient(0, -26, 0, 0);
    grad.addColorStop(0, "#57cc7a");
    grad.addColorStop(1, "#2f9e63");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, -13, 14.5, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e9fbd8";
    ctx.beginPath();
    ctx.ellipse(3, -8, 8, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const ex of [-4, 7]) {
      ctx.fillStyle = "#57cc7a";
      ctx.beginPath();
      ctx.arc(ex, -25, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(ex, -25.5, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1d2440";
      ctx.beginPath();
      ctx.arc(ex + 1.4, -25.5, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "#1e6b41";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(4, -13, 5.5, 0.2, Math.PI - 0.6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, eng: Engine, t: number) {
  // Kira: cachorra delgada negra/marrón/blanca, orejas caídas, mancha negra
  // en el hocico, pecho blanco y patitas blancas, como en la foto de Muse.
  // Animada por estados: reposo, correr, derrapar, saltar, caer y aletear.
  if (eng.invuln > 0 && Math.floor(t * 14) % 2 === 0 && !eng.won) {
    ctx.globalAlpha = 0.35;
  }
  const cx = eng.px + PW / 2;
  const feetY = eng.py + PH;
  const flying = eng.mode === "flappy";
  const running = (eng.onGround && Math.abs(eng.vx) > 40) || eng.mode === "dash";
  const airborne = !eng.onGround && !flying;
  const rising = airborne && eng.vy < -60;
  const falling = airborne && eng.vy >= -60;
  const skidding = eng.skid > 0.35 && eng.onGround;
  const idle = !running && !airborne && !flying;
  const speedK = Math.min(1, Math.abs(eng.vx) / 430);
  const breathe = idle ? Math.sin(t * 2.6) * 0.018 : 0;
  const bob = running && eng.onGround ? Math.abs(Math.sin(eng.runT * 2.4)) * (2.2 + speedK * 1.6) : 0;
  const lean = skidding
    ? -0.22 * eng.skid
    : running && eng.onGround
      ? 0.05 + speedK * 0.09
      : 0;
  const tilt = flying
    ? Math.max(-0.42, Math.min(0.55, eng.vy / 900))
    : airborne
      ? Math.max(-0.16, Math.min(0.3, eng.vy / 2600))
      : lean;

  /* sombra proyectada sobre el suelo/plataforma más cercano debajo */
  {
    let groundBelow: number | null = null;
    for (const sol of eng.data.solids) {
      if (cx < sol.x - 4 || cx > sol.x + sol.w + 4) continue;
      if (sol.y >= feetY - 6 && (groundBelow === null || sol.y < groundBelow)) groundBelow = sol.y;
    }
    for (const pl of eng.data.platforms) {
      if (cx < pl.x - 4 || cx > pl.x + pl.w + 4) continue;
      if (pl.y >= feetY - 6 && (groundBelow === null || pl.y < groundBelow)) groundBelow = pl.y;
    }
    if (groundBelow !== null) {
      const dist = Math.max(0, groundBelow - feetY);
      const k = Math.max(0.25, 1 - dist / 340);
      softShadow(ctx, cx, groundBelow + 4, 24 * k + 6, 0.34 * k);
    }
  }

  // burbuja del escudo con brillo girando
  if (eng.shieldT > 0) {
    const pulse = 1 + Math.sin(t * 6) * 0.05;
    const g = ctx.createRadialGradient(cx - 9, eng.py + PH / 2 - 13, 3, cx, eng.py + PH / 2 - 4, 32 * pulse);
    g.addColorStop(0, "rgba(220,255,230,0.4)");
    g.addColorStop(0.7, "rgba(134,239,172,0.16)");
    g.addColorStop(1, "rgba(134,239,172,0.05)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, eng.py + PH / 2 - 4, 31 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(74,222,128,0.85)";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, eng.py + PH / 2 - 4, 27 * pulse, t * 2.4, t * 2.4 + 1.1);
    ctx.stroke();
    ctx.lineCap = "butt";
  }
  // anillos del imán atrayendo huesitos
  if (eng.magnetT > 0) {
    for (let i = 0; i < 2; i++) {
      const ph = (t * 1.4 + i * 0.5) % 1;
      ctx.strokeStyle = `rgba(248,113,113,${(1 - ph) * 0.55})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, eng.py + PH / 2 - 4, 46 - ph * 20, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.save();
  ctx.translate(cx, feetY - bob);
  ctx.scale(eng.face, 1);
  ctx.rotate(tilt);
  const sq = eng.squash;
  ctx.scale(1 + sq * 0.5, 1 - sq + breathe);

  // alas de poder (grandes al volar en la zona Flappy)
  if (eng.wingsT > 0 || flying) {
    drawWing(ctx, -5, -21, -1, t, flying);
  }

  // cola curvada con punta marrón: se mueve según el estado
  const wagSpeed = flying ? 18 : running ? 15 : idle ? 7 : 10;
  const wagAmp = idle ? 0.42 : 0.3;
  const wag = Math.sin(t * wagSpeed) * wagAmp;
  ctx.save();
  ctx.translate(-15, -18);
  ctx.rotate(-0.5 + wag + (falling ? 0.35 : rising ? -0.25 : 0));
  ctx.strokeStyle = "#23202a";
  ctx.lineWidth = 6.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-11, -3 + wag * 7, -18, -9 + wag * 11);
  ctx.stroke();
  ctx.strokeStyle = "#c98a4b";
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(-15.5, -7.4 + wag * 10);
  ctx.quadraticCurveTo(-17.4, -8.6 + wag * 11, -18.6, -9.6 + wag * 11.5);
  ctx.stroke();
  ctx.lineCap = "butt";
  ctx.restore();

  /* patitas articuladas (cadera -> rodilla -> patita blanca) por estado */
  const phase = eng.runT * 2.4;
  type LegPose = { hipX: number; footX: number; footY: number; front: boolean; far: boolean };
  const runLeg = (hipX: number, ph: number, front: boolean, far: boolean): LegPose => {
    const swing = Math.sin(phase + ph);
    const lift = Math.max(0, Math.cos(phase + ph)) * (5 + speedK * 4);
    return { hipX, footX: hipX + swing * (8 + speedK * 4), footY: -lift, front, far };
  };
  let legs: LegPose[];
  if (flying) {
    const trail = Math.sin(t * 9) * 2.2;
    legs = [
      { hipX: -10, footX: -19, footY: -3 + trail, front: false, far: true },
      { hipX: 9, footX: 3, footY: -5 - trail, front: true, far: true },
      { hipX: -6, footX: -16, footY: -1 - trail, front: false, far: false },
      { hipX: 12, footX: 6, footY: -3 + trail, front: true, far: false },
    ];
  } else if (rising) {
    legs = [
      { hipX: -10, footX: -16, footY: -2, front: false, far: true },
      { hipX: 9, footX: 15, footY: -7, front: true, far: true },
      { hipX: -6, footX: -13, footY: 0, front: false, far: false },
      { hipX: 12, footX: 18, footY: -5, front: true, far: false },
    ];
  } else if (falling) {
    const paddle = Math.sin(t * 13) * 3;
    legs = [
      { hipX: -10, footX: -15, footY: -6 + paddle, front: false, far: true },
      { hipX: 9, footX: 16, footY: -4 - paddle, front: true, far: true },
      { hipX: -6, footX: -12, footY: -4 - paddle, front: false, far: false },
      { hipX: 12, footX: 19, footY: -6 + paddle, front: true, far: false },
    ];
  } else if (skidding) {
    legs = [
      { hipX: -10, footX: -4, footY: 0, front: false, far: true },
      { hipX: 9, footX: 19, footY: 0, front: true, far: true },
      { hipX: -6, footX: 0, footY: 0, front: false, far: false },
      { hipX: 12, footX: 22, footY: 0, front: true, far: false },
    ];
  } else if (running) {
    // pares diagonales: delantera cercana con trasera lejana
    legs = [
      runLeg(-10, Math.PI, false, true),
      runLeg(9, 0, true, true),
      runLeg(-6, 0, false, false),
      runLeg(12, Math.PI, true, false),
    ];
  } else {
    const shift = Math.sin(t * 1.4) * 0.8;
    legs = [
      { hipX: -10, footX: -11, footY: 0, front: false, far: true },
      { hipX: 9, footX: 9 + shift, footY: 0, front: true, far: true },
      { hipX: -6, footX: -6, footY: 0, front: false, far: false },
      { hipX: 12, footX: 13 - shift, footY: 0, front: true, far: false },
    ];
  }
  for (const leg of legs) {
    const hipY = -11;
    const kneeX = (leg.hipX + leg.footX) / 2 + (leg.front ? 3.4 : -3.8);
    const kneeY = (hipY + leg.footY) / 2 + 1.5;
    ctx.strokeStyle = leg.far ? "#141118" : "#23202a";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(leg.hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.stroke();
    ctx.strokeStyle = leg.far ? "#a96f35" : "#c98a4b";
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(kneeX, kneeY);
    ctx.lineTo(leg.footX, leg.footY - 1.6);
    ctx.stroke();
    ctx.lineCap = "butt";
    ctx.fillStyle = "#fff8ee";
    ctx.beginPath();
    ctx.ellipse(leg.footX + 1.6, leg.footY - 1.6, 4.6, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // cuerpo delgado negro con pecho blanco, contorno y luz en el lomo
  const bodyGrad = ctx.createLinearGradient(0, -30, 0, -4);
  bodyGrad.addColorStop(0, "#3a3547");
  bodyGrad.addColorStop(0.55, "#23202a");
  bodyGrad.addColorStop(1, "#141118");
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(-1, -16.5, 17.5, 10.5, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(8,6,12,0.55)";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.ellipse(-2, -17.5, 15.5, 9.4, -0.06, Math.PI * 1.08, Math.PI * 1.62);
  ctx.stroke();
  ctx.lineCap = "butt";
  ctx.fillStyle = "#fff8ee";
  ctx.beginPath();
  ctx.ellipse(10.5, -14.5, 7.6, 7.8, 0.25, 0, Math.PI * 2);
  ctx.fill();
  // mancha marrón en el costado
  ctx.fillStyle = "rgba(201,138,75,0.85)";
  ctx.beginPath();
  ctx.ellipse(-8, -12, 6.4, 4.2, -0.3, 0, Math.PI * 2);
  ctx.fill();

  // collar coral con plaquita de huesito que se balancea
  ctx.strokeStyle = "#ff6b4a";
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.arc(13.5, -24.5, 8.6, 0.5, Math.PI * 1.25);
  ctx.stroke();
  const tagSwing = Math.sin(t * (running ? 11 : 5)) * 0.3 + lean * 1.4;
  drawBone(ctx, 16.5 + Math.sin(tagSwing) * 2.4, -15.5 + Math.abs(Math.cos(tagSwing)) * 0.8, 0.42, Math.PI / 4 + tagSwing);

  /* orejas caídas con inercia: se echan atrás al correr/volar y suben al caer */
  const earBase = flying ? -0.55 : running ? -0.34 - speedK * 0.22 : falling ? 0.5 : rising ? -0.18 : skidding ? 0.3 : 0;
  const earFlap = Math.sin(t * (running || flying ? 13 : 5.5)) * (running || flying ? 0.16 : 0.07)
    + Math.max(-0.3, Math.min(0.45, eng.vy / 1500));
  const earTwitch = idle && t % 4.7 > 4.55 ? Math.sin((t % 4.7 - 4.55) * 60) * 0.14 : 0;
  ctx.save();
  ctx.translate(9, -40);
  ctx.rotate(0.5 + earBase + earFlap * 0.8);
  ctx.fillStyle = "#141118";
  ctx.beginPath();
  ctx.ellipse(0, 8, 5.6, 11.5, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // cabeza grande de cachorra
  const headGrad = ctx.createRadialGradient(14, -38, 3, 17, -33, 17);
  headGrad.addColorStop(0, "#453f55");
  headGrad.addColorStop(1, "#1d1a26");
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(17, -33, 13.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(8,6,12,0.5)";
  ctx.lineWidth = 1.7;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(17, -33, 12.2, Math.PI * 1.15, Math.PI * 1.55);
  ctx.stroke();
  ctx.lineCap = "butt";
  // mejilla marrón y colorete
  ctx.fillStyle = "#c98a4b";
  ctx.beginPath();
  ctx.ellipse(11.5, -26.5, 5.4, 4.4, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,143,171,0.5)";
  ctx.beginPath();
  ctx.ellipse(15.5, -27.5, 3.6, 2.4, 0.2, 0, Math.PI * 2);
  ctx.fill();
  // hocico con la mancha negra característica y nariz grande
  ctx.fillStyle = "#2b2735";
  ctx.beginPath();
  ctx.ellipse(26.5, -28.6, 8.4, 6.4, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0d0b12";
  ctx.beginPath();
  ctx.ellipse(33.4, -30.6, 4.4, 3.6, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.ellipse(32.2, -32.2, 1.7, 1.1, -0.4, 0, Math.PI * 2);
  ctx.fill();
  // boca y lengüita cuando corre, vuela o derrapa
  ctx.strokeStyle = "#0d0b12";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(27.5, -25.4, 4, 0.15, Math.PI * 0.62);
  ctx.stroke();
  if (running || flying || skidding) {
    ctx.fillStyle = "#ff8fab";
    ctx.beginPath();
    ctx.ellipse(29.5, -22.4 + Math.sin(t * 11) * 0.8, 3.2, 4.6, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(190,80,110,0.7)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(29.5, -25.6);
    ctx.lineTo(30, -20.4 + Math.sin(t * 11) * 0.8);
    ctx.stroke();
  }
  // ceja marrón (marca inconfundible de Kira); fruncida al derrapar
  ctx.fillStyle = "#d99a55";
  ctx.beginPath();
  ctx.ellipse(21.5, -41.5, 4.6, 2.5, skidding ? 0.35 : -0.28, 0, Math.PI * 2);
  ctx.fill();
  // ojo grande marrón con brillo, mirada según el estado y parpadeo
  const blink = !eng.won && t % 3.4 > 3.27;
  if (blink || eng.won) {
    ctx.strokeStyle = "#0d0b12";
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    if (eng.won) ctx.arc(21.6, -34.2, 3.4, Math.PI * 1.1, Math.PI * 1.9);
    else {
      ctx.moveTo(18.4, -35.6);
      ctx.quadraticCurveTo(21.6, -34.2, 24.8, -35.6);
    }
    ctx.stroke();
    ctx.lineCap = "butt";
  } else {
    const lookX = flying || running ? 0.9 : 0.4;
    const lookY = falling ? 0.9 : rising ? -0.7 : 0;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(21.6, -35.4, 4.3, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7a4a21";
    ctx.beginPath();
    ctx.arc(22 + lookX, -35.2 + lookY, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#160f08";
    ctx.beginPath();
    ctx.arc(22.3 + lookX, -35.2 + lookY, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(23.4 + lookX, -36.6 + lookY, 1.15, 0, Math.PI * 2);
    ctx.arc(20.8 + lookX, -33.9 + lookY, 0.65, 0, Math.PI * 2);
    ctx.fill();
  }
  // oreja caída delantera, larga y negra con interior marrón
  ctx.save();
  ctx.translate(12.5, -43.5);
  ctx.rotate(0.34 + earBase + earFlap + earTwitch);
  ctx.fillStyle = "#1d1a26";
  ctx.beginPath();
  ctx.ellipse(0, 9.5, 6.4, 13, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(8,6,12,0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "rgba(201,138,75,0.75)";
  ctx.beginPath();
  ctx.ellipse(1.8, 8.5, 3.2, 9.5, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
  ctx.globalAlpha = 1;
}
