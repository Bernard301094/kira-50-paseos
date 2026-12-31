// Generación determinista de los 50 niveles largos de «Kira y sus 50 paseos».
// Cada nivel se construye con la misma semilla siempre, así el progreso y los
// récords tienen sentido entre sesiones. Kira, la cachorra negra/marrón/blanca
// del avatar de Bernard, recorre 50 lugares únicos de su vida de perrita
// —cada nivel con su propio tema: patio, cocina, parque, playa, veterinario,
// cumpleaños, Halloween y muchos más— recogiendo huesitos hasta su caseta. Cada nivel
// incluye tramos especiales: vuelo tipo Flappy Bird entre obstáculos del lugar
// y carrera automática tipo Geometry Dash, además de aspiradoras, chorros de
// agua, juguetes colgantes, plataformas que se desmoronan y poderes.

export const TILE = 32;
export const WORLD_H = 16; // tiles de alto del mundo

export interface Palette {
  name: string;
  tagline: string;
  skyTop: string;
  skyBottom: string;
  sun: string;
  far: string;
  mid: string;
  grass: string;
  body: string;
  bodyDark: string;
  accent: string;
  cloud: string;
}

// Capítulos del mapa: agrupan los niveles, pero cada nivel tiene su propio
// tema canino único (ver LEVEL_THEMES), con su fondo, plataformas, decoración
// y obstáculos propios. Ningún escenario se repite.
export const WORLDS: Palette[] = [
  { name: "En casa", tagline: "Patio, cocina, salón, baño y su caseta", skyTop: "#7ec8f7", skyBottom: "#fff3d6", sun: "#ffd166", far: "#f2d5a7", mid: "#7fb069", grass: "#43b581", body: "#9c6644", bodyDark: "#7a4a2b", accent: "#ff6b4a", cloud: "rgba(255,255,255,0.85)" },
  { name: "Paseos por el barrio", tagline: "Parque, calle, mercado, feria y plaza", skyTop: "#5fb8d9", skyBottom: "#ffe8c9", sun: "#ffdf6b", far: "#c97b6a", mid: "#3d8b5f", grass: "#2f9e63", body: "#8a5a3b", bodyDark: "#64401f", accent: "#ffb627", cloud: "rgba(255,255,255,0.8)" },
  { name: "Naturaleza y aventura", tagline: "Playa, bosque, río, nieve, desierto y granja", skyTop: "#38b6d9", skyBottom: "#fff0d0", sun: "#ffd166", far: "#1d9db8", mid: "#7fd4c1", grass: "#f4d58d", body: "#e0b36a", bodyDark: "#c08f3e", accent: "#ff6b4a", cloud: "rgba(255,255,255,0.85)" },
  { name: "Lugares de perritos", tagline: "Guardería, veterinario, pet shop, escuela y spa", skyTop: "#2b2a4a", skyBottom: "#6b4a7a", sun: "#f5f0ff", far: "#453a63", mid: "#5c4a72", grass: "#7fd4c1", body: "#8a5a44", bodyDark: "#5c3a2b", accent: "#ff8fab", cloud: "rgba(255,214,232,0.35)" },
  { name: "Fiestas y fantasía", tagline: "Cumpleaños, circo, Halloween, Navidad y más", skyTop: "#f78c5c", skyBottom: "#ffe3ec", sun: "#ffd166", far: "#e8a8c8", mid: "#7fb069", grass: "#4cb581", body: "#8a6a42", bodyDark: "#5c4527", accent: "#ff5d8f", cloud: "rgba(255,255,255,0.8)" },
];

export type BackdropKind = "patio" | "interior" | "cocina" | "jardin" | "parque" | "calle" | "mercado" | "fiesta" | "playa" | "bosque" | "rio" | "montana" | "nieve" | "desierto" | "campo" | "granja" | "noche" | "guarderia" | "veterinario" | "circo";
export type GroundKind = "grass" | "sand" | "sidewalk" | "floor" | "rug" | "snow" | "dirt" | "tiles" | "stone" | "wood";
export type PlatformKind = "plank" | "ramp" | "surf" | "awning" | "bed" | "log" | "table" | "shelf" | "cloud" | "ice" | "hay" | "gift";
export type PillarKind = "pot" | "plant" | "cone" | "sandcastle" | "hydrant" | "beds" | "chair" | "barrel" | "stump" | "rock" | "snowman" | "cactus" | "hay" | "gift" | "cake" | "pumpkin" | "sign" | "egg";
export type PipeKind = "fence" | "tunnel" | "palm" | "building" | "shelf" | "tree" | "cloud" | "ice" | "tent" | "cactus" | "arch";
export type SpringKind = "ball" | "trampoline" | "float" | "tire" | "cushion" | "mushroom" | "hay" | "snowball";
export type SpikeKind = "thorn" | "stakes" | "shell" | "grate" | "toy" | "ice" | "cactus";
export type CritterKind = "classic" | "garden" | "beach" | "night" | "farm" | "snow";
export type MotifKind = "ball" | "bone" | "paw" | "flower" | "shell" | "star" | "heart" | "balloon" | "pumpkin" | "gift" | "egg" | "bubble" | "car" | "cross" | "snow";

/** Tema único de un nivel: nombre, paleta y piezas de ambientación propias. */
export interface Theme extends Palette {
  backdrop: BackdropKind;
  ground: GroundKind;
  platform: PlatformKind;
  pillar: PillarKind;
  pipe: PipeKind;
  spring: SpringKind;
  spike: SpikeKind;
  critters: CritterKind;
  motif: MotifKind;
  night: boolean;
}

function makeTheme(o: Omit<Theme, "sun" | "cloud">): Theme {
  return { sun: o.night ? "#f5f0ff" : "#ffd166", cloud: o.night ? "rgba(255,214,232,0.3)" : "rgba(255,255,255,0.85)", ...o };
}

/** Los 50 temas caninos únicos, uno por nivel. */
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
  makeTheme({ name: "La cueva de las luciérnagas", tagline: "Oscuridad, rocas y lucecitas que parpadean", backdrop: "noche", ground: "stone", platform: "plank", pillar: "rock", pipe: "tree", spring: "mushroom", spike: "thorn", critters: "night", motif: "star", night: true, skyTop: "#1d2440", skyBottom: "#3a4a6b", far: "#2b3350", mid: "#3d4a3a", grass: "#6a7a72", body: "#4a4f5c", bodyDark: "#2e333d", accent: "#c6e265" }), // 30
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
  makeTheme({ name: "La perrita astronauta", tagline: "Estrellas, nubes y huesitos en órbita", backdrop: "noche", ground: "stone", platform: "cloud", pillar: "rock", pipe: "cloud", spring: "trampoline", spike: "ice", critters: "night", motif: "star", night: true, skyTop: "#141430", skyBottom: "#3a3a6b", far: "#2b2b52", mid: "#45456e", grass: "#8a8ab0", body: "#55556e", bodyDark: "#36364a", accent: "#7ec8f7" }), // 49
  makeTheme({ name: "La gran fiesta en su casita", tagline: "Todos sus amigos y la camita soñada", backdrop: "fiesta", ground: "grass", platform: "table", pillar: "cake", pipe: "fence", spring: "ball", spike: "thorn", critters: "classic", motif: "heart", night: false, skyTop: "#f7a56b", skyBottom: "#ffe3ec", far: "#e8a87c", mid: "#6f9a5f", grass: "#3f9e63", body: "#8a5a3b", bodyDark: "#5c3a24", accent: "#ff5d73" }), // 50
];

export function themeOf(level: number): Theme {
  return LEVEL_THEMES[level - 1] ?? LEVEL_THEMES[0]!;
}

export function levelName(level: number): string {
  return themeOf(level).name;
}

export function worldOf(level: number): number {
  return Math.floor((level - 1) / 10);
}

export interface Solid {
  x: number; y: number; w: number; h: number;
  kind: "ground" | "pillar" | "block" | "step";
  used?: boolean;
  content?: "gems" | "heart" | "wings" | "shield" | "magnet" | "speed";
  bumpT?: number;
}

export interface Platform {
  x: number; y: number; w: number;
  kind: "static" | "moving" | "crumble";
  axis: "x" | "y";
  range: number;
  speed: number;
  phase: number;
  baseX: number; baseY: number;
  dx: number; dy: number;
  crumbleT?: number;
  fallenT?: number;
}

export type EnemyType = "walker" | "flyer" | "spiky" | "jumper" | "charger" | "swooper";

export interface Enemy {
  type: EnemyType;
  x: number; y: number; w: number; h: number;
  vx: number; vy: number;
  minX: number; maxX: number;
  baseY: number;
  alive: boolean;
  t: number;
  squash: number;
}

export interface Pickup {
  x: number; y: number;
  kind: "gem" | "star" | "heart" | "wings" | "shield" | "magnet" | "speed";
  taken: boolean;
  phase: number;
}

export interface Spike { x: number; y: number; w: number }

/** Obstáculos con movimiento propio: aspiradoras, chorros de agua y juguetes colgantes. */
export interface Hazard {
  kind: "saw" | "fire" | "pendulum";
  x: number; y: number;
  baseX: number; baseY: number;
  r: number;
  axis: "x" | "y";
  range: number;
  speed: number;
  phase: number;
}

/** Pilar de la zona de vuelo (Flappy): hueco centrado en gapY con alto gapH. */
export interface Pipe { x: number; w: number; gapY: number; gapH: number }

/** Tramo especial de un nivel: vuelo con toques o carrera automática. */
export interface Zone {
  kind: "flappy" | "dash";
  x1: number; x2: number;
  entryX: number; entryY: number;
}
export interface Spring { x: number; y: number; anim: number }
export interface Checkpoint { x: number; y: number; active: boolean }

export interface LevelData {
  level: number;
  world: number;
  theme: Theme;
  palette: Palette;
  widthPx: number;
  solids: Solid[];
  platforms: Platform[];
  enemies: Enemy[];
  pickups: Pickup[];
  spikes: Spike[];
  hazards: Hazard[];
  pipes: Pipe[];
  zones: Zone[];
  springs: Spring[];
  checkpoints: Checkpoint[];
  startX: number; startY: number;
  goalX: number; goalY: number;
  totalGems: number;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateLevel(level: number): LevelData {
  const world = worldOf(level);
  const theme = themeOf(level);
  const palette: Palette = theme;
  const rng = mulberry32(level * 7919 + 104729);
  const d = (level - 1) / 49; // dificultad 0..1
  const ri = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
  const chance = (p: number) => rng() < p;

  // Niveles largos: de ~230 a ~430 tiles (7.400 a 13.800 px de recorrido).
  const targetTiles = 230 + level * 4;

  const solids: Solid[] = [];
  const platforms: Platform[] = [];
  const enemies: Enemy[] = [];
  const pickups: Pickup[] = [];
  const spikes: Spike[] = [];
  const hazards: Hazard[] = [];
  const pipes: Pipe[] = [];
  const zones: Zone[] = [];
  const springs: Spring[] = [];

  let cursor = 0; // en tiles
  let top = 11; // tile superior del suelo actual

  const ground = (xTiles: number, wTiles: number, topTiles: number) => {
    solids.push({
      x: xTiles * TILE,
      y: topTiles * TILE,
      w: wTiles * TILE,
      h: (WORLD_H - topTiles + 2) * TILE,
      kind: "ground",
    });
  };
  const gem = (xPx: number, yPx: number) =>
    pickups.push({ x: xPx, y: yPx, kind: "gem", taken: false, phase: rng() * Math.PI * 2 });
  const gemLine = (xTiles: number, yTiles: number, n: number) => {
    for (let i = 0; i < n; i++) gem((xTiles + i + 0.5) * TILE, yTiles * TILE);
  };
  const gemArc = (xTiles: number, wTiles: number, baseTopTiles: number) => {
    const n = Math.max(3, wTiles);
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const lift = Math.sin(t * Math.PI) * 2.1;
      gem((xTiles + t * wTiles) * TILE, (baseTopTiles - 1.4 - lift) * TILE);
    }
  };
  const addEnemy = (type: EnemyType, xTiles: number, groundTop: number, minXT: number, maxXT: number) => {
    const speedBase = 44 + d * 68;
    const sizes: Record<EnemyType, [number, number]> = {
      walker: [30, 24], flyer: [30, 22], spiky: [28, 28], jumper: [28, 26],
      charger: [36, 26], swooper: [30, 22],
    };
    const [w, h] = sizes[type];
    enemies.push({
      type,
      x: xTiles * TILE,
      y: type === "flyer" || type === "swooper" ? (groundTop - 3.4) * TILE : groundTop * TILE - h,
      w, h,
      vx: (chance(0.5) ? 1 : -1) * speedBase * (type === "flyer" ? 1.25 : 1),
      vy: 0,
      minX: minXT * TILE,
      maxX: maxXT * TILE - w,
      baseY: (groundTop - 3.4) * TILE,
      alive: true,
      t: rng() * 10,
      squash: 0,
    });
  };
  const pickEnemyType = (): EnemyType => {
    const pool: EnemyType[] = ["walker", "walker"];
    if (level >= 3) pool.push("flyer");
    if (level >= 6) pool.push("charger");
    if (level >= 11) pool.push("spiky");
    if (level >= 14) pool.push("swooper");
    if (level >= 21) pool.push("jumper", "flyer", "charger");
    if (level >= 35) pool.push("spiky", "jumper", "swooper");
    return pool[ri(0, pool.length - 1)] ?? "walker";
  };
  const bumpBlock = (xTiles: number, groundTop: number) => {
    const roll = rng();
    solids.push({
      x: xTiles * TILE,
      y: (groundTop - 3) * TILE,
      w: TILE, h: TILE,
      kind: "block",
      used: false,
      content: roll < 0.1 ? "heart" : roll < 0.22 ? "wings" : roll < 0.34 ? "shield" : roll < 0.46 ? "magnet" : roll < 0.56 ? "speed" : "gems",
      bumpT: 0,
    });
  };
  const powerPickup = (xTiles: number, yTiles: number) => {
    const kinds = ["wings", "shield", "magnet", "speed"] as const;
    pickups.push({
      x: xTiles * TILE, y: yTiles * TILE,
      kind: kinds[ri(0, kinds.length - 1)] ?? "wings",
      taken: false, phase: rng() * Math.PI * 2,
    });
  };
  const flatDecor = (xTiles: number, wTiles: number, groundTop: number, enemyP: number) => {
    if (wTiles >= 6 && chance(0.55)) gemLine(xTiles + ri(1, Math.max(1, wTiles - 5)), groundTop - 1.6, ri(3, 5));
    if (chance(0.4)) bumpBlock(xTiles + ri(1, Math.max(1, wTiles - 2)), groundTop);
    if (chance(0.13)) powerPickup(xTiles + ri(2, Math.max(2, wTiles - 2)), groundTop - 1.9);
    // Obstáculos del mundo canino: chorro de agua, aspiradora y juguete colgante.
    if (level >= 5 && wTiles >= 8 && chance(0.16 + d * 0.22)) {
      const hx = xTiles + ri(3, wTiles - 3);
      const rollH = rng();
      if (rollH < 0.4) {
        hazards.push({
          kind: "fire", x: hx * TILE, y: groundTop * TILE,
          baseX: hx * TILE, baseY: groundTop * TILE, r: 13,
          axis: "y", range: (2.1 + d * 0.9) * TILE, speed: 1.5 + d * 0.9, phase: rng() * Math.PI * 2,
        });
      } else if (rollH < 0.75 || level < 16) {
        hazards.push({
          kind: "saw", x: hx * TILE, y: (groundTop - 1.15) * TILE,
          baseX: hx * TILE, baseY: (groundTop - 1.15) * TILE, r: 16,
          axis: "x", range: ri(2, 3) * TILE, speed: 0.7 + d * 0.8, phase: rng() * Math.PI * 2,
        });
      } else {
        hazards.push({
          kind: "pendulum", x: hx * TILE, y: (groundTop - 1.4) * TILE,
          baseX: hx * TILE, baseY: (groundTop - 6.2) * TILE, r: 15,
          axis: "x", range: 2.6 * TILE, speed: 1.15 + d * 0.7, phase: rng() * Math.PI * 2,
        });
      }
    }
    if (chance(enemyP) && wTiles >= 5) {
      addEnemy(pickEnemyType(), xTiles + ri(2, wTiles - 2), groundTop, xTiles + 0.5, xTiles + wTiles - 0.5);
      if (d > 0.45 && chance(0.45) && wTiles >= 9) {
        addEnemy(pickEnemyType(), xTiles + ri(2, wTiles - 2), groundTop, xTiles + 0.5, xTiles + wTiles - 0.5);
      }
    }
  };

  /* ----- zonas especiales: vuelo (Flappy) y carrera automática (Geometry Dash) ----- */
  const specialFractions = level >= 41 ? [0.22, 0.5, 0.78] : level >= 11 ? [0.28, 0.66] : [0.45];
  let specialIdx = 0;
  const addSpecialZone = () => {
    const kind: Zone["kind"] = (level + specialIdx) % 2 === 1 ? "dash" : "flappy";
    specialIdx += 1;
    const entryTiles = cursor;
    ground(cursor, 7, 11);
    gemLine(cursor + 1, 11 - 1.6, 3);
    // Poder de ayuda justo antes de entrar: alas para volar, escudo para la carrera.
    pickups.push({
      x: (cursor + 5.2) * TILE, y: (11 - 1.9) * TILE,
      kind: kind === "flappy" ? "wings" : "shield",
      taken: false, phase: rng() * Math.PI * 2,
    });
    cursor += 7;
    top = 11;
    const zoneStart = cursor;
    if (kind === "flappy") {
      const len = 26 + Math.round(d * 12); // tramo de vuelo en tiles
      const gapH = (5.5 - d * 1.2) * TILE;
      let gapCenter = 8.4 * TILE;
      for (let x = zoneStart + 6; x < zoneStart + len - 3; x += 6) {
        gapCenter = Math.max(5.8 * TILE, Math.min(11 * TILE, gapCenter + (rng() - 0.5) * 2.8 * TILE));
        pipes.push({ x: x * TILE, w: 1.55 * TILE, gapY: gapCenter, gapH });
        gem((x + 0.78) * TILE, gapCenter);
        gem((x - 2.6) * TILE, gapCenter + (rng() - 0.5) * TILE);
      }
      cursor = zoneStart + len;
    } else {
      const len = 30 + Math.round(d * 14); // tramo de carrera en tiles
      ground(zoneStart, len, 11);
      let x = zoneStart + 6;
      while (x < zoneStart + len - 6) {
        const sw = level < 4 ? 1 : ri(1, d > 0.55 ? 3 : 2);
        spikes.push({ x: x * TILE, y: 11 * TILE, w: sw * TILE });
        gemArc(x - 0.6, sw + 1.2, 11);
        if (level >= 8 && chance(0.3 + d * 0.35)) {
          // Obstáculo bajo tras las espinas: hay que encadenar dos saltos al ritmo.
          const px = x + sw + ri(4, 5);
          if (px < zoneStart + len - 5) {
            const ph = ri(1, 2);
            solids.push({ x: px * TILE, y: (11 - ph) * TILE, w: TILE, h: ph * TILE, kind: "pillar" });
            gem((px + 0.5) * TILE, (11 - ph - 1.4) * TILE);
            x = px + ri(6, 8);
            continue;
          }
        }
        x += sw + ri(6, 8);
      }
      cursor = zoneStart + len;
    }
    zones.push({
      kind,
      x1: zoneStart * TILE,
      x2: cursor * TILE,
      entryX: (entryTiles + 3) * TILE,
      entryY: 11 * TILE,
    });
    // Salida segura de vuelta al plataformeo normal.
    ground(cursor, 8, 11);
    gemLine(cursor + 1, 11 - 1.6, 4);
    cursor += 8;
    top = 11;
  };

  // Plataforma inicial segura.
  ground(0, 11, top);
  gemLine(4, top - 1.6, 4);
  cursor = 11;
  const startX = 2.2 * TILE;
  const startY = top * TILE - 30;

  let chunkCount = 0;
  while (cursor < targetTiles) {
    chunkCount++;
    const nextFrac = specialFractions[specialIdx];
    if (nextFrac !== undefined && cursor >= targetTiles * nextFrac) {
      addSpecialZone();
      continue;
    }
    const roll = rng();
    if (roll < 0.24) {
      // Tramo plano con decoración y enemigos.
      const w = ri(7, 13);
      ground(cursor, w, top);
      flatDecor(cursor, w, top, 0.75);
      if (chance(0.3) && w >= 8) {
        // Obstáculo saltable del lugar (maceta, cono, castillo, hidrante o camitas).
        const px = cursor + ri(3, w - 3);
        const ph = ri(1, 2);
        solids.push({ x: px * TILE, y: (top - ph) * TILE, w: TILE, h: ph * TILE, kind: "pillar" });
        gem((px + 0.5) * TILE, (top - ph - 1.4) * TILE);
      }
      cursor += w;
    } else if (roll < 0.42) {
      // Salto sobre un vacío.
      const gap = ri(2, 3 + Math.round(d * 3)); // 2..6 tiles según el mundo
      const newTop = Math.max(9, Math.min(12, top + ri(-1, 1)));
      gemArc(cursor + 0.3, gap - 0.6, Math.min(top, newTop));
      cursor += gap;
      top = newTop;
      const w = ri(6, 10);
      ground(cursor, w, top);
      flatDecor(cursor, w, top, 0.55);
      cursor += w;
    } else if (roll < 0.56) {
      // Escalera de piedra que sube y luego baja.
      const steps = ri(3, 4);
      const dir = top > 9 && chance(0.7) ? -1 : 1;
      for (let i = 0; i < steps; i++) {
        const st = Math.max(8, Math.min(12, top + dir * (i + 1)));
        solids.push({ x: (cursor + i) * TILE, y: st * TILE, w: TILE, h: (WORLD_H - st + 2) * TILE, kind: "step" });
        gem((cursor + i + 0.5) * TILE, (st - 1.6) * TILE);
      }
      cursor += steps;
      top = Math.max(8, Math.min(12, top + dir * steps));
      const w = ri(5, 8);
      ground(cursor, w, top);
      flatDecor(cursor, w, top, 0.5);
      cursor += w;
      // Bajada suave de vuelta hacia la zona media.
      if (top < 10) {
        const down = ri(2, 3);
        for (let i = 0; i < down; i++) {
          const st = top + i + 1;
          solids.push({ x: (cursor + i) * TILE, y: st * TILE, w: TILE, h: (WORLD_H - st + 2) * TILE, kind: "step" });
        }
        cursor += down;
        top = Math.min(12, top + down);
      }
    } else if (roll < 0.7) {
      // Plataformas flotantes sobre un vacío largo.
      const gap = ri(7, 10);
      const n = ri(2, 3);
      let py = top - 1;
      for (let i = 0; i < n; i++) {
        const px = cursor + ((i + 0.5) / n) * gap - 1;
        py = Math.max(7, Math.min(11, py + ri(-1, 1)));
        platforms.push({
          x: px * TILE, y: py * TILE, w: 2.2 * TILE,
          kind: level >= 7 && chance(0.3 + d * 0.3) ? "crumble" : "static",
          axis: "x", range: 0, speed: 0, phase: 0,
          baseX: px * TILE, baseY: py * TILE, dx: 0, dy: 0,
          crumbleT: 0, fallenT: 0,
        });
        gem((px + 1.1) * TILE, (py - 1.3) * TILE);
      }
      if (level >= 5 && chance(0.4)) {
        addEnemy("flyer", cursor + gap / 2, top, cursor, cursor + gap);
      }
      if (level >= 18 && chance(0.35)) {
        hazards.push({
          kind: "saw", x: (cursor + gap / 2) * TILE, y: (top - 2.6) * TILE,
          baseX: (cursor + gap / 2) * TILE, baseY: (top - 2.6) * TILE, r: 15,
          axis: "y", range: 1.6 * TILE, speed: 0.9 + d * 0.7, phase: rng() * Math.PI * 2,
        });
      }
      cursor += gap;
      top = Math.max(9, Math.min(12, py + ri(0, 2)));
      const w = ri(6, 9);
      ground(cursor, w, top);
      flatDecor(cursor, w, top, 0.5);
      cursor += w;
    } else if (roll < 0.8 && level >= 4) {
      // Espinas con plataforma segura encima.
      const w = ri(8, 11);
      ground(cursor, w, top);
      const spikeW = ri(2, 3 + (d > 0.5 ? 1 : 0));
      const sx = cursor + ri(2, Math.max(2, w - spikeW - 2));
      spikes.push({ x: sx * TILE, y: top * TILE, w: spikeW * TILE });
      platforms.push({
        x: (sx - 0.4) * TILE, y: (top - 2.4) * TILE, w: (spikeW + 0.8) * TILE,
        kind: "static", axis: "x", range: 0, speed: 0, phase: 0,
        baseX: (sx - 0.4) * TILE, baseY: (top - 2.4) * TILE, dx: 0, dy: 0,
      });
      gemLine(sx, top - 3.8, spikeW);
      if (chance(0.5)) addEnemy(pickEnemyType(), cursor + w - 2, top, cursor + sx - cursor + spikeW + 1, cursor + w - 0.5);
      cursor += w;
    } else if (roll < 0.9 && level >= 8) {
      // Plataforma móvil sobre un vacío ancho.
      const gap = ri(8, 11);
      const py = top - 1;
      const travel = gap - 3.4;
      platforms.push({
        x: (cursor + 0.6) * TILE, y: py * TILE, w: 2.6 * TILE,
        kind: "moving", axis: "x", range: travel * TILE,
        speed: 0.55 + d * 0.5, phase: rng() * Math.PI * 2,
        baseX: (cursor + 0.6) * TILE, baseY: py * TILE, dx: 0, dy: 0,
      });
      gemArc(cursor + 1, gap - 2, top - 1);
      cursor += gap;
      top = Math.max(9, Math.min(12, top + ri(-1, 1)));
      const w = ri(6, 9);
      ground(cursor, w, top);
      flatDecor(cursor, w, top, 0.55);
      cursor += w;
    } else {
      // Pelota/trampolín hacia una ruta alta con recompensa.
      const w = ri(6, 8);
      ground(cursor, w, top);
      springs.push({ x: (cursor + w - 2) * TILE, y: top * TILE, anim: 0 });
      const highY = Math.max(5.5, top - 5.5);
      platforms.push({
        x: (cursor + w + 0.6) * TILE, y: highY * TILE, w: 3.4 * TILE,
        kind: "static", axis: "x", range: 0, speed: 0, phase: 0,
        baseX: (cursor + w + 0.6) * TILE, baseY: highY * TILE, dx: 0, dy: 0,
      });
      gemLine(cursor + w + 1, highY - 1.4, 3);
      if (chance(0.35)) {
        pickups.push({ x: (cursor + w + 2.3) * TILE, y: (highY - 2.2) * TILE, kind: "heart", taken: false, phase: 0 });
      }
      cursor += w;
      const gap = ri(3, 5);
      cursor += gap;
      top = Math.max(9, Math.min(12, top + ri(-1, 1)));
      const w2 = ri(6, 9);
      ground(cursor, w2, top);
      flatDecor(cursor, w2, top, 0.5);
      cursor += w2;
    }
    if (chunkCount > 200) break; // seguridad
  }

  // Tramo final con la caseta y la camita de Kira.
  const finalW = 12;
  ground(cursor, finalW, top);
  gemLine(cursor + 1, top - 1.6, 4);
  const goalX = (cursor + finalW - 3.2) * TILE;
  const goalY = top * TILE;
  const widthPx = (cursor + finalW) * TILE;

  // Puntos de control al 33% y 66%: sobre el suelo más cercano.
  const checkpoints: Checkpoint[] = [];
  for (const frac of [0.33, 0.66]) {
    const targetX = widthPx * frac;
    let best: Solid | undefined;
    let bestDist = Infinity;
    for (const s of solids) {
      if (s.kind !== "ground") continue;
      if (zones.some((z) => s.x + s.w > z.x1 && s.x < z.x2)) continue;
      const cx = s.x + s.w / 2;
      const dist = Math.abs(cx - targetX);
      if (dist < bestDist) { bestDist = dist; best = s; }
    }
    if (best) {
      checkpoints.push({ x: best.x + Math.min(best.w - TILE, TILE * 1.5), y: best.y, active: false });
    }
  }

  // Tres estrellas grandes coleccionables, alcanzables de un salto.
  for (const frac of [0.22, 0.52, 0.82]) {
    const targetX = widthPx * frac;
    let best: Solid | undefined;
    let bestDist = Infinity;
    for (const s of solids) {
      if (s.kind !== "ground" || s.w < TILE * 4) continue;
      if (zones.some((z) => s.x + s.w > z.x1 && s.x < z.x2)) continue;
      const dist = Math.abs(s.x + s.w / 2 - targetX);
      if (dist < bestDist) { bestDist = dist; best = s; }
    }
    if (best) {
      pickups.push({
        x: best.x + best.w / 2,
        y: best.y - 2.5 * TILE,
        kind: "star", taken: false, phase: rng() * Math.PI * 2,
      });
    }
  }

  const totalGems = pickups.filter((p) => p.kind === "gem").length;

  return {
    level, world, theme, palette, widthPx,
    solids, platforms, enemies, pickups, spikes, hazards, pipes, zones, springs, checkpoints,
    startX, startY, goalX, goalY, totalGems,
  };
}
