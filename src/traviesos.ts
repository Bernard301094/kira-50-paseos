// Los 121 traviesos, cada uno con su ataque: 90 fijos (uno por capítulo y forma de
// moverse, en ATTACKS) y 31 que se mezclan con ellos (CLASSICS). Cada uno sale solo en
// los fondos donde encaja (HOMES y lives).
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
  | "rayotractor" | "cristal" | "gelatina" | "mina" | "cometa" | "laser" | "asteroide" | "explosion" | "iman" | "tierra"
  | "zarpa" | "bellota" | "lengua" | "miel" | "escarcha" | "platano" | "tenaza" | "corriente" | "sonar" | "plasta" | "palomita" | "remolino" | "picos" | "vapor" | "moco"
  | "bala" | "plasma" | "sonido" | "misil" | "puno" | "espiga";

/** Lo que pasa al tocar el suelo. */
export type Land =
  | { k: "charco"; look: Look; w: number; life: number; fx: Fx }
  | { k: "ondas"; look: Look; v: number; fx: Fx }
  | { k: "parte"; look: Look; n: number; v: number; fx: Fx }
  | { k: "explota"; look: Look; r: number; fx: Fx; wait?: number };

/** Lo que suelta. at: segundo del ataque, o "fin" cuando aterriza o termina. */
export type Emit =
  | { k: "tiro"; at: number | "fin"; look: Look; r: number; aim: "frente" | "apunta" | "arriba" | "abajo" | "lados" | "todo" | "globo" | "atras" | "cielo"; v: number; fx: Fx;
      n?: number; gap?: number; spread?: number; g?: number; way?: "bota" | "sigue" | "ondea" | "vuelve" | "flota"; land?: Land; max?: number }
  | { k: "zona"; at: number | "fin"; look: Look; shape: "chorro" | "bola" | "anillo" | "columna" | "charco"; size: number; h?: number; life: number; fx: Fx;
      on?: "ella"; warn?: number; pull?: number;
      /** Varias seguidas: cuántas, cada cuánto y a qué distancia una de otra; more alarga cada una. */
      n?: number; gap?: number; step?: number; more?: number }
  | { k: "rastro"; look: Look; gap: number; w: number; life: number; fx: Fx };

export type Move =
  | { k: "quieto" } | { k: "salto"; v: number; up: number; n?: number; more?: number; roll?: boolean } | { k: "carrera"; v: number; bounce?: number; aim?: boolean }
  | { k: "picotazos"; v: number; n: number } | { k: "picada"; v: number; path?: "zigzag" | "ondas" | "u"; n?: number }
  | { k: "rueda"; v: number; hop?: number; grow?: number } | { k: "topo"; skin?: "aleta" | "baba"; leap?: number } | { k: "aparece" } | { k: "ele"; v: number }
  | { k: "mece"; w: number } | { k: "aplasta"; up: number } | { k: "circulo"; r: number }
  | { k: "envion"; v: number } | { k: "trompo"; v: number } | { k: "panza"; v: number } | { k: "infla"; grow: number }
  | { k: "acecho"; v: number } | { k: "camuflaje"; v: number } | { k: "parpadea"; n: number };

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

/** Un travieso que se mezcla con los nueve de su capítulo. */
export interface Classic {
  name: string; type: EnemyType;
  /** En qué fondos vive (ver SEEN en themes.ts). */
  lives: string;
  /** Daño suave y daño fuerte, y desde qué nivel pasa al fuerte. */
  fx: [Fx, Fx]; from: number;
  make: (fx: Fx) => Attack;
}
/** Los letales avisan más rato. */
const warnFor = (fx: Fx, t: number) => (fx.d === 2 ? 0.7 : t);
const still: Move = { k: "quieto" };

export const CLASSICS: Classic[] = [
  /* gato: se agacha, salta y da un zarpazo al caer */
  { name: "gato", type: "walker", lives: "jardin calle salon cocina paris castillo feria kioto", fx: [soft({ push: 280, up: 140 }), one], from: 11, make: (fx) => ({ see: 150, tell: 0.5, time: 0.9, move: { k: "salto", v: 215, up: 260 }, body: fx, emit: [{ k: "zona", at: "fin", look: "zarpa", shape: "bola", size: 42, life: 0.28, fx }] }) },
  /* erizo: bote en el sitio y las púas salen a los lados */
  { name: "erizo", type: "spiky", lives: "jardin bosque encantado desierto castillo", fx: [soft({ push: 220 }), one], from: 21, make: (fx) => ({ see: 130, tell: 0.5, time: 0.9, move: { k: "aplasta", up: 380 }, body: fx, emit: [{ k: "tiro", at: "fin", look: "espiga", r: 6, aim: "lados", v: 210, n: 4, spread: 0.5, fx, max: 0.7 }] }) },
  /* abeja: gota de miel que deja un charco pegajoso */
  { name: "abeja", type: "flyer", lives: "jardin bosque kioto", fx: [soft({ stick: 0.6 }), { d: 1, stick: 0.8 }], from: 45, make: (fx) => ({ see: 150, tell: 0.45, time: 0.6, move: still, emit: [{ k: "tiro", at: 0, look: "miel", r: 9, aim: "globo", v: 0.9, g: 520, fx, land: { k: "charco", look: "miel", w: 64, life: 2.8, fx: soft({ stick: 0.6 }) } }] }) },
  /* ardilla: tres bellotas, cada una adonde está en ese momento */
  { name: "ardilla", type: "shooter", lives: "bosque jardin kioto", fx: [soft({ push: 200 }), one], from: 30, make: (fx) => ({ see: 210, tell: 0.42, time: 1.1, move: still, emit: [{ k: "tiro", at: 0, look: "bellota", r: 8, aim: "globo", v: 0.75, n: 3, gap: 0.4, g: 680, fx }] }) },
  /* cabra: retrocede para tomar impulso y topa */
  { name: "cabra", type: "charger", lives: "jardin nieve desierto kioto", fx: [soft({ push: 440, up: 240 }), { d: 1, push: 420, up: 260 }], from: 40, make: (fx) => ({ see: 190, tell: 0.42, time: 1.15, move: { k: "envion", v: 340 }, body: fx }) },
  /* paloma: manda a su bandada */
  { name: "paloma", type: "flyer", lives: "calle paris feria nieve castillo", fx: [soft({ push: 240, gems: 1 }), one], from: 40, make: (fx) => ({ see: 190, tell: 0.45, time: 1, move: still, emit: [{ k: "tiro", at: 0, look: "palomita", r: 9, aim: "apunta", v: 205, n: 3, gap: 0.28, spread: 0.5, way: "ondea", fx, max: 1.9 }] }) },
  /* gaviota: plastas en fila que ensucian la pantalla */
  { name: "gaviota", type: "bomber", lives: "playa paris", fx: [soft({ blind: 1.3 }), { d: 1, blind: 1.2 }], from: 48, make: (fx) => ({ see: 170, tell: 0.42, time: 1, move: { k: "carrera", v: 190, aim: false }, body: soft({ push: 200 }), emit: [{ k: "tiro", at: 0.1, look: "plasta", r: 8, aim: "abajo", v: 60, n: 3, gap: 0.27, g: 420, fx }] }) },
  /* armadillo: hecho una bola, cada bote es más alto */
  { name: "armadillo", type: "roller", lives: "desierto selva volcan encantado", fx: [soft({ up: 360 }), one], from: 50, make: (fx) => ({ see: 200, tell: 0.42, time: 2, move: { k: "salto", v: 150, up: 210, n: 4, more: 1.27, roll: true }, body: fx, armor: true }) },
  /* rana: lengua que la atrae hacia ella */
  { name: "rana", type: "jumper", lives: "bosque selva encantado volcan kioto", fx: [soft({ push: -340, gems: 2 }), { d: 1, push: -300 }], from: 43, make: (fx) => ({ see: 150, tell: 0.42, time: 0.6, move: still, emit: [{ k: "zona", at: 0, look: "lengua", shape: "chorro", size: 145, h: 18, life: 0.38, fx }] }) },
  /* pingüino: se tira de panza y deja hielo */
  { name: "pinguino", type: "charger", lives: "nieve", fx: [soft({ ice: 0.7 }), { d: 1, ice: 0.5 }], from: 44, make: (fx) => ({ see: 210, tell: 0.44, time: 1.2, move: { k: "panza", v: 300 }, body: fx, emit: [{ k: "rastro", look: "escarcha", gap: 0.2, w: 40, life: 2.2, fx: soft({ slow: 0.6 }) }] }) },
  /* cangrejo: va y viene de lado cerrando las pinzas */
  { name: "cangrejo", type: "walker", lives: "playa mar", fx: [soft({ stick: 0.6, push: 120 }), one], from: 48, make: (fx) => ({ see: 140, tell: 0.42, time: 1.3, move: { k: "carrera", v: 150, bounce: 2 }, body: fx, emit: [{ k: "zona", at: 0.1, look: "tenaza", shape: "chorro", size: 56, h: 24, life: 0.28, n: 3, gap: 0.42, fx }] }) },
  /* pez globo: se hincha hasta el doble */
  { name: "globo", type: "spiky", lives: "mar", fx: [soft({ push: 380, up: 200 }), one], from: 65, make: (fx) => ({ see: 110, tell: 0.5, time: 1.5, move: { k: "infla", grow: 1.1 }, body: fx }) },
  /* búho: se coloca encima en silencio y cae con las garras */
  { name: "buho", type: "swooper", lives: "bosque encantado nieve castillo", fx: [soft({ gems: 4, up: 260 }), one], from: 43, make: (fx) => ({ see: 190, tell: 0.4, time: 1.6, move: { k: "acecho", v: 560 }, body: fx }) },
  /* tortuga: gira dentro del caparazón y rebota, no se le puede pisar */
  { name: "tortuga", type: "roller", lives: "playa mar bosque kioto", fx: [soft({ dizzy: 1, push: 200 }), one], from: 50, make: (fx) => ({ see: 200, tell: 0.44, time: 1.8, move: { k: "trompo", v: 235 }, body: fx, armor: true }) },
  /* mono: un plátano, y la cáscara hace resbalar */
  { name: "mono", type: "walker", lives: "selva volcan feria", fx: [soft({ push: 180 }), one], from: 55, make: (fx) => ({ see: 210, tell: 0.42, time: 0.6, move: still, emit: [{ k: "tiro", at: 0, look: "platano", r: 9, aim: "globo", v: 0.9, g: 640, fx, land: { k: "charco", look: "platano", w: 40, life: 3.2, fx: soft({ push: 430, up: 190 }) } }] }) },
  /* perro robot: aullido metálico en abanico que la empuja */
  { name: "perrobot", type: "walker", lives: "fabrica neon espacio", fx: [soft({ push: 380 }), { d: 1, push: 400 }], from: 90, make: (fx) => ({ see: 170, tell: 0.44, time: 1, move: still, emit: [{ k: "zona", at: 0, look: "sonido", shape: "chorro", size: 138, h: 78, life: 0.8, fx }] }) },
  /* robot muelle: dispara los dos puños y vuelven a él */
  { name: "roboresorte", type: "jumper", lives: "fabrica neon espacio", fx: [soft({ push: 360 }), { d: 1, push: 300 }], from: 78, make: (fx) => ({ see: 190, tell: 0.42, time: 1.4, move: still, emit: [{ k: "tiro", at: 0, look: "puno", r: 10, aim: "frente", v: 300, n: 2, gap: 0.3, spread: 0.24, way: "vuelve", fx, max: 1.1 }] }) },
  /* pulpito: lluvia de tinta que deja charcos */
  { name: "pulpito", type: "shooter", lives: "mar", fx: [soft({ slow: 1.2 }), { d: 1, slow: 1 }], from: 66, make: (fx) => ({ see: 170, tell: 0.42, time: 0.7, move: still, emit: [{ k: "tiro", at: 0, look: "tinta", r: 8, aim: "arriba", v: 360, n: 4, spread: 1.2, g: 640, fx, land: { k: "charco", look: "tinta", w: 46, life: 2, fx: soft({ slow: 0.7 }) } }] }) },
  /* murciélago azul: ondas de sonar que marean */
  { name: "murcielago", type: "swooper", lives: "encantado castillo", fx: [soft({ dizzy: 1.3 }), { d: 1, dizzy: 1 }], from: 75, make: (fx) => ({ see: 210, tell: 0.4, time: 0.9, move: still, emit: [{ k: "tiro", at: 0, look: "sonar", r: 13, aim: "apunta", v: 185, n: 3, gap: 0.2, fx, max: 1.5 }] }) },
  /* tiburón: solo se ve la aleta hasta que salta. LETAL en el mar */
  { name: "tiburon", type: "charger", lives: "mar", fx: [one, two], from: 65, make: (fx) => ({ see: 230, tell: warnFor(fx, 0.45), time: 1.4, move: { k: "topo", skin: "aleta", leap: 190 }, body: fx }) },
  /* pterodáctilo: aletazo que suelta dos remolinos por el suelo */
  { name: "ptero", type: "swooper", lives: "volcan selva", fx: [soft({ up: 520 }), { d: 1, up: 440 }], from: 70, make: (fx) => ({ see: 200, tell: 0.42, time: 0.7, move: still, emit: [{ k: "tiro", at: 0, look: "remolino", r: 11, aim: "abajo", v: 200, g: 500, fx, land: { k: "ondas", look: "remolino", v: 165, fx } }] }) },
  /* anquilosaurio: mazazo que hace caer piedras del cielo */
  { name: "anquilo", type: "spiky", lives: "volcan selva", fx: [soft({ push: 260, slow: 1 }), one], from: 70, make: (fx) => ({ see: 200, tell: 0.5, time: 1.1, move: still, emit: [{ k: "tiro", at: 0, look: "piedra", r: 10, aim: "cielo", v: 50, n: 3, gap: 0.32, g: 560, spread: 90, fx }] }) },
  /* camaleón: se vuelve invisible, se acerca y da un coletazo */
  { name: "camaleon", type: "shooter", lives: "selva encantado volcan", fx: [soft({ gems: 5, push: 240 }), one], from: 70, make: (fx) => ({ see: 190, tell: 0.42, time: 1.35, move: { k: "camuflaje", v: 150 }, body: fx, emit: [{ k: "zona", at: 0.95, look: "zarpa", shape: "bola", size: 54, life: 0.3, fx }] }) },
  /* medusa: dos descargas en anillo */
  { name: "medusa", type: "flyer", lives: "mar", fx: [soft({ slow: 1.2 }), { d: 1, slow: 0.8 }], from: 65, make: (fx) => ({ see: 170, tell: 0.42, time: 1.3, move: still, emit: [{ k: "zona", at: 0, look: "corriente", shape: "anillo", size: 140, life: 0.7, n: 2, gap: 0.5, fx }] }) },
  /* triceratops: clava los cuernos y el suelo se abre hacia ella */
  { name: "tricera", type: "charger", lives: "volcan selva", fx: [{ d: 1, up: 300 }, { d: 1, up: 300 }], from: 70, make: (fx) => ({ see: 240, tell: 0.5, time: 1.2, move: still, emit: [{ k: "zona", at: 0, look: "picos", shape: "columna", size: 40, h: 54, life: 0.4, warn: 0.25, n: 5, gap: 0.15, step: 46, fx }] }) },
  /* cañón: bala que rebota. LETAL en el espacio */
  { name: "canon", type: "shooter", lives: "castillo fabrica desierto feria", fx: [one, two], from: 75, make: (fx) => ({ see: 290, tell: warnFor(fx, 0.5), time: 0.7, move: still, emit: [{ k: "tiro", at: 0, look: "bala", r: 12, aim: "frente", v: 260, g: 760, way: "bota", fx, max: 1.9 }] }) },
  /* dron: tres disparos, cada uno marcado en el suelo */
  { name: "dron", type: "bomber", lives: "neon fabrica espacio", fx: [one, { d: 1, slow: 1 }], from: 90, make: (fx) => ({ see: 190, tell: 0.42, time: 1.6, move: still, emit: [{ k: "zona", at: 0, look: "plasma", shape: "columna", size: 30, h: 230, life: 0.22, warn: 0.5, on: "ella", n: 3, gap: 0.42, fx }] }) },
  /* robot de pinchos: dos misiles que la siguen */
  { name: "robopincho", type: "spiky", lives: "fabrica neon espacio", fx: [one, { d: 1, push: 260 }], from: 90, make: (fx) => ({ see: 220, tell: 0.5, time: 0.8, move: still, emit: [{ k: "tiro", at: 0, look: "misil", r: 8, aim: "arriba", v: 175, n: 2, spread: 1.6, way: "sigue", fx, max: 2.3 }] }) },
  /* escarabajo morado: tres nubes de vapor, cada una más larga */
  { name: "escarabajo", type: "charger", lives: "bosque selva encantado", fx: [soft({ dizzy: 1 }), one], from: 50, make: (fx) => ({ see: 180, tell: 0.42, time: 1.5, move: still, emit: [{ k: "zona", at: 0, look: "vapor", shape: "chorro", size: 62, h: 40, life: 0.32, n: 3, gap: 0.46, more: 42, fx }] }) },
  /* baba: se derrite, se desliza bajo ella y sube de golpe */
  { name: "baba", type: "walker", lives: "espacio encantado dulces", fx: [soft({ stick: 1, slow: 1 }), { d: 1, stick: 0.6 }], from: 90, make: (fx) => ({ see: 180, tell: 0.4, time: 1.3, move: { k: "topo", skin: "baba" }, body: fx, emit: [{ k: "rastro", look: "moco", gap: 0.16, w: 34, life: 1.8, fx: soft({ slow: 0.6 }) }] }) },
  /* platillo gris: se teletransporta tres veces y dispara en cada una */
  { name: "platillo", type: "flyer", lives: "espacio neon", fx: [soft({ up: 320, gems: 2 }), one], from: 90, make: (fx) => ({ see: 200, tell: 0.4, time: 1.65, move: { k: "parpadea", n: 3 }, body: soft({ push: 200 }), emit: [{ k: "tiro", at: 0.3, look: "plasma", r: 8, aim: "apunta", v: 190, n: 3, gap: 0.55, fx, max: 1.4 }] }) },
];

/** Dónde encaja cada uno de los 90. "*" es en cualquier fondo de su capítulo; los demás
 *  nombres son fondos donde además puede ir de suplente, aunque sea otro capítulo. */
export const HOMES: Record<EnemyType, string>[] = [
  { walker: "* salon cocina", flyer: "* cocina", spiky: "* salon", jumper: "* cocina", charger: "* salon neon fabrica", swooper: "* salon", shooter: "* jardin", roller: "* salon", bomber: "* cocina" },
  { walker: "* calle paris castillo fabrica desierto neon", flyer: "* jardin bosque kioto", spiky: "* calle paris neon", jumper: "* calle paris neon", charger: "* calle paris neon", swooper: "* calle paris desierto castillo jardin", shooter: "* calle paris", roller: "* calle paris neon fabrica", bomber: "* calle paris jardin bosque kioto" },
  { walker: "playa mar", flyer: "jardin bosque kioto playa volcan selva", spiky: "playa mar", jumper: "jardin bosque nieve desierto kioto", charger: "jardin bosque desierto encantado", swooper: "playa bosque", shooter: "jardin nieve desierto", roller: "nieve", bomber: "playa paris" },
  { walker: "* jardin bosque nieve encantado kioto", flyer: "* salon", spiky: "* salon", jumper: "* salon", charger: "* jardin bosque playa kioto", swooper: "* salon", shooter: "* salon playa neon", roller: "* jardin bosque playa salon", bomber: "* salon" },
  { walker: "feria encantado castillo", flyer: "feria encantado castillo salon nieve", spiky: "feria nieve salon", jumper: "feria salon jardin castillo", charger: "feria salon jardin", swooper: "encantado castillo feria", shooter: "* feria", roller: "jardin feria salon", bomber: "feria jardin salon encantado nieve espacio" },
  { walker: "desierto volcan selva", flyer: "desierto paris kioto castillo salon", spiky: "selva volcan kioto desierto", jumper: "desierto volcan selva", charger: "desierto volcan selva", swooper: "selva volcan kioto", shooter: "desierto selva volcan", roller: "desierto selva volcan kioto", bomber: "jardin desierto volcan paris kioto castillo selva" },
  { walker: "mar playa", flyer: "mar", spiky: "mar", jumper: "mar playa", charger: "mar", swooper: "mar", shooter: "mar", roller: "mar playa", bomber: "mar" },
  { walker: "volcan selva", flyer: "fabrica neon castillo desierto", spiky: "volcan selva", jumper: "fabrica neon castillo", charger: "nieve volcan", swooper: "fabrica neon castillo", shooter: "castillo desierto volcan fabrica", roller: "desierto volcan castillo", bomber: "fabrica castillo desierto nieve neon" },
  { walker: "* dulces", flyer: "* salon", spiky: "* dulces castillo", jumper: "* encantado", charger: "* castillo salon", swooper: "* kioto", shooter: "* salon cocina", roller: "* dulces", bomber: "* encantado" },
  { walker: "* espacio", flyer: "* espacio", spiky: "* espacio", jumper: "* espacio", charger: "* espacio neon", swooper: "* espacio", shooter: "* espacio neon", roller: "* espacio", bomber: "* espacio" },
];
const fits = (homes: string, place: string) => homes.split(" ").includes(place);
/** Los suplentes se llaman "03-walker": capítulo y tipo. */
const nameOf = (chapter: number, type: EnemyType) => `${String(chapter + 1).padStart(2, "0")}-${type}`;

/** Quién puede salir en un fondo: el del capítulo si encaja, los 31 que vivan ahí y, si
 *  el del capítulo no encaja, suplentes de otros capítulos. Vacío = "el del capítulo". */
export function cast(type: EnemyType, chapter: number, place: string): (string | undefined)[] {
  const own = fits(HOMES[chapter]![type], "*") || fits(HOMES[chapter]![type], place);
  const list: (string | undefined)[] = own ? [undefined] : [];
  for (const c of CLASSICS) if (c.type === type && fits(c.lives, place)) list.push(c.name);
  if (!own) HOMES.forEach((h, i) => { if (i !== chapter && fits(h[type], place)) list.push(nameOf(i, type)); });
  return list.length ? list : [undefined];
}

const BUILT = new Map(CLASSICS.map((c) => [c.name, { from: c.from, soft: c.make(c.fx[0]), strong: c.make(c.fx[1]) }]));
const LENT = new Map<string, Attack>();
/** El ataque de uno de los 31 o de un suplente, con la fuerza que toca en ese nivel. */
export function attackNamed(who: string, level: number): Attack {
  const b = BUILT.get(who);
  if (b) return level >= b.from ? b.strong : b.soft;
  const late = level > 50, key = who + late;
  let a = LENT.get(key);
  if (!a) {
    const [ch, type] = who.split("-") as [string, EnemyType], base = ATTACKS[Number(ch) - 1]![type];
    // un suplente se adapta: antes del 50 nadie es letal y después nadie se queda en molestar
    const fit = (fx: Fx): Fx => ({ ...fx, d: late ? (Math.max(1, fx.d) as 1 | 2) : (Math.min(1, fx.d) as 0 | 1) });
    a = { ...base, body: base.body && fit(base.body), emit: base.emit?.map((e) => (e.k === "tiro" ? { ...e, fx: fit(e.fx), land: e.land && { ...e.land, fx: late ? e.land.fx : fit(e.land.fx) } } : e.k === "zona" && !e.pull ? { ...e, fx: fit(e.fx) } : e)) };
    LENT.set(key, a);
  }
  return a;
}

/** El peor daño que puede hacer: decide el color del aviso. */
export function worst(a: Attack): 0 | 1 | 2 {
  let d = (a.body ?? (a.move.k === "quieto" ? { d: 0 } : one)).d as number;
  for (const e of a.emit ?? []) { d = Math.max(d, e.fx.d); if (e.k === "tiro" && e.land) d = Math.max(d, e.land.fx.d); }
  return d as 0 | 1 | 2;
}
