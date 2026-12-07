import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import lighthouse from 'lighthouse';import * as cl from 'chrome-launcher';
import fs from 'fs'; import http from 'http'; import path from 'path';
const root='/home/claude/t6/portal',OUT='/home/claude/t6/out/';
const srv=http.createServer((q,r)=>{fs.readFile(path.join(root,q.url.split('?')[0]),(e,d)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'content-type':'text/html; charset=utf-8'});r.end(d)}})}).listen(8130);
const axeSrc=fs.readFileSync('/home/claude/t6/tools/node_modules/axe-core/axe.min.js','utf8');
// Lighthouse HTML
for(const v of ['antes','despues']){
 const ch=await cl.launch({chromePath:'/usr/bin/google-chrome',chromeFlags:['--headless=new','--no-sandbox']});
 const r=await lighthouse(`http://localhost:8130/${v}.html`,{port:ch.port,onlyCategories:['accessibility'],output:'html',formFactor:'mobile',screenEmulation:{mobile:true,width:360,height:740,deviceScaleFactor:2,disabled:false}});
 fs.writeFileSync(`/tmp/lh_${v}.html`,r.report);await ch.kill();
}
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const v of ['antes','despues']){
 const c=await b.newContext({viewport:{width:900,height:640},deviceScaleFactor:1.5});const p=await c.newPage();
 await p.goto('file:///tmp/lh_'+v+'.html');await p.waitForTimeout(1500);
 await p.screenshot({path:OUT+`lh_${v}.png`,clip:{x:0,y:0,width:900,height:640}});await c.close();
}
// axe resaltado (antes)
{const c=await b.newContext({viewport:{width:900,height:700},deviceScaleFactor:1.5});const p=await c.newPage();
 await p.goto('http://localhost:8130/antes.html');await p.evaluate(axeSrc);
 await p.evaluate(async()=>{const a=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}});
  const colors={critical:'#d00000',serious:'#e85d04',moderate:'#7b2cbf',minor:'#555'};
  a.violations.forEach(v=>{if(v.id==='region'||v.id==='landmark-one-main'||v.id==='meta-viewport'||v.id==='html-has-lang')return;let first=true;v.nodes.forEach(n=>{const el=document.querySelector(n.target[0]);if(!el)return;const r=el.getBoundingClientRect();
   const o=document.createElement('div');o.style.cssText=`position:absolute;left:${r.left+scrollX-2}px;top:${r.top+scrollY-2}px;width:${r.width+4}px;height:${r.height+4}px;border:3px solid ${colors[v.impact]};pointer-events:none;box-sizing:border-box;z-index:99`;document.body.appendChild(o);
   if(first){first=false;const l=document.createElement('div');l.textContent=v.id+' ('+v.impact+', '+v.nodes.length+')';l.style.cssText=`position:absolute;left:${Math.max(4,r.left+scrollX)}px;top:${Math.max(0,r.top+scrollY-22)}px;background:${colors[v.impact]};color:#fff;font:bold 12px Arial;padding:2px 6px;z-index:100`;document.body.appendChild(l)}})})});
 await p.screenshot({path:OUT+'axe_antes_resaltado.png',clip:{x:0,y:0,width:900,height:560}});await c.close();}
// teclado
for(const v of ['antes','despues']){
 const c=await b.newContext({viewport:{width:900,height:700},deviceScaleFactor:1.5});const p=await c.newPage();await p.goto(`http://localhost:8130/${v}.html`);
 for(let i=0;i<12;i++){await p.keyboard.press('Tab');if(await p.evaluate(()=>document.activeElement.id==='sum'))break}
 await p.waitForTimeout(150);await p.screenshot({path:OUT+`teclado_${v}.png`,clip:{x:0,y:v==='antes'?60:100,width:900,height:420}});await c.close();
}
// reflujo
{const c=await b.newContext({viewport:{width:672,height:700},deviceScaleFactor:1.5});const p=await c.newPage();await p.goto('http://localhost:8130/antes.html');
 await p.evaluate(()=>{const l=document.createElement('div');l.style.cssText='position:absolute;left:320px;top:0;height:100%;border-left:3px dashed #d00000;z-index:99';document.body.appendChild(l);document.documentElement.style.position='relative';const t=document.createElement('div');t.textContent='Borde de pantalla a 320 px';t.style.cssText='position:absolute;left:326px;top:6px;background:#d00000;color:#fff;font:bold 13px Arial;padding:2px 6px;z-index:100';document.body.appendChild(t);l.style.height='520px'});
 await p.screenshot({path:OUT+'reflujo_antes.png',clip:{x:0,y:0,width:672,height:520}});await c.close();}
{const c=await b.newContext({viewport:{width:320,height:520},deviceScaleFactor:1.5});const p=await c.newPage();await p.goto('http://localhost:8130/despues.html');await p.screenshot({path:OUT+'reflujo_despues.png',clip:{x:0,y:0,width:320,height:520}});await c.close();}
// contraste crops
{const c=await b.newContext({viewport:{width:1000,height:800},deviceScaleFactor:2});const p=await c.newPage();
 await p.goto('http://localhost:8130/antes.html');await p.locator('.card').first().screenshot({path:OUT+'contraste_antes.png'});
 await p.goto('http://localhost:8130/despues.html');await p.locator('#paso1').screenshot({path:OUT+'contraste_despues.png'});await c.close();}
await b.close();srv.close();
