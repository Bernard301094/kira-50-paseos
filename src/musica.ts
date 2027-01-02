// La música: elige la canción según lo que pasa en el nivel, pasa de una a otra
// con un fundido y la repite sin cortes. Los archivos están en musica/ y se
// preparan con tools/musica.py, que anota en musica.json dónde se repite cada uno.
import type { Output } from "./audio";
import { type Engine, PW } from "./engine";
import LIST from "./musica.json";
import { chapterOf } from "./themes";

export type Song = string;
/** from y loop: qué tramo se repite; start: por dónde empieza la primera vez. */
interface Info { from: number; loop: number; v: string; start?: number }
const SONGS: Record<Song, Info | undefined> = LIST;

const CHAPTER_SONGS = ["casa", "barrio", "naturaleza", "perritos", "fiesta", "mundo", "mar", "tiempo", "cuentos", "estrellas"].map((n, i) => `musica-${String(i + 1).padStart(2, "0")}-${n}`);
/** Si un capítulo todavía no tiene canción, suena la del primero. */
export const chapterSong = (level: number): Song => { const s = CHAPTER_SONGS[chapterOf(level)]!; return SONGS[s] ? s : CHAPTER_SONGS[0]!; };
export const COVER_SONG: Song = "musica-portada";
export const FINAL_SONG: Song = SONGS["musica-final"] ? "musica-final" : "musica-picnic";

/** Qué canción toca ahora mismo dentro de un nivel. */
function songFor(eng: Engine, now: Song | null): Song {
  if (eng.fighting && eng.boss && eng.boss.state !== "gone") return "musica-jefe";
  if (eng.mode !== "normal" || ((eng.m?.kind === "huida" || eng.m?.kind === "persecucion") && !eng.m.done)) return "musica-zona";
  const p = eng.data.picnic;
  // entra a 900 px y sale a 1150, para que no cambie sin parar en el borde
  if (p && eng.area === 0 && Math.abs(eng.px + PW / 2 - p.x) < (now === "musica-picnic" ? 1150 : 900)) return "musica-picnic";
  return chapterSong(eng.data.level);
}

interface Playing { song: Song; src: AudioBufferSourceNode; gain: GainNode; at: number; offset: number; rate: number }
const KEEP = 3; // canciones abiertas a la vez: cada minuto ocupa unos 15 MB, abierta a 32 kHz

export class Music {
  private files = new Map<Song, Promise<AudioBuffer | null>>();
  private now: Playing | null = null;
  private want: Song | null = null;
  private level = 1;
  private wait = 0;
  /** Por dónde iba la canción del capítulo cuando la interrumpió otra. */
  private left = new Map<Song, number>();

  constructor(private out: Output) { out.onReady.push(() => void this.sync()); }

  play(song: Song | null) {
    if (song === this.want) return;
    this.want = song && SONGS[song] ? song : null;
    if (song === COVER_SONG) for (const k of this.files.keys()) if (k !== song && k !== this.now?.song) this.files.delete(k); // en el mapa sobran las demás
    void this.sync();
  }
  /** Baja la música en pausas y tarjetas (1 es el volumen normal). */
  duck(level: number) {
    if (level === this.level) return;
    this.level = level;
    const ctx = this.out.ctx;
    if (ctx && this.now) this.now.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.15);
  }
  /** La canción también se frena o se acelera con Don Tictac. */
  speed(k: number) {
    const ctx = this.out.ctx;
    if (ctx && this.now && this.now.rate !== k) { this.now.rate = k; this.now.src.playbackRate.setTargetAtTime(k < 1 ? 0.8 : k > 1 ? 1.18 : 1, ctx.currentTime, 0.15); }
  }
  /** Descarga antes de que hagan falta las canciones de un nivel. */
  prepare(songs: Song[]) { if (this.out.ctx && this.out.musicOn) for (const s of songs) void this.load(s); }
  forget() { this.left.clear(); this.wait = 0; }
  /** Sigue la partida. Vuelve a la canción del capítulo con calma, para que no salte al reaparecer. */
  follow(eng: Engine, dt: number) {
    const song = songFor(eng, this.want);
    if (song === this.want) { this.wait = 0; return; }
    this.wait += dt;
    if (this.wait > (song === chapterSong(eng.data.level) ? 0.7 : 0.05)) { this.wait = 0; this.play(song); }
  }

  private load(song: Song): Promise<AudioBuffer | null> {
    const had = this.files.get(song);
    if (had) { this.files.delete(song); this.files.set(song, had); return had; } // la más reciente va al final
    const info = SONGS[song], ctx = this.out.ctx;
    if (!info || !ctx) return Promise.resolve(null);
    const url = (window as unknown as { KIRA_AUDIO?: Record<string, string> }).KIRA_AUDIO?.[song] ?? `musica/${song}.mp3?v=${info.v}`;
    const file = fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then((b) => new OfflineAudioContext(2, 1, 32000).decodeAudioData(b)).catch(() => {
      this.files.delete(song); // sin conexión: se intentará otra vez más tarde
      return null;
    });
    this.files.set(song, file);
    for (const k of this.files.keys()) { if (this.files.size <= KEEP) break; if (k !== this.now?.song && k !== this.want && k !== song) this.files.delete(k); }
    return file;
  }
  private async sync() {
    const { ctx, music } = this.out;
    if (!ctx || !music) return;
    const song = this.out.musicOn ? this.want : null;
    if (this.now && this.now.song !== song) this.stop();
    if (!song || this.now) return;
    const buf = await this.load(song);
    // mientras cargaba pudo cambiar la canción, o empezar por otro camino
    if (!buf || this.now || this.want !== song || !this.out.musicOn) return;
    const info = SONGS[song]!;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf; src.loop = true; src.loopStart = info.from; src.loopEnd = info.from + info.loop;
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.setTargetAtTime(this.level, ctx.currentTime, 0.12);
    src.connect(gain).connect(music);
    const offset = this.left.get(song) ?? info.start ?? 0;
    src.start(0, offset);
    this.now = { song, src, gain, at: ctx.currentTime, offset, rate: 1 };
  }
  private stop() {
    const n = this.now, ctx = this.out.ctx!;
    if (!n) return;
    this.now = null;
    if (/musica-\d/.test(n.song)) {
      const { from, loop } = SONGS[n.song]!;
      const t = n.offset + ctx.currentTime - n.at;
      this.left.set(n.song, t < from + loop ? t : from + ((t - from) % loop));
    }
    n.gain.gain.cancelScheduledValues(ctx.currentTime);
    n.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    n.src.stop(ctx.currentTime + 0.8);
    n.src.onended = () => n.gain.disconnect();
  }
}
