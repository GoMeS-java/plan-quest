// Standalone synthetic HTTP end-to-end harness; optional real Firebase emulators.
// No production URLs, Google credentials, or data. The reset is a test-only transaction.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {createGatewayHandler} from '../cloud/awakening-candidate/http.mjs';
import {makeVaultStore,wireHead,readHead,adminAdapters} from '../cloud/awakening-candidate/storage.mjs';
import {encodeProfile} from '../cloud/awakening-candidate/gateway.mjs';
import {createSyncClient} from '../cloud/awakening-candidate/sync-client.mjs';
import '../src/new-awakening.js';
import '../src/new-awakening-reset.js';
const A=globalThis.VkachNewAwakening,R=globalThis.VkachAwakeningReset;
const admin=process.argv.includes('--admin'),emulator=admin||process.argv.includes('--emulator');
const uid='synthetic-cycle-owner',path='awakeningOriginal/'+uid,origin='http://127.0.0.1:19876';
const owner={uid,edition:'original-awakening'},personal={uid,edition:'personal'},foreign={uid:'synthetic-cycle-stranger',edition:'original-awakening'};
const profile=(epoch,revision,text='')=>{
  let p=A.profile({epoch,startDay:'2027-01-02',gymEarliest:'2027-02-01',stepGoal:1000,stepCeiling:7000});
  if(text)p=A.apply(p,{epoch,day:'2027-01-02',type:'journal-create',id:'fixture-journal',body:text,at:new Date(2027,0,2,12).toISOString()});
  return {edition:'original',owner:uid,epoch,revision,docs:{'cfg/new-awakening':{d:p,u:revision}}};
};
function localStore(){let state=null;return {load:async()=>structuredClone(state),save:async v=>{state=structuredClone(v);}};}
let raw,queue=Promise.resolve();
const ns='demo-vkach-awakening-candidate-default-rtdb';
async function db(p,method='GET',body,headers={}){
  const u=new URL('http://127.0.0.1:19100/'+p+'.json');u.searchParams.set('ns',ns);
  return fetch(u,{method,headers:{authorization:'Bearer owner','content-type':'application/json',...headers},body:body===undefined?undefined:JSON.stringify(body)});
}
const old=profile('fixture-old',1,'synthetic diary');
const seed={control:{epoch:old.epoch},active:wireHead(old),archives:{}};
if(emulator){const r=await db(path,'PUT',seed);assert.equal(r.status,200,await r.clone().text());}else raw=seed;
const rawRead=async p=>{if(p!==path)return null;if(!emulator)return structuredClone(raw);const r=await db(p);assert.equal(r.status,200);return r.json();};
const rawTransaction=async(p,update)=>{
  assert.equal(p,path);
  if(!emulator){const result=queue.then(()=>{raw=update(structuredClone(raw));return structuredClone(raw);});queue=result.catch(()=>{});return result;}
  for(let tries=0;tries<6;tries++){
    const r=await db(p,'GET',undefined,{'X-Firebase-ETag':'true'});assert.equal(r.status,200);const tag=r.headers.get('etag');assert(tag);
    const next=update(await r.json()),written=await db(p,'PUT',next,{'if-match':tag});if(written.status===412)continue;
    assert.equal(written.status,200,await written.clone().text());return written.json();
  }throw Error('CAS retry budget');
};
let store=makeVaultStore({rawRead,rawTransaction}),adminApp=null,deleteApp=null,verified=null;
if(admin){
  if(process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:19199'||process.env.FIREBASE_DATABASE_EMULATOR_HOST!=='127.0.0.1:19100')throw Error('refuse non-demo auth/database');
  const require=createRequire((process.env.AWAKENING_ADMIN_PACKAGE_ROOT||new URL('../cloud/functions/',import.meta.url).pathname).replace(/\/$/,'')+'/package.json');
  const appApi=require('firebase-admin/app'),authApi=require('firebase-admin/auth'),dbApi=require('firebase-admin/database');
  const projectId='demo-vkach-awakening-candidate',databaseURL='https://'+ns+'.firebaseio.com';
  adminApp=appApi.initializeApp({projectId,databaseURL},'awakening-cycle');deleteApp=appApi.deleteApp;
  const adapter=adminAdapters({auth:authApi.getAuth(adminApp),database:dbApi.getDatabase(adminApp),projectId,databaseURL});store=adapter.store;verified=adapter.verifyToken;
}

const identities=new Map([['fixture-owner',owner],['fixture-personal',personal],['fixture-stranger',foreign]]);
const credentials=new Map();
if(admin){
  const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
  for(const [key,p] of identities){
    const now=Math.floor(Date.now()/1000),service='fixture@demo-vkach-awakening-candidate.iam.gserviceaccount.com';
    const token=enc({alg:'none',typ:'JWT'})+'.'+enc({iss:service,sub:service,aud:'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',iat:now,exp:now+3600,uid:p.uid,claims:{edition:p.edition}})+'.';
    const response=await fetch('http://127.0.0.1:19199/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,returnSecureToken:true})});
    assert.equal(response.status,200,await response.clone().text());credentials.set(key,(await response.json()).idToken);
  }
}
// Credentials are synthetic and scoped to this harness. Actual emulator token
// rules are verified separately by awakening-candidate-rules.mjs.
const server=createServer(createGatewayHandler({verifyToken:verified|| (async token=>{if(!identities.has(token))throw Error('invalid token');return identities.get(token);}),store,allowedOrigin:origin,testMode:true}));
await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/profile';
const call=async(method,body,token='fixture-owner',from=origin,route=url)=>{const r=await fetch(route,{method,headers:{authorization:'Bearer '+(credentials.get(token)||token),'content-type':'application/json',origin:from},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
try{
  assert.equal((await call('GET',undefined,'bad')).status,401);
  assert.equal((await call('GET',undefined,'fixture-personal')).status,403);
  assert.equal((await call('GET',undefined,'fixture-owner','https://foreign.invalid')).status,403);
  assert.equal((await call('GET',undefined,'fixture-stranger')).status,409);
  assert.equal((await call('PUT',{principal:owner,packet:encodeProfile(old),expectedRevision:1},'fixture-personal')).status,403);
  assert.equal((await call('POST',{},'fixture-owner',origin,url.replace('/profile','/reset'))).status,404);
  const local1=localStore(),local2=localStore(),local3=localStore();
  let offline=false,loseAck=false;
  const c1=createSyncClient({owner:uid,storage:local1,request:async(m,b)=>{if(offline)throw Error('offline');const r=await call(m,b);if(loseAck&&m==='PUT'){loseAck=false;throw Error('ack lost');}return r;}});
  const c2=createSyncClient({owner:uid,storage:local2,request:call}),c3=createSyncClient({owner:uid,storage:local3,request:call});
  assert.deepEqual(await c1.inspect(),old);await assert.rejects(c1.bindExact(profile('fixture-old',1,'wrong initial snapshot').docs));assert.equal(await local1.load(),null);assert.equal(await c1.bindExact(old.docs),'ok');await assert.rejects(c1.bindExact(old.docs));assert.equal(await c2.pull(),'ok');assert.equal(await c3.pull(),'ok');
  await c1.stage(profile('fixture-old',2,'first saved update').docs);offline=true;assert.equal(await c1.flush(),'offline');assert((await local1.load()).pending);offline=false;loseAck=true;assert.equal(await c1.flush(),'offline');assert.equal(await c1.flush(),'ok');assert.equal((await store.read(uid)).active.revision,2);
  await c2.stage(profile('fixture-old',2,'stale work').docs);assert.equal(await c2.flush(),'conflict');assert((await local2.load()).pending);
  await assert.rejects(c2.acceptRemote());assert.equal(await c2.acceptRemote({confirmed:true}),'ok');assert.equal((await local2.load()).quarantine.length,1);
  // Archive verification, explicit confirmation and atomic generation rotation only
  // inside this synthetic harness. No HTTP route or real reset operation exists.
  const snapshot=(await store.read(uid)).active,archive=await R.archive(snapshot);
  const fresh=profile('fixture-new',snapshot.revision+1);
  await assert.rejects(R.propose(snapshot,archive,{newEpoch:fresh.epoch,initialDocs:fresh.docs,confirmed:false}));
  const next=await R.propose(snapshot,archive,{newEpoch:fresh.epoch,initialDocs:fresh.docs,confirmed:true});
  await c3.stage(profile('fixture-old',2,'offline old generation').docs);
  await store.transact(uid,vault=>{assert.deepEqual(vault.active,snapshot);return {control:{epoch:next.epoch},active:next,archives:{...vault.archives,[snapshot.epoch]:wireHead(snapshot)}};});
  const after=await store.read(uid);assert.deepEqual(readHead(uid,after.archives[snapshot.epoch]),await R.verify(archive));assert.equal(A.economy(after.active.docs['cfg/new-awakening'].d).earned,0);
  assert.equal(await c3.flush(),'conflict');assert.equal((await local3.load()).conflict.reason,'generation');assert((await local3.load()).pending);
  assert.equal((await call('PUT',{expectedRevision:next.revision,packet:encodeProfile(profile('fixture-old',next.revision+1,'old'))})).status,409);
  const relabeled=profile('fixture-new',next.revision+1);relabeled.docs=profile('fixture-old',2).docs;
  assert.equal((await call('PUT',{expectedRevision:next.revision,packet:encodeProfile(relabeled)})).status,400);
  const malformed=profile('fixture-new',next.revision+1);malformed.docs['journal/bad']={body:'bad'};
  assert.equal((await call('PUT',{expectedRevision:next.revision,packet:encodeProfile(malformed)})).status,400);
  assert.equal(await c3.acceptRemote({confirmed:true}),'ok');assert.equal((await local3.load()).quarantine[0].pending.packet.epoch,'fixture-old');
  await c3.stage(profile('fixture-new',next.revision+1,'new story').docs);assert.equal(await c3.flush(),'ok');
  const end=await store.read(uid);assert.equal(end.active.epoch,'fixture-new');assert.deepEqual(end.archives,after.archives);
  const wipe=profile('fixture-new',end.active.revision+1);assert.equal((await call('PUT',{expectedRevision:end.active.revision,packet:encodeProfile(wipe)})).status,409);
  const concurrent={expectedRevision:end.active.revision,packet:encodeProfile({...end.active,revision:end.active.revision+1})};const replies=await Promise.all([call('PUT',concurrent),call('PUT',concurrent)]);assert.deepEqual(replies.map(r=>r.status).sort(),[200,409]);
  console.log('PASS '+(admin?'Firebase Admin SDK emulator':emulator?'Firebase emulator':'in-memory')+' HTTP sync cycle: authentication, offline retry, lost ACK, revision conflict, verified archive, atomic new epoch, stale write denial, explicit quarantine');
}finally{await new Promise(r=>server.close(r));if(adminApp)await deleteApp(adminApp);}
