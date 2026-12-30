/* Reset proposal only: deliberately no storage/transport adapter. The live reset is blocked
 * pending origin/account/edition isolation and a server-enforced history generation fence. */
(function(root){
  'use strict';
  const clone=v=>JSON.parse(JSON.stringify(v));
  const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v&&typeof v==='object'?'{' + Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
  async function digest(v){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(v))))).map(b=>b.toString(16).padStart(2,'0')).join('');}
  function validEnvelope(e){
    if(!e||e.edition!=='original'||typeof e.owner!=='string'||!e.owner||typeof e.epoch!=='string'||!/^[-a-zA-Z0-9_]{1,100}$/.test(e.epoch)||['__proto__','constructor','prototype'].includes(e.epoch)||!Number.isSafeInteger(e.revision)||e.revision<0||!e.docs||typeof e.docs!=='object'||Array.isArray(e.docs))throw Error('invalid original envelope');
  }
  async function archive(envelope){validEnvelope(envelope);const content=clone(envelope);return {format:'vkach-original-archive-proposal/v1',content,sha256:await digest(content)};}
  async function verify(saved){if(saved?.format!=='vkach-original-archive-proposal/v1')throw Error('foreign archive');validEnvelope(saved.content);if(await digest(saved.content)!==saved.sha256)throw Error('archive integrity');return clone(saved.content);}
  async function propose(current,verifiedArchive,{newEpoch,initialDocs,confirmed=false}){
    validEnvelope(current);const old=await verify(verifiedArchive);
    if(confirmed!==true)throw Error('explicit confirmation required');
    if(await digest(current)!==await digest(old))throw Error('profile changed after archive');
    if(typeof newEpoch!=='string'||!/^[-a-zA-Z0-9_]{1,100}$/.test(newEpoch)||['__proto__','constructor','prototype'].includes(newEpoch)||newEpoch===current.epoch)throw Error('new generation required');
    const next={edition:'original',owner:current.owner,epoch:newEpoch,revision:current.revision+1,docs:clone(initialDocs)};validEnvelope(next);return next;
  }
  function accepts(active,candidate){validEnvelope(active);validEnvelope(candidate);return candidate.owner===active.owner&&candidate.epoch===active.epoch&&(candidate.revision>active.revision||candidate.revision===active.revision&&canonical(candidate)===canonical(active));}
  // The trusted reset service must commit both the active pointer and immutable archive
  // atomically; this pure transaction proposal never accesses any service or storage.
  async function rotate(vault,verifiedArchive,{newEpoch,initialDocs,confirmed=false}){
    if(!vault?.active||!vault.archives||typeof vault.archives!=='object')throw Error('invalid vault');
    const old=vault.active;
    if(Object.hasOwn(vault.archives,old.epoch)||Object.hasOwn(vault.archives,newEpoch))throw Error('generation already used');
    const next=await propose(old,verifiedArchive,{newEpoch,initialDocs,confirmed});
    return {active:next,archives:{...clone(vault.archives),[old.epoch]:clone(verifiedArchive)}};
  }
  async function restoreToSandbox(vault,epoch,owner){
    const archived=vault?.archives?.[epoch];if(!archived)throw Error('archive not found');
    const copy=await verify(archived);if(copy.owner!==owner||copy.epoch!==epoch)throw Error('archive owner or epoch mismatch');
    return {...copy,readOnly:true}; // inspection copy; never active replacement
  }
  root.VkachAwakeningReset=Object.freeze({archive,verify,propose,accepts,rotate,restoreToSandbox});
})(typeof window==='undefined'?globalThis:window);
