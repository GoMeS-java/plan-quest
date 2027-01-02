import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {chromium} from 'playwright';
const root=resolve('awakening-web-staging'), origin='http://127.0.0.1:18765';
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.mp3':'audio/mpeg','.wav':'audio/wav'};
const serve=port=>new Promise((res,rej)=>{
 const server=createServer(async(req,r)=>{
  try{
   const url=new URL(req.url,origin), p=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
   assert(p.startsWith(root+sep));
   r.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream','Cache-Control':'no-store'});
   r.end(await readFile(p));
  }catch{r.end();}
 });
 server.once('error',rej);server.listen(port,'127.0.0.1',()=>res(server));
});
const servers=await Promise.all([serve(18765),serve(18766)]);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:['--no-sandbox']});
try {
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Moscow'});
 await ctx.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 await ctx.addInitScript(()=>{
  const D=Date, offset=Math.max(0,+new D(2027,0,2,12)-D.now());
  window.Date=class extends D{constructor(...a){super(...(a.length?a:[D.now()+offset]));}static now(){return D.now()+offset;}};
  if(!localStorage.getItem('fixture')){localStorage.setItem('plan.store.v1','original-sentinel');localStorage.setItem('vkach.personal.store.v1','personal-sentinel');localStorage.setItem('fixture','1');}
 });
 const page=await ctx.newPage();page.on('pageerror',e=>console.log('pageerror:',e.message));
 await page.goto('http://127.0.0.1:18766/');
 assert.equal(await page.evaluate(()=>Boolean(window.PlanDB||window.VkachAwakeningLab)),false);
 assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('plan.awakening-web-staging.'))),false);
 assert.equal(await page.evaluate(()=>navigator.serviceWorker.getRegistrations().then(x=>x.length)),0);
 await page.goto(origin+'/');
 await page.waitForFunction(()=>window.VkachAwakeningLab?.state()&&window.__citadelShell);
 assert.equal(await page.evaluate(()=>APP_VERSION),'2.0.0');
 assert.equal(await page.evaluate(()=>PLAN_CONFIG.cloudEnabled),false);
 assert.equal(await page.evaluate(()=>VkachAwakeningLab.state().startDay),'2027-01-02');
 assert.equal(await page.evaluate(()=>localStorage.getItem('plan.store.v1')),'original-sentinel');
 assert.equal(await page.evaluate(()=>localStorage.getItem('vkach.personal.store.v1')),'personal-sentinel');
 await page.evaluate(()=>navigator.serviceWorker.ready);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const keys=await page.evaluate(()=>caches.keys());
 assert(keys.some(k=>k.startsWith('vkach-awakening-web-staging-')));
 const epoch=await page.evaluate(()=>VkachAwakeningLab.state().epoch);
 await ctx.setOffline(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.VkachAwakeningLab?.state());
 assert.equal(await page.evaluate(()=>VkachAwakeningLab.state().epoch),epoch);
 console.log('PASS isolated web staging: wrong origin no state/worker; release UI on distinct origin; unchanged legacy keys; cached offline restart; no live cloud.');
}finally{
 await browser.close();for(const s of servers)s.close();
}
