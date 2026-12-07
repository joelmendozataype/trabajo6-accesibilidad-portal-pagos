# Trabajo 6: Accesibilidad, riesgo y contexto de uso

Auditoría WCAG 2.2 nivel AA, verificación en contextos de uso y control de riesgos en un portal de pagos de prueba.

Curso: Calidad de Producto de Software (IS040803), Unidad IV · Docente: Mg. Alberto Lucio Acevedo Aliaga
Equipo Kallpa QA: Zegarra Martel, Juber · Ascencio Sovero, Pamela A. · Garcia Tucto, Jorge Luis · Mendoza Taype, Joel Mesías

> El portal es un entorno de prueba construido por el equipo. No procesa pagos reales ni guarda datos personales. Las tarjetas son ficticias.

## Contenido

| Carpeta | Qué hay |
|---|---|
| `portal/` | `antes.html` (versión inicial, con fallas típicas) y `despues.html` (versión corregida) |
| `scripts/` | Guiones de medición con Playwright, axe-core y Lighthouse. `medicion_v2.mjs` es el de la segunda iteración |
| `reportes/` | Resultados crudos: axe (`axe_playwright.json`), Lighthouse (HTML y JSON), tareas (`tareas_movil.json`, `medicion_v2.json`) |
| `evidencias/` | Capturas de axe, Lighthouse, teclado, contraste, reflujo, zoom al 200 % y pantallas móviles |
| `datos/` | Lista de verificación WCAG 2.2 AA (55 criterios) y métricas con fórmulas |

## Cómo abrir el portal

```bash
cd portal
python -m http.server 8000
```

Luego abrir en Chrome:

- Versión inicial: http://localhost:8000/antes.html
- Versión corregida: http://localhost:8000/despues.html

Datos de prueba: suministro `12345678`, monto `45.50`, tarjeta `4242424242424242`.

## Cómo repetir la auditoría

1. **Lighthouse:** F12 > Lighthouse > solo Accesibilidad > Móvil > Analizar.
2. **axe DevTools:** extensión de Chrome > Scan all of my page.
3. **WAVE:** extensión de WebAIM sobre cada versión.
4. **Revisión manual:** Tab y Mayús+Tab, zoom al 200 % (Ctrl y +), ancho de 320 px, contraste con Colour Contrast Analyser.
5. **Contexto adverso:** modo móvil de 360 px y Network en Slow 3G.
6. **NVDA:** iniciar con Ctrl+Alt+N y hacer el pago (T1) solo con teclado.

Medición automática de la segunda iteración (necesita Node.js y Google Chrome):

```bash
cd scripts
npm install
node medicion_v2.mjs ../reportes/salida
```

Si Chrome no está en `/usr/bin/google-chrome`, indicar la ruta con la variable `CHROME`. Los guiones `audit.mjs`, `lh.mjs`, `shots.mjs` y `tareas.mjs` son los de la primera medición y usan rutas del entorno en el que se ejecutaron.

## Resultados principales

| Métrica | Umbral | Antes | Después |
|---|---|---|---|
| Puntaje de accesibilidad (Lighthouse) | ≥ 90 | 52 | 100 |
| Violaciones críticas o graves (axe) | 0 | 4 | 0 |
| Cumplimiento WCAG 2.2 AA (criterios aplicables) | ≥ 90 % | 42,9 % (15/35) | 100 % (37/37) |
| Operabilidad por teclado | 100 % | 0 % (0/3) | 100 % (3/3) |
| Éxito en contexto adverso (móvil con red lenta) | ≥ 80 % | 100 % (3/3) | 100 % (3/3) |
| Controles de riesgo | 100 % | 0 % (0/2) | 100 % (2/2) |

En una segunda iteración, la revisión manual encontró que el plazo de 30 s para cancelar un pago no se podía ampliar (WCAG 2.2.1), algo que axe y Lighthouse no detectaron. Se agregó el botón «Necesito más tiempo» y un aviso a los 20 s, y se volvió a medir.

Los resultados de WAVE y NVDA se registran en la hoja `Pendientes_WAVE_NVDA` de `datos/Lista_Verificacion_WCAG_y_Metricas.xlsx`.
