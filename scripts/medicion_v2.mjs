// Medición de la segunda iteración (Trabajo 6). Uso: node medicion_v2.mjs <carpeta_salida>
// Requiere: playwright y axe-core (npm i playwright axe-core@4.14.1) y Google Chrome.
import { chromium } from 'playwright';
import fs from 'fs'; import http from 'http'; import path from 'path'; import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const dir = path.dirname(fileURLToPath(import.meta.url));
const portal = process.env.PORTAL || path.join(dir,'..','portal');
const out = process.argv[2] || path.join(dir, 'salida'); fs.mkdirSync(out, { recursive: true });
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const PORT = 8131;
const srv = http.createServer((q, r) => { fs.readFile(path.join(portal, q.url.split('?')[0]), (e, d) => { if (e) { r.writeHead(404); r.end() } else { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(d) } }) }).listen(PORT);
const url = v => `http://localhost:${PORT}/${v}.html`;
const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const CTX = {
  C1: { viewport: { width: 1280, height: 800 } },
  C2: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, red: true },
  C3: { viewport: { width: 640, height: 400 }, deviceScaleFactor: 2 } // equivale a zoom 200 % en una ventana de 1280×800
};
async function nueva(ctx) {
  const { red, ...o } = CTX[ctx]; const c = await b.newContext(o); const p = await c.newPage();
  if (red) { const cdp = await c.newCDPSession(p); await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 400 * 1024 / 8, uploadThroughput: 400 * 1024 / 8 }); }
  return { c, p };
}
const R = {};
for (const v of ['antes', 'despues']) {
  R[v] = {};
  // axe en C1 y C2
  for (const ctx of ['C1', 'C2']) {
    const { c, p } = await nueva(ctx); await p.goto(url(v)); await p.evaluate(axeSrc);
    const a = await p.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } }));
    const s = { critical: 0, serious: 0, moderate: 0, minor: 0 }; a.violations.forEach(x => s[x.impact]++);
    R[v]['axe_' + ctx] = { resumen: s, reglas: a.violations.map(x => ({ id: x.id, impact: x.impact, nodos: x.nodes.length })), aprobadas: a.passes.length };
    await c.close();
  }
  // Zoom 200 % (C3) y reflujo 320 px
  { const { c, p } = await nueva('C3'); await p.goto(url(v)); R[v].zoom200 = await p.evaluate(() => ({ anchoContenido: document.documentElement.scrollWidth, anchoVentana: document.documentElement.clientWidth })); await p.screenshot({ path: path.join(out, `zoom200_${v}.png`), fullPage: false }); await c.close(); }
  { const c = await b.newContext({ viewport: { width: 320, height: 640 } }); const p = await c.newPage(); await p.goto(url(v)); R[v].reflujo320 = await p.evaluate(() => ({ anchoContenido: document.documentElement.scrollWidth, anchoVentana: document.documentElement.clientWidth })); await c.close(); }
  // 1.4.12 Espaciado del texto: se aplican los valores de WCAG y se buscan textos recortados
  { const { c, p } = await nueva('C1'); await p.goto(url(v));
    await p.addStyleTag({ content: '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}' });
    R[v].espaciadoTexto = await p.evaluate(() => { const rec = []; document.querySelectorAll('body *').forEach(e => { const cs = getComputedStyle(e); if (e.offsetParent === null) return; if ((cs.overflow === 'hidden' || cs.overflowX === 'hidden' || cs.overflowY === 'hidden') && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) rec.push(e.tagName + '.' + e.className) }); return { recortados: rec.length, detalle: rec, desbordeHorizontal: document.documentElement.scrollWidth > document.documentElement.clientWidth } });
    await c.close(); }
  // 2.4.3 Orden del foco y foco visible
  { const { c, p } = await nueva('C1'); await p.goto(url(v)); const orden = [];
    for (let i = 0; i < 16; i++) { await p.keyboard.press('Tab'); const e = await p.evaluate(() => { const a = document.activeElement; if (!a || a === document.body) return null; const r = a.getBoundingClientRect(); return { el: a.tagName.toLowerCase() + (a.id ? '#' + a.id : ''), texto: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 30), y: Math.round(r.top + window.scrollY) } }); if (e && !orden.find(o => o.el === e.el)) orden.push(e) }
    R[v].ordenFoco = { orden, sigueOrdenVisual: orden.every((o, i) => i === 0 || o.y >= orden[i - 1].y - 2) };
    await c.close(); }
  // 2.1.2 Sin trampa de foco: abrir diálogo y salir con Escape
  if (v === 'despues') { const { c, p } = await nueva('C1'); await p.goto(url(v)); await p.focus('#del'); await p.keyboard.press('Enter'); const abierto = await p.evaluate(() => !!document.querySelector('dialog[open]')); await p.keyboard.press('Escape'); R[v].trampaFoco = { dialogoAbierto: abierto, cierraConEscape: await p.evaluate(() => !document.querySelector('dialog[open]')) }; await c.close(); }
  // 2.2.1 y 4.1.3: plazo de cancelación ampliable y contador fuera de la región viva
  if (v === 'despues') { const { c, p } = await nueva('C1'); await p.clock.install(); await p.goto(url(v));
    await p.fill('#sum', '12345678'); await p.fill('#monto', '45.50'); await p.fill('#tar', '4242424242424242'); await p.click('text=Revisar pago'); await p.click('#conf');
    const vivo = await p.evaluate(() => !!document.getElementById('seg').closest('[role=status],[role=alert],[aria-live]'));
    await p.clock.runFor(10500); const aviso20 = await p.textContent('#aviso'); const seg20 = await p.textContent('#seg');
    await p.click('#mas'); const tras = await p.textContent('#seg');
    await p.screenshot({ path: path.join(out, 'despues_ampliar_plazo.png') });
    let veces = 0; for (let i = 0; i < 10; i++) { if (await p.isVisible('#mas')) { await p.click('#mas'); veces++ } }
    R[v].plazoCancelacion = { contadorEnRegionViva: vivo, avisoA20s: aviso20, segundosAntes: +seg20, segundosTrasAmpliar: +tras, ampliacionesPermitidas: veces + 1 };
    await c.close(); }
  // Objetivos táctiles (2.5.8)
  { const { c, p } = await nueva('C2'); await p.goto(url(v)); R[v].objetivosMenores24 = await p.evaluate(() => [...document.querySelectorAll('a,button,input,select,.btn')].filter(e => e.offsetParent !== null).map(e => { const r = e.getBoundingClientRect(); return { t: (e.innerText || e.id).trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height) } }).filter(o => o.w < 24 || o.h < 24)); await c.close(); }
}
// Tareas críticas en los tres contextos (puntero o toque)
async function tarea(v, T, p, teclado) {
  const t0 = Date.now(); await p.goto(url(v));
  const tab = async (sel, max = 30) => { for (let i = 0; i < max; i++) { await p.keyboard.press('Tab'); if (await p.evaluate(s => !!document.activeElement && document.activeElement.matches(s), sel)) return true } return false };
  const act = async (sel) => { if (teclado) { if (!await tab(sel)) return false; await p.keyboard.press('Enter'); return true } const l = p.locator(sel).first(); if (!await l.isVisible()) return false; await l.click(); return true };
  const escribe = async (sel, val) => { if (teclado) { if (!await tab(sel)) return false; await p.keyboard.type(val); return true } await p.fill(sel, val); return true };
  let ok = false, confirmacion = null;
  try {
    if (T === 'T1' || T === 'T2') {
      if (T === 'T2') { await act(v === 'antes' ? '.btn:not(.red)' : 'button[type=submit]'); }
      await escribe('#sum', '12345678'); await escribe('#monto', '45.50'); await escribe('#tar', '4242424242424242');
      if (v === 'antes') { if (await act('.btn:not(.red)')) ok = await p.evaluate(() => document.getElementById('ok').style.display === 'block'); confirmacion = false }
      else { if (await act('button[type=submit]')) { confirmacion = await p.isVisible('#conf'); if (await act('#conf')) ok = await p.isVisible('#hecho') } }
    } else {
      if (v === 'antes') { if (await act('.btn.red')) ok = /eliminada/.test(await p.textContent('#del')); confirmacion = false }
      else { if (await act('#del')) { confirmacion = await p.evaluate(() => !!document.querySelector('dialog[open]')); if (await act('#si')) ok = /eliminada/.test(await p.textContent('#delmsg')) } }
    }
  } catch (e) { ok = false }
  return { ok, ms: Date.now() - t0, confirmacion };
}
R.tareas = {};
for (const ctx of ['C1', 'C2', 'C3']) for (const v of ['antes', 'despues']) for (const T of ['T1', 'T2', 'T3']) { const { c, p } = await nueva(ctx); R.tareas[`${ctx}_${v}_${T}`] = await tarea(v, T, p, false); await c.close(); }
R.teclado = {};
for (const v of ['antes', 'despues']) for (const T of ['T1', 'T2', 'T3']) { const { c, p } = await nueva('C1'); R.teclado[`${v}_${T}`] = await tarea(v, T, p, true); await c.close(); }
fs.writeFileSync(path.join(out, 'medicion_v2.json'), JSON.stringify(R, null, 1));
await b.close(); srv.close();
console.log(JSON.stringify(R, null, 1));
