// Generation-aware client protocol, not connected to any real PWA or cloud.
// The host supplies verified owner UID, bearer token provider and private persistent storage.
const canon=v=>Array.isArray(v)?'['+v.map(canon).join(',')+']':v&&typeof v==='object'?'{' + Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}':JSON.stringify(v);
async function digest(body){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body)))).map(x=>x.toString(16).padStart(2,'0')).join('');}
const clone=x=>structuredClone(x);
async function encode(value){const body=canon(value);return {epoch:value.epoch,owner:value.owner,body,hash:await digest(body)};}
async function decode(packet,uid){
  if(!packet||packet.owner!==uid||typeof packet.body!=='string'||await digest(packet.body)!==packet.hash)throw Error('invalid cloud response');
  const p=JSON.parse(packet.body);if(p.owner!==uid||p.edition!=='original'||p.epoch!==packet.epoch||!Number.isSafeInteger(p.revision)||canon(p)!==packet.body)throw Error('foreign cloud profile');
  return p;
}
export function createSyncClient({owner,request,storage}){
  if(!owner||typeof request!=='function'||!storage)throw Error('sync not configured');
  async function load(){const local=await storage.load();if(local?.active&&(local.active.owner!==owner||local.active.edition!=='original')||local?.pending&&(local.pending.packet?.owner!==owner||local.pending.packet?.epoch!==local.active?.epoch)||local?.conflict?.remote?.owner&&local.conflict.remote.owner!==owner)throw Error('foreign local data');return local||{active:null,pending:null,conflict:null,quarantine:[]};}
  async function read(){const r=await request('GET');if(r.status!==200)throw Error('cloud read failed');return decode(r.body.packet,owner);}
  let tail=Promise.resolve();const sequence=fn=>{const next=tail.then(()=>storage.exclusive?storage.exclusive(fn):fn());tail=next.catch(()=>{});return next;};
  const actions={
    async inspect(){return read();},
    async bindExact(docs){
      const local=await load();if(local.active||local.pending||local.conflict)throw Error('already paired');
      const remote=await read();if(canon(remote.docs)!==canon(docs))throw Error('initial snapshot differs');
      local.active=remote;await storage.save(local);return 'ok';
    },
    async pull(){const local=await load(),remote=await read();
      if(local.pending||local.active&&local.active.epoch!==remote.epoch){local.conflict={remote,reason:local.active?.epoch!==remote.epoch?'generation':'pending'};await storage.save(local);return 'conflict';}
      if(local.active&&remote.revision<local.active.revision)return 'stale';
      if(local.active&&remote.revision===local.active.revision&&canon(remote)!==canon(local.active)){local.conflict={remote,reason:'revision'};await storage.save(local);return 'conflict';}
      local.active=remote;local.conflict=null;await storage.save(local);return 'ok';},
    async stage(docs){const local=await load();if(!local.active||local.conflict||local.pending)throw Error('resolve current sync before staging');const p={...local.active,revision:local.active.revision+1,docs:clone(docs)};local.pending={expectedRevision:local.active.revision,packet:await encode(p)};await storage.save(local);},
    async flush(){const local=await load();if(local.conflict)return 'conflict';if(!local.pending)return 'idle';let r;
      try{r=await request('PUT',local.pending);}catch{return 'offline';}
      if(r.status===200){const remote=await decode(r.body.packet,owner);if(canon(remote)!==local.pending.packet.body)throw Error('unexpected write receipt');local.active=remote;local.pending=null;await storage.save(local);return 'ok';}
      if(r.status!==409)return 'blocked';
      let remote;try{remote=await read();}catch{return 'offline';}
      if(canon(remote)===local.pending.packet.body){local.active=remote;local.pending=null;await storage.save(local);return 'ok';} // lost acknowledgement
      local.conflict={remote,reason:remote.epoch!==local.active.epoch?'generation':'revision'};await storage.save(local);return 'conflict';},
    async acceptRemote({confirmed=false}={}){const local=await load();if(!local.conflict||confirmed!==true)throw Error('explicit conflict confirmation required');const remote=await read();if(canon(remote)!==canon(local.conflict.remote))throw Error('remote changed; review again');
      // Keep local active/pending separate rather than replaying into the new generation.
      local.quarantine.push({active:local.active,pending:local.pending,reason:local.conflict.reason});local.active=remote;local.pending=null;local.conflict=null;await storage.save(local);return 'ok';}
  };
  return Object.freeze(Object.fromEntries(Object.entries(actions).map(([key,fn])=>[key,(...args)=>sequence(()=>fn(...args))])));
}
