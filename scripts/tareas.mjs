import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
import fs from 'fs'; import http from 'http'; import path from 'path';
const root='/home/claude/t6/portal';
const srv=http.createServer((q,r)=>{fs.readFile(path.join(root,q.url.split('?')[0]),(e,d)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'content-type':'text/html; charset=utf-8'});r.end(d)}})}).listen(8125);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const out={};
for(const v of ['antes','despues']){
 const c=await b.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:2});const p=await c.newPage();
 const cdp=await c.newCDPSession(p);await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:400,downloadThroughput:400*1024/8,uploadThroughput:400*1024/8});
 const T=[];
 // T1 pagar
 let t=Date.now();await p.goto(`http://localhost:8125/${v}.html`);
 await p.screenshot({path:`/home/claude/t6/out/${v}_movil_inicio.png`});
 await p.fill('#sum','12345678');await p.fill('#monto','45.50');await p.fill('#tar','4242424242424242');
 if(v==='antes'){await p.locator('.btn',{hasText:'Pagar'}).tap();await p.waitForTimeout(200);T.push({tarea:'T1 Pagar un recibo',ok:await p.evaluate(()=>document.getElementById('ok').style.display==='block'),ms:Date.now()-t})}
 else{await p.getByRole('button',{name:'Revisar pago'}).tap();await p.getByRole('button',{name:'Confirmar pago'}).tap();await p.waitForTimeout(200);T.push({tarea:'T1 Pagar un recibo',ok:await p.getByText('Pago registrado').first().isVisible(),ms:Date.now()-t});await p.screenshot({path:`/home/claude/t6/out/${v}_movil_pago.png`})}
 // T2 corregir error: recarga y enviar vacío, luego completar
 t=Date.now();await p.goto(`http://localhost:8125/${v}.html`);
 if(v==='antes'){await p.locator('.btn',{hasText:'Pagar'}).tap();const m=await p.locator('#msg').innerText();await p.fill('#sum','12345678');await p.fill('#monto','10');await p.fill('#tar','4242424242424242');await p.locator('.btn',{hasText:'Pagar'}).tap();await p.waitForTimeout(200);T.push({tarea:'T2 Corregir un error de datos',ok:await p.evaluate(()=>document.getElementById('ok').style.display==='block'),ms:Date.now()-t,mensaje:m})}
 else{await p.getByRole('button',{name:'Revisar pago'}).tap();const m=await p.locator('#e-sum').innerText();await p.screenshot({path:`/home/claude/t6/out/${v}_movil_error.png`});await p.getByLabel('Número de suministro').fill('12345678');await p.getByLabel('Monto en soles').fill('10');await p.getByLabel('Número de tarjeta de prueba').fill('4242424242424242');await p.getByRole('button',{name:'Revisar pago'}).tap();await p.getByRole('button',{name:'Confirmar pago'}).tap();await p.waitForTimeout(200);T.push({tarea:'T2 Corregir un error de datos',ok:await p.getByText('Pago registrado').first().isVisible(),ms:Date.now()-t,mensaje:m})}
 // T3 eliminar tarjeta (irreversible)
 t=Date.now();await p.goto(`http://localhost:8125/${v}.html`);
 if(v==='antes'){await p.locator('.btn.red').tap();await p.waitForTimeout(100);T.push({tarea:'T3 Eliminar tarjeta guardada',ok:await p.locator('#del').innerText()==='Tarjeta eliminada',ms:Date.now()-t,confirmacion:false})}
 else{await p.getByRole('button',{name:'Eliminar tarjeta guardada'}).tap();const dlg=await p.locator('dialog[open]').count();await p.screenshot({path:`/home/claude/t6/out/${v}_movil_dialogo.png`});await p.getByRole('button',{name:'Sí, eliminar'}).tap();T.push({tarea:'T3 Eliminar tarjeta guardada',ok:await p.locator('#delmsg').innerText()==='Tarjeta eliminada.',ms:Date.now()-t,confirmacion:dlg===1})}
 out[v]=T;await c.close();
}
fs.writeFileSync('/home/claude/t6/out/tareas_movil.json',JSON.stringify(out,null,1));console.log(JSON.stringify(out,null,1));
await b.close();srv.close();
