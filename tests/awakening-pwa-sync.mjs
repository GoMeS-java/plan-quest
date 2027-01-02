import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import {createGatewayHandler,validateDocuments} from '../cloud/awakening-candidate/http.mjs';
import {makeVaultStore,wireHead,readHead} from '../cloud/awakening-candidate/storage.mjs';
import {encodeProfile} from '../cloud/awakening-candidate/gateway.mjs';
import '../src/new-awakening.js';
import '../src/new-awakening-reset.js';
const {chromium}=createRequire(import.meta.url)('playwright');
const dir=resolve('awakening-lab'),owner='synthetic-pwa-sync',token=randomBytes(32).toString('hex');
let raw,queue=Promise.resolve(),gateway,dropAck=false,puts=0;const committed=[];
const store=makeVaultStore({
 rawRead:async p=>{assert.equal(p,'awakeningOriginal/'+owner);return structuredClone(raw);},
 rawTransaction:async(p,update)=>{assert.equal(p,'awakeningOriginal/'+owner);const x=queue.then(()=>{raw=update(structuredClone(raw));const snapshot=readHead(owner,raw.active);committed.push(encodeProfile({...snapshot,revision:1}).hash);return structuredClone(raw);});queue=x.catch(()=>{});return x;}
});
const server=createServer(async(req,res)=>{
 if(req.url==='/profile'){if(req.method==='PUT'){puts++;if(dropAck){dropAck=false;res.end=()=>{res.flushHeaders();res.write('{');setTimeout(()=>res.destroy(),40);return res;};}}return gateway(req,res);}
 try{const p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const file=resolve(dir,'.'+(p.endsWith('/')?p+'index.html':p));if(!file.startsWith(dir+sep))throw Error();res.setHeader('content-type',({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.mp3':'audio/mpeg'})[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
gateway=createGatewayHandler({verifyToken:async t=>{if(t!==token)throw Error('invalid fixture token');return {uid:owner,edition:'original-awakening'};},store,allowedOrigin:origin,testMode:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const ctx=await browser.newContext({timezoneId:'Europe/Moscow',viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'allow'});
 await ctx.route('https://**/*',r=>r.abort());
 await ctx.addInitScript(({owner,token})=>{window.__AWAKENING_SYNC_FIXTURE__={synthetic:true,owner,token};localStorage.setItem('plan.awakening-lab.moments-mode.v1','off');localStorage.setItem('plan.awakening-lab.awakening.v1',JSON.stringify({version:1,step:0,status:'skipped'}));localStorage.setItem('plan.store.v1','original-sentinel');localStorage.setItem('vkach.personal.store.v1','personal-sentinel');},{owner,token});
 const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const ready=async p=>{await p.waitForFunction(()=>window.VkachAwakeningLab?.state()&&window.VkachAwakeningSyncLab&&window.__citadelShell);await p.waitForFunction(()=>document.querySelector('#citadel-live-rank').textContent!=='РАНГ …');};
 const docs=async p=>p.evaluate(async()=>{const d=await PlanAwakeningLabDB.read();d['cfg/new-awakening']=d['cfg/new-awakening-lab'];delete d['cfg/new-awakening-lab'];return d;});
 await page.goto(origin+'/');await ready(page);await page.waitForTimeout(600);
 const initial=await docs(page),epoch=initial['cfg/new-awakening'].d.epoch;
 const baseline={edition:'original',owner,epoch,revision:1,docs:initial};validateDocuments(baseline);
 // Wrong initial snapshot must not bind or send, even with the right owner.
 const altered=structuredClone(baseline);altered.docs['cfg/fixture-foreign']={d:{fixture:true},u:1};raw={control:{epoch},active:wireHead(altered),archives:{}};
 const run=p=>p.evaluate(()=>VkachAwakeningSyncLab.run()),status=p=>p.evaluate(()=>VkachAwakeningSyncLab.status());
 assert.equal(await run(page),'unpaired');assert.equal((await status(page)).paired,false);assert.equal(puts,0);
 raw={control:{epoch},active:wireHead(baseline),archives:{}};
 assert.equal(await run(page),'ok');assert.equal((await status(page)).revision,1);
 // Exercise actual daily view and its sync panel, then save an offline diary entry.
 await page.evaluate(()=>{for(const id of ['achup','lvup','setup','trophy']){const n=document.getElementById(id);if(n)n.hidden=true;}window.__citadelShell.openSystem('today','Сегодня');});
 const panel=page.locator('#today .na-panel');await panel.getByRole('button',{name:'Равновесие',exact:true}).click();
 await panel.getByText('Синхронизация · тестовый контур',{exact:true}).waitFor();
 await panel.getByRole('button',{name:'Синхронизировать тестовый профиль'}).click();await panel.getByText('Снимок подтверждён сервером.',{exact:true}).waitFor();
 await page.evaluate(()=>navigator.serviceWorker.ready);await ctx.setOffline(true);
 await panel.getByRole('button',{name:'Дневник',exact:true}).first().click();await panel.getByLabel('Запись',{exact:true}).fill('Синтетическая запись для проверки офлайн.');await panel.getByRole('button',{name:'Сохранить запись'}).click();await page.waitForFunction(()=>Object.keys(VkachAwakeningLab.state().journal).length===1&&VkachAwakeningLab.visualLedger().decor.clock);
 assert.equal(await run(page),'offline');assert((await status(page)).pending);
 await page.reload();await ready(page);assert((await status(page)).pending);assert.equal(await page.evaluate(()=>Object.keys(VkachAwakeningLab.state().journal).length),1);
 await ctx.setOffline(false);dropAck=true;assert.equal(await run(page),'offline');assert.equal((await store.read(owner)).active.revision,2);
 // A second tab shares the same owner-scoped outbox and coordinator lock.
 const second=await ctx.newPage();await second.goto(origin+'/');await ready(second);
 const concurrent=await Promise.all([run(page),run(second)]);assert(concurrent.every(x=>x==='ok'),JSON.stringify(concurrent));assert.equal((await status(page)).pending,false);
 const acknowledged=(await store.read(owner)).active;assert.equal(Object.keys(acknowledged.docs['cfg/new-awakening'].d.journal).length,1);assert(acknowledged.docs['cfg/awakening-collection'].d.decor.clock);assert(acknowledged.docs['cfg/shelter-items'].d.owned.clock);assert(acknowledged.revision>=2);assert.equal(new Set(committed).size,committed.length,'same document snapshot was committed twice');assert.equal(await page.evaluate(()=>VkachAwakeningLab.economy().earned),globalThis.VkachNewAwakening.economy(acknowledged.docs['cfg/new-awakening'].d).earned);
 // HTTP data must never be in a Service Worker cache.
 assert.equal(await page.evaluate(async()=>{for(const n of await caches.keys())if((await (await caches.open(n)).keys()).some(r=>new URL(r.url).pathname==='/profile'))return false;return true;}),true);
 // Rotate the server-side artificial profile; retain old local data and refuse to send it into new epoch.
 const A=globalThis.VkachNewAwakening,R=globalThis.VkachAwakeningReset,archive=await R.archive(acknowledged);
 const next=A.profile({epoch:'fixture-new-pwa',startDay:'2027-01-02',gymEarliest:'2027-02-01',stepGoal:1000,stepCeiling:7000});
 const fresh=await R.propose(acknowledged,archive,{confirmed:true,newEpoch:next.epoch,initialDocs:{'cfg/new-awakening':{d:next,u:Date.now()}}});
 await store.transact(owner,v=>({control:{epoch:fresh.epoch},active:fresh,archives:{...v.archives,[epoch]:wireHead(acknowledged)}}));
 await page.evaluate(()=>VkachAwakeningLab.event('ritual',{key:'wash',done:true}));const localBefore=await docs(page);
 assert.equal(await run(page),'conflict');assert.equal((await status(page)).conflict,'generation');const stable=d=>Object.fromEntries(Object.entries(d).filter(([k])=>!k.startsWith('world-history/')));assert.deepEqual(stable(await docs(page)),stable(localBefore)); // autonomous visual frame may update after a ritual
 assert.equal((await store.read(owner)).active.epoch,fresh.epoch);assert.deepEqual(readHead(owner,(await store.read(owner)).archives[epoch]),await R.verify(archive));
 assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('plan.store.v1'),localStorage.getItem('vkach.personal.store.v1')]),['original-sentinel','personal-sentinel']);
 assert.deepEqual(errors,[]);console.log('PASS PWA synthetic sync: initial pairing, actual offline diary and reload, durable outbox, lost ACK, two-tab lock, uncached HTTP, stale generation and untouched storage sentinels');
}finally{await browser.close();await new Promise(r=>server.close(r));}
