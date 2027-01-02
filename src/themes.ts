// Temas y capítulos de «Kira y sus 100 paseos».
// Cada nivel tiene su propio tema: paleta, fondo y piezas de ambientación.

export interface Palette {
  name: string; tagline: string;
  skyTop: string; skyBottom: string;
  far: string; mid: string;
  grass: string; body: string; bodyDark: string;
  accent: string;
}

export type BackdropKind =
  | "patio" | "interior" | "cocina" | "jardin" | "parque" | "calle" | "mercado" | "fiesta" | "playa" | "bosque"
  | "rio" | "montana" | "nieve" | "desierto" | "campo" | "granja" | "noche" | "guarderia" | "veterinario" | "circo"
  | "cueva" | "aeropuerto" | "paris" | "venecia" | "egipto" | "marruecos" | "kioto" | "neon" | "sabana" | "selva" | "templo"
  | "muelle" | "arrecife" | "algas" | "medusas" | "naufragio" | "cristal" | "submarino" | "abismo" | "palacio"
  | "taller" | "dino" | "volcan" | "hielo" | "castillo" | "oeste" | "fabrica" | "futuro" | "reloj"
  | "encantado" | "dulces" | "setas" | "biblioteca" | "gigante" | "islas" | "arcoiris" | "papel" | "espejo" | "torre"
  | "cohetes" | "luna" | "saturno" | "huesos" | "estacion" | "nebulosa" | "cometa" | "galaxia" | "trono";
/** Ilustraciones por lugar, de la preferida a la de reserva. */
export const PICTURES: Record<BackdropKind, number[]> = {
  patio: [1], jardin: [1], parque: [1], campo: [1], granja: [1], gigante: [1],
  calle: [2], mercado: [2], papel: [2], paris: [15, 2], venecia: [15, 2], marruecos: [13, 2],
  bosque: [3], rio: [3], montana: [12, 3], nieve: [12, 3], hielo: [12, 3], kioto: [16, 3],
  interior: [4], guarderia: [4], veterinario: [4], biblioteca: [4], aeropuerto: [4], cocina: [14, 4],
  taller: [20, 4], fabrica: [20, 4], reloj: [20, 4],
  fiesta: [5], circo: [5], dulces: [19, 5], arcoiris: [19, 5],
  selva: [6], templo: [6], egipto: [13, 6],
  playa: [11, 8], muelle: [11, 8], arrecife: [7], algas: [7], medusas: [7], naufragio: [7], cristal: [7], submarino: [7], abismo: [7], palacio: [7],
  sabana: [8], dino: [8], volcan: [8], desierto: [13, 8], oeste: [13, 8],
  noche: [9], cueva: [9], encantado: [9], setas: [9], espejo: [9], castillo: [18, 9], torre: [18, 9],
  neon: [17, 10], futuro: [17, 10],
  cohetes: [10], luna: [10], saturno: [10], huesos: [10], estacion: [10], nebulosa: [10], cometa: [10], galaxia: [10], trono: [10],
  islas: [1],
};
/** Qué se ve en cada ilustración, por su número: de aquí sale qué traviesos encajan. */
const SEEN = ["", "jardin", "calle", "bosque", "salon", "feria", "selva", "mar", "volcan", "encantado", "espacio", "playa", "nieve", "desierto", "cocina", "paris", "kioto", "neon", "castillo", "dulces", "fabrica"];
export const placeOf = (t: { backdrop: BackdropKind }): string => SEEN[PICTURES[t.backdrop][0]!]!;
export type GroundKind =
  | "grass" | "sand" | "sidewalk" | "floor" | "rug" | "snow" | "dirt" | "tiles" | "stone" | "wood"
  | "metal" | "candy" | "moon" | "brick" | "coral";
export type PlatformKind =
  | "plank" | "ramp" | "surf" | "awning" | "bed" | "log" | "table" | "shelf" | "cloud" | "ice" | "hay" | "gift"
  | "metal" | "leaf" | "cookie" | "stone" | "book";
export type PillarKind =
  | "pot" | "plant" | "cone" | "sandcastle" | "hydrant" | "beds" | "chair" | "barrel" | "stump" | "rock" | "snowman"
  | "cactus" | "hay" | "gift" | "cake" | "pumpkin" | "sign" | "egg"
  | "crate" | "coral" | "crystal" | "mushroom" | "gear" | "suitcase" | "candycane" | "column" | "books";
export type PipeKind =
  | "fence" | "tunnel" | "palm" | "building" | "shelf" | "tree" | "cloud" | "ice" | "tent" | "cactus" | "arch"
  | "column" | "coral" | "metal" | "candy" | "crystal" | "bamboo";
export type SpringKind = "ball" | "trampoline" | "float" | "tire" | "cushion" | "mushroom" | "hay" | "snowball" | "jelly";
export type SpikeKind = "thorn" | "stakes" | "shell" | "grate" | "toy" | "ice" | "cactus" | "urchin" | "crystal";
export type CritterKind =
  | "classic" | "garden" | "beach" | "night" | "farm" | "snow" | "sea" | "robot" | "space" | "jungle" | "dino" | "candy";
export type MotifKind =
  | "ball" | "bone" | "paw" | "flower" | "shell" | "star" | "heart" | "balloon" | "pumpkin" | "gift" | "egg"
  | "bubble" | "car" | "cross" | "snow";
export type PitKind = "mist" | "water" | "lava" | "void";

export interface Theme extends Palette {
  backdrop: BackdropKind; ground: GroundKind; platform: PlatformKind; pillar: PillarKind; pipe: PipeKind;
  spring: SpringKind; spike: SpikeKind; critters: CritterKind; motif: MotifKind;
  night: boolean;
  /** Qué hay en el fondo de los huecos. */
  pit: PitKind;
  /** Física especial: bajo el agua se nada, en el espacio se flota. */
  env: "aire" | "agua" | "luna";
  /** Suelo resbaladizo. */
  slick: boolean;
}

export interface Chapter { name: string; tagline: string; from: string; to: string; boss: BossKind }
export type BossKind =
  | "cortacesped" | "gatojefe" | "murcielago" | "galletero" | "pinata"
  | "guardian" | "pulpo" | "reloj" | "bruja" | "reygato";

export const CHAPTERS: Chapter[] = [
  { name: "En casa", tagline: "Patio, cocina, salón, baño y su caseta", from: "#4aa3df", to: "#ff7a4d", boss: "cortacesped" },
  { name: "Paseos por el barrio", tagline: "Parque, calle, mercado, feria y plaza", from: "#2f9e8f", to: "#f0a020", boss: "gatojefe" },
  { name: "Naturaleza y aventura", tagline: "Playa, bosque, río, nieve, desierto y cueva", from: "#1d8fb8", to: "#57b36a", boss: "murcielago" },
  { name: "Lugares de perritos", tagline: "Guardería, veterinario, pet shop, escuela y spa", from: "#6b4fa0", to: "#e8739a", boss: "galletero" },
  { name: "Fiestas y fantasía", tagline: "Cumpleaños, circo, Halloween, Navidad y carnaval", from: "#e0558a", to: "#f5a13c", boss: "pinata" },
  { name: "La vuelta al mundo", tagline: "París, Venecia, Egipto, Kioto y la Amazonia", from: "#c9503c", to: "#e9b13f", boss: "guardian" },
  { name: "Bajo el mar", tagline: "Arrecifes, medusas, un barco hundido y el abismo", from: "#0f5f9c", to: "#25b8b0", boss: "pulpo" },
  { name: "Viaje en el tiempo", tagline: "Dinosaurios, castillos, el oeste y el futuro", from: "#8a5a2b", to: "#3f8fa8", boss: "reloj" },
  { name: "Cuentos y sueños", tagline: "Dulces, setas, islas flotantes y una bruja", from: "#7a45b0", to: "#f078b0", boss: "bruja" },
  { name: "Más allá de las estrellas", tagline: "La luna, Saturno y el trono del Rey Gato", from: "#232a66", to: "#8a4fd0", boss: "reygato" },
];

export const BOSS_NAMES: Record<BossKind, string> = {
  cortacesped: "El Cortacésped Gruñón", gatojefe: "El Gato Jefe", murcielago: "El Murcielagón",
  galletero: "La Máquina Galletera", pinata: "La Piñata Gigante", guardian: "El Guardián de Piedra",
  pulpo: "El Pulpo Tinto", reloj: "Don Tictac", bruja: "La Bruja Escoba", reygato: "El Rey Gato Cósmico",
};

type Raw = Omit<Theme, "pit" | "env" | "slick"> & Partial<Pick<Theme, "pit" | "env" | "slick">>;

function makeTheme(o: Raw): Theme {
  const wet = ["playa", "rio", "muelle", "venecia"].includes(o.backdrop);
  return { pit: wet ? "water" : "mist", env: "aire", slick: o.ground === "snow", ...o };
}

type Parts = [BackdropKind, GroundKind, PlatformKind, PillarKind, PipeKind, SpringKind, SpikeKind, CritterKind, MotifKind];
/** Forma corta para los temas nuevos: piezas y paleta [cielo, horizonte, lejos, medio, superficie, cuerpo, sombra, acento]. */
function nt(name: string, tagline: string, p: Parts, c: string, extra: Partial<Theme> = {}): Theme {
  const k = c.split(" ").map((x) => `#${x}`);
  return makeTheme({
    name, tagline, backdrop: p[0], ground: p[1], platform: p[2], pillar: p[3], pipe: p[4], spring: p[5], spike: p[6],
    critters: p[7], motif: p[8], night: false,
    skyTop: k[0]!, skyBottom: k[1]!, far: k[2]!, mid: k[3]!, grass: k[4]!, body: k[5]!, bodyDark: k[6]!, accent: k[7]!,
    ...extra,
  });
}

const AGUA: Partial<Theme> = { env: "agua", pit: "void" };
const LUNA: Partial<Theme> = { env: "luna", pit: "void", night: true };

/** Los 100 temas, uno por nivel. */
export const LEVEL_THEMES: Theme[] = [
  makeTheme({ name: "El patio de casa", tagline: "Césped, caseta, cercas, macetas y su pelota favorita", backdrop: "patio", ground: "grass", platform: "plank", pillar: "pot", pipe: "fence", spring: "ball", spike: "thorn", critters: "classic", motif: "ball", night: false, skyTop: "#7ec8f7", skyBottom: "#fff3d6", far: "#f2d5a7", mid: "#7fb069", grass: "#43b581", body: "#9c6644", bodyDark: "#7a4a2b", accent: "#ff6b4a" }), // 1
  makeTheme({ name: "La cocina de los olores", tagline: "Ollas, armarios y un olor a pollo que la vuelve loca", backdrop: "cocina", ground: "tiles", platform: "table", pillar: "chair", pipe: "shelf", spring: "cushion", spike: "grate", critters: "classic", motif: "bone", night: false, skyTop: "#ffe8c9", skyBottom: "#fff6e9", far: "#e8b98a", mid: "#c98a5a", grass: "#f2e3c9", body: "#b98a5f", bodyDark: "#8a5f3a", accent: "#e4572e" }), // 2
  makeTheme({ name: "El salón de los cojines", tagline: "Sofá, alfombra y cojines para saltar sin parar", backdrop: "interior", ground: "rug", platform: "bed", pillar: "beds", pipe: "shelf", spring: "cushion", spike: "toy", critters: "classic", motif: "paw", night: false, skyTop: "#c9d8f2", skyBottom: "#fdeeda", far: "#a8b8dd", mid: "#8a9cc4", grass: "#7fb3d9", body: "#8a6a4f", bodyDark: "#644631", accent: "#ff8fab" }), // 3
  makeTheme({ name: "El jardín de mariposas", tagline: "Flores, mariposas y abejas entre los arbustos", backdrop: "jardin", ground: "grass", platform: "log", pillar: "plant", pipe: "tree", spring: "mushroom", spike: "thorn", critters: "garden", motif: "flower", night: false, skyTop: "#8fd8f2", skyBottom: "#eaffd8", far: "#6fbf7a", mid: "#4e9a5f", grass: "#37b26a", body: "#7a5230", bodyDark: "#573a20", accent: "#ff5d8f" }), // 4
  makeTheme({ name: "El baño de espuma", tagline: "Burbujas, patitos y mucha espuma en la bañera", backdrop: "guarderia", ground: "tiles", platform: "shelf", pillar: "plant", pipe: "shelf", spring: "cushion", spike: "toy", critters: "classic", motif: "bubble", night: false, skyTop: "#a8e0f2", skyBottom: "#e8fbff", far: "#7fc4dd", mid: "#5aa8c4", grass: "#cdeef7", body: "#7aa8b8", bodyDark: "#527a8a", accent: "#19b8d9" }), // 5
  makeTheme({ name: "La terraza al sol", tagline: "Macetas, hamaca y el mejor rincón para la siesta", backdrop: "patio", ground: "tiles", platform: "table", pillar: "pot", pipe: "fence", spring: "ball", spike: "thorn", critters: "garden", motif: "flower", night: false, skyTop: "#6fc3f7", skyBottom: "#ffe9c2", far: "#f2c49b", mid: "#7fb069", grass: "#e8d3ae", body: "#a97a52", bodyDark: "#7d5636", accent: "#f59e0b" }), // 6
  makeTheme({ name: "El dormitorio de la siesta", tagline: "Camita, mantas y estrellitas en la pared", backdrop: "interior", ground: "rug", platform: "bed", pillar: "beds", pipe: "shelf", spring: "cushion", spike: "toy", critters: "night", motif: "star", night: true, skyTop: "#34355e", skyBottom: "#6b5a8a", far: "#4a4470", mid: "#5c5484", grass: "#8a7fc4", body: "#6a4f3d", bodyDark: "#4a3527", accent: "#ffd166" }), // 7
  makeTheme({ name: "El garaje de las cajas", tagline: "Cajas, neumáticos y herramientas por todas partes", backdrop: "interior", ground: "sidewalk", platform: "shelf", pillar: "barrel", pipe: "shelf", spring: "tire", spike: "grate", critters: "classic", motif: "ball", night: false, skyTop: "#b8c4cc", skyBottom: "#e8e2d4", far: "#94a3ad", mid: "#76858f", grass: "#aeb8bf", body: "#8a7a68", bodyDark: "#5f5245", accent: "#f59e0b" }), // 8
  makeTheme({ name: "La escalera traviesa", tagline: "Sube, baja y esconde huesitos en cada escalón", backdrop: "interior", ground: "wood", platform: "plank", pillar: "chair", pipe: "shelf", spring: "cushion", spike: "toy", critters: "classic", motif: "paw", night: false, skyTop: "#d9c9f2", skyBottom: "#fdeeda", far: "#b3a1dd", mid: "#9484c4", grass: "#c98a4b", body: "#9c6644", bodyDark: "#6f4525", accent: "#7c5cbf" }), // 9
  makeTheme({ name: "La caseta del patio", tagline: "Su casita de madera al atardecer, con banderita", backdrop: "patio", ground: "grass", platform: "plank", pillar: "pot", pipe: "fence", spring: "ball", spike: "thorn", critters: "classic", motif: "bone", night: false, skyTop: "#f7a56b", skyBottom: "#ffe3c2", far: "#e8a87c", mid: "#6f9a5f", grass: "#3f9e63", body: "#8a5a3b", bodyDark: "#5f3d24", accent: "#ff6b4a" }), // 10
  makeTheme({ name: "El parque de perros", tagline: "Túneles de agility, rampas, aros y bancos", backdrop: "parque", ground: "grass", platform: "ramp", pillar: "cone", pipe: "tunnel", spring: "trampoline", spike: "stakes", critters: "classic", motif: "ball", night: false, skyTop: "#5fb8d9", skyBottom: "#e8f9d8", far: "#4e9a6f", mid: "#3d8b5f", grass: "#2f9e63", body: "#8a5a3b", bodyDark: "#64401f", accent: "#ffb627" }), // 11
  makeTheme({ name: "La calle del barrio", tagline: "Aceras, hidrantes y gatos mirando desde el muro", backdrop: "calle", ground: "sidewalk", platform: "awning", pillar: "hydrant", pipe: "building", spring: "tire", spike: "grate", critters: "classic", motif: "paw", night: false, skyTop: "#7ec8f7", skyBottom: "#ffe8c9", far: "#c97b6a", mid: "#a9714b", grass: "#cfd4d9", body: "#9a8f85", bodyDark: "#6f655c", accent: "#e4572e" }), // 12
  makeTheme({ name: "El mercado de la esquina", tagline: "Puestos de fruta, tapioca y olores irresistibles", backdrop: "mercado", ground: "sidewalk", platform: "awning", pillar: "barrel", pipe: "building", spring: "tire", spike: "grate", critters: "classic", motif: "bone", night: false, skyTop: "#8fd0f2", skyBottom: "#fff0d0", far: "#d98c6a", mid: "#a9714b", grass: "#d8cfc0", body: "#9a8570", bodyDark: "#6f5a45", accent: "#19b8a6" }), // 13
  makeTheme({ name: "La plaza de las palomas", tagline: "Fuente, bancos y palomas que salen volando", backdrop: "calle", ground: "sidewalk", platform: "plank", pillar: "plant", pipe: "building", spring: "ball", spike: "grate", critters: "classic", motif: "paw", night: false, skyTop: "#6fc3e8", skyBottom: "#e8fbff", far: "#9ab8c9", mid: "#6f9a7a", grass: "#c9d4d9", body: "#8a949c", bodyDark: "#5f6a72", accent: "#38b6d9" }), // 14
  makeTheme({ name: "El paseo en coche", tagline: "Ventana abierta, orejas al viento y mucha calle", backdrop: "calle", ground: "sidewalk", platform: "plank", pillar: "sign", pipe: "building", spring: "tire", spike: "grate", critters: "classic", motif: "car", night: false, skyTop: "#5fb8e8", skyBottom: "#ffe9c2", far: "#b98a7a", mid: "#8a6a55", grass: "#9aa5b1", body: "#6f7a85", bodyDark: "#4a545e", accent: "#2563eb" }), // 15
  makeTheme({ name: "La feria del barrio", tagline: "Globos, puestos de colores y música en la calle", backdrop: "fiesta", ground: "dirt", platform: "plank", pillar: "barrel", pipe: "tent", spring: "trampoline", spike: "stakes", critters: "classic", motif: "balloon", night: false, skyTop: "#7ec8f7", skyBottom: "#ffe3ec", far: "#e8a0b8", mid: "#7fb069", grass: "#d9b878", body: "#9c7248", bodyDark: "#6f4f2e", accent: "#ff5d8f" }), // 16
  makeTheme({ name: "El callejón de los gatos", tagline: "Farolas, cajas y gatos dueños de la noche", backdrop: "calle", ground: "sidewalk", platform: "awning", pillar: "barrel", pipe: "building", spring: "tire", spike: "grate", critters: "night", motif: "paw", night: true, skyTop: "#2b3350", skyBottom: "#7a5a6b", far: "#4a3f55", mid: "#5c4a55", grass: "#8a929c", body: "#6a625c", bodyDark: "#453f3a", accent: "#ffd166" }), // 17
  makeTheme({ name: "La panadería de la esquina", tagline: "Olor a pan recién hecho y migas en la acera", backdrop: "mercado", ground: "sidewalk", platform: "awning", pillar: "sign", pipe: "building", spring: "ball", spike: "grate", critters: "classic", motif: "bone", night: false, skyTop: "#f7c98b", skyBottom: "#fff3d6", far: "#d99a6a", mid: "#a9714b", grass: "#e0d4bd", body: "#a98a68", bodyDark: "#75604a", accent: "#c96f2e" }), // 18
  makeTheme({ name: "La parada del autobús", tagline: "Banco, cartel y paciencia mirando la calle", backdrop: "calle", ground: "sidewalk", platform: "plank", pillar: "sign", pipe: "building", spring: "tire", spike: "grate", critters: "classic", motif: "star", night: false, skyTop: "#8fd0e8", skyBottom: "#eafff2", far: "#a8b8a0", mid: "#7a9a72", grass: "#c4ccd2", body: "#8f979e", bodyDark: "#626b72", accent: "#19b8a6" }), // 19
  makeTheme({ name: "La vuelta a casa al atardecer", tagline: "Cielo naranja y el hidrante de siempre", backdrop: "calle", ground: "sidewalk", platform: "awning", pillar: "hydrant", pipe: "building", spring: "ball", spike: "grate", critters: "classic", motif: "heart", night: false, skyTop: "#f78c5c", skyBottom: "#ffd9a8", far: "#c96a5a", mid: "#8a5a4a", grass: "#cfc4b8", body: "#8f7d70", bodyDark: "#5f5045", accent: "#ff6b4a" }), // 20
  makeTheme({ name: "La playa de Ceará", tagline: "Arena tibia, sombrillas, cangrejos y charcos", backdrop: "playa", ground: "sand", platform: "surf", pillar: "sandcastle", pipe: "palm", spring: "float", spike: "shell", critters: "beach", motif: "shell", night: false, skyTop: "#38b6d9", skyBottom: "#fff0d0", far: "#1d9db8", mid: "#7fd4c1", grass: "#f4d58d", body: "#e0b36a", bodyDark: "#c08f3e", accent: "#ff6b4a" }), // 21
  makeTheme({ name: "El bosque de los olores", tagline: "Troncos, hojas y mil rastros para olfatear", backdrop: "bosque", ground: "dirt", platform: "log", pillar: "stump", pipe: "tree", spring: "mushroom", spike: "thorn", critters: "garden", motif: "flower", night: false, skyTop: "#2d6a4f", skyBottom: "#b7e4c7", far: "#1d4d38", mid: "#2f7a52", grass: "#3f9e63", body: "#5c4033", bodyDark: "#3e2a20", accent: "#ffb627" }), // 22
  makeTheme({ name: "El río de los chapuzones", tagline: "Agua fresca, troncos y ranas saltarinas", backdrop: "rio", ground: "grass", platform: "log", pillar: "rock", pipe: "tree", spring: "float", spike: "thorn", critters: "beach", motif: "bubble", night: false, skyTop: "#6fcbe8", skyBottom: "#e0fbff", far: "#3a9db8", mid: "#5aa86a", grass: "#43b581", body: "#7a5a3b", bodyDark: "#543d26", accent: "#19b8d9" }), // 23
  makeTheme({ name: "La montaña de las nubes", tagline: "Picos, nubes bajas y aire de aventura", backdrop: "montana", ground: "stone", platform: "plank", pillar: "rock", pipe: "cloud", spring: "trampoline", spike: "ice", critters: "garden", motif: "star", night: false, skyTop: "#7aa8d9", skyBottom: "#e8f2ff", far: "#8aa8c4", mid: "#6a8a72", grass: "#b8c9d4", body: "#7d8a94", bodyDark: "#525e66", accent: "#ff8c42" }), // 24
  makeTheme({ name: "La nieve y el trineo", tagline: "Muñeco de nieve, huellas blancas y frío en la nariz", backdrop: "nieve", ground: "snow", platform: "ice", pillar: "snowman", pipe: "ice", spring: "snowball", spike: "ice", critters: "snow", motif: "snow", night: false, skyTop: "#a8cdea", skyBottom: "#ffffff", far: "#7d9bbd", mid: "#a8c5dd", grass: "#f4faff", body: "#b8cfe0", bodyDark: "#84a3ba", accent: "#e4572e" }), // 25
  makeTheme({ name: "El desierto de los cactus", tagline: "Arena caliente y cactus con flores", backdrop: "desierto", ground: "sand", platform: "plank", pillar: "cactus", pipe: "cactus", spring: "ball", spike: "cactus", critters: "classic", motif: "flower", night: false, skyTop: "#f7b267", skyBottom: "#fdebd3", far: "#e0a370", mid: "#c97b4a", grass: "#eec27a", body: "#c98a4b", bodyDark: "#96622e", accent: "#2f9e63" }), // 26
  makeTheme({ name: "El campo con ovejas", tagline: "Prado verde, pacas de heno y ovejas curiosas", backdrop: "campo", ground: "grass", platform: "hay", pillar: "hay", pipe: "fence", spring: "hay", spike: "stakes", critters: "farm", motif: "flower", night: false, skyTop: "#8fd8f2", skyBottom: "#f2ffd8", far: "#7ab86a", mid: "#5a9a52", grass: "#4cb56a", body: "#8a6a42", bodyDark: "#5f4729", accent: "#ffd166" }), // 27
  makeTheme({ name: "La granja de los amigos", tagline: "Granero rojo, barriles y conejos saltarines", backdrop: "granja", ground: "dirt", platform: "hay", pillar: "barrel", pipe: "fence", spring: "hay", spike: "stakes", critters: "farm", motif: "egg", night: false, skyTop: "#7ec8f7", skyBottom: "#fff3d6", far: "#c96a5a", mid: "#7ab86a", grass: "#c9a86a", body: "#8a6238", bodyDark: "#5c4023", accent: "#d93b3b" }), // 28
  makeTheme({ name: "El lago de los patos", tagline: "Juncos, patos y un flotador a la deriva", backdrop: "rio", ground: "grass", platform: "log", pillar: "plant", pipe: "tree", spring: "float", spike: "thorn", critters: "beach", motif: "bubble", night: false, skyTop: "#8fd8e8", skyBottom: "#eafff2", far: "#5aa8b8", mid: "#6ab87a", grass: "#4cb581", body: "#7a5a3b", bodyDark: "#543d26", accent: "#f59e0b" }), // 29
  makeTheme({ name: "La cueva de las luciérnagas", tagline: "Oscuridad, rocas y lucecitas que parpadean", backdrop: "cueva", ground: "stone", platform: "plank", pillar: "rock", pipe: "tree", spring: "mushroom", spike: "thorn", critters: "night", motif: "star", night: true, skyTop: "#1d2440", skyBottom: "#3a4a6b", far: "#2b3350", mid: "#3d4a3a", grass: "#6a7a72", body: "#4a4f5c", bodyDark: "#2e333d", accent: "#c6e265" }), // 30
  makeTheme({ name: "La guardería de noche", tagline: "Camitas, juguetes, estanterías y espuma", backdrop: "guarderia", ground: "rug", platform: "bed", pillar: "beds", pipe: "shelf", spring: "cushion", spike: "toy", critters: "night", motif: "star", night: true, skyTop: "#2b2a4a", skyBottom: "#6b4a7a", far: "#453a63", mid: "#5c4a72", grass: "#7fd4c1", body: "#8a5a44", bodyDark: "#5c3a2b", accent: "#ff8fab" }), // 31
  makeTheme({ name: "El veterinario amable", tagline: "Camilla, cruz verde y premios por portarse bien", backdrop: "veterinario", ground: "tiles", platform: "table", pillar: "chair", pipe: "shelf", spring: "cushion", spike: "toy", critters: "classic", motif: "cross", night: false, skyTop: "#cdeef7", skyBottom: "#ffffff", far: "#a8d4e0", mid: "#7fb8c4", grass: "#e8f4f7", body: "#9ab8c0", bodyDark: "#6a8a92", accent: "#19b87a" }), // 32
  makeTheme({ name: "El pet shop de juguetes", tagline: "Pelotas, huesitos y estanterías hasta el techo", backdrop: "interior", ground: "wood", platform: "shelf", pillar: "gift", pipe: "shelf", spring: "ball", spike: "toy", critters: "classic", motif: "bone", night: false, skyTop: "#ffe3ec", skyBottom: "#fff6e9", far: "#e8a8c0", mid: "#c47a9a", grass: "#e8c9a8", body: "#a97a52", bodyDark: "#755334", accent: "#ff5d8f" }), // 33
  makeTheme({ name: "La peluquería canina", tagline: "Espuma rosa, secador y lazo nuevo", backdrop: "interior", ground: "tiles", platform: "table", pillar: "plant", pipe: "shelf", spring: "cushion", spike: "toy", critters: "classic", motif: "bubble", night: false, skyTop: "#ffd6e8", skyBottom: "#fff0f7", far: "#e8a8c8", mid: "#c47aa8", grass: "#f7dce9", body: "#b88aa0", bodyDark: "#856076", accent: "#e56b9c" }), // 34
  makeTheme({ name: "La escuela de adiestramiento", tagline: "Conos, aros y estrellas por hacerlo bien", backdrop: "parque", ground: "grass", platform: "ramp", pillar: "cone", pipe: "tunnel", spring: "trampoline", spike: "stakes", critters: "classic", motif: "star", night: false, skyTop: "#6fcbe8", skyBottom: "#eaffd8", far: "#5aa86a", mid: "#3d8b5f", grass: "#37b26a", body: "#8a5a3b", bodyDark: "#5c3d24", accent: "#2563eb" }), // 35
  makeTheme({ name: "El refugio de perritos", tagline: "Casetas en fila y muchos amigos nuevos", backdrop: "patio", ground: "grass", platform: "plank", pillar: "beds", pipe: "fence", spring: "ball", spike: "thorn", critters: "classic", motif: "heart", night: false, skyTop: "#8fd0f2", skyBottom: "#fff3d6", far: "#e8c49b", mid: "#7fb069", grass: "#43b581", body: "#9c6644", bodyDark: "#6f4525", accent: "#19b87a" }), // 36
  makeTheme({ name: "El hotel para perros", tagline: "Camita de lujo, alfombra roja y servicio de huesitos", backdrop: "interior", ground: "rug", platform: "bed", pillar: "beds", pipe: "shelf", spring: "cushion", spike: "toy", critters: "classic", motif: "star", night: false, skyTop: "#e8d8f7", skyBottom: "#fff6e9", far: "#b8a1dd", mid: "#9484c4", grass: "#c9b3e8", body: "#8a6a4f", bodyDark: "#5f4630", accent: "#d9a05b" }), // 37
  makeTheme({ name: "La piscina de perritos", tagline: "Flotadores, salpicaduras y chapuzones", backdrop: "rio", ground: "tiles", platform: "surf", pillar: "plant", pipe: "arch", spring: "float", spike: "shell", critters: "beach", motif: "bubble", night: false, skyTop: "#5cc8e8", skyBottom: "#e0fbff", far: "#2a9db8", mid: "#5ac4c4", grass: "#a8e6f2", body: "#6ab8c4", bodyDark: "#457d87", accent: "#ff8c42" }), // 38
  makeTheme({ name: "El spa de burbujas", tagline: "Toallas, velas y burbujas por todas partes", backdrop: "guarderia", ground: "tiles", platform: "bed", pillar: "plant", pipe: "shelf", spring: "cushion", spike: "toy", critters: "classic", motif: "bubble", night: false, skyTop: "#d8c9f2", skyBottom: "#f2eaff", far: "#a894c9", mid: "#8474b0", grass: "#cde8e2", body: "#8a7a94", bodyDark: "#5c5066", accent: "#7fd4c1" }), // 39
  makeTheme({ name: "La tienda de huesitos", tagline: "Vitrinas llenas de huesitos de todos los sabores", backdrop: "mercado", ground: "wood", platform: "shelf", pillar: "gift", pipe: "shelf", spring: "ball", spike: "toy", critters: "classic", motif: "bone", night: false, skyTop: "#ffe8c9", skyBottom: "#fff8ec", far: "#d9a86a", mid: "#a97a4b", grass: "#e8d3ae", body: "#9c7248", bodyDark: "#6a4c2c", accent: "#c96f2e" }), // 40
  makeTheme({ name: "La fiesta de cumpleaños perruna", tagline: "Pastel, globos y gorritos para todos", backdrop: "fiesta", ground: "grass", platform: "table", pillar: "cake", pipe: "tent", spring: "trampoline", spike: "toy", critters: "classic", motif: "balloon", night: false, skyTop: "#8fd8f7", skyBottom: "#ffe3ec", far: "#e8a8c8", mid: "#7fb069", grass: "#4cb581", body: "#8a6a42", bodyDark: "#5c4527", accent: "#ff5d8f" }), // 41
  makeTheme({ name: "El circo de Kira", tagline: "Carpa de rayas, aros y aplausos", backdrop: "circo", ground: "dirt", platform: "plank", pillar: "barrel", pipe: "tent", spring: "trampoline", spike: "stakes", critters: "classic", motif: "star", night: false, skyTop: "#f7c98b", skyBottom: "#ffe9d8", far: "#d94f4f", mid: "#a97a5a", grass: "#d9b878", body: "#9c7248", bodyDark: "#6a4c2c", accent: "#d93b3b" }), // 42
  makeTheme({ name: "Halloween canino", tagline: "Calabazas, luna llena y murciélagos", backdrop: "noche", ground: "dirt", platform: "plank", pillar: "pumpkin", pipe: "tree", spring: "mushroom", spike: "thorn", critters: "night", motif: "pumpkin", night: true, skyTop: "#241f3d", skyBottom: "#6b3a4d", far: "#3a2c50", mid: "#4a3a3a", grass: "#7a6a52", body: "#4a3a30", bodyDark: "#2e241d", accent: "#ff8c42" }), // 43
  makeTheme({ name: "Navidad canina", tagline: "Árbol con luces, regalos y nieve suave", backdrop: "nieve", ground: "snow", platform: "gift", pillar: "gift", pipe: "tree", spring: "snowball", spike: "ice", critters: "snow", motif: "gift", night: false, skyTop: "#35507a", skyBottom: "#cfe8ff", far: "#2d5c4d", mid: "#7aa88a", grass: "#f4faff", body: "#b8cfe0", bodyDark: "#84a3ba", accent: "#d93b3b" }), // 44
  makeTheme({ name: "La Pascua de los huevos", tagline: "Huevos de colores escondidos entre flores", backdrop: "jardin", ground: "grass", platform: "log", pillar: "egg", pipe: "tree", spring: "mushroom", spike: "thorn", critters: "farm", motif: "egg", night: false, skyTop: "#a8e0f7", skyBottom: "#fff8d8", far: "#8ac98a", mid: "#5aa86a", grass: "#4cb56a", body: "#7a5230", bodyDark: "#54381f", accent: "#ff8fab" }), // 45
  makeTheme({ name: "El carnaval de Fortaleza", tagline: "Confeti, música y disfraces de colores", backdrop: "fiesta", ground: "sidewalk", platform: "awning", pillar: "sign", pipe: "tent", spring: "trampoline", spike: "toy", critters: "classic", motif: "balloon", night: false, skyTop: "#6fcbe8", skyBottom: "#ffe3f2", far: "#e8a0d0", mid: "#7ab8a0", grass: "#d4ccd4", body: "#8f7d8a", bodyDark: "#5f525c", accent: "#7c5cbf" }), // 46
  makeTheme({ name: "El castillo de las almohadas", tagline: "Fortaleza de cojines para dormir como reina", backdrop: "interior", ground: "rug", platform: "bed", pillar: "beds", pipe: "shelf", spring: "cushion", spike: "toy", critters: "night", motif: "star", night: true, skyTop: "#3a3560", skyBottom: "#7a5a8a", far: "#544a7a", mid: "#6a5a8a", grass: "#9a8ac9", body: "#6a4f3d", bodyDark: "#463326", accent: "#ffd166" }), // 47
  makeTheme({ name: "El barco pirata de Kira", tagline: "Cubierta de madera, barriles y brisa marina", backdrop: "playa", ground: "wood", platform: "plank", pillar: "barrel", pipe: "palm", spring: "float", spike: "shell", critters: "beach", motif: "shell", night: false, skyTop: "#38a8d9", skyBottom: "#ffe9c2", far: "#1d7a9e", mid: "#5aa8a0", grass: "#c98a4b", body: "#8a5a33", bodyDark: "#5c3a1f", accent: "#d93b3b" }), // 48
  makeTheme({ name: "La perrita astronauta", tagline: "Estrellas, nubes y huesitos en órbita", backdrop: "nebulosa", ground: "stone", platform: "cloud", pillar: "rock", pipe: "cloud", spring: "trampoline", spike: "ice", critters: "night", motif: "star", night: true, env: "luna", pit: "void", skyTop: "#141430", skyBottom: "#3a3a6b", far: "#2b2b52", mid: "#45456e", grass: "#8a8ab0", body: "#55556e", bodyDark: "#36364a", accent: "#7ec8f7" }), // 49
  makeTheme({ name: "La gran fiesta en su casita", tagline: "Todos sus amigos y la camita soñada", backdrop: "fiesta", ground: "grass", platform: "table", pillar: "cake", pipe: "fence", spring: "ball", spike: "thorn", critters: "classic", motif: "heart", night: false, skyTop: "#f7a56b", skyBottom: "#ffe3ec", far: "#e8a87c", mid: "#6f9a5f", grass: "#3f9e63", body: "#8a5a3b", bodyDark: "#5c3a24", accent: "#ff5d73" }), // 50
  // ---- Capítulo 6 · La vuelta al mundo ----
  nt("El aeropuerto de las maletas", "Cintas, carritos y una maleta que huele a galleta", ["aeropuerto","tiles","metal","suitcase","metal","tire","grate","classic","star"], "8fc4e8 f4f1e6 a9bccb 7f97a8 dfe6ea 94a3ae 5f6f7b f2a33a"), // 51
  nt("Las calles de París", "Cafés, farolas y olor a cruasán", ["paris","sidewalk","awning","pot","building","cushion","grate","classic","heart"], "9db8e0 ffe6d6 b8a7b5 8d8296 d8d2c8 9a8f8a 655b5c d8485a"), // 52
  nt("Los canales de Venecia", "Góndolas, puentes y agua por todas partes", ["venecia","brick","plank","barrel","arch","float","stakes","beach","star"], "6fb9dc ffe3c0 d99a74 b8705a e6cfae b5765c 7a4a3c 2a9d8f"), // 53
  nt("Las pirámides de Egipto", "Arena dorada, faraones y una esfinge con hocico", ["egipto","sand","stone","column","column","ball","stakes","dino","star"], "f0a95a ffeac4 d9a05f b97d45 f0cf8a cf9a58 966634 2a8fa8"), // 54
  nt("El mercado de Marrakech", "Alfombras voladoras, lámparas y especias", ["marruecos","brick","bed","pot","arch","cushion","grate","night","flower"], "e8784a ffd9a0 b8553f 8f3f3a e8b878 b0603f 743628 20a39e"), // 55
  nt("Los cerezos de Kioto", "Pétalos rosas, farolillos y puentes rojos", ["kioto","grass","plank","stump","bamboo","mushroom","thorn","garden","flower"], "a8d0ee ffe4ec c8a2c0 9a7fa8 7dbb6a 8a5f4a 5a3c32 e0506a"), // 56
  nt("Las luces de Tokio", "Neones, lluvia fina y trenes que pasan volando", ["neon","metal","metal","sign","building","trampoline","grate","robot","star"], "1a1440 6a2f7a 2f2458 47306e 5a5f8a 3c3a5c 232240 ff4f9a", { night: true }), // 57
  nt("La sabana africana", "Acacias, jirafas a lo lejos y un sol enorme", ["sabana","dirt","log","rock","tree","ball","thorn","jungle","paw"], "f59a4a ffe2a0 c9823f 97602f dcae55 a86e3a 6d4322 d9502f"), // 58
  nt("La selva amazónica", "Lianas, tucanes y mil verdes distintos", ["selva","grass","leaf","stump","tree","mushroom","thorn","jungle","flower"], "3f9f7a d8f2b0 2f7a55 1f5c40 52b257 6b4a30 3f2a1c f28a2e"), // 59
  nt("El templo perdido", "Piedra antigua, musgo y un guardián que despierta", ["templo","stone","stone","column","column","mushroom","stakes","jungle","bone"], "4f8f74 dfeeb8 557a5e 3d5c49 8fae6a 7c8068 4c5243 f0b43c"), // 60
  // ---- Capítulo 7 · Bajo el mar ----
  nt("El muelle de los pescadores", "Redes, gaviotas y el salto antes del gran chapuzón", ["muelle","wood","plank","barrel","metal","float","shell","beach","shell"], "5fb4de ffeed2 5f9db5 4a7f94 c79a63 8f6238 5a3b20 e85d3f"), // 61
  nt("El arrecife de colores", "¡Kira sabe nadar! Peces y corales de todos los colores", ["arrecife","coral","leaf","coral","coral","jelly","urchin","sea","shell"], "2aa5d8 a8f0e8 2f86b8 2a6f9c f0c9a0 d98a78 9c5560 ff7f5c", AGUA), // 62
  nt("El bosque de algas", "Algas altísimas que bailan con la corriente", ["algas","sand","leaf","rock","coral","jelly","urchin","sea","bubble"], "1f8a8a b0f0c0 1f6f68 175650 d8cf8a a08c58 665838 f2c14a", AGUA), // 63
  nt("La ciudad de las medusas", "Lámparas vivas que flotan en silencio", ["medusas","coral","cloud","crystal","coral","jelly","urchin","sea","bubble"], "2a2f8a 9a6fd0 2f3a90 3d3f9c b99ae0 6f5fb0 413a7a ff8fd0", { ...AGUA, night: true }), // 64
  nt("El barco hundido", "Cofres, mástiles rotos y secretos en la bodega", ["naufragio","wood","plank","barrel","metal","jelly","shell","sea","bone"], "1c6f8f 8fd8c8 1f5870 184457 a88a5c 6f5236 433120 f0b93c", AGUA), // 65
  nt("La cueva de cristal azul", "Cristales que cantan cuando pasas cerca", ["cristal","stone","ice","crystal","crystal","jelly","crystal","sea","star"], "123a6b 5fb8e8 1b4c82 1a3c6a 8fd0e8 4f7aa0 2c4a6c 7af0ff", { ...AGUA, night: true }), // 66
  nt("El jardín de los corales", "Flores que no son flores y caballitos de mar", ["arrecife","coral","leaf","coral","coral","jelly","urchin","sea","flower"], "3a7fd0 ffd0d8 8a5fb0 6a4a98 ffb0a0 d0708a 8a4565 ffe066", AGUA), // 67
  nt("El submarino de hojalata", "Tuberías, periscopios y un pitido misterioso", ["submarino","metal","metal","gear","metal","jelly","grate","robot","bubble"], "1a5a78 9fd8d8 2b6478 244f62 d8a850 9a7038 5f4322 e8542f", AGUA), // 68
  nt("El abismo de las luces", "Donde solo brillan los peces linterna", ["abismo","stone","stone","rock","crystal","jelly","urchin","sea","star"], "040a24 123a5c 0b1e40 0f2a48 3f6a80 24405a 122438 5affd0", { ...AGUA, night: true }), // 69
  nt("El palacio del pulpo", "Columnas de nácar y ocho brazos muy traviesos", ["palacio","coral","stone","column","column","jelly","urchin","sea","shell"], "2a1f6a c070b0 4a3a90 3d2f78 e8c8d8 a87aa8 6a4878 ffb84a", { ...AGUA, night: true }), // 70
  // ---- Capítulo 8 · Viaje en el tiempo ----
  nt("El taller del inventor", "Planos, engranajes y una máquina que no debías tocar", ["taller","wood","shelf","crate","metal","tire","grate","robot","star"], "d8b98a fbeed2 b08a5c 8a6840 c49660 8a5f38 563a22 2f9ea0"), // 71
  nt("El valle de los dinosaurios", "Cuellos larguísimos y huellas del tamaño de un coche", ["dino","grass","leaf","egg","tree","mushroom","thorn","dino","egg"], "f0a070 fff0c0 7fa06a 557f4f 7fb84a 8a5a38 563520 e0603a"), // 72
  nt("El volcán dormido", "Roca caliente y ríos de lava. Mejor no despertarlo", ["volcan","stone","stone","rock","column","mushroom","crystal","dino","star"], "4a1a2a f07a3a 6a2a30 4a1f28 8a5a50 54383a 2c1c22 ffb030", { pit: "lava", night: true }), // 73
  nt("La era del hielo", "Mamuts, glaciares y patas que resbalan", ["hielo","snow","ice","snowman","ice","snowball","ice","snow","snow"], "7fb8e0 f0faff 8fb0d0 a8c8e0 f6fbff a8c8e0 6f93b8 e07a3a"), // 74
  nt("El castillo medieval", "Estandartes, torres y un dragón de trapo", ["castillo","brick","plank","barrel","column","cushion","stakes","night","heart"], "7aa0c8 ffe8c8 9098a8 6f7888 b0aca0 85807a 54504e c83c3c"), // 75
  nt("El salvaje oeste", "Cantinas, cactus y una estrella de sheriff", ["oeste","dirt","plank","barrel","cactus","tire","cactus","classic","star"], "5fb0d8 ffe0b0 d08050 b06038 e0b070 a8683c 6c3f24 c8402c"), // 76
  nt("La fábrica de engranajes", "Ruedas dentadas del tamaño de una casa", ["fabrica","metal","metal","gear","metal","trampoline","grate","robot","ball"], "6a5a58 e8b880 6f5f60 544a50 a8a098 6f6a6c 44424a f09a30"), // 77
  nt("La estación de vapor", "Trenes, silbatos y nubes blancas", ["fabrica","brick","metal","suitcase","metal","tire","stakes","classic","cross"], "8a98a8 ffe6c0 8f7f78 6a5c5a c0a080 8f5f4a 5a3a30 b8362e"), // 78
  nt("La ciudad del futuro", "Coches voladores y farolas que saludan", ["futuro","metal","metal","crystal","building","trampoline","crystal","robot","star"], "3a6fd0 d8f4ff 6a8fd0 4f6fb0 c8e0f0 7f9ac0 4c6490 20d0c0"), // 79
  nt("El reloj del tiempo", "Dentro del reloj, cada segundo cuenta", ["reloj","metal","metal","gear","column","trampoline","stakes","robot","star"], "2f2440 b07a50 4a3550 3a2a40 c89a50 7a5840 48322c ffd060", { night: true }), // 80
  // ---- Capítulo 9 · Cuentos y sueños ----
  nt("El bosque encantado", "Árboles con cara y senderos que cambian de idea", ["encantado","grass","log","mushroom","tree","mushroom","thorn","garden","star"], "3a3f8a c8a0e8 3f4a88 2f3a6a 4fae8a 5a4468 342848 ffe070", { night: true }), // 81
  nt("La casa de dulces", "Chocolate, caramelo y prohibido lamer las paredes", ["dulces","candy","cookie","candycane","candy","cushion","toy","candy","heart"], "ffb0d0 fff4e0 f8a0c0 e87aa8 fff0f4 a8623f 6e3a26 e83a6a"), // 82
  nt("El reino de las setas", "Setas gigantes que rebotan y lunares por todas partes", ["setas","grass","leaf","mushroom","tree","mushroom","thorn","garden","flower"], "6fb0c8 f8f0c8 7a9fb0 557f8a 6ab86a 7a5f58 4a3a3a e0483a"), // 83
  nt("La biblioteca infinita", "Libros hasta el cielo y silencio, que Kira ladra", ["biblioteca","wood","book","books","shelf","cushion","stakes","night","star"], "4a2f2a c89058 6a4232 50302a b87a48 74482e 44281c e0a83a", { night: true }), // 84
  nt("El jardín de los gigantes", "Margaritas como árboles y gotas como piscinas", ["gigante","grass","leaf","pot","tree","mushroom","thorn","garden","flower"], "7fd0f0 f4ffd0 5fae6a 3f8a50 5fc058 7a5230 4c321c ffb020"), // 85
  nt("Las islas flotantes", "Trozos de mundo sueltos en el cielo", ["islas","grass","cloud","rock","cloud","trampoline","crystal","garden","star"], "4f9fe8 e8f8ff a0c0e8 80a8d8 68c070 8a7060 584638 ff8a4a", { pit: "void" }), // 86
  nt("El castillo del arcoíris", "Nubes de algodón y siete colores para trepar", ["arcoiris","candy","cloud","candycane","cloud","cushion","toy","candy","heart"], "9ac8ff fff0fa d0b0f0 b890e0 ffffff d8b0e0 9878b8 ff6fa8", { pit: "void" }), // 87
  nt("El mundo de papel", "Todo está recortado, doblado y pegado con cola", ["papel","tiles","book","crate","building","cushion","toy","classic","paw"], "bfe0e8 fdf6e4 a8c8b0 80aa98 f4ecd8 d8b890 a88860 e8643c"), // 88
  nt("El espejo de la luna", "Un lago tan quieto que refleja los sueños", ["espejo","snow","ice","crystal","ice","snowball","crystal","night","star"], "14204a 8aa0d8 2f4080 3d5090 d0dcf8 7a8cc0 485890 f8e8a0", { night: true, pit: "water" }), // 89
  nt("La torre de la bruja", "Calderos, gatos negros y una escoba con mal genio", ["torre","brick","plank","pumpkin","column","mushroom","stakes","night","pumpkin"], "1c1238 7a3f7a 3a2458 2c1c48 7a6a90 4c3f60 2c243c 8ae04a", { night: true }), // 90
  // ---- Capítulo 10 · Más allá de las estrellas ----
  nt("La base de cohetes", "Cuenta atrás, humo blanco y casco a medida", ["cohetes","metal","metal","crate","metal","trampoline","grate","robot","star"], "1f2f5a f0905a 3f4f78 34426a b8c0cc 747e90 454e62 f05a3c", { night: true }), // 91
  nt("La luna de queso", "Cráteres, saltos lentos y olor a parmesano", ["luna","moon","stone","rock","crystal","trampoline","crystal","space","star"], "0a0e28 3a4a80 9a8f60 7a6f48 f0dc8a c8a850 8a6e34 ff9a4a", LUNA), // 92
  nt("Los anillos de Saturno", "Una pista de polvo y hielo que no termina", ["saturno","moon","ice","crystal","crystal","trampoline","crystal","space","star"], "1a1030 a86a70 7a5068 5c3c58 e8c8a0 a88070 6a4c50 ffd880", LUNA), // 93
  nt("El planeta de los huesos", "El sueño de toda perrita: un mundo para roer", ["huesos","moon","stone","rock","column","ball","stakes","space","bone"], "24184a e090a0 6a4a80 50386a f8ecd8 c0a088 806450 ff6f8a", LUNA), // 94
  nt("La estación espacial", "Pasillos blancos y botones que no hay que pulsar", ["estacion","metal","metal","crate","metal","trampoline","grate","robot","cross"], "0c1230 4a6a90 5a6c88 46566f e0e8f0 8a98ac 535f74 30c8f0", LUNA), // 95
  nt("La nebulosa rosa", "Nubes de polvo de estrellas que hacen cosquillas", ["nebulosa","moon","cloud","crystal","cloud","trampoline","crystal","space","heart"], "1c0c3a d05a9a 6a2f80 4c2468 f0a8d0 9a5a98 5c3468 ffe08a", LUNA), // 96
  nt("El cometa helado", "Agárrate: la cola mide un millón de kilómetros", ["cometa","snow","ice","crystal","ice","snowball","ice","space","snow"], "081838 5aa8d8 2f5a88 24466e f0fcff 88b8d8 4c7aa0 7affe0", { ...LUNA, slick: true }), // 97
  nt("El planeta jungla", "Plantas azules y ojos curiosos entre las hojas", ["selva","grass","leaf","mushroom","tree","mushroom","thorn","space","flower"], "1f1a50 50c0a8 2f5a80 244468 3fd0a0 5a4a80 34285a ff70c0", LUNA), // 98
  nt("La galaxia de las luces", "Un río de estrellas para cruzar corriendo", ["galaxia","metal","cloud","crystal","crystal","trampoline","crystal","space","star"], "080618 5a3ab0 3a2a80 2c2068 b0a0f8 5f50a8 352c68 50f0ff", LUNA), // 99
  nt("El trono del Rey Gato", "El último paseo: recupera todos los huesitos del universo", ["trono","brick","bed","column","column","cushion","crystal","space","bone"], "160a2c b03a6a 5a2050 40183c e8b84a 7a3a5a 46203a ffd84a", LUNA), // 100
];

export const TOTAL_LEVELS = LEVEL_THEMES.length;
export const themeOf = (level: number): Theme => LEVEL_THEMES[level - 1] ?? LEVEL_THEMES[0]!;
export const levelName = (level: number): string => themeOf(level).name;
export const chapterOf = (level: number): number => Math.floor((level - 1) / 10);
export const isBossLevel = (level: number): boolean => level % 10 === 0;
