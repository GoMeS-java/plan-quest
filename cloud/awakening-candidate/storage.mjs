// Wire format for the separate original-only vault. Never use an existing production DB.
import {encodeProfile,decodeProfile} from './gateway.mjs';
const fail=message=>{throw new Error(message);};
const validUid=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const safeEpoch=x=>validUid(x)&&x.length<=100;
export function wireHead(value,now=Date.now()){
  const packet=encodeProfile(value);
  return {epoch:value.epoch,revision:value.revision,op:'rev-'+value.revision+'-'+packet.hash.slice(0,20),hash:packet.hash,payload:{epoch:packet.epoch,owner:packet.owner,body:packet.body},savedAt:now};
}
export function readHead(uid,head){
  if(!validUid(uid)||!head||!safeEpoch(head.epoch)||head.payload?.epoch!==head.epoch||head.payload?.owner!==uid||!Number.isSafeInteger(head.revision))fail('invalid stored head');
  const profile=decodeProfile({uid,edition:'original-awakening'},{...head.payload,hash:head.hash});
  if(profile.revision!==head.revision)fail('stored revision mismatch');
  return profile;
}
function decodeVault(uid,raw){
  if(!raw?.active||!safeEpoch(raw.control?.epoch))fail('profile is not provisioned');
  const active=readHead(uid,raw.active);
  if(active.epoch!==raw.control.epoch)fail('stored generation mismatch');
  if(raw.archives!=null&&(typeof raw.archives!=='object'||Array.isArray(raw.archives)))fail('invalid archive map');
  return {control:structuredClone(raw.control),active,archives:structuredClone(raw.archives||{})};
}
function encodeVault(uid,oldRaw,next){
  if(!next?.active||next.active.owner!==uid||next.active.epoch!==next.control?.epoch)fail('invalid transaction result');
  for(const [epoch,head] of Object.entries(oldRaw.archives||{})){
    if(JSON.stringify(next.archives?.[epoch])!==JSON.stringify(head))fail('immutable archive');
  }
  return {...oldRaw,control:next.control,active:wireHead(next.active),archives:next.archives};
}
// Adapter contract: rawRead(path), rawTransaction(path, synchronous updater).
// The supplied backing implementation must perform an atomic compare-and-swap.
export function makeVaultStore({rawRead,rawTransaction}){
  const path=uid=>{if(!validUid(uid))fail('invalid UID');return 'awakeningOriginal/'+uid;};
  return Object.freeze({
    async read(uid){return decodeVault(uid,await rawRead(path(uid)));},
    async transact(uid,update){
      const raw=await rawTransaction(path(uid),old=>{
        const current=decodeVault(uid,old),next=update(current);
        if(next?.then)fail('asynchronous transaction updater');
        return encodeVault(uid,old,next);
      });
      return decodeVault(uid,raw);
    }
  });
}
// Firebase Admin SDK structural adapter. Both objects must belong to the same
// explicitly provisioned independent project; no automatic/default app lookup.
export function adminAdapters({auth,database,projectId,databaseURL}){
  if(!projectId||!databaseURL||!databaseURL.startsWith('https://')||auth?.app?.options?.projectId!==projectId||database?.app?.options?.projectId!==projectId||database.app.options.databaseURL!==databaseURL)fail('explicit isolated project configuration required');
  return {
    verifyToken:async token=>{
      const claims=await auth.verifyIdToken(token,true);
      if(claims.aud!==projectId||claims.iss!=='https://securetoken.google.com/'+projectId)fail('foreign identity project');
      return {uid:claims.uid,edition:claims.edition};
    },
    store:makeVaultStore({
      rawRead:async path=>(await database.ref(path).get()).val(),
      rawTransaction:async(path,update)=>{
        const ref=database.ref(path);let listener;
        try{
          // Keep the subscription alive so the SDK transaction has a populated local cache.
          const initial=await new Promise((resolve,reject)=>{listener=ref.on('value',resolve,reject);});
          if(!initial.exists())fail('profile is not provisioned');
          let rejection;const result=await ref.transaction(raw=>{if(!raw)return;try{return update(raw);}catch(error){rejection=error;return undefined;}},undefined,false);
          if(!result.committed)throw rejection||new Error('transaction not committed');return result.snapshot.val();
        }finally{if(listener)ref.off('value',listener);}
      }
    })
  };
}
