# Calculadora eléctrica IEBA

PWA **offline-first**, instalable y sin backend para electricistas profesionales de **CABA/AMBA**. Diseñada con **Material Design 3** para operar en obra con **una sola mano**, sin asistentes de muchos pasos: **3 datos abajo → respuesta clara arriba en 1 sola pantalla**.

- **App publicada (GitHub Pages)**: <https://federicocalonso.github.io/deltav/>

---

## Herramientas directas (1 pantalla = 1 escenario)

1. **Caída ΔV (Tensión y Corriente — tester + pinza)**:
   - _Calcular (diseño)_: sección, largo aproximado y corriente → caída esperada en `V` y `%`, tensión estimada en boca, resistencia de lazo y comparativa automática con la sección siguiente.
   - _Tablero vs Boca_: contrasta $V_{\text{tablero}}$, $V_{\text{boca}}$ e $I$, deduce los ohmios reales ($\Delta V / I$) y dice si responde al cable o hay resistencia extra.
   - _Misma boca (trabajando solo)_: contrasta $V_{\text{sin carga}}$ vs $V_{\text{con carga}}$ e $I$ en el mismo punto.
2. **Lazo Ω (Continuidad / Resistencia sin tensión)**:
   - Elegís el par (`Línea–Neutro`, `Línea–Tierra`, `Neutro–Tierra`, o pares trifásicos como `L1–L2`), ponés **1 sola lectura en Ω** y al instante ves si condice con el cable y a cuántos metros equivale.
   - _Desplegable opcional (plegado por defecto)_: si una lectura da alta, cargás las 3 sumas (`L–N`, `L–T`, `N–T`) para despejar **Fase, Neutro y Tierra** por separado y controlar la relación $R_{PE}/R_F$ independiente del largo.
3. **Fuga / MΩ (Diferencial y Megóhmetro)**:
   - _Pinza en vivo (mA)_: contrasta fuga directa abrazando `L+N` (o resta $I_L - I_N$) frente a la rampa de disparo $[0{,}5 \cdot I_{\Delta n}; 1{,}0 \cdot I_{\Delta n}]$ de diferenciales de `10 / 30 / 100 / 300 mA`.
   - _Megóhmetro sin tensión (MΩ)_: ensayo `250 / 500 / 1000 V`, soporte de fondo de escala (`> 200 MΩ`), diagnóstico diferenciado si cae `Neutro–Tierra`, `Línea–Tierra` o `Línea–Neutro`, contra referencia editable marcada _«a verificar según AEA 90364»_.
4. **Informe (Cuaderno de Obra)**:
   - Guardá cualquier cálculo o medición desde las 3 herramientas con un toque y copiá un resumen prolijo en texto (`es-AR`) listo para compartir o archivar.
5. **Ajustes, Instrumento y Tablas** _(botón en la barra superior)_:
   - Temas Claro, Oscuro y **Sol directo (alto contraste)** (también en 1 toque desde la barra superior).
   - Modo **Mano derecha / Mano izquierda** que espeja acciones y navegación.
   - Perfiles de instrumento (2 hilos con cero / 4 hilos Kelvin), calibración de juegos de puentes con historial y alertas de deriva, tablas normativas versionadas marcadas _«A verificar»_ (sin inventar valores de AEA 90364), copia de respaldo JSON offline y control en arco experimental con banco comparativo interno.

---

## Arquitectura MVVM estricta y PWA offline

- **`src/model/`**: funciones puras (aritmética de intervalos + GUM `k = 2`, cálculo de caída, lazo, despeje de 3 pares, coherencia, fuga y megóhmetro); cero DOM, cero Lit, cero IndexedDB (verificado por ESLint).
- **`src/viewmodel/`**: estado observable sin DOM, 100 % probado en Node puro.
- **`src/infrastructure/`**: IndexedDB versionado (migraciones `v1 → v2 → v3`), `navigator.storage.persist()`, Wake Lock, Service Worker con precache versionado por hash y respaldo JSON.
- **`src/view/`**: Web Components declarativos en **Lit** + tokens **Material Design 3** propios en CSS + íconos SVG locales (cero pedidos de red en runtime).
- **CSP estricta**: inyectada automáticamente en el build de producción (`vite.config.ts`) sin romper HMR en `npm run dev`.
- **Presupuesto de tamaño**: límite CI ≤ 120 KB gzip (~56 KB gzip actuales).

---

## Comandos

```bash
npm install        # Instalar dependencias
npm run dev        # Servidor de desarrollo (http://localhost:5173)
npm run ci         # TypeScript estricto + ESLint MVVM + Prettier + Vitest + Build + Presupuesto
npm run test:e2e   # Pruebas E2E con Playwright (incluye modo avión / offline)
npm run preview    # Previsualizar el build de producción PWA (http://127.0.0.1:4173)
```
