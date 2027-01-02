// Pantallas: portada, mapa y partida. El motor está en engine.ts y el dibujo en art/.
import { type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { imageUrl } from "./art/images";
import { backdropName } from "./art/backdrop";
import { baseScale, Scene } from "./art/scene";
import { DEFAULT as VOLUMES, loadVolumes, Output, saveVolumes, type Vol, type Volumes } from "./audio";
import { createEngine, type Engine, FAVORITE, type Hero, HERO_NAME, type Mode, otherHero, PLAY_NINA_LEVEL, revive, updateEngine } from "./engine";
import { getLang, type Lang, LANG_TAG, LANGS, setLang, tr, trName, type Txt } from "./i18n";
import { buzz, type Controls, GFX, goFull, isTouch, keepAwake, loadControls, saveControls } from "./phone";
import { clearProgress, guessLang, loadHero, loadLang, loadMuted, loadProgress, ninaFree, ninaPlays, saveHero, type Progress, saveLang, saveMark, saveMuted, unlockedLevel } from "./progress";
import { chapterSong, COVER_SONG, FINAL_SONG, Music } from "./musica";
import { MISSION_HELP, MISSION_NAME, type MissionKind, MISSIONS, missionStatus } from "./misiones";
import { Sfx } from "./sfx";
import { TouchPad } from "./TouchPad";
import { BOSS_NAMES, CHAPTERS, chapterOf, isBossLevel, levelName, themeOf, TOTAL_LEVELS } from "./themes";

type Screen = "lang" | "menu" | "map" | "game";
type Overlay = "none" | "loading" | "pause" | "complete" | "gameover";
interface Hud {
  hearts: number; gems: number; total: number; stars: number; sec: number; mode: Mode;
  wings: number; shield: number; magnet: number; speed: number; friend: number; bossHp: number; bossMax: number; swim: boolean; pct: number; mission: string; alert: boolean; hero: Hero;
}
interface Result { stars: number; gems: number; total: number; big: number; timeMs: number; golden: boolean; record: boolean; rescued: boolean; clean: boolean }

const GEM_GOAL = 0.5;
const HUD0: Hud = { hearts: 3, gems: 0, total: 0, stars: 0, sec: 0, mode: "normal", wings: 0, shield: 0, magnet: 0, speed: 0, friend: 0, bossHp: 0, bossMax: 0, swim: false, pct: 0, mission: "", alert: false, hero: "kira" };
const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
const chapterImage = (c: number) => imageUrl(backdropName(themeOf([1, 12, 22, 33, 41, 60, 62, 72, 81, 92][c] ?? 1)));
const bossName = (l: number) => trName(BOSS_NAMES[CHAPTERS[chapterOf(l)]!.boss]);
const NO_INPUT = () => ({ left: false, right: false, jump: false, jumpQueued: false });

export function App() {
  const [screen, setScreen] = useState<Screen>(() => (loadLang() ? "menu" : "lang"));
  const [lang, setLangState] = useState<Lang>(() => loadLang() ?? guessLang());
  setLang(lang); // `tr` lee el idioma de aquí; al cambiar el estado se redibuja todo
  useEffect(() => { document.documentElement.lang = LANG_TAG[lang]; document.title = `${tr("Kira y sus")} ${tr("100 paseos")}`; }, [lang]);
  const pickLang = useCallback((l: Lang) => { setLangState(l); saveLang(l); }, []);
  const [level, setLevel] = useState(1);
  const [run, setRun] = useState(0); // cambia al reiniciar el nivel
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const [muted, setMuted] = useState(loadMuted);
  const [volumes, setVolumes] = useState<Volumes>(loadVolumes);
  const [{ out, sfx, music }] = useState(() => { const o = new Output(); return { out: o, sfx: new Sfx(o), music: new Music(o) }; });
  useEffect(() => out.listen(), [out]);
  useEffect(() => { out.set(volumes, muted); saveMuted(muted); saveVolumes(volumes); }, [out, volumes, muted]);
  // Dentro de un nivel la canción la elige la propia partida.
  useEffect(() => { if (screen !== "game") { music.duck(1); music.play(COVER_SONG); } }, [music, screen]);
  const sound: SoundProps = { volumes, muted, onVolumes: (v) => { setVolumes(v); setMuted(v.music === 0 && v.fx === 0); }, onMute: () => { if (muted && volumes.music + volumes.fx === 0) setVolumes(VOLUMES); setMuted(!muted); }, onTry: () => sfx.gem(4) };

  const [hero, setHero] = useState<Hero>(() => loadHero(progress));
  const pickHero = useCallback((h: Hero) => { setHero(h); saveHero(h); }, []);
  const [controls, setControls] = useState<Controls>(loadControls);
  const wide = useRef(controls.wide);
  const changeControls = useCallback((c: Controls) => {
    setControls(c);
    saveControls(c);
    if (c.wide !== wide.current) { wide.current = c.wide; void goFull(c.wide); }
  }, []);

  const play = useCallback((l: number) => { void goFull(wide.current); setLevel(l); setRun((r) => r + 1); setScreen("game"); }, []);

  /* ----- botón Atrás del celular ----- */
  const backRef = useRef<(() => boolean) | null>(null);
  const playing = screen === "game";
  useEffect(() => {
    if (!playing) return;
    history.pushState({ kira: 1 }, "");
    const back = () => { if (backRef.current?.()) history.pushState({ kira: 1 }, ""); else setScreen("map"); };
    window.addEventListener("popstate", back);
    return () => { window.removeEventListener("popstate", back); if ((history.state as { kira?: number } | null)?.kira) history.back(); };
  }, [playing]);

  if (screen === "game") {
    return (
      <Game key={run} hero={hero} friend={ninaFree(progress)} playable={ninaPlays(progress)} backRef={backRef} level={level} controls={controls} onControls={changeControls} sfx={sfx} music={music} sound={sound} best={progress[level]?.timeMs ?? null}
        onDone={(r) => setProgress((p) => saveMark(p, level, { stars: r.stars, timeMs: r.timeMs, golden: r.golden }))}
        onNext={() => (level < TOTAL_LEVELS ? play(level + 1) : setScreen("map"))} onRetry={() => play(level)} onExit={setScreen} />
    );
  }
  if (screen === "map") return <LevelMap progress={progress} onPlay={play} onBack={() => setScreen("menu")} onReset={() => { clearProgress(); setProgress({}); pickHero("kira"); }} />;
  if (screen === "lang") return <LangScreen onPick={(l) => { pickLang(l); setScreen("menu"); }} />;
  return <Menu lang={lang} onLang={pickLang} hero={hero} onHero={pickHero} controls={controls} onControls={changeControls} progress={progress} sound={sound} onPlay={play} onMap={() => setScreen("map")} />;
}

/* ================= idioma ================= */

/** Primera vez: se elige el idioma antes de ver nada más. El del celular va resaltado. */
function LangScreen({ onPick }: { onPick: (l: Lang) => void }) {
  return (
    <main className="anim-screen fixed inset-0 overflow-y-auto bg-cover bg-bottom" style={{ backgroundImage: `url(${chapterImage(0)})` }}>
      <div className="mx-auto flex min-h-full max-w-4xl flex-col items-center justify-center gap-6 px-5 py-6 pt-safe pb-safe landscape:flex-row landscape:gap-12">
        <div className="flex shrink-0 items-end justify-center">
          <img src={imageUrl("kira-quieta")} alt="Kira" className="anim-breathe relative z-10 h-48 drop-shadow-[0_14px_10px_rgb(30_20_10/0.4)] landscape:h-[52vh] landscape:max-h-72" />
          <img src={imageUrl("nina-sentada")} alt="Nina" className="-ml-8 h-32 drop-shadow-[0_10px_8px_rgb(30_20_10/0.35)] landscape:h-[34vh] landscape:max-h-48" />
        </div>
        <div className="flex w-full max-w-sm flex-col gap-4">
          <h1 className="titulo text-center text-4xl font-black leading-tight"><span lang="es">Elige tu idioma</span><br /><span lang="pt-BR">Escolha seu idioma</span></h1>
          {LANGS.map(([l, name]) => (
            <button key={l} type="button" lang={LANG_TAG[l]} onClick={() => onPick(l)} className={`boton min-h-[64px] w-full rounded-[22px] px-6 text-2xl font-black ${l === getLang() ? "bg-[var(--sol)]" : "bg-[var(--papel)]"}`}>{name}</button>
          ))}
        </div>
      </div>
    </main>
  );
}

/* ================= portada ================= */

function Menu({ lang, onLang, hero, onHero, controls, onControls, progress, sound, onPlay, onMap }: { lang: Lang; onLang: (l: Lang) => void; hero: Hero; onHero: (h: Hero) => void; controls: Controls; onControls: (c: Controls) => void; progress: Progress; sound: SoundProps; onPlay: (l: number) => void; onMap: () => void }) {
  const [help, setHelp] = useState(false);
  const [setup, setSetup] = useState(false);
  const [noise, setNoise] = useState(false);
  const next = unlockedLevel(progress);
  const free = ninaFree(progress);
  const playable = ninaPlays(progress);
  const fresh = Object.keys(progress).length === 0;
  const stars = Object.values(progress).reduce((a, r) => a + r.stars, 0);
  const golden = Object.values(progress).filter((r) => r.golden).length;
  return (
    <main className="anim-screen fixed inset-0 overflow-y-auto bg-cover bg-bottom" style={{ backgroundImage: `url(${chapterImage(chapterOf(next))})` }}>
      <div className="mx-auto flex min-h-full max-w-5xl flex-col items-center justify-center gap-4 px-5 py-6 pt-safe pb-safe landscape:flex-row landscape:gap-8">
        <div className="flex shrink-0 flex-col items-center gap-3 landscape:order-2">
          <div className="relative flex items-end justify-center">
            <img key={hero} src={imageUrl(`${hero}-quieta`)} alt={HERO_NAME[hero]} className={`anim-breathe relative z-10 drop-shadow-[0_14px_10px_rgb(30_20_10/0.4)] ${hero === "kira" ? "h-52 landscape:h-[54vh] landscape:max-h-80" : "h-48 landscape:h-[49vh] landscape:max-h-72"}`} />
            {free && <img src={imageUrl(hero === "kira" ? "nina-sentada" : "kira-quieta")} alt={HERO_NAME[otherHero(hero)]} className={`-ml-10 drop-shadow-[0_10px_8px_rgb(30_20_10/0.35)] ${hero === "kira" ? "h-32 landscape:h-[34vh] landscape:max-h-52" : "h-36 landscape:h-[38vh] landscape:max-h-56"}`} />}
          </div>
          {playable && (
            <div role="group" aria-label={tr("Elige con quién jugar")} className="flex overflow-hidden rounded-2xl border-[3px] border-[var(--tinta)]">
              {(["kira", "nina"] as const).map((h) => (
                <button key={h} type="button" aria-pressed={hero === h} onClick={() => onHero(h)} className={`min-h-12 min-w-36 px-3 py-1 leading-tight ${hero === h ? "bg-[var(--sol)]" : "bg-[var(--papel)]"}`}>
                  <span className="block text-lg font-black">{HERO_NAME[h]}</span>
                  <span className="block text-[13px] font-semibold text-[var(--tinta-suave)]">{tr(h === "kira" ? "Corre más rápido" : "Salta más alto")}</span>
                </button>
              ))}
            </div>
          )}
          {free && !playable && <p className="rounded-full bg-[var(--tinta)]/80 px-4 py-1 text-sm font-bold text-white">{tr("Completa el paseo {n} para jugar con Nina", { n: PLAY_NINA_LEVEL })}</p>}
        </div>
        <div className="flex w-full max-w-md flex-col items-center gap-4 landscape:items-start">
          <h1 className="titulo text-center text-6xl font-black leading-[0.95] landscape:text-left landscape:text-[clamp(2.6rem,13vh,4.4rem)]">{tr("Kira y sus")}<br />{tr("100 paseos")}</h1>
          <button type="button" onClick={() => onPlay(next)} className="boton min-h-[64px] w-full rounded-[22px] bg-[var(--sol)] px-6 text-2xl font-black">
            {fresh ? tr("Salir de paseo") : tr("Seguir en el paseo {n}", { n: next })}
          </button>
          <div className={`grid w-full gap-3 ${isTouch() ? "grid-cols-[1fr_1fr_auto_auto]" : "grid-cols-[1fr_1fr_auto]"}`}>
            <button type="button" onClick={onMap} className="boton min-h-[52px] rounded-[18px] bg-[var(--papel)] px-3 text-lg font-extrabold">{tr("Mapa")}</button>
            <button type="button" onClick={() => setHelp(true)} className="boton min-h-[52px] rounded-[18px] bg-[var(--papel)] px-3 text-lg font-extrabold">{tr("Cómo jugar")}</button>
            <button type="button" onClick={() => setNoise(true)} aria-label={tr("Ajustar el sonido")} className="boton flex min-h-[52px] w-14 items-center justify-center rounded-[18px] bg-[var(--papel)]"><SoundIcon off={sound.muted} /></button>
            {isTouch() && <button type="button" onClick={() => setSetup(true)} aria-label={tr("Ajustar los controles")} className="boton flex min-h-[52px] w-14 items-center justify-center rounded-[18px] bg-[var(--papel)]"><PadIcon /></button>}
          </div>
          {!fresh && (
            <p className="rounded-full bg-[var(--tinta)]/80 px-4 py-1.5 text-base font-bold text-white">
              {tr("{n} de {m} estrellas", { n: stars, m: TOTAL_LEVELS * 3 })}{golden > 0 && <span className="text-[var(--sol)]">{tr(golden === 1 ? " y {n} hueso de oro" : " y {n} huesos de oro", { n: golden })}</span>}
            </p>
          )}
          <div role="group" aria-label={tr("Idioma")} className="flex overflow-hidden rounded-2xl border-[3px] border-[var(--tinta)]">
            {LANGS.map(([l, name]) => <button key={l} type="button" lang={LANG_TAG[l]} aria-pressed={l === lang} onClick={() => onLang(l)} className={`min-h-11 px-3.5 text-base font-extrabold ${l === lang ? "bg-[var(--sol)]" : "bg-[var(--papel)]"}`}>{name}</button>)}
          </div>
        </div>
      </div>
      {help && <Help onClose={() => setHelp(false)} />}
      {setup && <Setup value={controls} onChange={onControls} onClose={() => setSetup(false)} />}
      {noise && <SoundCard {...sound} onClose={() => setNoise(false)} />}
    </main>
  );
}

function Help({ onClose }: { onClose: () => void }) {
  const rows: [Txt, Txt][] = [
    ["Correr y saltar", "El pulgar izquierdo mueve y el derecho salta, en cualquier punto de su mitad de la pantalla. Mantén pulsado para llegar más alto. Con teclado: flechas o A y D, y espacio."],
    ["Traviesos", "Son 121 y cada uno ataca a su manera. Cáeles encima, menos a los de pinchos. El «!» avisa: blanco, solo molesta; amarillo, quita un corazón; «!!» rojo, quita dos."],
    ["Plataformas", "Las del carril se mueven. Las de la flecha arrancan al subirte. Las agrietadas se desploman: no te pares en ellas."],
    ["Estrellas", "Ganas una por llegar, otra por juntar la mitad de los huesitos y otra por encontrar las 3 estrellas grandes."],
    ["Misiones", "Uno de cada tres paseos cambia de objetivo: perseguir, huir, rescatar, ir a oscuras, ganarle al reloj o turnarse con Nina. En el mapa llevan un dibujo."],
    ["Hueso de oro", "Cada nivel esconde una madriguera con brillo. Súbete al tronco hueco y quédate quieta para entrar."],
    ["Jefes", "Esquiva hasta que se mareen y salta encima. Hay uno al final de cada capítulo, y desde el sexto tienen un poder propio."],
    ["Picnic", "En los paseos 5, 15, 25… Bernard y Thays las esperan en una manta. Kira corre con Bernard y Nina con Thays: un abrazo llena los corazones y da un poder."],
    ["Zonas especiales", "En vuelo, toca para aletear. En cohete, mantén para subir. En carrera, solo salta."],
    ["Bajo el agua", "Toca SALTAR varias veces para nadar."],
    ["Nina", "Rescátala en el paseo 10. Después se asoma por algunas cajas: golpéalas y te ayudará un rato. Desde el paseo 20 también puedes jugar con ella."],
    ["Bebederos", "Guardan tu lugar. Si te quedas sin corazones, sigues desde el último."],
  ];
  return (
    <Card title={tr("Cómo jugar")} wide>
      <dl className="grid gap-3 sm:grid-cols-2">
        {rows.map(([a, b]) => <div key={a}><dt className="text-lg font-extrabold leading-tight">{tr(a)}</dt><dd className="text-[15px] font-medium leading-snug text-[var(--tinta-suave)]">{tr(b)}</dd></div>)}
      </dl>
      <Btn main onClick={onClose}>{tr("Entendido")}</Btn>
    </Card>
  );
}

function Setup({ value, onChange, onClose }: { value: Controls; onChange: (c: Controls) => void; onClose: () => void }) {
  return (
    <Card title={tr("Controles")} wide="extra">
      <div className="grid gap-4 sm:grid-cols-2 landscape:grid-cols-3 landscape:gap-x-5 landscape:gap-y-3">
        <Pick label="Movimiento" value={value.move} options={[["flechas", "Flechas"], ["palanca", "Palanca"]]} onPick={(move) => onChange({ ...value, move })}
          note={tr(value.move === "flechas" ? "Puedes deslizar el pulgar de una a otra sin levantarlo." : "Aparece donde apoyas el pulgar izquierdo.")} />
        <Pick label="Tamaño" value={value.size} options={[[0, "Chico"], [1, "Normal"], [2, "Grande"]]} onPick={(size) => onChange({ ...value, size })} />
        <Pick label="Vibración" value={value.buzz} options={[[true, "Sí"], [false, "No"]]} onPick={(b) => { onChange({ ...value, buzz: b }); buzz(b, 30); }} />
        <Pick label="Consumo" value={value.gfx} options={[[0, "Ahorro"], [1, "Normal"], [2, "Máximo"]]} onPick={(gfx) => onChange({ ...value, gfx })}
          note={tr(value.gfx === 0 ? "Gasta menos batería; se ve algo menos nítido." : value.gfx === 1 ? "Equilibrio entre batería y calidad." : "Más nítido y fluido, pero gasta mucho más.")} />
        <Pick label="Pantalla" value={value.wide} options={[[true, "Horizontal"], [false, "Libre"]]} onPick={(wide) => onChange({ ...value, wide })} />
      </div>
      <Btn main onClick={onClose}>{tr("Listo")}</Btn>
    </Card>
  );
}
interface SoundProps { volumes: Volumes; muted: boolean; onVolumes: (v: Volumes) => void; onMute: () => void; onTry: () => void }
function SoundCard({ volumes, muted, onVolumes, onMute, onTry, onClose }: SoundProps & { onClose: () => void }) {
  const levels: [Vol, Txt][] = [[0, "Nada"], [1, "Bajo"], [2, "Medio"], [3, "Alto"]];
  // tras elegir, suena un huesito con el volumen nuevo
  const tryIt = (v: Volumes) => { onVolumes(v); if (v.fx > 0) setTimeout(onTry, 120); };
  return (
    <Card title={tr("Sonido")} wide>
      <div className="grid gap-4 sm:grid-cols-2">
        <Pick label="Música" value={muted ? 0 : volumes.music} options={levels} onPick={(music) => onVolumes({ music, fx: muted ? 0 : volumes.fx })} />
        <Pick label="Efectos" value={muted ? 0 : volumes.fx} options={levels} onPick={(fx) => tryIt({ music: muted ? 0 : volumes.music, fx })} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2"><Btn onClick={onMute}>{tr(muted ? "Activar sonido" : "Silenciar todo")}</Btn><Btn main onClick={onClose}>{tr("Listo")}</Btn></div>
    </Card>
  );
}
function Pick<T extends string | number | boolean>({ label, note, value, options, onPick }: { label: Txt; note?: string; value: T; options: [T, Txt][]; onPick: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-lg font-extrabold">{tr(label)}</legend>
      <div className="flex overflow-hidden rounded-2xl border-[3px] border-[var(--tinta)]">
        {options.map(([v, text]) => <button key={text} type="button" aria-pressed={v === value} onClick={() => onPick(v)} className={`min-h-12 flex-1 px-2 text-base font-extrabold ${v === value ? "bg-[var(--sol)]" : "bg-white"}`}>{tr(text)}</button>)}
      </div>
      {note && <p className="mt-1 text-sm font-semibold leading-snug text-[var(--tinta-suave)]">{note}</p>}
    </fieldset>
  );
}

/* ================= mapa ================= */

/** Posición de cada nivel dentro del capítulo: un sendero que sube y baja. */
const TRAIL: [number, number][] = [[9, 74], [28, 84], [48, 76], [69, 84], [89, 70], [89, 40], [69, 50], [48, 38], [28, 48], [10, 34]];

function LevelMap({ progress, onPlay, onBack, onReset }: { progress: Progress; onPlay: (l: number) => void; onBack: () => void; onReset: () => void }) {
  const next = unlockedLevel(progress);
  const [pick, setPick] = useState(next);
  const [ask, setAsk] = useState(false);
  const here = useRef<HTMLElement | null>(null);
  useEffect(() => { here.current?.scrollIntoView({ block: "center" }); }, []);
  const th = themeOf(pick);
  const mark = progress[pick];
  return (
    <main className="anim-screen fixed inset-0 flex flex-col bg-[#24465a]">
      <header className="flex items-center gap-3 px-4 pb-3 pt-safe">
        <button type="button" onClick={onBack} aria-label={tr("Volver a la portada")} className="boton mt-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--papel)]"><Arrow /></button>
        <h1 className="mt-3 flex-1 text-2xl font-black text-white">{tr("Mapa de paseos")}</h1>
        <p className="mt-3 text-base font-bold text-white">{tr("{n} de {m}", { n: Object.keys(progress).length, m: TOTAL_LEVELS })}</p>
      </header>
      <div className="flex-1 overflow-y-auto px-3 pb-6">
        <div className="mx-auto grid max-w-5xl gap-4 landscape:grid-cols-2">
          {CHAPTERS.map((c, ci) => {
            const first = ci * 10 + 1;
            const locked = first > next;
            return (
              <section key={c.name} ref={chapterOf(next) === ci ? here : undefined} className="relative h-72 overflow-hidden rounded-3xl [contain-intrinsic-size:auto_288px] [content-visibility:auto] border-[3px] border-[var(--tinta)] bg-cover bg-center"
                style={{ backgroundImage: `url(${chapterImage(ci)})` }}>
                {locked && <div className="absolute inset-0 bg-[#1b2c3c]/70" />}
                <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
                  <div className="rounded-2xl bg-[var(--papel)] px-3.5 py-1.5">
                    <h2 className="text-lg font-black leading-tight">{ci + 1}. {trName(c.name)}</h2>
                    <p className="text-[13px] font-semibold leading-tight text-[var(--tinta-suave)]">{trName(c.tagline)}</p>
                  </div>
                </div>
                <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
                  <polyline points={TRAIL.map((p) => p.join(",")).join(" ")} fill="none" stroke="#fff6dc" strokeWidth="5" strokeDasharray="0.1 9" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                </svg>
                {TRAIL.map(([x, y], i) => {
                  const l = first + i;
                  const m = progress[l];
                  const shut = l > next;
                  const boss = isBossLevel(l);
                  return (
                    <button key={l} type="button" disabled={shut} onClick={() => setPick(l)} aria-pressed={pick === l}
                      aria-label={tr("Paseo {n}: {name}", { n: l, name: trName(levelName(l)) }) + (shut ? tr(", cerrado") : m ? tr(", {n} estrellas", { n: m.stars }) : "")}
                      className={`nodo absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-[3px] border-[var(--tinta)] font-black ${boss ? "h-14 w-14 text-xl" : "h-12 w-12 text-lg"} ${shut ? "bg-[#9aa7ad] text-[#56646b]" : m ? "bg-[var(--papel)]" : "bg-[var(--sol)]"} ${pick === l ? "ring-4 ring-white" : ""} ${boss && !shut ? "!bg-[var(--collar)] text-white" : ""}`}
                      style={{ left: `${x}%`, top: `${y}%` }}>
                      <span className="leading-none">{l}</span>
                      {m && <span className="absolute -bottom-2.5 flex" aria-hidden>{[1, 2, 3].map((s) => <StarIcon key={s} on={s <= m.stars} size={15} />)}</span>}
                      {MISSIONS[l] && <span className={`absolute -left-3.5 -top-3 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--tinta)] bg-white ${shut ? "opacity-60" : ""}`}><MissionIcon kind={MISSIONS[l]!} size={22} /></span>}
                      {m?.golden && <BoneIcon className="absolute -right-3 -top-2 h-6 w-6" gold />}
                    </button>
                  );
                })}
              </section>
            );
          })}
        </div>
        <div className="mt-6 text-center">
          {ask ? (
            <div className="flex flex-wrap items-center justify-center gap-3 text-white">
              <span className="font-bold">{tr("Se borran estrellas, tiempos y huesos de oro.")}</span>
              <button type="button" onClick={() => { onReset(); setAsk(false); setPick(1); }} className="min-h-11 rounded-xl bg-[var(--collar)] px-4 font-extrabold">{tr("Borrar todo")}</button>
              <button type="button" onClick={() => setAsk(false)} className="min-h-11 rounded-xl bg-white/20 px-4 font-extrabold">{tr("Cancelar")}</button>
            </div>
          ) : <button type="button" onClick={() => setAsk(true)} className="min-h-11 px-4 font-semibold text-white/80 underline underline-offset-4">{tr("Borrar mi progreso")}</button>}
        </div>
      </div>
      <footer className="border-t-[3px] border-[var(--tinta)] bg-[var(--papel)] px-4 pt-3 pb-safe">
        <div className="mx-auto flex max-w-5xl items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-black leading-tight">{pick}. {trName(th.name)}</p>
            <p className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--tinta-suave)]">
              {isBossLevel(pick) ? tr("Jefe: {name}. ", { name: bossName(pick) }) : ""}{MISSIONS[pick] ? <><b className="text-[var(--tinta)]">{tr("Misión: {name}", { name: tr(MISSION_NAME[MISSIONS[pick]!]) })}</b>{MISSION_NAME[MISSIONS[pick]!].endsWith("!") ? " " : ". "}{tr(MISSION_HELP[MISSIONS[pick]!]).slice(0, -1)}</> : trName(th.tagline)}{mark?.timeMs != null ? tr(". Mejor tiempo {t}", { t: fmt(mark.timeMs) }) : ""}
            </p>
          </div>
          <button type="button" onClick={() => onPlay(pick)} className="boton mb-1 min-h-[52px] shrink-0 rounded-[18px] bg-[var(--sol)] px-7 text-xl font-black">{tr("Jugar")}</button>
        </div>
      </footer>
    </main>
  );
}

/* ================= partida ================= */

function Game({ level, hero, friend, playable, backRef, controls, onControls, sfx, music, sound, best, onDone, onNext, onRetry, onExit }: {
  level: number; hero: Hero; friend: boolean; playable: boolean; backRef: RefObject<(() => boolean) | null>; controls: Controls; onControls: (c: Controls) => void; sfx: Sfx; music: Music; sound: SoundProps; best: number | null; onDone: (r: Result) => void;
  onNext: () => void; onRetry: () => void; onExit: (s: Screen) => void;
}) {
  const [overlay, setOverlay] = useState<Overlay>("loading");
  const [hud, setHud] = useState<Hud>({ ...HUD0, hero });
  const [intro, setIntro] = useState(true);
  const [result, setResult] = useState<Result | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const engRef = useRef<Engine | null>(null);
  const input = useRef(NO_INPUT());
  const overlayRef = useRef(overlay);
  overlayRef.current = overlay;
  const done = useRef(onDone);
  done.current = onDone;
  const theme = themeOf(level);
  const mission = MISSIONS[level];
  const wasPlayable = useRef(playable); // antes de completar este nivel

  const [setup, setSetup] = useState(false);
  const [noise, setNoise] = useState(false);
  const mute = useRef(sound.onMute);
  mute.current = sound.onMute;
  const shake = useRef(controls.buzz);
  shake.current = controls.buzz;
  const gfx = useRef(controls.gfx);
  gfx.current = controls.gfx;
  const wakeRef = useRef<(() => void) | null>(null);
  useEffect(() => { wakeRef.current?.(); }, [overlay, controls.gfx]);

  const jump = useCallback((on: boolean) => { if (on && !input.current.jump) input.current.jumpQueued = true; input.current.jump = on; }, []);
  const steer = useCallback((d: -1 | 0 | 1) => { input.current.left = d < 0; input.current.right = d > 0; }, []);

  /* ----- celular: pantalla encendida y botón Atrás ----- */
  useEffect(() => keepAwake(), []);
  useEffect(() => {
    // Atrás pausa la partida; si ya estaba en pausa, App vuelve al mapa.
    backRef.current = () => { if (overlayRef.current !== "none") return false; setOverlay("pause"); return true; };
    return () => { backRef.current = null; };
  }, [backRef]);

  /* ----- teclado y pausa automática ----- */
  useEffect(() => {
    const key = (e: KeyboardEvent, on: boolean) => {
      const k = e.key.toLowerCase();
      if (k.startsWith("arrow") || (k === " " && overlayRef.current === "none")) e.preventDefault();
      if (k === "arrowleft" || k === "a") input.current.left = on;
      else if (k === "arrowright" || k === "d") input.current.right = on;
      else if (k === "arrowup" || k === "w" || k === " ") jump(on);
      else if (on && (k === "p" || k === "escape")) setOverlay((o) => (o === "none" ? "pause" : o === "pause" ? "none" : o));
      else if (on && k === "m") mute.current();
    };
    const down = (e: KeyboardEvent) => key(e, true);
    const up = (e: KeyboardEvent) => key(e, false);
    const away = () => { input.current = NO_INPUT(); setOverlay((o) => (o === "none" ? "pause" : o)); };
    const hide = () => { if (document.hidden) away(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", away);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("keydown", down); window.removeEventListener("keyup", up);
      window.removeEventListener("blur", away); document.removeEventListener("visibilitychange", hide);
    };
  }, [jump]);

  /* ----- música: más baja en pausa y en las tarjetas ----- */
  useEffect(() => {
    music.duck(overlay === "none" || overlay === "loading" ? 1 : overlay === "gameover" ? 0.25 : 0.45);
    if (overlay === "complete" && level === TOTAL_LEVELS) { music.duck(1); music.play(FINAL_SONG); }
  }, [music, overlay, level]);

  /* ----- bucle ----- */
  useEffect(() => {
    const cv = canvasRef.current!;
    const box = boxRef.current!;
    const g = cv.getContext("2d", { alpha: false })!;
    const eng = createEngine(level, true, hero, friend);
    engRef.current = eng;
    input.current = NO_INPUT();
    music.forget();
    music.play(chapterSong(level));
    let scene: Scene | null = null;
    let raf = 0;
    let last = 0;
    let stop = false;
    let w = 0, h = 0, dpr = 1;
    let sharp: number = GFX[gfx.current].sharp; // tope de nitidez: baja solo si el celular no da abasto
    let fps: number = GFX[gfx.current].fps;
    let due = 0; // momento del próximo cuadro: una pantalla de 120 Hz no obliga a dibujar 120
    let calm = 0; // segundos desde que terminó el nivel
    let avg = 0.016, slowFrames = 0;
    let endSec = 0; // el reloj se para al llegar a la caseta
    let feel = { hearts: eng.hearts, hurt: 0, boss: eng.boss?.hp ?? 0 }; // para vibrar con los golpes
    const measure = () => {
      if (stop) return;
      const r = box.getBoundingClientRect();
      w = Math.max(280, r.width); h = Math.max(240, r.height);
      dpr = Math.min(sharp, window.devicePixelRatio || 1);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      scene?.fit(w, h, dpr);
    };
    measure();
    /** Despierta el bucle: al seguir jugando, al girar la pantalla o para dibujar la pausa. */
    const wake = () => { if (!raf && !stop) { last = performance.now(); due = 0; raf = requestAnimationFrame(frame); } };
    wakeRef.current = () => {
      const q = GFX[gfx.current];
      if (q.fps !== fps) { fps = q.fps; sharp = q.sharp; avg = 1 / fps; measure(); if (scene) scene.rich = q.light; }
      wake();
    };
    const ro = new ResizeObserver(() => { measure(); wake(); });
    ro.observe(box);

    const win = () => {
      const stars = 1 + (eng.gems >= eng.data.totalGems * GEM_GOAL ? 1 : 0) + (eng.starsGot >= 3 ? 1 : 0);
      const timeMs = Math.round(eng.time * 1000);
      const r: Result = { stars, gems: eng.gems, total: eng.data.totalGems, big: eng.starsGot, timeMs, golden: eng.golden, rescued: eng.rescued, clean: !!eng.m?.clean, record: best != null && timeMs < best };
      done.current(r);
      setTimeout(() => { if (!stop) { setResult(r); setOverlay("complete"); } }, 1100);
    };
    const frame = (now: number) => {
      raf = 0;
      if (!scene || stop) return;
      const ov = overlayRef.current;
      // Con la partida parada no cambia nada: se dibuja una vez y el bucle se duerme.
      const live = ov === "none" || (ov === "complete" && eng.won && calm < 3.5);
      if (live) {
        raf = requestAnimationFrame(frame);
        if (now < due - 1.5) return;
        due = now - due > 50 ? now + 1000 / fps : due + 1000 / fps;
      }
      const raw = (now - last) / 1000;
      let dt = Math.min(0.034, Math.max(0.001, raw));
      last = now;
      if (raw < 0.2) avg += (raw - avg) * 0.05;
      slowFrames = avg > Math.max(0.0222, 1.4 / fps) ? slowFrames + 1 : 0;
      if (slowFrames > 90 && sharp > 1 && dpr > 1) { sharp = Math.max(1, Math.min(sharp, dpr) - 0.5); slowFrames = -60; avg = 0.016; measure(); }
      if (live) {
        if (ov === "complete") calm += dt;
        if (eng.slow > 0) { eng.slow -= dt; dt *= 0.3; } // cámara lenta al golpear a un jefe
        const s = baseScale(w, h) * eng.zoom;
        if (eng.won) { input.current = NO_INPUT(); }
        updateEngine(eng, dt, input.current, sfx, w / s, h / s, { onWin: () => { music.duck(0.35); win(); }, onGameOver: () => { sfx.lose(); setOverlay("gameover"); } });
        if (eng.hearts < feel.hearts || eng.hurtT > feel.hurt) buzz(shake.current, 70);
        else if (eng.boss && eng.boss.hp < feel.boss) buzz(shake.current, [40, 30, 60]);
        feel = { hearts: eng.hearts, hurt: eng.hurtT, boss: eng.boss?.hp ?? 0 };
        const b = eng.fighting && eng.boss?.state !== "gone" ? eng.boss : null;
        const z = eng.mode !== "normal" ? eng.data.zones.find((k) => eng.px + 11 >= k.x1 && eng.px + 11 < k.x2) : undefined;
        const [mission, alert] = missionStatus(eng);
        const n: Hud = {
          mission, alert, hero: eng.hero,
          hearts: eng.hearts, gems: eng.gems, total: eng.data.totalGems, stars: eng.starsGot, sec: eng.won ? endSec : (endSec = Math.floor(eng.time)), mode: eng.mode,
          wings: Math.ceil(eng.wingsT), shield: Math.ceil(eng.shieldT), magnet: Math.ceil(eng.magnetT), speed: Math.ceil(eng.speedT), friend: Math.ceil(eng.friendT),
          bossHp: b?.hp ?? 0, bossMax: b?.maxHp ?? 0, swim: eng.data.theme.env === "agua" && eng.mode === "normal",
          pct: z ? Math.floor(((eng.px - z.x1) / (z.x2 - z.x1)) * 50) * 2 : 0,
        };
        if (!(eng.won && level === TOTAL_LEVELS)) music.follow(eng, dt);
        music.speed(eng.warpT > 0 ? eng.warp : 1);
        setHud((p) => ((Object.keys(n) as (keyof Hud)[]).every((k) => p[k] === n[k]) ? p : n));
      }
      scene.draw(g, w, h, dpr);
    };
    let t1 = 0;
    void (async () => {
      await document.fonts.load("800 16px 'Grandstander Variable'").catch(() => {});
      const s = await Scene.load(eng, w, h, dpr);
      if (stop) return;
      s.fit(w, h, dpr); // la pantalla pudo girar mientras cargaba
      s.rich = GFX[gfx.current].light;
      scene = s;
      last = performance.now();
      setOverlay("none");
      music.prepare([...(eng.data.zones.length || mission === "huida" || mission === "persecucion" ? ["musica-zona"] : []), ...(eng.data.arena ? ["musica-jefe"] : eng.data.picnic ? ["musica-picnic"] : [])]);
      t1 = window.setTimeout(() => setIntro(false), mission ? 4200 : 2600);
    })();
    (window as unknown as { __kira?: unknown }).__kira = { eng, music, sfx, inputNow: () => input.current };
    return () => { stop = true; scene?.free(); cv.width = cv.height = 0; wakeRef.current = null; cancelAnimationFrame(raf); clearTimeout(t1); ro.disconnect(); };
  }, [level, sfx]); // eslint-disable-line react-hooks/exhaustive-deps

  const resume = () => { void goFull(controls.wide); input.current = NO_INPUT(); setOverlay("none"); };
  const auto = hud.mode !== "normal";
  const name = HERO_NAME[hud.hero];
  const powers = ([[HERO_NAME[otherHero(hud.hero)], hud.friend, "#ffc4d8"], [tr("Alas"), hud.wings, "#cfefff"], [tr("Escudo"), hud.shield, "#c9f5c4"], [tr("Imán"), hud.magnet, "#ffd3cf"], [tr("Turbo"), hud.speed, "#ffe9a0"]] as const).filter((p) => p[1] > 0);

  return (
    <div className="fixed inset-0 select-none overflow-hidden bg-[#1b2c3c]">
      <div ref={boxRef} className="absolute inset-0">
        <canvas ref={canvasRef} className="h-full w-full" aria-label={tr("Paseo {n}: {name}", { n: level, name: trName(theme.name) })} role="img" />
      </div>

      {overlay !== "loading" && (
        <>
          <TouchPad controls={controls} auto={auto} active={overlay === "none"} onMove={steer} onJump={jump}
            action={tr(hud.mode === "flappy" ? "Aletear" : hud.mode === "jet" ? "Subir" : hud.swim ? "Nadar" : "Saltar")} />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 pt-safe px-safe">
            <div className="mt-2 flex flex-col items-start gap-1.5">
              <div className="flex items-center gap-3 rounded-2xl bg-[var(--tinta)]/75 px-3 py-1.5 text-white">
                <span className="flex" role="img" aria-label={tr("{n} corazones", { n: hud.hearts })}>{Array.from({ length: Math.max(3, hud.hearts) }, (_, i) => <HeartIcon key={i} on={i < hud.hearts} />)}</span>
                <span className="flex items-center gap-1 text-[17px] font-extrabold tabular-nums" aria-label={tr("{n} de {m} huesitos", { n: hud.gems, m: hud.total })}><BoneIcon className="h-5 w-5" />{hud.gems}<span className="text-sm text-white/70">/{hud.total}</span></span>
                <span className="flex" role="img" aria-label={tr("{n} de 3 estrellas grandes", { n: hud.stars })}>{[1, 2, 3].map((i) => <StarIcon key={i} on={i <= hud.stars} size={19} />)}</span>
              </div>
              {hud.mission && mission && <div className={`flex items-center gap-1.5 rounded-2xl border-[3px] border-[var(--tinta)] py-0.5 pl-1.5 pr-3 text-[17px] font-black tabular-nums ${hud.alert ? "animate-pulse bg-[#ff6a55] text-white" : "bg-[var(--sol)]"}`}><MissionIcon kind={mission} size={26} />{hud.mission}</div>}
              {powers.length > 0 && <div className="flex gap-1.5">{powers.map(([n, s, c]) => <span key={n} className="rounded-xl px-2.5 py-0.5 text-sm font-extrabold tabular-nums" style={{ background: c }}>{n} {s}</span>)}</div>}
            </div>
            <div className="pointer-events-auto mt-2 flex items-center gap-2">
              <span className="hidden rounded-xl bg-[var(--tinta)]/75 px-3 py-1.5 text-base font-bold tabular-nums text-white sm:block">{fmt(hud.sec * 1000)}</span>
              <button type="button" onClick={() => setOverlay("pause")} aria-label={tr("Pausar")} className="flex h-12 w-12 items-center justify-center gap-1.5 rounded-2xl bg-[var(--tinta)]/75 active:bg-[var(--tinta)]">
                <span className="h-5 w-1.5 rounded bg-white" /><span className="h-5 w-1.5 rounded bg-white" />
              </button>
            </div>
          </div>

          {hud.bossMax > 0 && (
            <div className="pointer-events-none absolute inset-x-0 top-[4.6rem] flex flex-col items-center px-6 landscape:top-4">
              <p className="titulo text-lg font-black" style={{ WebkitTextStrokeWidth: 5 }}>{bossName(level)}</p>
              <div className="flex w-52 gap-1 rounded-full border-[3px] border-[var(--tinta)] bg-[var(--tinta)] p-0.5">
                {Array.from({ length: hud.bossMax }, (_, i) => <span key={i} className={`h-3 flex-1 first:rounded-l-full last:rounded-r-full ${i < hud.bossHp ? "bg-[var(--collar)]" : "bg-white/20"}`} />)}
              </div>
            </div>
          )}
          {intro && hud.bossMax === 0 && (
            <div className="anim-intro pointer-events-none absolute inset-x-0 top-[24%] px-6 text-center">
              <p className="titulo text-4xl font-black leading-none">{mission ? tr(MISSION_NAME[mission]) : trName(theme.name)}</p>
              <p className="mx-auto mt-2 inline-block max-w-xl rounded-xl bg-[var(--tinta)]/75 px-3 py-1 text-[15px] font-bold text-white">{mission ? tr(MISSION_HELP[mission]) : trName(theme.tagline)}</p>
            </div>
          )}
          {auto && (
            <div className="pointer-events-none absolute inset-x-0 top-[4.8rem] flex flex-col items-center gap-1.5 landscape:top-4">
              <div role="progressbar" aria-label={tr("Avance del tramo")} aria-valuenow={Math.max(0, hud.pct)} className="relative h-5 w-52 overflow-hidden rounded-full border-[3px] border-[var(--tinta)] bg-[var(--tinta)]/70">
                <div className="h-full bg-[var(--sol)] transition-[width] duration-150" style={{ width: `${Math.max(0, hud.pct)}%` }} />
                {[1, 2].map((i) => <span key={i} className="absolute inset-y-0 w-0.5 bg-white/80" style={{ left: `${(i * 100) / 3}%` }} />)}
              </div>
              {hud.pct < 14 && (
                <p key={hud.mode} className="anim-banner text-center text-base font-extrabold text-white [text-shadow:0_2px_0_var(--tinta),0_0_8px_var(--tinta)]">
                  {hud.mode === "dash" ? tr("{name} corre sola: tú solo salta", { name }) : tr(hud.mode === "flappy" ? "Toca para aletear" : "Mantén para subir, suelta para bajar")}
                </p>
              )}
            </div>
          )}
        </>
      )}

      {overlay === "loading" && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-cover bg-center" style={{ backgroundImage: `url(${imageUrl(backdropName(theme))})` }}>
          <p className="titulo px-6 text-center text-4xl font-black leading-none">{level}. {trName(theme.name)}</p>
          {mission && <p className="flex items-center gap-2 rounded-2xl border-[3px] border-[var(--tinta)] bg-[var(--sol)] px-3 py-1 text-xl font-black"><MissionIcon kind={mission} size={32} />{tr("Misión: {name}", { name: tr(MISSION_NAME[mission]) })}</p>}
          <p className="rounded-xl bg-[var(--tinta)]/80 px-3 py-1 text-base font-bold text-white">{tr("Preparando el paseo")}</p>
        </div>
      )}
      {overlay === "pause" && (
        <Card tight title={tr("En pausa")} note={`${level}. ${trName(theme.name)}`}>
          <Btn main onClick={resume}>{tr("Seguir jugando")}</Btn>
          <Btn onClick={onRetry}>{tr("Empezar el nivel de nuevo")}</Btn>
          <div className="grid grid-cols-2 gap-2.5"><Btn onClick={() => setNoise(true)}>{tr("Sonido")}</Btn><Btn onClick={() => setSetup(true)}>{tr("Controles")}</Btn></div>
          <Btn onClick={() => onExit("map")}>{tr("Ir al mapa")}</Btn>
        </Card>
      )}
      {setup && <Setup value={controls} onChange={onControls} onClose={() => setSetup(false)} />}
      {noise && <SoundCard {...sound} onClose={() => setNoise(false)} />}
      {overlay === "gameover" && (
        <Card tight title={tr("{name} necesita un descanso", { name })} note={tr(FAVORITE[hero] === "el" ? "Bernard la lleva en brazos hasta el último bebedero." : "Thays la lleva en brazos hasta el último bebedero.")}>
          <img src={imageUrl(`${FAVORITE[hero]}-carga`)} alt="" className="mx-auto h-36 landscape:h-28" />
          <Btn main onClick={() => { revive(engRef.current!); resume(); }}>{tr("Seguir desde el bebedero")}</Btn>
          <div className="grid gap-3 landscape:grid-cols-2"><Btn onClick={onRetry}>{tr("Empezar el nivel de nuevo")}</Btn><Btn onClick={() => onExit("map")}>{tr("Ir al mapa")}</Btn></div>
        </Card>
      )}
      {overlay === "complete" && result && (
        <Card tight title={tr(level === TOTAL_LEVELS ? "¡Terminaste los 100 paseos!" : isBossLevel(level) ? "¡Capítulo completado!" : "¡Paseo completado!")}
          note={level === TOTAL_LEVELS ? tr("El universo entero huele a huesito y Kira y Nina ya sueñan en su camita. ¡Felicidades, Bernard y Thays!") : undefined}>
          {level === TOTAL_LEVELS && <div className="flex items-end justify-center gap-4 landscape:-my-1"><img src={imageUrl("ella-carga")} alt={tr("Thays con Nina en brazos")} className="h-44 landscape:h-24" /><img src={imageUrl("el-carga")} alt={tr("Bernard con Kira en brazos")} className="h-44 landscape:h-24" /></div>}
          {(result.rescued || (level === PLAY_NINA_LEVEL && !wasPlayable.current)) && (
            <div className="flex items-center gap-3 rounded-2xl border-[3px] border-[#e0507e] bg-[#ffe3ec] px-3 py-2 landscape:py-1">
              <img src={imageUrl("nina-sentada")} alt="" className="h-16 landscape:h-12" />
              <p className="text-base font-bold leading-snug">{tr(result.rescued
                ? "¡Rescataste a Nina! Si la ves asomada en una caja, golpéala y saldrá a ayudarte."
                : "¡Ahora puedes jugar con Nina! Elígela en la portada.")}</p>
            </div>
          )}
          <div className="flex justify-center gap-1 landscape:-my-2" role="img" aria-label={tr("{n} de 3 estrellas", { n: result.stars })}>
            {[1, 2, 3].map((i) => <span key={i} style={i <= result.stars ? { animation: `starPop .5s ${0.18 * i}s both` } : undefined}><StarIcon on={i <= result.stars} size={i === 2 ? 70 : 54} /></span>)}
          </div>
          <ul className="grid gap-x-4 gap-y-1.5 text-[17px] font-bold landscape:grid-cols-2 landscape:text-[15px]">
            <Row ok={result.gems >= result.total * GEM_GOAL}>{tr("{n} de {m} huesitos", { n: result.gems, m: result.total })}{result.gems < result.total * GEM_GOAL && tr(", faltan {n}", { n: Math.ceil(result.total * GEM_GOAL) - result.gems })}</Row>
            <Row ok={result.big >= 3}>{tr("{n} de 3 estrellas grandes", { n: result.big })}</Row>
            {mission && <li className="flex items-center gap-2"><MissionIcon kind={mission} size={26} /><span>{tr(result.clean ? "Misión cumplida sin tropiezos" : "Misión cumplida")}</span></li>}
            <Row ok={result.golden} gold>{tr(result.golden ? "Hueso de oro encontrado" : "Falta el hueso de oro")}</Row>
            <li className="text-center text-[var(--tinta-suave)] landscape:text-left">{tr("Tiempo {t}", { t: fmt(result.timeMs) })}{result.record && tr(", ¡tu mejor marca!")}</li>
          </ul>
          <div className="grid grid-cols-2 gap-2.5 landscape:grid-cols-[2fr_1fr_1fr]">
            <div className="col-span-2 landscape:col-span-1"><Btn main onClick={onNext}>{tr(level < TOTAL_LEVELS ? "Siguiente paseo" : "Ver el mapa")}</Btn></div>
            <Btn onClick={onRetry}>{tr("Repetir")}</Btn>
            <Btn onClick={() => onExit("map")}>{tr("Mapa")}</Btn>
          </div>
        </Card>
      )}
    </div>
  );
}

/* ================= piezas ================= */

function Row({ ok, gold, children }: { ok: boolean; gold?: boolean; children: ReactNode }) {
  return <li className="flex items-center gap-2">{gold ? <BoneIcon className={`h-6 w-6 ${ok ? "" : "opacity-35 grayscale"}`} gold /> : <StarIcon on={ok} size={24} />}<span>{children}</span></li>;
}
function Card({ title, note, wide, tight, children }: { title: string; note?: string; wide?: boolean | "extra"; tight?: boolean; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#1b1224]/55 p-4">
      <div role="dialog" aria-modal="true" aria-label={title} className={`anim-pop max-h-full w-full overflow-y-auto rounded-[28px] border-4 border-[var(--tinta)] bg-[var(--papel)] p-5 ${wide === "extra" ? "max-w-2xl landscape:max-w-4xl landscape:py-3" : wide ? "max-w-2xl" : tight ? "max-w-sm landscape:max-w-xl landscape:py-3" : "max-w-sm"}`}>
        <h2 className="text-center text-[28px] font-black leading-tight">{title}</h2>
        {note && <p className="mt-1 text-center text-base font-semibold leading-snug text-[var(--tinta-suave)]">{note}</p>}
        <div className={`mt-4 flex flex-col gap-3 ${tight ? "landscape:mt-2 landscape:gap-2.5" : ""}`}>{children}</div>
      </div>
    </div>
  );
}
function Btn({ main, onClick, children }: { main?: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} className={`boton min-h-[52px] w-full rounded-[18px] px-4 text-lg font-extrabold ${main ? "bg-[var(--sol)]" : "bg-white"}`}>{children}</button>;
}
const INK = "#3b2416";
function StarIcon({ on, size }: { on: boolean; size: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden><path d="M12 2.2l2.9 6.2 6.7.8-5 4.6 1.4 6.7-6-3.4-6 3.4 1.4-6.7-5-4.6 6.7-.8z" fill={on ? "#ffc83d" : "#c9bda8"} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" /></svg>;
}
function HeartIcon({ on }: { on: boolean }) {
  return <svg width="23" height="23" viewBox="0 0 24 24" aria-hidden><path d="M12 20.5C5 15.5 2.5 12 2.5 8.4 2.5 5.4 4.8 3.5 7.3 3.5c2 0 3.7 1.1 4.7 3 1-1.9 2.7-3 4.7-3 2.5 0 4.8 1.9 4.8 4.9 0 3.6-2.5 7.1-9.5 12.1z" fill={on ? "#ee4f3b" : "#ffffff33"} stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>;
}
function BoneIcon({ className = "", gold }: { className?: string; gold?: boolean }) {
  return <svg viewBox="-18 -18 36 36" className={className} aria-hidden><path transform="rotate(-42)" d="M-7 -3 C-8 -8 -15 -8 -15 -3 C-15 -1.4 -14 -.6 -13 0 C-14 .6 -15 1.4 -15 3 C-15 8 -8 8 -7 3 L7 3 C8 8 15 8 15 3 C15 1.4 14 .6 13 0 C14 -.6 15 -1.4 15 -3 C15 -8 8 -8 7 -3 Z" fill={gold ? "#ffc83d" : "#fff6e0"} stroke={INK} strokeWidth="2.4" strokeLinejoin="round" /></svg>;
}
/** Un dibujo por misión: rata, pisadas grandes, cachorro, farol, reloj y dos huellas. */
function MissionIcon({ kind, size }: { kind: MissionKind; size: number }) {
  const s = { stroke: INK, strokeWidth: 1.7, strokeLinejoin: "round", strokeLinecap: "round" } as const;
  const paw = (x: number, y: number, k: number, c: string) => <g transform={`translate(${x} ${y}) scale(${k})`} fill={c} {...s}><ellipse cx="0" cy="3" rx="5" ry="4" /><circle cx="-5" cy="-2" r="2" /><circle cx="-1.8" cy="-4.6" r="2" /><circle cx="1.8" cy="-4.6" r="2" /><circle cx="5" cy="-2" r="2" /></g>;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0">
      {kind === "persecucion" && <><path d="M3 17c-1.500-3 0-5 2-5" fill="none" {...s} /><path d="M5 18c-1-6 4-10 10-8l5 5c.8 1.500-.5 3-2 3z" fill="#b9a79a" {...s} /><circle cx="13" cy="8.500" r="3" fill="#f0a8b0" {...s} /><circle cx="16.500" cy="13.500" r="1.100" fill={INK} /></>}
      {kind === "huida" && <><path d="M12 2l2.600 4.400 5-.8-1.300 4.900 4 3.200-4.800 1.700-.4 5.100-4.300-2.800-4.600 2.400.3-5.100-4.500-2.300 4.300-2.800-.8-5z" fill="#ff6a55" {...s} /><path d="M12 7.500v5" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" /><circle cx="12" cy="16" r="1.500" fill="#fff" /></>}
      {kind === "rescate" && <><path d="M7 7C3 6 2 12 4 15c2 0 3-2 3.500-4z" fill="#8a5a38" {...s} /><path d="M17 7c4-1 5 5 3 8-2 0-3-2-3.500-4z" fill="#8a5a38" {...s} /><ellipse cx="12" cy="12.500" rx="6.500" ry="7" fill="#f6d8a0" {...s} /><circle cx="9.500" cy="11" r="1.200" fill={INK} /><circle cx="14.500" cy="11" r="1.200" fill={INK} /><ellipse cx="12" cy="14.600" rx="1.800" ry="1.300" fill={INK} /></>}
      {kind === "oscuras" && <><path d="M9 4.500a3 3 0 016 0" fill="none" {...s} /><path d="M7 7h10l-1 12H8z" fill="#3a3058" {...s} /><path d="M12 9.500c2.500 2.500 2.500 6-0 6.500-2.500-.5-2.500-3.500 0-6.500z" fill="#ffd34d" {...s} /><path d="M6.500 20h11" {...s} /></>}
      {kind === "reloj" && <><path d="M12 2.500v2M9.500 2.500h5" {...s} /><circle cx="12" cy="13.500" r="8" fill="#fff" {...s} /><path d="M12 9v4.500l3 2" fill="none" {...s} /></>}
      {kind === "equipo" && <>{paw(8, 14, 0.95, "#ffb04a")}{paw(16.500, 9, 0.95, "#ff8fab")}</>}
    </svg>
  );
}
function Arrow() {
  return <svg width={24} height={24} viewBox="0 0 24 24" aria-hidden><path d="M15 4.5L6.5 12l8.5 7.5" fill="none" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
function SoundIcon({ off }: { off: boolean }) {
  return <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill={INK} />{off ? <path d="M16 9.5l5 5m0-5l-5 5" /> : <path d="M15.5 9a4.5 4.5 0 010 6M18 6.5a8 8 0 010 11" />}</svg>;
}
function PadIcon() {
  return <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 7h10a5 5 0 014.9 4l.9 4.4a2.4 2.4 0 01-4.2 2L16.5 15h-9l-2.1 2.4a2.4 2.4 0 01-4.2-2L2.1 11A5 5 0 017 7z" /><path d="M6 11h4M8 9v4M15.5 11.5h.01M18 9.8h.01" /></svg>;
}
