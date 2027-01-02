// Test-only PWA bridge: absent from the production build. An explicitly injected
// synthetic owner and session are required; never connects to a remote host.
import {createSyncClient} from './awakening-sync-client.mjs';
const cfg=window.PLAN_CONFIG;
const fixture=window.__AWAKENING_SYNC_FIXTURE__;
const allowed=cfg?.awakeningLab&&cfg.testMode&&cfg.cloudEnabled===false&&!cfg.clientId&&
  ['127.0.0.1','localhost'].includes(location.hostname)&&fixture?.synthetic===true&&
  /^synthetic-[a-z0-9-]{1,60}$/.test(fixture.owner)&&typeof fixture.token==='string'&&fixture.token.length>=24;
const localPath='cfg/new-awakening-lab',wirePath='cfg/new-awakening';
const canon=v=>Array.isArray(v)?'['+v.map(canon).join(',')+']':v&&typeof v==='object'?'{' + Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}':JSON.stringify(v);
function toWire(docs){
  const copy=structuredClone(docs);
  if(!copy[localPath]?.d||Object.hasOwn(copy,wirePath))throw Error('invalid lab profile');
  copy[wirePath]=copy[localPath];delete copy[localPath];return copy;
}
function makeStorage(owner){
  const name='plan.awakening-lab.sync.v1.'+owner;
  let opening;
  function db(){return opening||=(new Promise((resolve,reject)=>{
    const req=indexedDB.open(name,1);
    req.onupgradeneeded=()=>req.result.createObjectStore('state');
    req.onsuccess=()=>{req.result.onversionchange=()=>{req.result.close();opening=null;};resolve(req.result);};
    req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('sync storage blocked'));
  })).catch(e=>{opening=null;throw e;});}
  async function access(mode,fn){
    const conn=await db();return new Promise((resolve,reject)=>{
      const tx=conn.transaction('state',mode),req=fn(tx.objectStore('state'));
      tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('sync transaction aborted'));
    });
  }
  return {load:()=>access('readonly',s=>s.get('protocol')),save:v=>access('readwrite',s=>s.put(v,'protocol')),
    exclusive:fn=>navigator.locks.request(name+'.protocol',fn),
    coordinator:fn=>navigator.locks.request(name+'.coordinator',fn)};
}
if(allowed&&navigator.locks&&window.indexedDB&&window.crypto?.subtle){
  const storage=makeStorage(fixture.owner);
  const request=async(method,body)=>{
    const response=await fetch('/profile',{method,headers:{authorization:'Bearer '+fixture.token,'content-type':'application/json'},
      credentials:'omit',cache:'no-store',redirect:'error',body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(12000)});
    return {status:response.status,body:await response.json()};
  };
  const client=createSyncClient({owner:fixture.owner,request,storage});
  // No automatic replacement of active PlanDB, no reset, no import. An exact first
  // pairing is required before this browser can stage changes. The test server
  // provisions its own artificial starting snapshot independently of this module.
  async function run(){
    return storage.coordinator(async()=>{
      let local=await storage.load();
      const docs=toWire(await window.PlanAwakeningLabDB.read());
      if(!local?.active){
        let remote;try{remote=await client.inspect();}catch{return 'offline';}
        if(canon(remote.docs)!==canon(docs))return 'unpaired';
        await client.bindExact(docs);local=await storage.load();
      }
      if(local.conflict)return 'conflict';
      if(local.active.epoch!==docs[wirePath].d.epoch)return 'generation';
      if(local.pending){
        const result=await client.flush();if(result!=='ok')return result;
        local=await storage.load();
      }
      const latest=toWire(await window.PlanAwakeningLabDB.read());
      if(local.active.epoch!==latest[wirePath].d.epoch)return 'generation';
      if(canon(latest)!==canon(local.active.docs)){
        await client.stage(latest);
        return client.flush();
      }
      // Even if there are no edits, detect a competing revision or new history.
      let remote;try{remote=await client.inspect();}catch{return 'offline';}
      if(canon(remote)!==canon(local.active))return 'remote_changed';
      return 'ok';
    });
  }
  async function status(){
    const s=await storage.load();return {paired:!!s?.active,pending:!!s?.pending,conflict:s?.conflict?.reason||null,revision:s?.active?.revision||null};
  }
  window.VkachAwakeningSyncLab=Object.freeze({run,status});
}
