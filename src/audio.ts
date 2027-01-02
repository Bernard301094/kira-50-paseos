// La salida de sonido del juego: un solo AudioContext con dos volúmenes,
// uno para la música y otro para los efectos.
export type Vol = 0 | 1 | 2 | 3;
export interface Volumes { music: Vol; fx: Vol }

const KEY = "kira-sonido";
export const DEFAULT: Volumes = { music: 2, fx: 2 };
const MUSIC_GAIN = [0, 0.3, 0.6, 1];
const FX_GAIN = [0, 1.3, 2.6, 4];

export function loadVolumes(): Volumes {
  try { return { ...DEFAULT, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Volumes>) }; } catch { return DEFAULT; }
}
export function saveVolumes(v: Volumes) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* sin almacenamiento */ } }

export class Output {
  ctx: AudioContext | null = null;
  music: GainNode | null = null;
  fx: GainNode | null = null;
  /** Avisa cuando el navegador permite por fin que suene algo. */
  onReady: (() => void)[] = [];
  private vol = DEFAULT;
  private muted = false;

  /** El navegador solo deja sonar después de un toque o una tecla. */
  listen(): () => void {
    const wake = () => this.start();
    const sight = () => { if (document.hidden) void this.ctx?.suspend(); else if (this.ctx) void this.ctx.resume().catch(() => {}); };
    for (const e of ["pointerup", "touchend", "keydown"]) window.addEventListener(e, wake, true);
    document.addEventListener("visibilitychange", sight);
    return () => {
      for (const e of ["pointerup", "touchend", "keydown"]) window.removeEventListener(e, wake, true);
      document.removeEventListener("visibilitychange", sight);
    };
  }
  start() {
    try {
      if (!this.ctx) {
        const ctx = new AudioContext();
        const limit = ctx.createDynamicsCompressor(); // evita que los efectos juntos saturen
        limit.threshold.value = -8; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.15;
        limit.connect(ctx.destination);
        this.music = ctx.createGain(); this.fx = ctx.createGain();
        this.music.connect(limit); this.fx.connect(limit);
        this.ctx = ctx;
        this.apply(0);
      }
      if (this.ctx.state === "suspended" && !document.hidden) void this.ctx.resume().catch(() => {});
      for (const f of this.onReady) f();
    } catch { /* sin sonido en este navegador */ }
  }
  set(vol: Volumes, muted: boolean) { this.vol = vol; this.muted = muted; this.apply(0.08); for (const f of this.onReady) f(); }
  get musicOn() { return !this.muted && this.vol.music > 0; }
  get fxOn() { return !this.muted && this.vol.fx > 0; }
  private apply(slow: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music!.gain.setTargetAtTime(this.musicOn ? MUSIC_GAIN[this.vol.music]! : 0, t, slow || 0.001);
    this.fx!.gain.setTargetAtTime(this.fxOn ? FX_GAIN[this.vol.fx]! : 0, t, slow || 0.001);
  }
}
