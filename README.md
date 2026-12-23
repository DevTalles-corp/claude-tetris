# Tetris

Implementación del clásico **Tetris** en JavaScript vanilla, usando HTML5 Canvas y CSS. Sin dependencias externas, sin frameworks, sin proceso de build: solo abrir y jugar.

**Jugar en línea:** <https://fmossi.github.io/claude-tetris/>

![Tech](https://img.shields.io/badge/HTML5-Canvas-orange)
![Tech](https://img.shields.io/badge/CSS3-blueviolet)
![Tech](https://img.shields.io/badge/JavaScript-Vanilla-yellow)

---

## Tabla de contenidos

- [Tetris](#tetris)
  - [Tabla de contenidos](#tabla-de-contenidos)
  - [Qué hace el proyecto](#qué-hace-el-proyecto)
    - [Torneo](#torneo)
    - [Aspecto y efectos visuales](#aspecto-y-efectos-visuales)
  - [Cómo ejecutar el juego](#cómo-ejecutar-el-juego)
    - [Opción 1: abrir el archivo directamente](#opción-1-abrir-el-archivo-directamente)
    - [Opción 2: servidor local (recomendado)](#opción-2-servidor-local-recomendado)
  - [Controles](#controles)
  - [Cómo funciona](#cómo-funciona)
    - [1. `index.html`](#1-indexhtml)
    - [2. `style.css`](#2-stylecss)
    - [3. `game.js`](#3-gamejs)
    - [Flujo del juego](#flujo-del-juego)
  - [Tecnologías](#tecnologías)
  - [Estructura del proyecto](#estructura-del-proyecto)
  - [Publicación y automatización](#publicación-y-automatización)
  - [Personalización](#personalización)
  - [Licencia](#licencia)

---

## Qué hace el proyecto

Es una versión jugable del Tetris clásico con todas las mecánicas que esperarías:

- Tablero de **10 × 20** celdas.
- Las **7 piezas estándar** (I, O, T, S, Z, J, L), cada una con un color bien diferenciado y bloques con relieve y halo luminoso.
- **Rotación** con _wall kicks_ básicos (pequeños desplazamientos para que la pieza pueda rotar pegada a la pared).
- **Soft drop** (bajada acelerada) y **hard drop** (caída instantánea).
- **Pieza fantasma** (_ghost piece_): contorno luminoso que muestra dónde aterrizará la pieza actual.
- **Vista previa** de la siguiente pieza, centrada en su recuadro.
- **Sistema de puntuación** clásico de Tetris (100 / 300 / 500 / 800 multiplicado por nivel).
- **Niveles** que aumentan cada 10 líneas y aceleran la caída.
- **Pausa** (con botón _Reanudar_) y **Game Over** con paso al siguiente turno.
- **Torneo para 3 jugadores** (ver [Torneo](#torneo)).
- **Récord (`BEST`)** que se guarda en el navegador (`localStorage`) y avisa con una insignia si lo superas.
- **Modo claro / oscuro**: botón arriba a la derecha para alternar el tema. Por defecto arranca en oscuro (no se guarda la elección).

### Torneo

Juegan **Alfredo, Jorge y Daniel**, siempre en ese orden, durante **3 rondas** (cada ronda es una partida por jugador; 9 en total).

- El panel de **clasificación** muestra el puesto, los puntos de cada ronda y el total acumulado. Se reordena en directo mientras se juega.
- Los empates comparten puesto. Al terminar la última ronda se resalta al campeón (o campeones).
- Tras cada Game Over, el juego indica a quién le toca y espera a `Enter` o al botón.
- Los puntajes se guardan en el navegador (`localStorage`). Si se recarga a media partida, ese jugador repite su turno; lo mismo ocurre con _Reiniciar_ desde la pausa.
- **Nuevo torneo** borra los puntajes (a medio torneo pide confirmación). El récord `BEST` se conserva.

### Aspecto y efectos visuales

- **Bloques con bisel, brillo y halo**, marco de neón animado alrededor del tablero y fondo con degradados y piezas que caen despacio.
- **Caída suave**: la pieza se desliza entre filas y, al limpiar líneas, las filas superiores bajan animadas.
- **Efectos de juego**: estela y sacudida en el _hard drop_, destello al fijar la pieza, barrido y partículas al limpiar líneas, textos flotantes (`LÍNEA`, `DOBLE`, `TRIPLE`, `¡TETRIS!`) y onda al subir de nivel.
- **Aviso de peligro**: cuando la pila llega a la parte alta, el marco y el borde superior parpadean en rojo.
- **Panel lateral**: puntuación, récord, líneas, nivel (con barra de progreso hacia el siguiente) y siguiente pieza en tarjetas de cristal.
- **Adaptable**: el tablero se escala al alto de la ventana (sin scroll en portátiles) y se dibuja nítido en pantallas HiDPI. Respeta `prefers-reduced-motion` (sin sacudidas, partículas ni animaciones de fondo).

---

## Cómo ejecutar el juego

No hay nada que instalar ni compilar. Tienes dos opciones:

### Opción 1: abrir el archivo directamente

```bash
open index.html        # macOS
xdg-open index.html    # Linux
start index.html       # Windows
```

### Opción 2: servidor local (recomendado)

Cualquier servidor estático funciona. Algunos ejemplos:

```bash
# Con Python 3
python3 -m http.server 8000

# Con Node.js (npx)
npx serve .

# Con PHP
php -S localhost:8000
```

Después abre `http://localhost:8000` en el navegador.

---

## Controles

| Tecla     | Acción                            |
| --------- | --------------------------------- |
| `←` / `→` | Mover la pieza horizontalmente    |
| `↑` o `X` | Rotar la pieza en sentido horario |
| `↓`       | Soft drop (bajar más rápido)      |
| `Espacio` | Hard drop (caída instantánea)     |
| `P`       | Pausar / reanudar                 |
| `Enter`   | Empezar el turno                  |

---

## Cómo funciona

El juego se compone de tres archivos que cooperan:

### 1. `index.html`

Define la estructura visual:

- Un `<canvas id="board">` de **300 × 600** píxeles lógicos donde se renderiza el tablero, dentro de un marco (`.board-frame`). El script ajusta después su resolución real a la pantalla.
- Un panel lateral con `SCORE`, `BEST`, `LINES`, `LEVEL` (más su barra de progreso), vista de la siguiente pieza y la lista de controles.
- Un panel de **clasificación** del torneo (a la izquierda, o encima del tablero en ventanas estrechas).
- Un overlay, dentro del marco del tablero, para el turno pendiente, la **PAUSA**, el **GAME OVER** y el campeón.
- Capas decorativas de fondo (`.bg-glow` y `#bg-pieces`) y el título con una letra de color por pieza.

### 2. `style.css`

Aporta el aspecto visual con estética _neón / cristal_: temas oscuro y claro definidos con variables CSS, tarjetas con _backdrop blur_, borde del tablero con `conic-gradient` animado (`@property --angle`), overlays con entrada animada y diseño adaptable (`--board-w` escala el tablero según el alto de la ventana). El canvas lee de estas variables los colores de su cuadrícula, fondo y halos (`applyTheme`).

### 3. `game.js`

Contiene toda la lógica del juego. A grandes rasgos:

- **Modelo del tablero**: una matriz `ROWS × COLS` donde cada celda guarda `0` (vacía) o un índice de color (1–7) que identifica la pieza.
- **Piezas**: definidas como matrices cuadradas. Para rotar se calcula la transposición + reverso de filas (`rotateCW`).
- **Detección de colisiones** (`collide`): comprueba que ninguna celda de la pieza salga del tablero ni se solape con bloques ya fijados.
- **Wall kicks** (`tryRotate`): si la rotación choca, intenta desplazar la pieza ±1 y ±2 columnas antes de descartar el giro.
- **Game loop** (`loop`): basado en `requestAnimationFrame`, acumula el tiempo transcurrido y baja la pieza una fila cuando se supera `dropInterval`.
- **Limpieza de líneas** (`clearLines`): localiza las filas completas, las elimina y añade filas vacías en la cima; devuelve cuántas eliminó. `rowShift` guarda cuánto les falta por bajar a las filas supervivientes para animar el descenso.
- **Puntuación**: usa la tabla clásica `[0, 100, 300, 500, 800]` multiplicada por el nivel actual; el hard drop suma 2 puntos por celda recorrida y el soft drop 1 punto por fila.
- **Nivel y velocidad**: el nivel sube cada 10 líneas; la velocidad de caída se calcula como `max(100, 1000 − (level − 1) × 90)` milisegundos.
- **Ghost piece** (`ghostY`): proyecta la posición final de la pieza actual hacia abajo y dibuja su contorno (`drawGhost`).
- **Sprites de bloque** (`getSprite`): cada color se pinta una sola vez (cuerpo con bisel y capa de halo) y se reutiliza; `draw()` pinta primero todos los halos y luego los cuerpos. El fondo del tablero (`buildBoardBg`) también se pre-renderiza.
- **Resolución** (`fitCanvas`): fija el tamaño interno del canvas a un número entero de píxeles por celda según su tamaño en pantalla y el `devicePixelRatio`.
- **Efectos** (`fx`, `updateFx`, `drawFx`): partículas, destellos, estelas, textos flotantes y sacudida. Son puramente visuales: la lógica sigue usando `current` y `board`. La posición suavizada de la pieza (`view`) solo se usa para dibujar.
- **Torneo**: `results` guarda las puntuaciones en orden de juego (clave `tetris-tournament`); de ahí se deducen el turno, la ronda y la clasificación (`standings`, `renderStandings`).
- **Récord**: `best` se lee y se guarda en `localStorage` (clave `tetris-best`); `init()` no lo reinicia.

### Flujo del juego

```
prepareTurn()                       → muestra a quién le toca y espera
  ↓  Enter / botón
init()
  ├─ resetGame()
  │    ├─ createBoard()             → matriz vacía
  │    ├─ next = randomPiece()
  │    └─ spawn()                   → mueve next a current y genera nueva next
  └─ requestAnimationFrame(loop)
        ↓
   loop(timestamp)
     ├─ acumula dt
     ├─ si dt ≥ dropInterval → baja la pieza o llama a lockPiece()
     ├─ updateFx(dt)  (partículas, filas que caen, pieza suavizada…)
     ├─ draw()  (fondo + halos + ghost + bloques + efectos)
     └─ requestAnimationFrame(loop)   (solo si la partida no ha terminado)

   keydown → mover / rotar / soft-drop / hard-drop / pausa
```

Cuando una pieza recién generada ya colisiona al aparecer (`spawn`), se dispara `endGame()`: suma la puntuación al torneo y muestra el **Game Over** con el siguiente turno, o el campeón.

---

## Tecnologías

- **HTML5** — marcado y dos elementos `<canvas>` (tablero y vista previa).
- **CSS3** — _flexbox_ y _grid_, variables de color, `backdrop-filter`, `box-shadow`, `conic-gradient`, `@property`, `color-mix()`, animaciones `@keyframes` y _media queries_.
- **JavaScript (ES6+) vanilla** — `const`/`let`, _arrow functions_, _spread operator_, `Array.from`, _template literals_…
- **Canvas 2D API** — para todo el renderizado del juego (sprites en _canvas_ fuera de pantalla, degradados, composición aditiva).
- **`requestAnimationFrame`** — para el bucle de juego sincronizado con el navegador.

**Sin dependencias.** No hay `package.json`, ni bundler, ni transpilador.

---

## Estructura del proyecto

```
claude-tetris/
├── index.html      # Estructura del DOM y canvas
├── style.css       # Estilos, temas oscuro/claro y diseño adaptable
├── game.js         # Lógica del Tetris, torneo, render y efectos
├── README.md
├── CLAUDE.md       # Guía de la arquitectura para Claude Code
└── .github/
    └── workflows/  # Automatizaciones con Claude
```

---

## Publicación y automatización

El juego se publica con **GitHub Pages** en <https://fmossi.github.io/claude-tetris/> a partir de la rama `main`.

En `.github/workflows/` hay tres flujos de GitHub Actions, que usan el secreto `CLAUDE_CODE_OAUTH_TOKEN`:

| Archivo                   | Cuándo se ejecuta                                          | Qué hace                                        |
| ------------------------- | ---------------------------------------------------------- | ----------------------------------------------- |
| `claude.yml`              | Al mencionar `@claude` en un issue, comentario o revisión  | Atiende la petición                             |
| `claude-code-review.yml`  | Al abrir o actualizar un pull request                      | Revisa el código                                |
| `claude-issue-triage.yml` | Al abrir o editar un issue, o a mano                       | Pone etiquetas y publica un diagnóstico inicial |

---

## Personalización

Algunos parámetros fáciles de tunear en `game.js`:

| Constante      | Significado                              | Por defecto           |
| -------------- | ---------------------------------------- | --------------------- |
| `COLS`         | Columnas del tablero                     | `10`                  |
| `ROWS`         | Filas del tablero                        | `20`                  |
| `BLOCK`        | Tamaño en píxeles de cada celda          | `30`                  |
| `COLORS`       | Paleta de colores por tipo de pieza      | 7 colores             |
| `NEXT_BLOCK`   | Tamaño de celda de la vista previa       | `26`                  |
| `PLAYERS`      | Nombres de los jugadores, por turno      | 3 jugadores           |
| `ROUNDS`       | Rondas del torneo                        | `3`                   |
| `LINE_SCORES`  | Puntos por 1, 2, 3 o 4 líneas eliminadas | `[0,100,300,500,800]` |
| `dropInterval` | Velocidad inicial de caída en ms         | `1000`                |

`dropInterval` no es una constante: su valor inicial se asigna en `resetGame()` y la fórmula por nivel está en `clearLines()`.

Si cambias el número de jugadores, ajusta también `repeat(3, …)` en `#standings-list` (`style.css`), y empieza un torneo nuevo para no mezclar puntajes.

> Si cambias `COLS`, `ROWS` o `BLOCK`, recuerda ajustar también `width` y `height` del `<canvas id="board">` en `index.html` para que coincida (`COLS × BLOCK` × `ROWS × BLOCK`) y la proporción `1:2` de `--board-w` en `style.css`.

Los colores de los temas están en las variables CSS de `style.css` (`:root` y `[data-theme="light"]`); el canvas lee de ellas `--grid`, `--cell-alt`, `--board-top`, `--board-bottom`, `--glow`, `--flash`, `--accent` y `--danger`, así que cada tema debe definirlas todas.

---

## Licencia

Proyecto de uso libre con fines educativos y de práctica.
