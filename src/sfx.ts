// Efectos de sonido. Los grabados están en src/assets/sonidos y viajan dentro del
// juego; si falta alguno, o todavía se está abriendo, suena uno sintetizado.
import FILES from "virtual:sonidos";
import type { Output } from "./audio";
import type { Hero, Sounds } from "./engine";

interface Clip { buffer: AudioBuffer; from: number }

export class Sfx implements Sounds {
  private clips = new Map<string, Clip>();
  private last = new Map<string, number>();
  private opened = false;

  constructor(private out: Output) { out.onReady.push(() => this.open()); }

  /** Abre los sonidos grabados. Se llama cuando el navegador ya deja sonar. */
  open() {
    const ctx = this.out.ctx;
    if (!ctx || this.opened) return;
    this.opened = true;
    for (const [name, url] of Object.entries(FILES)) {
      void fetch(url).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((buffer) => {
        // el MP3 añade unas milésimas de silencio al principio: se saltan para que no suene tarde
        const d = buffer.getChannelData(0);
        let i = 0;
        while (i < d.length && Math.abs(d[i]!) < 0.015) i += 1;
        this.clips.set(name, { buffer, from: Math.max(0, i / buffer.sampleRate - 0.002) });
      }).catch(() => { /* queda el sintetizado */ });
    }
  }
  /** Toca un sonido grabado. Devuelve false si no está, para usar el sintetizado. */
  private play(name: string, vol: number, rate = 1, delay = 0): boolean {
    const { ctx, fx, fxOn } = this.out;
    if (!ctx || !fx || !fxOn) return true;
    const clip = this.clips.get(name);
    if (!clip) return false;
    const now = ctx.currentTime;
    if (now - (this.last.get(name) ?? -1) < 0.04) return true; // dos iguales a la vez solo suenan más fuerte
    this.last.set(name, now);
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = clip.buffer; src.playbackRate.value = rate; gain.gain.value = vol;
    src.connect(gain).connect(fx);
    src.start(now + delay, clip.from);
    return true;
  }
  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
    const { ctx, fx, fxOn } = this.out;
    if (!ctx || !fx || !fxOn) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(fx);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  private tune(notes: number[], dur: number, gap: number, vol = 0.1) {
    notes.forEach((f, i) => this.tone(f, dur, "triangle", vol, undefined, i * gap));
  }
  jump() { this.tone(320, 0.16, "square", 0.06, 640); }
  doubleJump() { this.tone(520, 0.16, "square", 0.06, 920); }
  bark(who: Hero) {
    if (this.play(`ladrido-${who}`, 0.3)) return;
    const k = who === "nina" ? 1.35 : 1; // Nina es más pequeña: ladra más agudo
    for (const d of [0, 0.13]) { this.tone(430 * k, 0.09, "sawtooth", 0.13, 190 * k, d); this.tone(860 * k, 0.06, "square", 0.045, 380 * k, d); }
  }
  swim() { if (!this.play("sonido-agua", 0.15, 0.92 + Math.random() * 0.16)) this.tone(260, 0.2, "sine", 0.1, 480); }
  /** Cada huesito seguido suena un poco más agudo. */
  gem(combo: number) { if (!this.play("sonido-huesito", 0.17, 1 + Math.min(combo, 12) * 0.035)) this.tone(880 + Math.min(combo, 12) * 45, 0.12, "sine", 0.09); }
  star() { if (!this.play("sonido-estrella", 0.28)) this.tune([784, 988, 1175, 1568], 0.18, 0.07, 0.11); }
  golden() { if (!this.play("sonido-hueso-oro", 0.3)) this.tune([659, 784, 988, 1319, 1568, 1976], 0.24, 0.08, 0.11); }
  stomp() { if (!this.play("sonido-pisar", 0.3, 0.95 + Math.random() * 0.1)) this.tone(220, 0.14, "square", 0.09, 70); }
  hurt() { if (!this.play("sonido-dolor", 0.32)) this.tone(300, 0.25, "sawtooth", 0.08, 110); }
  guard() { this.tone(520, 0.22, "triangle", 0.12, 180); }
  spring() { if (!this.play("sonido-resorte", 0.22)) this.tone(240, 0.28, "square", 0.06, 980); }
  checkpoint() { if (!this.play("sonido-bebedero", 0.26)) this.tune([587, 880], 0.2, 0.09); }
  flag() { if (!this.play("sonido-bandera", 0.22)) this.tune([587, 880], 0.2, 0.09); }
  bump() { this.tone(180, 0.1, "square", 0.07, 120); }
  shot() { this.tone(520, 0.12, "triangle", 0.06, 260); }
  thud() { this.tone(110, 0.22, "sine", 0.2, 45); }
  roar(enter = false) {
    // al atacar gruñe más corto y más bajo que al aparecer
    if (this.play("sonido-jefe-aparece", enter ? 0.34 : 0.2, enter ? 1 : 1.3)) return;
    this.tone(150, 0.5, "sawtooth", 0.06, 70); this.tone(96, 0.5, "square", 0.05, 52, 0.04);
  }
  bossHit() { this.tone(420, 0.3, "square", 0.09, 90); this.tune([523, 784], 0.16, 0.08, 0.08); }
  bossDown() { if (!this.play("sonido-jefe-vencido", 0.34)) { this.bossHit(); this.tune([784, 988, 1175, 1568], 0.18, 0.07, 0.11); } }
  hug() { if (!this.play("sonido-abrazo", 0.28)) this.tune([659, 784, 988, 1319, 1568, 1976], 0.24, 0.08, 0.11); }
  /** La plataforma viajera arranca. */
  ferry() { this.tone(170, 0.18, "triangle", 0.1, 250); this.tone(250, 0.22, "triangle", 0.1, 380, 0.14); }
  /** Un travieso se lanza; los letales suenan más graves y fuertes. */
  pounce(danger: 0 | 1 | 2) { if (danger === 2) { this.tone(150, 0.2, "sawtooth", 0.1, 420); this.tone(620, 0.1, "square", 0.04, 1000, 0.05); } else this.tone(danger ? 260 : 420, 0.11, danger ? "sawtooth" : "triangle", 0.05, danger ? 470 : 640); }
  /** Algo que solo molesta. */
  tease() { this.tone(620, 0.12, "triangle", 0.1, 300); this.tone(460, 0.16, "triangle", 0.08, 220, 0.09); }
  whoosh() { this.tone(300, 0.22, "sine", 0.1, 720); }
  boom() { this.tone(120, 0.34, "sawtooth", 0.13, 38); this.tone(64, 0.42, "sine", 0.25, 30); }
  splash() { this.tone(520, 0.12, "sine", 0.06, 180); }
  /* poderes de los jefes */
  crack() { this.tone(150, 0.16, "sawtooth", 0.09, 55); this.tone(900, 0.05, "square", 0.03, 300); this.tone(80, 0.3, "sine", 0.2, 40, 0.03); }
  ink() { this.tone(380, 0.3, "sine", 0.16, 60); this.tone(210, 0.35, "triangle", 0.12, 45, 0.06); }
  /** Tictac que se frena o que se acelera. */
  clock(slow: boolean) { let t = 0; for (let i = 0; i < 7; i++) { this.tone(i % 2 ? 1180 : 1560, 0.045, "square", 0.05, undefined, t); t += slow ? 0.08 + i * 0.035 : 0.29 - i * 0.038; } }
  glass() { this.tone(1900, 0.09, "triangle", 0.07, 900); this.tone(2500, 0.07, "sine", 0.05, 1500, 0.03); this.tone(240, 0.28, "sine", 0.1, 90, 0.05); }
  meow() { for (const [d, k] of [[0, 1], [0.24, 1.2]] as const) { this.tone(560 * k, 0.12, "sawtooth", 0.05, 860 * k, d); this.tone(860 * k, 0.2, "sawtooth", 0.05, 480 * k, d + 0.1); } }
  cage() { this.play("sonido-jaula", 0.32, 1, 0.5); }
  burrow() { this.tone(500, 0.45, "sine", 0.12, 120); }
  power() { if (!this.play("sonido-poder", 0.24)) this.tune([523, 659, 784, 1047], 0.16, 0.06); }
  win() { if (!this.play("sonido-victoria", 0.34)) this.tune([523, 659, 784, 1047, 784, 1047, 1319], 0.26, 0.13, 0.11); }
  /** Empieza un poco después, para no tapar el quejido. */
  lose() { if (!this.play("sonido-descanso", 0.32, 1, 0.35)) this.tune([392, 330, 262, 196], 0.3, 0.16); }
}
