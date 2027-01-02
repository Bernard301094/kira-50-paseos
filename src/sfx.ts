// Sonidos sintetizados con Web Audio: no hay archivos de audio.
import type { Sounds } from "./engine";

export class Sfx implements Sounds {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    try {
      this.ctx ??= new AudioContext();
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return this.ctx;
    } catch { return null; }
  }
  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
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
  private tune(notes: number[], dur: number, gap: number, vol = 0.1) {
    notes.forEach((f, i) => this.tone(f, dur, "triangle", vol, undefined, i * gap));
  }
  jump() { this.tone(320, 0.16, "square", 0.045, 640); }
  doubleJump() { this.tone(520, 0.16, "square", 0.045, 920); }
  bark() { for (const d of [0, 0.13]) { this.tone(430, 0.09, "sawtooth", 0.07, 190, d); this.tone(860, 0.06, "square", 0.025, 380, d); } }
  swim() { this.tone(260, 0.2, "sine", 0.1, 480); }
  gem(combo: number) { this.tone(880 + Math.min(combo, 12) * 45, 0.12, "sine", 0.09); }
  star() { this.tune([784, 988, 1175, 1568], 0.18, 0.07, 0.11); }
  golden() { this.tune([659, 784, 988, 1319, 1568, 1976], 0.24, 0.08, 0.11); }
  stomp() { this.tone(220, 0.14, "square", 0.09, 70); }
  hurt() { this.tone(300, 0.25, "sawtooth", 0.08, 110); }
  spring() { this.tone(240, 0.28, "square", 0.06, 980); }
  checkpoint() { this.tune([587, 880], 0.2, 0.09); }
  bump() { this.tone(180, 0.1, "square", 0.07, 120); }
  shot() { this.tone(520, 0.12, "triangle", 0.06, 260); }
  thud() { this.tone(110, 0.22, "sine", 0.2, 45); }
  roar() { this.tone(150, 0.5, "sawtooth", 0.06, 70); this.tone(96, 0.5, "square", 0.05, 52, 0.04); }
  bossHit() { this.tone(420, 0.3, "square", 0.09, 90); this.tune([523, 784], 0.16, 0.08, 0.08); }
  burrow() { this.tone(500, 0.45, "sine", 0.12, 120); }
  power() { this.tune([523, 659, 784, 1047], 0.16, 0.06); }
  win() { this.tune([523, 659, 784, 1047, 784, 1047, 1319], 0.26, 0.13, 0.11); }
  lose() { this.tune([392, 330, 262, 196], 0.3, 0.16); }
}
