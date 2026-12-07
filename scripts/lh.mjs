import lighthouse from 'lighthouse';import * as cl from 'chrome-launcher';import fs from 'fs';import http from 'http';import path from 'path';
const root='/home/claude/t6/portal';
const srv=http.createServer((q,r)=>{fs.readFile(path.join(root,q.url.split('?')[0]),(e,d)=>{if(e){r.writeHead(404);r.end()}else{r.writeHead(200,{'content-type':'text/html; charset=utf-8'});r.end(d)}})}).listen(8124);
const out={};
for(const v of ['antes','despues']){
 const ch=await cl.launch({chromePath:'/usr/bin/google-chrome',chromeFlags:['--headless=new','--no-sandbox']});
 const r=await lighthouse(`http://localhost:8124/${v}.html`,{port:ch.port,onlyCategories:['accessibility'],output:'json',formFactor:'mobile',screenEmulation:{mobile:true,width:360,height:740,deviceScaleFactor:2,disabled:false}});
 const a=r.lhr.audits;
 out[v]={score:Math.round(r.lhr.categories.accessibility.score*100),fallidas:Object.values(a).filter(x=>x.score===0&&x.scoreDisplayMode==='binary').map(x=>x.id),version:r.lhr.lighthouseVersion};
 await ch.kill();
}
fs.writeFileSync('/home/claude/t6/out/lighthouse.json',JSON.stringify(out,null,1));srv.close();console.log(JSON.stringify(out,null,1));
