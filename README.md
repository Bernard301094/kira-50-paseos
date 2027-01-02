# Kira y sus 100 paseos 🐾

Juego de plataformas protagonizado por **Kira**, una cachorra negra, marrón y
blanca. Recorre **100 niveles en 10 capítulos**: su patio, el barrio, la playa
de Ceará, París, el fondo del mar, la época de los dinosaurios, un bosque
encantado y la luna. Cada capítulo termina con un **jefe**.

## Cómo jugar

- **Correr y saltar:** botones en pantalla, o flechas / `A` `D` y espacio. Mantén
  pulsado el salto para llegar más alto.
- **Traviesos:** cáeles encima. Los que tienen pinchos no se pueden pisar.
- **Estrellas:** una por llegar, otra por juntar la mitad de los huesitos y otra
  por encontrar las 3 estrellas grandes.
- **Hueso de oro:** cada nivel esconde una madriguera (un tronco hueco que
  brilla). Súbete y quédate quieta para entrar en la sala secreta.
- **Jefes:** esquiva sus ataques hasta que se mareen y salta encima.
- **Zonas especiales:** vuelo (toca para aletear), cohete (mantén para subir) y
  carrera (solo salta). Duran de 18 a 30 segundos, con dos banderitas que guardan
  tu avance.
- **Bajo el agua** se nada tocando SALTAR varias veces; **en el espacio** se cae
  más despacio; **en la nieve** se resbala.
- **Bebederos:** guardan tu lugar. Sin corazones, sigues desde el último.
- **Pausa:** botón o `P` / `Esc`. **Sonido:** `M`.

El progreso se guarda en el navegador. Quien venga de la versión de 50 niveles
conserva sus estrellas y los niveles abiertos; los tiempos empiezan de cero
porque los recorridos son más largos.

## Jugar sin instalar nada

`index.html` es autocontenido: ábrelo con doble clic o publícalo en GitHub Pages
(Settings → Pages → rama `main`, carpeta raíz). Funciona sin conexión.

## El código

| Archivo | Qué hace |
| --- | --- |
| `src/themes.ts` | Los 100 temas y los 10 capítulos: nombres, colores y piezas. |
| `src/level.ts` | Genera cada nivel uniendo piezas (hueco, noria, ventilador…). |
| `src/engine.ts` | Física, traviesos y jefes. No dibuja nada. |
| `src/art/` | Todo el dibujo: fondo, terreno, piezas, personajes y escena. |
| `src/App.tsx` | Portada, mapa, partida y controles. |
| `src/progress.ts` | Guarda y carga el progreso. |
| `tools/bot.ts` | Un bot que juega los niveles para comprobar que se pueden terminar. |
| `tools/recortar.py` | Recorta láminas de personajes con fondo magenta. |

```bash
bun install
bun run build       # vuelve a crear index.html
bun run typecheck   # comprobación de tipos
bun run bot 1 100   # el bot juega del nivel 1 al 100 (tarda unos minutos)
```

### Cambiar o añadir ilustraciones

Copia un `.webp` en `src/assets/fondos/` (`fondo-01`, `fondo-02`…) o en
`src/assets/personajes/` y vuelve a compilar. `src/art/backdrop.ts` decide qué
fondo usa cada lugar y `src/art/actors.ts` qué personaje sale en cada uno.

Los jefes del 6 al 10 usan de momento otras ilustraciones teñidas. Para ponerles
su arte propio, recorta su lámina con estos nombres y vuelve a compilar:

```bash
python3 tools/recortar.py lamina.png jefe-guardian jefe-pulpo jefe-reloj jefe-bruja jefe-reygato
```

## Tecnología

React 19, TypeScript, Canvas 2D, Tailwind CSS v4 y Bun. Sin servidor. Letra:
Grandstander (licencia OFL).
