// Los 90 traviesos: uno por capítulo y forma de moverse, cada uno con su ataque.
// No dibuja nada: aquí solo se describe qué hace cada ataque; ataques.ts lo ejecuta.
import type { EnemyType } from "./level";

/** Lo que le pasa a la perrita. d: corazones que quita (0 = solo molesta, 2 = letal). */
export interface Fx {
  d: 0 | 1 | 2;
  push?: number; up?: number;
  /** Segundos: lenta, pegada, mareada (controles al revés), congelada, con tinta en la pantalla. */
  slow?: number; stick?: number; dizzy?: number; ice?: number; blind?: number;
  /** Huesitos que le quita. */
  gems?: number;
}
export type Look =
  | "pin" | "agua" | "espuma" | "pluma" | "lana" | "tostada" | "gas" | "paquete" | "pua" | "coco" | "barro" | "baba" | "nieve" | "burbuja" | "cerda" | "chillido"
  | "viento" | "pelota" | "pienso" | "fuego" | "susto" | "cascara" | "confeti" | "regalo" | "arena" | "peste" | "fruta" | "veneno" | "saco" | "golpe" | "perla" | "espina"
  | "tinta" | "tiempo" | "placa" | "engranaje" | "piedra" | "zarza" | "barril" | "hielo" | "boton" | "pagina" | "azucar" | "esporas" | "te" | "chispa" | "rayo" | "acido"
  | "rayotractor" | "cristal" | "gelatina" | "mina" | "cometa" | "laser" | "asteroide" | "explosion" | "iman" | "tierra";

/** Lo que pasa al tocar el suelo. */
export type Land =
  | { k: "charco"; look: Look; w: number; life: number; fx: Fx }
  | { k: "ondas"; look: Look; v: number; fx: Fx }
  | { k: "parte"; look: Look; n: number; v: number; fx: Fx }
  | { k: "explota"; look: Look; r: number; fx: Fx; wait?: number };

/** Lo que suelta. at: segundo del ataque, o "fin" cuando aterriza o termina. */
export type Emit =
  | { k: "tiro"; at: number | "fin"; look: Look; r: number; aim: "frente" | "apunta" | "arriba" | "abajo" | "lados" | "todo" | "globo" | "atras"; v: number; fx: Fx;
      n?: number; gap?: number; spread?: number; g?: number; way?: "bota" | "sigue" | "ondea" | "vuelve" | "flota"; land?: Land; max?: number }
  | { k: "zona"; at: number | "fin"; look: Look; shape: "chorro" | "bola" | "anillo" | "columna" | "charco"; size: number; h?: number; life: number; fx: Fx;
      on?: "ella"; warn?: number; pull?: number }
  | { k: "rastro"; look: Look; gap: number; w: number; life: number; fx: Fx };

export type Move =
  | { k: "quieto" } | { k: "salto"; v: number; up: number; n?: number } | { k: "carrera"; v: number; bounce?: number; aim?: boolean }
  | { k: "picotazos"; v: number; n: number } | { k: "picada"; v: number; path?: "zigzag" | "ondas" | "u"; n?: number }
  | { k: "rueda"; v: number; hop?: number; grow?: number } | { k: "topo" } | { k: "aparece" } | { k: "ele"; v: number }
  | { k: "mece"; w: number } | { k: "aplasta"; up: number } | { k: "circulo"; r: number };

export interface Attack {
  /** A qué distancia la ve y cuánto avisa antes (se ajusta al nivel). */
  see: number; tell: number; time: number; move: Move;
  /** Efecto de chocar con él mientras ataca; si no se dice, quita un corazón. */
  body?: Fx;
  emit?: Emit[];
  /** Mientras ataca no se le puede pisar. */
  armor?: boolean;
}

const soft = (o: Omit<Fx, "d">): Fx => ({ d: 0, ...o });
const one: Fx = { d: 1 };
const two: Fx = { d: 2 };
type Row = Record<EnemyType, Attack>;

/** ATTACKS[capítulo][tipo]. La dificultad crece de arriba abajo: en casa casi todo molesta y en el espacio abundan los letales. */
export const ATTACKS: Row[] = [
  { // 1. En casa
    /* zapatilla: zapatazo que empuja */ walker: { see: 120, tell: 0.5, time: 0.7, move: { k: "salto", v: 180, up: 280 }, body: soft({ push: 330, up: 160 }) },
    /* mosca: da vueltas zumbando y marea */ flyer: { see: 140, tell: 0.45, time: 1.3, move: { k: "circulo", r: 58 }, body: soft({ dizzy: 1.2 }) },
    /* alfiletero: lanza tres alfileres hacia arriba */ spiky: { see: 120, tell: 0.55, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "pin", r: 6, aim: "arriba", v: 330, n: 3, spread: 0.9, g: 620, fx: one }] },
    /* esponja: cae y salpica espuma */ jumper: { see: 140, tell: 0.45, time: 1, move: { k: "salto", v: 90, up: 420 }, body: soft({ slow: 1.2 }), emit: [{ k: "tiro", at: "fin", look: "espuma", r: 8, aim: "lados", v: 150, n: 2, g: 260, fx: soft({ slow: 1.5 }) }] },
    /* robot aspirador: aspira hacia él y se traga huesitos */ charger: { see: 170, tell: 0.5, time: 1.3, move: { k: "quieto" }, body: soft({ gems: 3, push: 260 }), emit: [{ k: "zona", at: 0, look: "iman", shape: "chorro", size: 150, h: 60, life: 1.2, fx: soft({}), pull: 620 }] },
    /* plumero: suelta plumas que hacen estornudar */ swooper: { see: 150, tell: 0.45, time: 1, move: { k: "picada", v: 120, path: "ondas" }, body: soft({ up: 330 }), emit: [{ k: "tiro", at: 0.1, look: "pluma", r: 9, aim: "abajo", v: 50, n: 4, gap: 0.22, way: "flota", fx: soft({ up: 330 }) }] },
    /* regadera: chorro corto que frena */ shooter: { see: 130, tell: 0.45, time: 1, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "agua", shape: "chorro", size: 92, h: 20, life: 0.9, fx: soft({ push: 170, slow: 0.8 }) }] },
    /* ovillo: rueda y deja hilos que enredan */ roller: { see: 170, tell: 0.45, time: 1.3, move: { k: "rueda", v: 170 }, emit: [{ k: "rastro", look: "lana", gap: 0.32, w: 30, life: 3, fx: soft({ stick: 0.7 }) }] },
    /* tostadora: una tostada salta hacia ella */ bomber: { see: 170, tell: 0.5, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "tostada", r: 9, aim: "globo", v: 0.95, g: 620, fx: one }] },
  },
  { // 2. El barrio
    /* rata: pasa corriendo y roba huesitos */ walker: { see: 150, tell: 0.45, time: 0.75, move: { k: "carrera", v: 290 }, body: soft({ gems: 5 }) },
    /* avispa: dos aguijonazos seguidos */ flyer: { see: 150, tell: 0.42, time: 1.2, move: { k: "picada", v: 240, n: 2 } },
    /* cono: gira con los pinchos fuera */ spiky: { see: 125, tell: 0.5, time: 0.9, move: { k: "carrera", v: 130 }, emit: [{ k: "zona", at: 0, look: "golpe", shape: "bola", size: 30, life: 0.9, fx: one }] },
    /* lata: la agitan y suelta un géiser */ jumper: { see: 110, tell: 0.5, time: 0.9, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "gas", shape: "columna", size: 40, h: 170, life: 0.8, fx: soft({ up: 480 }) }] },
    /* carrito: rebota de pared a pared */ charger: { see: 220, tell: 0.48, time: 2, move: { k: "carrera", v: 265, bounce: 2 } },
    /* cuervo: la agarra y la lanza hacia arriba */ swooper: { see: 180, tell: 0.45, time: 0.9, move: { k: "picada", v: 250, path: "u" }, body: soft({ up: 520, gems: 2 }) },
    /* hidrante: chorro largo que empuja lejos */ shooter: { see: 190, tell: 0.5, time: 1.1, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "agua", shape: "chorro", size: 175, h: 24, life: 1, fx: soft({ push: 430 }) }] },
    /* neumático: rueda botando */ roller: { see: 200, tell: 0.45, time: 1.4, move: { k: "rueda", v: 215, hop: 62 } },
    /* paloma: paquete que rebota */ bomber: { see: 120, tell: 0.42, time: 0.6, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "paquete", r: 10, aim: "globo", v: 0.8, g: 640, way: "bota", fx: one, max: 2.6 }] },
  },
  { // 3. Naturaleza
    /* cangrejo ermitaño: la sujeta con la pinza */ walker: { see: 95, tell: 0.45, time: 0.55, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "golpe", shape: "chorro", size: 62, h: 22, life: 0.35, fx: soft({ stick: 1 }) }] },
    /* libélula: ataque en zigzag */ flyer: { see: 170, tell: 0.4, time: 0.95, move: { k: "picada", v: 230, path: "zigzag" } },
    /* erizo de mar: púas en todas direcciones */ spiky: { see: 140, tell: 0.52, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "pua", r: 6, aim: "todo", v: 190, n: 6, fx: one, max: 0.9 }] },
    /* liebre: tres saltos seguidos */ jumper: { see: 200, tell: 0.38, time: 2, move: { k: "salto", v: 165, up: 330, n: 3 } },
    /* jabalí: embiste y levanta tierra al frenar */ charger: { see: 210, tell: 0.46, time: 0.9, move: { k: "carrera", v: 275 }, emit: [{ k: "tiro", at: "fin", look: "tierra", r: 8, aim: "frente", v: 190, n: 3, spread: 0.8, g: 520, fx: one, max: 1.2 }] },
    /* pelícano: suelta un charco resbaladizo */ swooper: { see: 130, tell: 0.42, time: 0.6, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "barro", r: 11, aim: "abajo", v: 40, g: 560, fx: soft({ slow: 1.4 }), land: { k: "charco", look: "barro", w: 78, life: 3, fx: soft({ slow: 0.5 }) } }] },
    /* llama: escupitajo que deja pegada */ shooter: { see: 230, tell: 0.45, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "baba", r: 8, aim: "globo", v: 0.8, g: 700, fx: soft({ stick: 0.9 }) }] },
    /* bola de nieve: crece al rodar y congela */ roller: { see: 200, tell: 0.45, time: 1.5, move: { k: "rueda", v: 180, grow: 0.7 }, body: soft({ ice: 0.9 }) },
    /* gaviota: el coco se parte en dos y cada mitad rueda */ bomber: { see: 130, tell: 0.42, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "coco", r: 9, aim: "abajo", v: 50, g: 680, fx: one, land: { k: "parte", look: "coco", n: 2, v: 150, fx: one } }] },
  },
  { // 4. Lugares de perritos
    /* hurón: se mete bajo tierra y sale debajo de ella */ walker: { see: 190, tell: 0.42, time: 1.25, move: { k: "topo" } },
    /* champú: burbujas que la hacen flotar */ flyer: { see: 180, tell: 0.42, time: 1, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "burbuja", r: 13, aim: "apunta", v: 70, n: 3, gap: 0.3, way: "sigue", fx: soft({ up: 400 }), max: 3 }] },
    /* cepillo: ráfaga de cerdas rectas */ spiky: { see: 210, tell: 0.52, time: 0.9, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "cerda", r: 4, aim: "frente", v: 260, n: 4, gap: 0.16, fx: one, max: 1 }] },
    /* pollo de goma: un chillido en anillo que marea */ jumper: { see: 150, tell: 0.45, time: 0.9, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "chillido", shape: "anillo", size: 130, life: 0.8, fx: soft({ dizzy: 1.5 }) }] },
    /* ganso: tres picotazos persiguiéndola */ charger: { see: 180, tell: 0.4, time: 1.5, move: { k: "picotazos", v: 330, n: 3 } },
    /* secador: viento que la aleja */ swooper: { see: 190, tell: 0.42, time: 1.5, move: { k: "picada", v: 60 }, emit: [{ k: "zona", at: 0.1, look: "viento", shape: "chorro", size: 190, h: 90, life: 1.3, fx: soft({}), pull: -900 }] },
    /* lanzapelotas: tres pelotas que botan */ shooter: { see: 260, tell: 0.45, time: 1, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "pelota", r: 8, aim: "frente", v: 175, n: 3, gap: 0.3, g: 640, spread: 0.3, way: "bota", fx: one, max: 2.4 }] },
    /* pelota de tenis: botes altos y cortos */ roller: { see: 180, tell: 0.42, time: 1.6, move: { k: "rueda", v: 130, hop: 105 } },
    /* bolsa de comida: lluvia de pienso */ bomber: { see: 150, tell: 0.42, time: 1, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "pienso", r: 6, aim: "abajo", v: 90, n: 5, gap: 0.13, spread: 1.5, g: 480, fx: one }] },
  },
  { // 5. Fiestas
    /* calabaza: llamarada corta */ walker: { see: 120, tell: 0.46, time: 0.85, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "fuego", shape: "chorro", size: 84, h: 26, life: 0.7, fx: one }] },
    /* fantasma: desaparece y le da un susto por detrás */ flyer: { see: 180, tell: 0.4, time: 1, move: { k: "aparece" }, body: soft({ dizzy: 1.2, push: 240 }), emit: [{ k: "zona", at: 0.5, look: "susto", shape: "bola", size: 44, life: 0.35, fx: soft({ dizzy: 1.4, push: 260 }) }] },
    /* bola de Navidad: estalla en púas doradas */ spiky: { see: 120, tell: 0.55, time: 0.8, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "explosion", shape: "bola", size: 56, life: 0.4, fx: one }] },
    /* caja sorpresa: puñetazo de muelle */ jumper: { see: 140, tell: 0.42, time: 0.7, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "golpe", shape: "chorro", size: 118, h: 26, life: 0.3, fx: { d: 1, push: 420 } }] },
    /* caballo balancín: se mece cada vez más lejos */ charger: { see: 160, tell: 0.42, time: 2, move: { k: "mece", w: 105 } },
    /* murciélago: pasada en U */ swooper: { see: 190, tell: 0.38, time: 1, move: { k: "picada", v: 290, path: "u" } },
    /* cañón de confeti: nube que tapa la vista */ shooter: { see: 220, tell: 0.42, time: 0.6, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "confeti", r: 7, aim: "frente", v: 230, n: 7, spread: 1, g: 200, fx: soft({ blind: 2 }), max: 1.2 }] },
    /* huevo: rueda y se rompe en cáscaras */ roller: { see: 190, tell: 0.42, time: 1, move: { k: "rueda", v: 210 }, emit: [{ k: "tiro", at: "fin", look: "cascara", r: 7, aim: "arriba", v: 290, n: 4, spread: 2, g: 640, fx: one }] },
    /* globos: regalo que explota a los pocos segundos */ bomber: { see: 140, tell: 0.42, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "regalo", r: 10, aim: "abajo", v: 50, g: 520, fx: one, land: { k: "explota", look: "explosion", r: 52, wait: 0.9, fx: one } }] },
  },
  { // 6. La vuelta al mundo
    /* escarabajo: bola de arena que rueda por el suelo */ walker: { see: 220, tell: 0.44, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "arena", r: 12, aim: "frente", v: 200, g: 900, way: "bota", fx: one, max: 1.9 }] },
    /* alfombra: barrido a su altura */ flyer: { see: 210, tell: 0.4, time: 0.9, move: { k: "carrera", v: 310, aim: true }, body: { d: 1, up: 300 } },
    /* durián: nube de peste que dura */ spiky: { see: 120, tell: 0.45, time: 0.5, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "peste", shape: "bola", size: 62, life: 2.2, fx: soft({ slow: 1, dizzy: 0.9 }) }] },
    /* canguro: gancho que la manda al cielo */ jumper: { see: 150, tell: 0.38, time: 0.9, move: { k: "salto", v: 235, up: 300 }, body: { d: 1, up: 560 } },
    /* rinoceronte: embestida LETAL */ charger: { see: 240, tell: 0.7, time: 0.9, move: { k: "carrera", v: 360 }, body: two },
    /* tucán: dos frutas mientras vuela */ swooper: { see: 200, tell: 0.4, time: 1, move: { k: "picada", v: 110, path: "ondas" }, emit: [{ k: "tiro", at: 0.2, look: "fruta", r: 8, aim: "globo", v: 0.75, n: 2, gap: 0.4, g: 600, fx: one }] },
    /* cobra: veneno que deja charco */ shooter: { see: 240, tell: 0.42, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "veneno", r: 8, aim: "globo", v: 0.85, g: 640, fx: one, land: { k: "charco", look: "veneno", w: 62, life: 2.6, fx: one } }] },
    /* pangolín: rueda blindado, no se le puede pisar */ roller: { see: 210, tell: 0.45, time: 1.7, move: { k: "rueda", v: 250 }, armor: true },
    /* globo aerostático: saco LETAL que hace temblar el suelo */ bomber: { see: 110, tell: 0.7, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "saco", r: 12, aim: "abajo", v: 30, g: 760, fx: two, land: { k: "ondas", look: "arena", v: 190, fx: one } }] },
  },
  { // 7. Bajo el mar
    /* langosta: pinzas a los dos lados */ walker: { see: 110, tell: 0.42, time: 0.6, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "golpe", shape: "bola", size: 50, life: 0.3, fx: { d: 1, push: 300 } }] },
    /* caballito: burbujas en ondas */ flyer: { see: 220, tell: 0.4, time: 1, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "burbuja", r: 10, aim: "apunta", v: 140, n: 4, gap: 0.2, way: "ondea", fx: soft({ up: 260, slow: 0.8 }), max: 2.2 }] },
    /* pez león: abanico de espinas venenosas */ spiky: { see: 210, tell: 0.5, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "espina", r: 5, aim: "apunta", v: 250, n: 3, spread: 0.7, fx: { d: 1, slow: 1.6 }, max: 1.3 }] },
    /* almeja: dispara una perla que cae encima */ jumper: { see: 220, tell: 0.42, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "perla", r: 9, aim: "globo", v: 1.25, g: 700, fx: one, land: { k: "parte", look: "perla", n: 2, v: 110, fx: one } }] },
    /* pez espada: estocada LETAL */ charger: { see: 260, tell: 0.7, time: 0.7, move: { k: "carrera", v: 420, aim: true }, body: two },
    /* morena: la persigue serpenteando */ swooper: { see: 220, tell: 0.4, time: 1.5, move: { k: "picada", v: 190, path: "ondas" } },
    /* calamar: tinta a la cara */ shooter: { see: 230, tell: 0.4, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "tinta", r: 11, aim: "apunta", v: 210, fx: soft({ blind: 3 }), max: 1.6 }] },
    /* nautilo: gira en círculos cada vez más lejos */ roller: { see: 170, tell: 0.42, time: 1.6, move: { k: "circulo", r: 88 } },
    /* mantarraya: collar de perlas en fila */ bomber: { see: 180, tell: 0.4, time: 1.3, move: { k: "picada", v: 150, path: "u" }, emit: [{ k: "tiro", at: 0.1, look: "perla", r: 7, aim: "abajo", v: 30, n: 5, gap: 0.2, g: 330, fx: one }] },
  },
  { // 8. Viaje en el tiempo
    /* raptor: salto largo LETAL */ walker: { see: 220, tell: 0.68, time: 1, move: { k: "salto", v: 320, up: 360 }, body: two },
    /* reloj de bolsillo: onda que la deja a cámara lenta */ flyer: { see: 180, tell: 0.4, time: 0.9, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "tiempo", shape: "anillo", size: 170, life: 0.9, fx: soft({ slow: 2.4 }) }] },
    /* estegosaurio: placa que va y vuelve */ spiky: { see: 210, tell: 0.48, time: 1.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "placa", r: 10, aim: "frente", v: 290, way: "vuelve", fx: one, max: 1.5 }] },
    /* robot de cuerda: salta justo encima de ella */ jumper: { see: 210, tell: 0.45, time: 1.2, move: { k: "aplasta", up: 620 }, emit: [{ k: "zona", at: "fin", look: "golpe", shape: "bola", size: 44, life: 0.25, fx: one }] },
    /* mamut: pisotón con tres ondas de hielo */ charger: { see: 220, tell: 0.5, time: 1.3, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "hielo", r: 9, aim: "lados", v: 190, n: 2, fx: { d: 1, ice: 0.5 }, max: 1.5 }, { k: "tiro", at: 0.55, look: "hielo", r: 9, aim: "lados", v: 240, n: 2, fx: { d: 1, ice: 0.5 }, max: 1.3 }, { k: "tiro", at: 1.05, look: "hielo", r: 9, aim: "lados", v: 300, n: 2, fx: { d: 1, ice: 0.5 }, max: 1.1 }] },
    /* búho mecánico: engranajes que ruedan */ swooper: { see: 200, tell: 0.4, time: 0.9, move: { k: "picada", v: 90 }, emit: [{ k: "tiro", at: 0.1, look: "engranaje", r: 10, aim: "abajo", v: 100, n: 2, gap: 0.45, g: 720, fx: one, land: { k: "parte", look: "engranaje", n: 1, v: 210, fx: one } }] },
    /* catapulta: pedrada LETAL con sombra en el suelo */ shooter: { see: 300, tell: 0.7, time: 0.6, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "piedra", r: 14, aim: "globo", v: 1.35, g: 760, fx: two, land: { k: "explota", look: "tierra", r: 40, fx: one } }] },
    /* planta rodadora: deja zarzas */ roller: { see: 210, tell: 0.42, time: 1.5, move: { k: "rueda", v: 230, hop: 34 }, emit: [{ k: "rastro", look: "zarza", gap: 0.45, w: 26, life: 2.4, fx: one }] },
    /* dirigible: barril LETAL que revienta */ bomber: { see: 130, tell: 0.7, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "barril", r: 12, aim: "abajo", v: 30, g: 620, fx: two, land: { k: "explota", look: "explosion", r: 66, wait: 0.35, fx: two } }] },
  },
  { // 9. Cuentos
    /* galleta: dispara sus botones */ walker: { see: 230, tell: 0.38, time: 0.7, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "boton", r: 7, aim: "apunta", v: 270, n: 2, gap: 0.3, fx: one, max: 1.4 }] },
    /* libro: remolino de páginas */ flyer: { see: 200, tell: 0.4, time: 1.3, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "pagina", r: 8, aim: "todo", v: 130, n: 8, gap: 0.12, way: "ondea", fx: one, max: 1.6 }] },
    /* caramelo: púas de azúcar que brotan bajo ella */ spiky: { see: 220, tell: 0.45, time: 1.1, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "azucar", shape: "columna", size: 54, h: 62, life: 0.55, warn: 0.55, on: "ella", fx: one }] },
    /* seta: esporas que invierten los controles */ jumper: { see: 140, tell: 0.38, time: 0.9, move: { k: "salto", v: 120, up: 340 }, emit: [{ k: "zona", at: "fin", look: "esporas", shape: "bola", size: 74, life: 1.8, fx: soft({ dizzy: 2.2 }) }] },
    /* caballo de ajedrez: se mueve en L */ charger: { see: 220, tell: 0.45, time: 1.1, move: { k: "ele", v: 430 }, emit: [{ k: "zona", at: "fin", look: "golpe", shape: "bola", size: 40, life: 0.2, fx: one }] },
    /* grulla de papel: dardo LETAL rapidísimo */ swooper: { see: 260, tell: 0.7, time: 0.6, move: { k: "picada", v: 430 }, body: two },
    /* tetera: chorro de té y charco caliente */ shooter: { see: 170, tell: 0.42, time: 1, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "te", shape: "chorro", size: 120, h: 22, life: 0.8, fx: one }, { k: "zona", at: 0.7, look: "te", shape: "charco", size: 90, life: 2, fx: one }] },
    /* donut: rueda soltando chispas de colores */ roller: { see: 210, tell: 0.4, time: 1.5, move: { k: "rueda", v: 225 }, emit: [{ k: "tiro", at: 0.15, look: "chispa", r: 6, aim: "arriba", v: 300, n: 5, gap: 0.25, spread: 0.7, g: 620, fx: one }] },
    /* nube: rayo LETAL marcado en el suelo */ bomber: { see: 190, tell: 0.55, time: 1.3, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "rayo", shape: "columna", size: 40, h: 420, life: 0.3, warn: 0.75, on: "ella", fx: two }] },
  },
  { // 10. El espacio
    /* babosa: moco ácido pegajoso */ walker: { see: 200, tell: 0.38, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "acido", r: 9, aim: "globo", v: 0.7, g: 700, fx: { d: 1, stick: 0.5 }, land: { k: "charco", look: "acido", w: 84, life: 3, fx: { d: 1, stick: 0.3 } } }] },
    /* platillo: rayo tractor que la sube y le quita huesitos */ flyer: { see: 130, tell: 0.38, time: 1.5, move: { k: "picada", v: 90, path: "ondas" }, emit: [{ k: "zona", at: 0, look: "rayotractor", shape: "columna", size: 70, h: 200, life: 1.4, fx: soft({ up: 250, gems: 1 }) }] },
    /* cangrejo de cristal: dos rondas de ocho cristales */ spiky: { see: 200, tell: 0.5, time: 0.9, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "cristal", r: 6, aim: "todo", v: 210, n: 8, fx: one, max: 1.1 }, { k: "tiro", at: 0.5, look: "cristal", r: 6, aim: "todo", v: 270, n: 8, spread: 0.39, fx: one, max: 0.9 }] },
    /* gelatina: se divide en dos que rebotan */ jumper: { see: 200, tell: 0.4, time: 0.9, move: { k: "salto", v: 110, up: 390 }, emit: [{ k: "tiro", at: "fin", look: "gelatina", r: 12, aim: "lados", v: 130, n: 2, g: 620, way: "bota", fx: { d: 1, slow: 1 }, max: 2.8 }] },
    /* róver: siembra minas LETALES */ charger: { see: 230, tell: 0.65, time: 1, move: { k: "carrera", v: 210 }, emit: [{ k: "tiro", at: 0.05, look: "mina", r: 9, aim: "atras", v: 90, n: 3, gap: 0.3, g: 700, fx: one, land: { k: "explota", look: "explosion", r: 48, wait: 1.1, fx: two } }] },
    /* pájaro cometa: picada LETAL que incendia el suelo */ swooper: { see: 240, tell: 0.65, time: 1, move: { k: "picada", v: 320, path: "u" }, body: two, emit: [{ k: "rastro", look: "cometa", gap: 0.24, w: 34, life: 1.6, fx: one }] },
    /* robot antena: láser LETAL que se anuncia con una línea */ shooter: { see: 320, tell: 0.45, time: 1.3, move: { k: "quieto" }, emit: [{ k: "zona", at: 0, look: "laser", shape: "chorro", size: 340, h: 15, life: 0.45, warn: 0.6, fx: two }] },
    /* planeta: cinco asteroides que se abren en órbita */ roller: { see: 180, tell: 0.42, time: 1.5, move: { k: "quieto" }, emit: [{ k: "tiro", at: 0, look: "asteroide", r: 9, aim: "todo", v: 105, n: 5, way: "vuelve", fx: one, max: 1.8 }] },
    /* cohete: se lanza y explota, LETAL */ bomber: { see: 230, tell: 0.7, time: 0.75, move: { k: "picada", v: 330 }, body: one, emit: [{ k: "zona", at: "fin", look: "explosion", shape: "bola", size: 70, life: 0.35, fx: two }] },
  },
];

/** El peor daño que puede hacer: decide el color del aviso. */
export function worst(a: Attack): 0 | 1 | 2 {
  let d = (a.body ?? (a.move.k === "quieto" ? { d: 0 } : one)).d as number;
  for (const e of a.emit ?? []) { d = Math.max(d, e.fx.d); if (e.k === "tiro" && e.land) d = Math.max(d, e.land.fx.d); }
  return d as 0 | 1 | 2;
}
