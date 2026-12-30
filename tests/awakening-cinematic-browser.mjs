// Real Chromium media and touch-layout regression, exclusively on loopback.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
const dir=resolve('awakening-lab');
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.mp3':'audio/mpeg'};
const server=createServer(async(req,res)=>{try{
 const p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const file=resolve(dir,'.'+(p.endsWith('/')?p+'index.html':p));if(!file.startsWith(dir+sep))throw Error();
 res.setHeader('content-type',types[extname(file)]||'application/octet-stream');res.end(await readFile(file));
}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
 for(const width of [320,390]){
  const ctx=await browser.newContext({viewport:{width,height:width===320?640:844},isMobile:true,hasTouch:true,timezoneId:'Europe/Moscow',serviceWorkers:'allow'});
  await ctx.route('https://**/*',r=>r.abort());
  await ctx.addInitScript(()=>{localStorage.setItem('plan.awakening-lab.moments-mode.v1','off');localStorage.setItem('plan.awakening-lab.awakening.v1',JSON.stringify({version:1,step:0,status:'skipped'}));
   window.qaAudio=[];const RealAudio=window.Audio;window.Audio=function(...args){const el=new RealAudio(...args);window.qaAudio.push(el);return el;};});
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.goto('http://127.0.0.1:'+server.address().port+'/');
  await p.waitForFunction(()=>window.VkachAwakeningLab?.state()&&window.VkachAwakeningPrologue);
  await p.evaluate(()=>{for(const id of ['achup','lvup','setup','trophy']){const el=document.getElementById(id);if(el)el.hidden=true;}});
  const before=await p.evaluate(()=>JSON.stringify(VkachAwakeningLab.state()));
  await p.evaluate(()=>VkachAwakeningLab.openPrologue());const scene=p.locator('#awakening-prologue');await scene.waitFor();
  assert.equal(await scene.getByRole('button',{name:'Звук: выкл.'}).getAttribute('aria-pressed'),'false');assert.equal(await p.evaluate(()=>qaAudio.length),0);
  assert.equal(await scene.locator('.ap-stage').getAttribute('data-directed'),'true');
  assert(await p.evaluate(()=>document.querySelector('.ap-hero canvas').toDataURL()===document.querySelector('.ap-double canvas').toDataURL()));
  await scene.getByRole('button',{name:'Звук: выкл.'}).click();assert.equal(await scene.getByRole('button',{name:'Звук: вкл.'}).getAttribute('aria-pressed'),'true');
  await scene.getByRole('button',{name:'Далее',exact:true}).click();await scene.getByRole('button',{name:'Далее',exact:true}).click();
  await p.waitForFunction(()=>qaAudio.some(a=>a.src.endsWith('/clash.mp3')&&a.readyState>=2&&a.currentTime>0),{},{timeout:10000});
  await scene.getByRole('button',{name:'Пауза'}).click();assert(await p.evaluate(()=>qaAudio.every(a=>a.paused)));
  const shot=await scene.locator('.ap-stage').evaluate(el=>el.style.getPropertyValue('--shot-hx'));await p.waitForTimeout(300);assert.equal(await scene.locator('.ap-stage').evaluate(el=>el.style.getPropertyValue('--shot-hx')),shot);
  // All buttons must be reachable inside the phone viewport (scrolling is allowed).
  for(const btn of await scene.getByRole('button').all()){await btn.scrollIntoViewIfNeeded();const box=await btn.boundingBox();assert(box&&box.x>=-1&&box.x+box.width<=width+1);}
  await mkdir('test-results',{recursive:true});await p.screenshot({path:`test-results/awakening-cinematic-${width}.png`});
  await scene.getByRole('button',{name:'Пропустить',exact:true}).click();await scene.waitFor({state:'detached'});assert(await p.evaluate(()=>qaAudio.every(a=>a.paused&&!a.getAttribute('src'))));
  await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);await ctx.setOffline(true);
  const decoded=await p.evaluate(async()=>{const files=VkachAwakeningCinematic.files;const audio=new AudioContext();try{return await Promise.all(files.map(async f=>{const r=await fetch('assets/awakening-foley/'+f+'.mp3');if(!r.ok||r.headers.get('content-type')!=='audio/mpeg')throw Error('offline media missing');const b=await audio.decodeAudioData(await r.arrayBuffer());return b.duration>0&&b.numberOfChannels===1;}));}finally{await audio.close();}});assert(decoded.every(Boolean));
  assert.equal(await p.evaluate(()=>JSON.stringify(VkachAwakeningLab.state())),before);assert.deepEqual(errors,[]);await ctx.close();
 }
 console.log('PASS mobile cinematic: 320/390px touch controls, actual decoded audio, pause, skip, offline six-cue cache and no profile writes');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
