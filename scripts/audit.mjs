import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs'; import http from 'http'; import path from 'path';
const root='/home/claude/t6/portal';
const srv=http.createServer((q,r)=>{const f=path.join(root,q.url.split('?')[0]);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'content-type':'text/html; charset=utf-8'});r.end(d)}})}).listen(8123);
const axeSrc=fs.readFileSync('/home/claude/t6/tools/node_modules/axe-core/axe.min.js','utf8');
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const res={};
for(const v of ['antes','despues']){
  res[v]={};
  for(const [ctx,vp,mobile] of [['escritorio',{width:1280,height:800},false],['movil360',{width:360,height:740},true]]){
    const c=await b.newContext({viewport:vp,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1});
    const p=await c.newPage();
    const t0=Date.now();
    await p.goto(`http://localhost:8123/${v}.html`);
    await p.evaluate(axeSrc);
    const a=await p.evaluate(()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}}));
    const sum={critical:0,serious:0,moderate:0,minor:0};
    a.violations.forEach(x=>sum[x.impact]++);
    res[v][ctx]={violaciones:a.violations.map(x=>({id:x.id,impact:x.impact,nodos:x.nodes.length,help:x.help,tags:x.tags.filter(t=>t.startsWith('wcag')&&/\d/.test(t))})),resumen:sum,pasadas:a.passes.length,incompletas:a.incomplete.length,noAplica:a.inapplicable.length,
      // reflow
      scrollW:await p.evaluate(()=>document.documentElement.scrollWidth),clientW:await p.evaluate(()=>document.documentElement.clientWidth)};
    await c.close();
  }
  // reflow 320 px
  const c=await b.newContext({viewport:{width:320,height:640}});const p=await c.newPage();await p.goto(`http://localhost:8123/${v}.html`);
  res[v].reflow320={scrollW:await p.evaluate(()=>document.documentElement.scrollWidth),clientW:await p.evaluate(()=>document.documentElement.clientWidth)};
  await c.close();
  // zoom 200% ~ viewport 640 css px
  const c2=await b.newContext({viewport:{width:640,height:400}});const p2=await c2.newPage();await p2.goto(`http://localhost:8123/${v}.html`);
  res[v].zoom200={scrollW:await p2.evaluate(()=>document.documentElement.scrollWidth),clientW:await p2.evaluate(()=>document.documentElement.clientWidth)};
  await c2.close();
  // viewport zoom permitido
  const c3=await b.newContext();const p3=await c3.newPage();await p3.goto(`http://localhost:8123/${v}.html`);
  res[v].viewportMeta=await p3.evaluate(()=>document.querySelector('meta[name=viewport]').content);
  // teclado: tabs hasta alcanzar botones; foco visible
  const stops=[];
  for(let i=0;i<14;i++){await p3.keyboard.press('Tab');const s=await p3.evaluate(()=>{const e=document.activeElement;if(!e||e===document.body)return null;const cs=getComputedStyle(e);return {tag:e.tagName.toLowerCase(),txt:(e.innerText||e.id||'').slice(0,30),outline:cs.outlineStyle+' '+cs.outlineWidth,shadow:cs.boxShadow!=='none'}});stops.push(s)}
  res[v].tabStops=stops.filter(Boolean);
  const focusables=await p3.evaluate(()=>[...document.querySelectorAll('input,select,button,a[href],[onclick]')].map(e=>({tag:e.tagName.toLowerCase(),cls:e.className,onclick:e.hasAttribute('onclick'),tab:e.tabIndex,txt:(e.innerText||e.id||'').slice(0,25)})));
  res[v].interactivos=focusables;
  // objetivos tactiles
  res[v].targets=await p3.evaluate(()=>[...document.querySelectorAll('input,select,button,.btn,a')].map(e=>{const r=e.getBoundingClientRect();return {t:(e.innerText||e.id||e.tagName).slice(0,20),w:Math.round(r.width),h:Math.round(r.height)}}));
  await c3.close();
  // Tarea critica solo teclado y con red lenta movil
  const cm=await b.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true});const pm=await cm.newPage();
  const cdp=await cm.newCDPSession(pm);await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:400,downloadThroughput:50*1024/8*8/8,uploadThroughput:20*1024/8,connectionType:'cellular3g'});
  const t0=Date.now();await pm.goto(`http://localhost:8123/${v}.html`);const carga=Date.now()-t0;
  res[v].redLenta={cargaMs:carga};
  await cm.close();
}
// Tareas por teclado
async function tareaTeclado(v){
  const c=await b.newContext({viewport:{width:1280,height:800}});const p=await c.newPage();await p.goto(`http://localhost:8123/${v}.html`);
  const log={};
  // Tarea T1: completar formulario solo con teclado y pagar
  const tabTo=async(sel,max=30)=>{for(let i=0;i<max;i++){await p.keyboard.press('Tab');if(await p.evaluate(s=>document.activeElement&&document.activeElement.matches(s),sel))return true}return false};
  const ok1=await tabTo('#sum');await p.keyboard.type('12345678');
  const ok2=await tabTo('#monto');await p.keyboard.type('45.50');
  const ok3=await tabTo('#tar');await p.keyboard.type('4242424242424242');
  // intentar llegar al boton Pagar con Tab
  let btn=false;
  for(let i=0;i<6;i++){await p.keyboard.press('Tab');const t=await p.evaluate(()=>document.activeElement&&document.activeElement!==document.body?(document.activeElement.innerText||'').trim():'');if(/Pagar|Revisar pago/.test(t)){btn=true;break}}
  if(btn){await p.keyboard.press('Enter');}
  await p.waitForTimeout(300);
  let paso=await p.evaluate(()=>({resumen:document.getElementById('resumen')?getComputedStyle(document.getElementById('resumen')).display:'n/a',ok:(document.getElementById('ok')||{style:{}}).style.display}));
  log.T1={camposAlcanzables:ok1&&ok2&&ok3,botonAlcanzable:btn,estado:paso};
  if(v==='despues'&&btn){const clicked=await tabTo('#conf');if(clicked){await p.keyboard.press('Enter');await p.waitForTimeout(300);log.T1.confirmado=await p.evaluate(()=>getComputedStyle(document.getElementById('hecho')).display==='block');}}
  if(v==='antes')log.T1.confirmado=paso.ok==='block';
  // T2: eliminar tarjeta (accion irreversible)
  const c2=await b.newContext();const q=await c2.newPage();await q.goto(`http://localhost:8123/${v}.html`);
  let alc=false;for(let i=0;i<20;i++){await q.keyboard.press('Tab');const t=await q.evaluate(()=>document.activeElement&&document.activeElement!==document.body?(document.activeElement.innerText||'').trim():'');if(/Eliminar/.test(t)){alc=true;break}}
  if(alc){await q.keyboard.press('Enter');await q.waitForTimeout(300)}
  log.T2={botonEliminarAlcanzable:alc,dialogoConfirmacion:await q.evaluate(()=>!!document.querySelector('dialog[open]')),eliminadoSinConfirmar:await q.evaluate(()=>/eliminada/i.test(document.getElementById('delmsg')?.innerText||document.getElementById('del')?.innerText||'')&&!document.querySelector('dialog[open]'))};
  await c.close();await c2.close();return log;
}
res.antes.teclado=await tareaTeclado('antes');res.despues.teclado=await tareaTeclado('despues');
// Arbol de accesibilidad (aprox. lector de pantalla)
for(const v of ['antes','despues']){const c=await b.newContext();const p=await c.newPage();await p.goto(`http://localhost:8123/${v}.html`);res[v].arbolA11y=await p.locator('body').ariaSnapshot();await c.close()}
fs.writeFileSync('/home/claude/t6/out/axe_playwright.json',JSON.stringify(res,null,1));
await b.close();srv.close();
console.log(JSON.stringify({antes:{esc:res.antes.escritorio.resumen,mov:res.antes.movil360.resumen,reflow:res.antes.reflow320,zoom:res.antes.zoom200,kb:res.antes.teclado},despues:{esc:res.despues.escritorio.resumen,mov:res.despues.movil360.resumen,reflow:res.despues.reflow320,zoom:res.despues.zoom200,kb:res.despues.teclado}},null,1));
