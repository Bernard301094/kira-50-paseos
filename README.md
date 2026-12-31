# Kira y sus 50 paseos 🐾

Juego de plataformas protagonizado por **Kira**, una cachorra negra, marrón y
blanca con la mancha negra en el hocico. Recorre **50 niveles largos, cada uno
con su propio tema canino único** — el patio de casa, la cocina de los olores,
el parque de perros, la playa de Ceará, el veterinario, su fiesta de
cumpleaños, Halloween, el carnaval de Fortaleza y muchos más — recogiendo
**huesitos** hasta llegar a su caseta con la camita al final de cada paseo.

## Cómo jugar

- **Correr:** botones grandes ◀ ▶ en pantalla, o flechas / `A` y `D` con teclado.
- **Saltar:** botón **SALTAR**, o espacio / `↑`. Mantén pulsado para saltar más alto.
- **Aplastar traviesos:** cae encima de los gatos, abejas, palomas y ranas.
  Cuidado con el erizo (no se puede aplastar) y con el cartero en bicicleta,
  que acelera cuando te acercas.
- **Huesitos y estrellas:** recoge huesitos y busca las **3 estrellas grandes**
  de cada nivel. La valoración de cada nivel es de 1 a 3 estrellas: llegar a la
  caseta, recoger el 55 % de los huesitos y encontrar las 3 estrellas grandes.
- **Cajas de juguetes:** golpéalas desde abajo; esconden huesitos, corazones
  y poderes.
- **Poderes** (con los segundos visibles arriba en pantalla):
  - **Alas:** doble salto y planeo manteniendo SALTAR.
  - **Escudo:** aguanta un golpe.
  - **Imán:** los huesitos vuelan hacia Kira.
  - **Turbo:** corre mucho más rápido.
- **Zona de vuelo (tipo Flappy Bird):** en ciertas partes del nivel, Kira vuela
  sola hacia adelante. Toca la pantalla o el botón **ALETEAR** para subir y pasa
  por los huecos entre cercas, aros, sombrillas, postes o estanterías.
- **Carrera automática (tipo Geometry Dash):** Kira corre sola sin parar y tú
  solo saltas las espinas y los obstáculos al ritmo. Superar cada zona especial
  da **+5 huesitos**.
- **Obstáculos:** aspiradoras que patrullan, chorros de agua de la manguera que
  se encienden y apagan, juguetes colgantes que se balancean y tablas que se
  desmoronan si te quedas encima.
- **Pelotas saltarinas y bebederos:** las pelotas, flotadores y cojines te
  lanzan muy alto; los bebederos con banderita de hueso son puntos de control.
- **Pausa:** botón ❚❚ o tecla `P` / `Esc`. **Sonido:** botón 🔊 o tecla `M`
  (los efectos se sintetizan con Web Audio, sin archivos de audio).

Los niveles se desbloquean en orden y la dificultad crece capítulo a capítulo.
El mapa muestra tus estrellas y tu mejor tiempo en cada nivel.

## Los 50 paseos

<details>
<summary>Ver la lista completa de niveles</summary>

**Capítulo 1 · En casa** — 1. El patio de casa · 2. La cocina de los olores ·
3. El salón de los cojines · 4. El jardín de mariposas · 5. El baño de espuma ·
6. La terraza al sol · 7. El dormitorio de la siesta · 8. El garaje de las
cajas · 9. La escalera traviesa · 10. La caseta del patio

**Capítulo 2 · Paseos por el barrio** — 11. El parque de perros · 12. La calle
del barrio · 13. El mercado de la esquina · 14. La plaza de las palomas ·
15. El paseo en coche · 16. La feria del barrio · 17. El callejón de los gatos ·
18. La panadería de la esquina · 19. La parada del autobús · 20. La vuelta a
casa al atardecer

**Capítulo 3 · Naturaleza y aventura** — 21. La playa de Ceará · 22. El bosque
de los olores · 23. El río de los chapuzones · 24. La montaña de las nubes ·
25. La nieve y el trineo · 26. El desierto de los cactus · 27. El campo con
ovejas · 28. La granja de los amigos · 29. El lago de los patos · 30. La cueva
de las luciérnagas

**Capítulo 4 · Lugares de perritos** — 31. La guardería de noche · 32. El
veterinario amable · 33. El pet shop de juguetes · 34. La peluquería canina ·
35. La escuela de adiestramiento · 36. El refugio de perritos · 37. El hotel
para perros · 38. La piscina de perritos · 39. El spa de burbujas · 40. La
tienda de huesitos

**Capítulo 5 · Fiestas y fantasía** — 41. La fiesta de cumpleaños perruna ·
42. El circo de Kira · 43. Halloween canino · 44. Navidad canina · 45. La
Pascua de los huevos · 46. El carnaval de Fortaleza · 47. El castillo de las
almohadas · 48. El barco pirata de Kira · 49. La perrita astronauta · 50. La
gran fiesta en su casita

</details>

## Progreso

No hay servidor ni cuentas: el progreso (niveles desbloqueados, estrellas,
mejores huesitos y tiempos, y la preferencia de sonido) se guarda en el
`localStorage` del navegador de cada quien. Si cambias de navegador o de
teléfono, empiezas de cero; desde el mapa de niveles puedes borrar todo el
progreso cuando quieras.

## Jugar sin instalar nada

El `index.html` de la raíz es **autocontenido** (JS, CSS y la foto de Kira van
incrustados en un solo archivo): ábrelo con doble clic en cualquier navegador,
o sírvelo tal cual en GitHub Pages (Settings → Pages → rama `main`, carpeta
raíz). No necesita servidor ni conexión para jugar.

## Desarrollo

El código fuente está en `src/` (React + TypeScript, dibujo en `<canvas>`):

- `src/game.ts` — generación determinista de los 50 niveles y sus temas.
- `src/App.tsx` — motor del juego, pantallas (menú, mapa, partida) y controles.
- `src/main.tsx` — punto de entrada.
- `src/theme.css` — Tailwind CSS v4 y áreas seguras del teléfono.
- `src/assets/kira.webp` — la foto de Kira del menú.

Para regenerar el `index.html` después de cambiar el código:

```bash
bun install
bun run build      # reescribe index.html autocontenido
bun run typecheck  # comprobación de tipos
```

## Tecnología

React 19, TypeScript, Tailwind CSS v4 y Bun como empaquetador. Sin backend:
todo corre en el navegador.
