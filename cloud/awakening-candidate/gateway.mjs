// Framework-agnostic trusted gateway core. No network, credentials, or deployment.
// The host MUST obtain principal from verified authentication, never from request JSON,
// and supply an atomic transaction adapter over the isolated original-only database.
import {createHash,timingSafeEqual} from 'node:crypto';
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
export async function writeProfile(principal,packet,expectedRevision,store){
  const uid=owner(principal),next=decodeProfile(principal,packet);
  if(!Number.isSafeInteger(expectedRevision)||next.revision!==expectedRevision+1)fail('invalid revision');
  return store.transact(uid,vault=>{
    if(!vault?.active||vault.control?.epoch!==next.epoch)fail('obsolete generation');
    const active=envelope(vault.active,uid);
    if(active.epoch!==next.epoch||active.revision!==expectedRevision)fail('stale revision');
    // Preserve archives and control. No endpoint in this core can invoke reset or archive import.
    return {...vault,active:next};
  });
}
