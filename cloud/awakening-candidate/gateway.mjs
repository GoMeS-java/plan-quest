// Framework-agnostic trusted gateway core. No network, credentials, or deployment.
// The host MUST obtain principal from verified authentication, never from request JSON,
// and supply an atomic transaction adapter over the isolated original-only database.
import {createHash,timingSafeEqual} from 'node:crypto';
import '../../src/new-awakening.js';
import '../../src/new-awakening-world.js';
import '../../src/new-awakening-wardrobe.js';
const Ward=globalThis.VkachAwakeningWardrobe;
const fail=message=>{throw new Error(message);};
const epochOk=x=>typeof x==='string'&&/^[-a-zA-Z0-9_]{1,100}$/.test(x)&&!['__proto__','prototype','constructor'].includes(x);
const canon=v=>Array.isArray(v)?'['+v.map(canon).join(',')+']':v&&typeof v==='object'?'{' + Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}':JSON.stringify(v);
const hash=body=>createHash('sha256').update(body,'utf8').digest('hex');
function owner(principal){
  if(!principal||typeof principal.uid!=='string'||!principal.uid||principal.edition!=='original-awakening')fail('access denied');
  return principal.uid;
}
function envelope(value,uid){
  if(!value||value.edition!=='original'||value.owner!==uid||!epochOk(value.epoch)||!Number.isSafeInteger(value.revision)||value.revision<1||!value.docs||Array.isArray(value.docs)||typeof value.docs!=='object')fail('invalid profile envelope');
  if(Object.keys(value).sort().join(',')!=='docs,edition,epoch,owner,revision')fail('unexpected envelope fields');
  return value;
}
export function encodeProfile(value){
  const body=canon(value);return {epoch:value.epoch,owner:value.owner,body,hash:hash(body)};
}
export function decodeProfile(principal,packet){
  const uid=owner(principal);
  if(!packet||packet.owner!==uid||!epochOk(packet.epoch)||typeof packet.body!=='string'||Buffer.byteLength(packet.body,'utf8')>2097152||typeof packet.hash!=='string'||!/^[a-f0-9]{64}$/.test(packet.hash))fail('invalid packet');
  if(!timingSafeEqual(Buffer.from(hash(packet.body),'hex'),Buffer.from(packet.hash,'hex')))fail('integrity check failed');
  const value=envelope(JSON.parse(packet.body),uid);
  if(value.epoch!==packet.epoch||canon(value)!==packet.body)fail('payload generation or canonical encoding mismatch');
  return value;
}
// Snapshot writes cannot silently erase the current generation or discard earned receipts.
function validateTransition(active,next){
  const before=active.docs['cfg/new-awakening']?.d,after=next.docs['cfg/new-awakening']?.d;
  if(!before)return; // framework core also supports synthetic generic fixtures
  if(!after||after.epoch!==before.epoch||after.startDay!==before.startDay)fail('history identity changed');
  for(const key of Object.keys(active.docs))if(!Object.hasOwn(next.docs,key))fail('document omitted without tombstone');
  for(const key of ['journalDays','seals','earnedDays']){
    for(const [id,value] of Object.entries(before[key]||{})){
      const retained=after[key]?.[id];if(key==='earnedDays'?!(typeof retained==='number'&&retained>=value):retained!==value)fail('earned receipt removed');
    }
  }
  const old=active.docs[Ward.PATH]?.d,current=next.docs[Ward.PATH]?.d,outfit=next.docs['cfg/outfit']?.d;
  if(outfit&&!current)fail('wardrobe ledger required');
  if(old||current){
    if(!Ward.validLedger(current,after)||old&&!Ward.validLedger(old,before))fail('invalid wardrobe ledger');
    if(old){
      if(current.stage<old.stage)fail('wardrobe stage removed');
      for(const field of ['stages','items','seen'])for(const [id,value] of Object.entries(old[field]))if(current[field][id]!==value)fail('wardrobe receipt removed');
    }
    const last=[after.startDay,...Object.values(current.stages),...Object.values(current.items)].sort().at(-1);
    const get=path=>next.docs[path]?.d,rooms=new Set(Object.entries(next.docs).filter(([k,v])=>k.startsWith('buys/')&&v.d?.kind==='citadel-room'&&v.d.currency==='shards').map(([,v])=>v.d.room)).size;
    const allowed=Ward.reconcile(after,last,old,{rooms,capital:!!get('cfg/ascension')?.nodes?.['capital-1'],realm:get('cfg/realm-achievements')?.unlocked||{},fateComplete:Object.values(get('cfg/fate')?.entries||{}).some(x=>Object.keys(x.pieces||{}).length===4)});
    if(current.stage>allowed.stage||Object.keys(current.items).some(id=>!allowed.items[id]))fail('unearned garment');
    if(outfit&&Object.entries(outfit).some(([slot,id])=>!Ward.owns(current,slot,id)))fail('locked outfit');
  }
  for(const [id,entry] of Object.entries(before.journal||{})){
    const retained=after.journal?.[id];if(!retained||canon(retained.created)!==canon(entry.created))fail('journal history omitted or re-dated');
  }
}
export async function writeProfile(principal,packet,expectedRevision,store){
  const uid=owner(principal),next=decodeProfile(principal,packet);
  if(!Number.isSafeInteger(expectedRevision)||next.revision!==expectedRevision+1)fail('invalid revision');
  return store.transact(uid,vault=>{
    if(!vault?.active||vault.control?.epoch!==next.epoch)fail('obsolete generation');
    const active=envelope(vault.active,uid);
    if(active.epoch!==next.epoch||active.revision!==expectedRevision)fail('stale revision');
    validateTransition(active,next);
    // Preserve archives and control. No endpoint in this core can invoke reset or archive import.
    return {...vault,active:next};
  });
}
