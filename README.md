# Kira y sus 100 paseos 🐾

Juego de plataformas protagonizado por **Kira**, una cachorra negra, marrón y
blanca. Recorre **100 niveles en 10 capítulos**: su patio, el barrio, la playa
de Ceará, París, el fondo del mar, la época de los dinosaurios, un bosque
encantado y la luna. Cada capítulo termina con un **jefe**.

## Idiomas

Español y portugués de Brasil. Se elige la primera vez que se abre el juego y se
puede cambiar en la portada.

## Cómo jugar

- **En el celular:** el pulgar izquierdo mueve y el derecho salta, en cualquier
  punto de su mitad de la pantalla. En **Controles** eliges flechas o palanca, el
  tamaño, la vibración y si la pantalla se queda en horizontal.
- **Con teclado:** flechas o `A` `D` para correr y espacio para saltar. Mantén
  pulsado el salto para llegar más alto.
- **Misiones:** 35 paseos cambian de objetivo: atrapar a la rata, huir de un gigante,
  rescatar cachorros, ir a oscuras, ganarle al reloj o turnarse entre Kira y Nina.
- **Traviesos:** son 121 y cada uno tiene su propio ataque: nueve por capítulo y
  31 (el gato, la rana, el tiburón…) que se mezclan con ellos. Cada uno sale solo en
  los fondos donde encaja: los peces, en el agua; el pingüino, en la nieve.
  Cáeles encima, menos a los de pinchos. Un «!» avisa antes: blanco si solo
  molesta (empuja, frena, marea, congela…), amarillo si quita un corazón y «!!»
  rojo si es letal y quita dos. Los letales aparecen desde el capítulo 6, y los
  avisos se acortan según sube el nivel.
- **Plataformas:** las del carril se mueven; la de la flecha espera, cruza el hueco
  al subirse y se desploma al llegar; las agrietadas caen si te quedas encima.
- **Estrellas:** una por llegar, otra por juntar la mitad de los huesitos y otra
  por encontrar las 3 estrellas grandes.
- **Hueso de oro:** cada nivel esconde una madriguera (un tronco hueco que
  brilla). Súbete y quédate quieta para entrar en la sala secreta.
- **Jefes:** esquiva sus ataques hasta que se mareen y salta encima.
  Desde el sexto tienen un poder propio: el Guardián se cubre de roca, el Pulpo
  tapa la pantalla con tinta, Don Tictac frena o acelera el tiempo, la Bruja deja
  charcos que queman y el Rey Gato, con media vida, llama a dos gatitos.
- **Nina:** está encerrada en el nivel 10. Al rescatarla te espera en la caseta y
  se asoma por algunas cajas: golpéalas y corre contigo 15 segundos, recoge
  huesitos y espanta a los traviesos. Al completar el nivel 20 puedes jugar con
  ella: salta más alto y atrae los huesitos cercanos; Kira corre más rápido.
- **Bernard y Thays:** hacen un picnic en los niveles 5, 15, 25… Un abrazo de su
  preferido (Bernard para Kira, Thays para Nina) llena los corazones y da turbo o
  alas.
  También las esperan junto a la caseta al final de cada capítulo.
- **Zonas especiales:** vuelo (toca para aletear), cohete (mantén para subir) y
  carrera (solo salta). Duran de 18 a 30 segundos, con dos banderitas que guardan
  tu avance.
- **Bajo el agua** se nada tocando SALTAR varias veces; **en el espacio** se cae
  más despacio; **en la nieve** se resbala.
- **Bebederos:** guardan tu lugar. Sin corazones, sigues desde el último.
- **Pausa:** botón o `P` / `Esc`. **Silenciar:** `M`.
- **Consumo:** en **Controles** eliges entre ahorro (40 cuadros por segundo),
  normal (60) y máximo. En pausa el juego no gasta nada.
- **Sonido:** en la portada y en la pausa eliges el volumen de la música y el de
  los efectos por separado.

El progreso se guarda en el navegador. Quien venga de la versión de 50 niveles
conserva sus estrellas y los niveles abiertos; los tiempos empiezan de cero
porque los recorridos son más largos.

## Jugar sin instalar nada

`index.html` es autocontenido: ábrelo con doble clic o publícalo en GitHub Pages
(Settings → Pages → rama `main`, carpeta raíz). Funciona sin conexión. La música
está aparte, en `musica/`, y solo suena publicado en la web; para tener un único
archivo con todo dentro, usa `bun run build juego.html`.

## Publicarlo en Vercel

En vercel.com: **Add New → Project**, importa este repositorio y pulsa
**Deploy**, sin cambiar nada. `vercel.json` y `.vercelignore` ya indican que solo
hay que servir el `index.html` compilado. Después, cada `git push` a `main`
publica la versión nueva.

Desde la dirección de Vercel se puede **instalar como app** (menú de Chrome →
Añadir a pantalla de inicio) y jugar sin conexión (`sw.js`).

## El código

| Archivo | Qué hace |
| --- | --- |
| `src/themes.ts` | Los 100 temas y los 10 capítulos: nombres, colores y piezas. |
| `src/i18n.ts` | Los dos idiomas: textos del juego y la función `tr`. |
| `src/i18n-niveles.ts` | Nombres de niveles, capítulos y jefes en portugués. |
| `src/musica.ts` | Elige la canción de cada momento y la repite sin cortes. |
| `src/audio.ts` | La salida de sonido y los dos volúmenes. |
| `src/sfx.ts` | Los efectos de sonido. |
| `src/traviesos.ts` | La tabla con los 121 traviesos y qué hace cada ataque. |
| `src/misiones.ts` | Qué paseos tienen misión y cómo se juega cada una. |
| `src/ataques.ts` | El motor que ejecuta esos ataques. |
| `src/level.ts` | Genera cada nivel uniendo piezas (hueco, noria, ventilador…). |
| `src/engine.ts` | Física, traviesos y jefes. No dibuja nada. |
| `src/art/` | Todo el dibujo: fondo, terreno, piezas, personajes y escena. |
| `src/App.tsx` | Portada, mapa, partida y controles. |
| `src/TouchPad.tsx` | Los controles táctiles. |
| `src/phone.ts` | Pantalla completa, vibración y preferencias. |
| `src/progress.ts` | Guarda y carga el progreso. |
| `tools/bot.ts` | Un bot que juega los niveles para comprobar que se pueden terminar. |
| `tools/recortar.py` | Recorta láminas de personajes con fondo magenta. |

```bash
bun install
bun run build       # vuelve a crear index.html
bun run typecheck   # comprobación de tipos
bun run idiomas     # comprueba que no falte ningún nivel por traducir
bun run traviesos   # comprueba que todos atacan y que no hay dos ataques iguales
bun run misiones    # comprueba que cada misión tiene todo lo que necesita
bun run secretos    # entra y sale de las 100 madrigueras
bun run bot 1 100   # el bot juega del nivel 1 al 100 (tarda unos minutos)
```

### Cambiar o añadir textos

El juego está escrito en español y `tr("Jugar")` devuelve el texto en el idioma
elegido. Para corregir una traducción, cambia el lado derecho en `src/i18n.ts`.
Para un texto nuevo, escribe `tr("Mi texto")` y añade `"Mi texto": "Meu texto"` a
la lista `PT`: si se te olvida, `bun run typecheck` lo marca como error. Los
huecos como `{n}` se rellenan así: `tr("Estrella {n} de 3", { n: 2 })`.

### Cambiar o añadir música

`tools/musica.py` busca un tramo que se pueda repetir, iguala el volumen y guarda
la canción en `musica/` (necesita `ffmpeg`, `numpy` y `scipy`):

```bash
python3 tools/musica.py cancion.mp3 musica-02-barrio
bun run build
```

Si conoces su velocidad, añade `--pulso 120`: suena entera y el final se enlaza
con el principio justo al compás (`--tiempos 3` si es un vals).

| Nombre | Cuándo suena |
| --- | --- |
| `musica-portada` | Portada y mapa |
| `musica-zona` | Vuelo, cohete y carrera |
| `musica-jefe` | Peleas con los jefes |
| `musica-picnic` | Cerca de Bernard y Thays |
| `musica-final` | Al completar el paseo 100 |
| `musica-01-casa` | Capítulo 1, y los que todavía no tienen canción |
| `musica-02-barrio` `03-naturaleza` `04-perritos` `05-fiesta` `06-mundo` `07-mar` `08-tiempo` `09-cuentos` `10-estrellas` | Su capítulo |

### Cambiar o añadir una misión

La lista `MISSIONS` de `src/misiones.ts` dice qué paseo tiene cuál:

```ts
3: "persecucion", 6: "rescate", 8: "huida",
```

Para poner una carrera contra el reloj en el paseo 29, añade `29: "reloj"`. No sirven los de
jefe (10, 20…) ni los del picnic (5, 15…). Una huida necesita además su perseguidor en
`CHASER`. En el mismo archivo, `CLOCK` ajusta los segundos y `MISSION_TILES` el largo.

### Cambiar un ataque

Cada travieso es una línea de `src/traviesos.ts`. Por ejemplo, la tostadora:

```ts
bomber: { see: 170, tell: 0.5, time: 0.5, move: { k: "quieto" }, emit: [{ k: "tiro", look: "tostada", aim: "globo", fx: one, … }] }
```

`see` es a qué distancia la ve, `tell` cuánto avisa, `time` cuánto dura, `move` cómo
se mueve y `emit` qué suelta. En `fx`, `soft({ slow: 1 })` solo frena, `one` quita
un corazón y `two` quita dos.

Los 31 que se mezclan están en la lista `CLASSICS`, más abajo en el mismo archivo:

```ts
{ name: "gato", type: "walker", lives: "jardin calle salon", fx: [soft({ push: 280 }), one], from: 11, make: (fx) => ({ … }) }
```

`fx` es el daño suave y el fuerte, y `from` desde qué nivel usa el fuerte: el gato solo
empuja hasta el 10 y después quita un corazón. Su dibujo es
`src/assets/personajes/amigo-gato.webp`.

### Cambiar dónde sale un travieso

Cada travieso sale solo en los fondos donde encaja. `lives` (para los 31) y `HOMES`
(para los otros 90) son listas de fondos: `jardin calle bosque salon feria selva mar
volcan encantado espacio playa nieve desierto cocina paris kioto neon castillo dulces
fabrica`. Para que el gato salga también en la playa, añade `playa` a su `lives`. Si un
fondo se queda sin nadie que encaje, `bun run traviesos` lo avisa.

### Cambiar o añadir efectos

Los efectos viajan dentro del juego, en `src/assets/sonidos/`. `tools/efecto.py`
les quita el silencio, iguala el volumen y los guarda ahí:

```bash
python3 tools/efecto.py ladrido.m4a ladrido-kira
bun run build
```

`src/sfx.ts` decide cuándo suena cada uno y a qué volumen. Si falta alguno, suena
uno sintetizado. Los ladridos se llaman `ladrido-kira` y `ladrido-nina`.

### Cambiar o añadir ilustraciones

Copia un `.webp` en `src/assets/fondos/` (`fondo-01`, `fondo-02`…) o en
`src/assets/personajes/` y vuelve a compilar. `src/art/backdrop.ts` decide qué
fondo usa cada lugar y `src/art/actors.ts` qué personaje sale en cada uno.

Para recortar una lámina con varios personajes sobre fondo verde o magenta, da sus
nombres de izquierda a derecha y de arriba abajo:

```bash
python3 tools/recortar.py lamina.png jefe-guardian jefe-pulpo jefe-reloj jefe-bruja jefe-reygato
```

## Tecnología

React 19, TypeScript, Canvas 2D, Tailwind CSS v4 y Bun. Sin servidor. Letra:
Grandstander (licencia OFL).
