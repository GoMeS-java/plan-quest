// All network is intercepted. No real Firebase project or owner is contacted.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {chromium} from 'playwright';
const origin='https://vkach-original-270102.firebaseapp.com',dir=resolve('awakening-web-original');
const mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.mp3':'audio/mpeg','.wav':'audio/wav'};
let vault=null,writes=0;
const sdk={
 app:'export function initializeApp(options){return options;}',
 auth:`let listener;const user={uid:'fixture-owner',email:'fixture@example.invalid'},session={currentUser:null};
 export const getAuth=()=>session,browserLocalPersistence={},setPersistence=async()=>{},getRedirectResult=async()=>null;
 export class GoogleAuthProvider{setCustomParameters(){}}
 export function onAuthStateChanged(_,cb){listener=cb;queueMicrotask(()=>cb(session.currentUser));}
 export async function signInWithRedirect(){session.currentUser=user;await listener(user);}
 export async function signOut(){session.currentUser=null;await listener(null);}`,
 database:`export const getDatabase=()=>({}),ref=(_,path)=>path,serverTimestamp=()=>Date.now();
 const snap=x=>({val:()=>x});
 export function onValue(path,cb){queueMicrotask(async()=>cb(path==='.info/connected'?snap(true):await get(path)));return ()=>{};}
 export async function get(path){let r=await fetch('/__mock__?path='+encodeURIComponent(path));if(!r.ok)throw Error('denied');return snap(await r.json());}
 export async function runTransaction(path,fn){const cur=(await get(path)).val(),next=fn(cur);if(!next)return {committed:false};const r=await fetch('/__mock__?path='+encodeURIComponent(path),{method:'PUT',body:JSON.stringify(next)});return {committed:r.ok,snapshot:snap(await r.json())};}`
};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,headless:true,args:['--no-sandbox']});
try {
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',timezoneId:'Europe/Moscow'});
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url()),mod=/firebase-([a-z]+)\.js$/.exec(u.pathname)?.[1];
  if(u.hostname==='www.gstatic.com'&&sdk[mod])return r.fulfill({body:sdk[mod],contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}});
  if(u.origin!==origin)return r.abort();
  if(u.pathname==='/__mock__'){
   const path=u.searchParams.get('path');
   if(path==='ownerSetup')return r.fulfill({json:{generation:'2027-01-02',startWeight:101,targetWeight:99}});
   if(!path?.startsWith('originalAwakeningV2/fixture-owner'))return r.fulfill({status:403,json:{error:'denied'}});
   if(r.request().method()==='PUT'){const v=r.request().postDataJSON();assert.equal(v.head.revision,(vault?.head.revision||0)+1);vault=v;writes++;return r.fulfill({json:vault});}
   const value=path.split('/').slice(2).reduce((a,k)=>a?.[k],vault);
   return r.fulfill({body:JSON.stringify(value??null),contentType:'application/json'});
  }
  try{const p=resolve(dir,'.'+(u.pathname==='/'?'/index.html':u.pathname));assert(p.startsWith(dir+sep));return r.fulfill({body:await readFile(p),contentType:mime[extname(p)]||'application/octet-stream'});}catch{return r.fulfill({status:404,body:''});}
 });
 await ctx.addInitScript(()=>{
  const D=Date,offset=Math.max(0,+new D(2027,0,2,12)-D.now());
  window.Date=class extends D{constructor(...a){super(...(a.length?a:[D.now()+offset]));}static now(){return D.now()+offset;}};
  window.confirm=()=>true;
  localStorage.setItem('plan.awakening-original-v2.prologue-scenes.v3','seen');
  localStorage.setItem('plan.awakening-original-v2.moments-mode.v1','off');
 });
 const p=await ctx.newPage();p.on('pageerror',e=>console.log('pageerror:',e.message));
 await p.goto(origin+'/');await p.waitForFunction(()=>window.VkachAwakeningLab?.state()&&window.PlanSync);
 assert.equal(await p.evaluate(()=>APP_VERSION),'2.0.1');
 assert.equal(await p.evaluate(()=>VkachAwakeningLab.state().startWeight),null);
 await p.evaluate(()=>{for(const id of ['setup','trophy','lvup','achup']){const el=document.getElementById(id);if(el)el.hidden=true;}PlanSync.openData();});
 const login=p.getByRole('button',{name:'Войти через Google · Firebase',exact:true});await login.waitFor();await p.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent==='Войти через Google · Firebase'&&!b.disabled));await login.click();
 await p.waitForFunction(()=>VkachAwakeningLab.state().startWeight===101);
 const enable=p.getByRole('button',{name:'Включить синхронизацию',exact:true});await enable.waitFor();await enable.click();
 await p.waitForFunction(()=>JSON.parse(localStorage.getItem('plan.awakening-original-v2.cloud136.v1')||'{}').revision>=1);
 assert(writes>=1);const payload=JSON.parse(vault.head.payload);
 assert.equal(payload.edition,'original-awakening-v2');assert.equal(payload.generation,'2027-01-02');
 assert.equal(payload.docs['cfg/new-awakening-lab'].d.epoch,'original-2027-01-02');
 assert.equal(payload.docs['cfg/new-awakening-lab'].d.startWeight,101);
 console.log('PASS original browser mocked SDK: private owner setup after login, first sync, edition/generation and distinct vault.');
}finally{await browser.close();}
