/* Separate synthetic-only vault, never reads or writes the game database. */
(function(){
  'use strict';
  const c=window.PLAN_CONFIG;
  if(!c?.awakeningLab||!c.testMode||c.cloudEnabled!==false||c.clientId||!['localhost','127.0.0.1'].includes(location.hostname)||!navigator.locks||!window.indexedDB)return;
  const name='plan.awakening-lab.reset-rehearsal.v1';
  let opening;
  function db(){return opening||=(new Promise((resolve,reject)=>{
    const req=indexedDB.open(name,1);req.onupgradeneeded=()=>req.result.createObjectStore('vault');
    req.onsuccess=()=>{req.result.onversionchange=()=>{req.result.close();opening=null;};resolve(req.result);};
    req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('rehearsal storage blocked'));
  })).catch(e=>{opening=null;throw e;});}
  async function access(mode,fn){
    const conn=await db();return new Promise((resolve,reject)=>{
      const tx=conn.transaction('vault',mode),req=fn(tx.objectStore('vault'));
      tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('transaction aborted'));
    });
  }
  window.VkachAwakeningStartLab=VkachAwakeningStart.controller({owner:'synthetic-reset-lab',storage:{
    exclusive:fn=>navigator.locks.request(name,fn),read:()=>access('readonly',s=>s.get('state')),write:v=>access('readwrite',s=>s.put(v,'state'))
  }});
})();
