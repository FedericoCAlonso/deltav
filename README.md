# Calculadora eléctrica IEBA (v1)

PWA **offline-first**, instalable y sin backend diseñada para electricistas profesionales de **CABA/AMBA**, optimizada para operar en obra con **una sola mano** mientras la otra sostiene un instrumento de medición. Interfaz y documentación de código en español (`es-AR`, coma decimal).

---

## Alcance de la v1

- **Módulo activo**: **Medición de lazo y caída de tensión**.
- **Arquitectura preparada para crecer**: registro modular (`src/model/modulos/registro.ts`) listo para sumar módulos futuros de _Diseño de circuitos_, _Certificación y protocolos_ y _Detección de fallas_ sin acoplar el núcleo de cálculo.

### Capacidades implementadas

1. **Circuito**: secciones independientes para **Fase**, **Neutro** y **Tierra (PE)** (con aviso automático cuando `S_PE` es menor que los activos), material (`Cu` / `Al`), largo como **rango `[mín; máx]`**, temperatura ambiente como rango, tensión nominal, corriente, `cos(φ)`, monofásico (`220 V`) o trifásico (`380 V`).
2. **Caída de tensión esperada**: expresada como intervalo en `V` y `%`, **con y sin corrección por temperatura**.
3. **Resistencia de lazo esperada**: por conductor y de lazo ida y vuelta para cualquier par de conductores.
4. **Flujo guiado de medición (circuito desenergizado)**: selección flexible de qué par se está midiendo (_«Línea y Neutro»_, _«Línea 1 y Línea 2»_, _«Neutro y Tierra»_, etc.), asignación del juego de puentes calibrado usado, múltiples repeticiones reponiendo puntas/puente y **despeje individual** mediante tres sumas (`R_A = (a + b - c) / 2` y análogas).
5. **Controles de coherencia**:
   - Relación `R_PE / R_F` frente a `S_F / S_PE` (independiente del largo y temperatura).
   - Comparación Fase vs Neutro cuando tienen igual sección.
   - Estimación del largo real a partir de `R_F` y `R_N`.
   - Linealidad de la resistencia en varios puntos del recorrido (soporta distancia **acumulada desde tablero** o **tramo incremental**), regresión `R(x) = R_0 + m·x`, `R²` y detección de saltos compatibles con empalmes flojos.
6. **Perfil de instrumento**: exactitud `±(% de lectura + dígitos)`, resolución, conexión `2` o `4` hilos, corriente de ensayo, valor y deriva de cero. Inicia con un perfil genérico editable de 2 hilos con regulación de cero.
7. **Calibración de juegos de puentes**: cada juego (ficha, cocodrilos, terminales) guarda resistencia y dispersión sobre toma/barra patrón, historial cronológico y aviso automático al derivar del valor original.

---

## Honestidad metrológica y reglas normativas

- **Método de incertidumbre (híbrido Intervalos + GUM `k = 2`)**:
  - _Magnitudes esperadas_: aritmética estricta de intervalos sobre rangos físicos (`[L_mín; L_máx]`, `[T_mín; T_máx]`, tolerancias opcionales).
  - _Magnitudes medidas_: evaluación GUM combinando en cuadratura Tipo A (dispersión de repeticiones con ajuste `t`-Student para muestras pequeñas + dispersión del puente) y Tipo B (especificación `±(% + dígitos)` con distribución rectangular `/ √3` + deriva residual del cero en 2 hilos).
  - _Despeje de 3 pares_: propagación analítica `u(R_k) = ½·√(u_a² + u_b² + u_c²)`.
  - _Cifras significativas_: formateo `es-AR` ajustando los decimales a la incertidumbre expandida (2 cifras significativas si el primer dígito es 1 o 2; 1 cifra si es 3–9).
- **Tres zonas de interpretación**:
  - **Compatible con lo esperado**: intervalo medido contenido en el esperado (más margen editable).
  - **No concluyente**: intervalos solapados; la app indica explícitamente qué fuente domina la incertidumbre y qué medición concreta mejoraría la discriminación.
  - **Claramente fuera**: intervalos disjuntos; ofrece hipótesis técnicas ordenadas, cada una con la siguiente medición para confirmarla o descartarla. Nunca afirma «el circuito está bien» ni «hay una falla».
- **Panel de transparencia**: disponible en hoja inferior con fórmula, valores sustituidos y supuestos.
- **Sin valores normativos inventados de AEA 90364**: las tablas de secciones, límites de caída, ampacidades y factores nacen editables, versionadas, con campo `fuente` y marca **`A verificar`** hasta que el usuario los cargue o confirme desde su ejemplar vigente.
- **Seguridad eléctrica**: ningún criterio de seguridad (aislación, continuidad de PE, disparo de protecciones) se concluye por cálculo; la app lo plantea explícitamente como planificación de medición.

---

## Arquitectura MVVM estricta y decisiones técnicas

```
src/
├── model/            # Funciones puras, aritmética de intervalos/GUM y contratos de repositorio (cero DOM/Lit/IDB)
├── infrastructure/   # IndexedDB versionado (v1→v2), respaldo JSON, Service Worker, Storage persist, Wake Lock
├── viewmodel/        # Estado observable y comandos; cero DOM; testeado en Node puro
└── view/             # Web Components declarativos en Lit + tokens Material 3 en CSS
```

Las fronteras MVVM se verifican automáticamente en ESLint (`no-restricted-imports` y `no-restricted-globals`), junto con TypeScript en modo estricto (`noImplicitAny`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `@typescript-eslint/no-explicit-any: "error"`).

### Justificación del stack de vista y Material 3

- **Vista (`Lit`)**: Web Components estándar (~6 KB gzip), sin virtual DOM pesado, compatible con **CSP estricta** (`style-src 'self'`, sin `eval` ni estilos inline) y natural para controles táctiles propios.
- **Material 3 (tokens CSS propios en `src/view/styles/tokens-m3.css`)**: se eligieron tokens M3 propios en lugar de `@material/web` para garantizar **cero pedidos de red** (tipografía del sistema, sin Google Fonts), un bundle total muy por debajo del presupuesto, contraste reforzado para **sol directo** (tema `sol`, ratio ≥ 7:1) y soporte nativo de espejado diestro/zurdo y clases de tamaño de ventana (barra inferior `< 600 px`, riel lateral `≥ 600 px`).

### Presupuesto de tamaño

- **Límite documentado en CI (`scripts/check-budget.mjs`)**: **≤ 120 KB gzip** para la suma de todos los JS + CSS de la carga inicial.
- **Tamaño actual v1**: ~47 KB gzip (~39 % del presupuesto).

---

## UX de una sola mano y componente experimental «control en arco»

- **Zona de pulgar**: resultados e intervalos arriba; controles, chips normalizados y acciones primarias (56 dp, resto ≥ 48 dp, separación 8 dp) abajo, con espejado completo en modo **Mano izquierda**.
- **Teclado numérico propio**: anclado abajo con coma decimal `es-AR` y soporte de teclado físico.
- **Sin diálogos de confirmación**: las eliminaciones aplican de inmediato y ofrecen **Deshacer** mediante snackbar.
- **Gestos opcionales**: deslizar horizontalmente en la barra inferior de pasos (ignorando los 36 px cercanos a los bordes de pantalla para no chocar con el «atrás» del sistema) y pulsación larga para repetir la última lectura; **todo gesto tiene su botón visible equivalente**.
- **Control en arco experimental**: desactivado por defecto en _Ajustes → Experimental_. Sigue el barrido radial del pulgar desde la esquina inferior según la mano elegida, activa **ajuste fino (×0,1)** al alejar el dedo del arco, implementa semántica accesible completa (`role="slider"`, teclado y flechas con `Shift`) y ofrece alternativa visible al teclado. Incluye un **banco comparativo interno** que mide tiempo y error absoluto del teclado vs arco para decidir su activación con datos reales.

---

## Cómo correr el proyecto y las pruebas

Requisitos: Node.js ≥ 22 y npm.

```bash
# Instalar dependencias
npm install

# Desarrollo local
npm run dev

# Verificación de tipos (TypeScript estricto)
npm run typecheck

# Lint (ESLint + fronteras MVVM)
npm run lint

# Verificación de formato (Prettier)
npm run format:check

# Pruebas unitarias (incl. fast-check), ViewModels en Node puro y componentes Lit
npm run test

# Build de producción + Service Worker con precache versionado + presupuesto de tamaño
npm run build

# Servir el build de producción
npm run preview

# Pruebas E2E con Playwright (incluyendo flujo completo y modo avión / offline)
npm run test:e2e

# Pipeline completo local (equivalente a CI)
npm run ci
```

---

## Decisiones y supuestos documentados

- **Resistividad por defecto**: Cobre `ρ₂₀ = 0,0175 Ω·mm²/m`, `α₂₀ = 0,00393 °C⁻¹` (coincide con el caso de referencia `2,5 mm² / 30 m / 10 A / 220 V → 0,42 Ω, 4,2 V, 1,9 %`); Aluminio `ρ₂₀ = 0,0282 Ω·mm²/m`, `α₂₀ = 0,00403 °C⁻¹`. Ambos editables en _Ajustes_.
- **Reactancia inductiva**: despreciada en v1 (se muestra aviso automático para secciones ≥ 16 mm²).
- **Trifásico equilibrado**: caída línea-línea `ΔV = √3 · I · R_F · cos(φ)`.
- **IndexedDB**: esquema versionado (`VERSION_ESQUEMA_BD = 2`) con migración probada `v1 → v2`, solicitud de almacenamiento persistente (`navigator.storage.persist()`) y exportación/importación de copia de respaldo en JSON validado.
- **CSP estricta**: `default-src 'self'; script-src 'self'; style-src 'self'; ...; object-src 'none'`, cero solicitudes de red en tiempo de ejecución.
