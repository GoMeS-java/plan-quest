/* Reset proposal only: deliberately no storage/transport adapter. The live reset is blocked
 * pending origin/account/edition isolation and a server-enforced history generation fence. */
(function(root){
  'use strict';
  const clone=v=>JSON.parse(JSON.stringify(v));
  const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v&&typeof v==='object'?'{' + Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
  async function digest(v){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(v))))).map(b=>b.toString(16).padStart(2,'0')).join('');}
  function validEnvelope(e){
    if(!e||e.edition!=='original'||typeof e.owner!=='string'||!e.owner||typeof e.epoch!=='string'||!e.epoch||!Number.isSafeInteger(e.revision)||e.revision<0||!e.docs||typeof e.docs!=='object'||Array.isArray(e.docs))throw Error('invalid original envelope');
  }
  async function archive(envelope){validEnvelope(envelope);const content=clone(envelope);return {format:'vkach-original-archive-proposal/v1',content,sha256:await digest(content)};}
  async function verify(saved){if(saved?.format!=='vkach-original-archive-proposal/v1')throw Error('foreign archive');validEnvelope(saved.content);if(await digest(saved.content)!==saved.sha256)throw Error('archive integrity');return clone(saved.content);}
  async function propose(current,verifiedArchive,{newEpoch,initialDocs,confirmed=false}){
    validEnvelope(current);const old=await verify(verifiedArchive);
    if(confirmed!==true)throw Error('explicit confirmation required');
    if(await digest(current)!==await digest(old))throw Error('profile changed after archive');
    if(typeof newEpoch!=='string'||!newEpoch||newEpoch===current.epoch)throw Error('new generation required');
    const next={edition:'original',owner:current.owner,epoch:newEpoch,revision:current.revision+1,docs:clone(initialDocs)};validEnvelope(next);return next;
  }
  function accepts(active,candidate){validEnvelope(active);validEnvelope(candidate);return candidate.owner===active.owner&&candidate.epoch===active.epoch&&candidate.revision>=active.revision;}
  root.VkachAwakeningReset=Object.freeze({archive,verify,propose,accepts});
})(typeof window==='undefined'?globalThis:window);
