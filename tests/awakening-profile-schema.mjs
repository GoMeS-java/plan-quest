import assert from 'node:assert/strict';
import {validateDocuments} from '../cloud/awakening-candidate/http.mjs';
import {createGatewayHandler} from '../cloud/awakening-candidate/http.mjs';
import {encodeProfile} from '../cloud/awakening-candidate/gateway.mjs';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const sandbox={window:{}};runInNewContext(readFileSync(new URL('../src/citadel-world.js',import.meta.url),'utf8'),sandbox);
const expectedRanks=sandbox.window.CitadelWorld.ranks;
const schema=readFileSync(new URL('../cloud/awakening-candidate/profile-schema.mjs',import.meta.url),'utf8');
assert.deepEqual(JSON.parse(JSON.stringify(runInNewContext('('+schema.match(/const ranks=(\{[^}]+\});/)[1]+')'))),JSON.parse(JSON.stringify(expectedRanks)));
assert.match(readFileSync(new URL('../src/game.html',import.meta.url),'utf8'),/cost:next===2\?5:12/);
const A=globalThis.VkachNewAwakening,F=globalThis.VkachFood;
const epoch='synthetic-schema',startDay='2027-01-02',owner='synthetic-owner';
let p=A.profile({epoch,startDay,gymEarliest:'2027-02-01',stepGoal:1000,stepCeiling:7000});
const ev=(day,type,fields)=>{p=A.apply(p,{epoch,day,type,...fields});};
for(const day of ['2027-01-02','2027-01-03','2027-01-04','2027-01-05'])ev(day,'ritual',{key:'wash',done:true});
ev('2027-01-02','steps',{amount:1000});ev('2027-01-02','meditation',{id:'m',seconds:120});
ev('2027-01-02','workout',{id:'w',kind:'home',minutes:4,exercises:[{kind:'chair-squat',sets:1,reps:2}]});
ev('2027-01-02','journal-create',{id:'j',body:'synthetic private entry',at:new Date(2027,0,2,12).toISOString()});
ev('2027-01-02','weekly',{id:'review',done:true});
ev('2027-01-16','check',{value:'easy'});ev('2027-01-16','activate',{kind:'reading',confirmed:true});
ev('2027-01-16','book',{id:'b',title:'Fixture',total:100});ev('2027-01-16','read',{id:'b',session:'r',pages:2});
const docs={'cfg/new-awakening':{d:p,u:1},'weights/w':{d:{date:startDay,kg:90,ts:1},u:1},'tx/t':{d:{date:startDay,kind:'in',amt:100,ts:1},u:1},'jar/j':{d:{date:startDay,a:20,ts:1},u:1},'items/i':{d:{list:'comm',amt:20},u:1}};
const tx={get:k=>docs[k]?.d,set:(k,v)=>docs[k]={d:v,u:1},delete:k=>docs[k]={d:null,u:1},list:c=>Object.entries(docs).filter(([k,v])=>k.startsWith(c+'/')&&v.d).map(([,v])=>v.d)};
F.setComplete(tx,startDay,true,10);
const meal=F.putDraft(tx,{id:'meal1',date:startDay,kind:Object.keys(F.kinds)[0],items:[],edit:null},null,11); // valid empty draft
const good={edition:'original',owner,epoch,revision:1,docs};
assert.equal(validateDocuments(good),good);
const mutate=fn=>{const x=structuredClone(good);fn(x.docs['cfg/new-awakening'].d,x.docs);assert.throws(()=>validateDocuments(x));};
mutate(p=>p.earnedDays[startDay]=999);
mutate(p=>p.days[startDay].rituals.smoking=true);
mutate(p=>p.days[startDay].steps=-1);
mutate(p=>p.days[startDay].meditationSeconds=999);
mutate(p=>p.days[startDay].workouts.w.type='gym');
mutate(p=>p.days[startDay].workouts.w.exercises[0].sets=0);
mutate(p=>p.phases.gym='2027-01-02');
mutate(p=>p.journal.j.created.localTime='00:00');
mutate(p=>p.journal.j.created.offsetMinutes=999);
mutate(p=>p.journalDays['2027-01-03']=true);
mutate(p=>p.days['2027-01-16'].reading.r.book='missing');
mutate(p=>p.seals.forged=startDay);
mutate(p=>p.history.push({kind:'seal',key:'first-lines',day:startDay}));
mutate(p=>p.growthEvidence['2027-02-30']={will:true});
mutate(p=>delete p.stepGoal);
mutate(p=>p.legacyPenalty=1);
mutate((p,d)=>d['weights/w'].d.kg='90');
mutate((p,d)=>d['weights/w'].d.date='2027-02-30');
mutate((p,d)=>d['tx/t'].d.amt=-1);
mutate((p,d)=>d['jar/j'].d.a='100');
mutate((p,d)=>d['items/i'].d.list='invalid');
mutate((p,d)=>d['food-days/'+startDay].d.complete='yes');
// Earn enough for a real rank-3 room improvement — no synthetic inflated wallet.
for(let i=0;i<20;i++){const day=new Date(Date.parse('2027-01-17')+i*86400000).toISOString().slice(0,10);for(const key of ['teeth-am','wash','skin-am','teeth-pm','skin-pm','shower'])ev(day,'ritual',{key,done:true});ev(day,'steps',{amount:1000});}
const purchase=(room,level,cost)=>({kind:'citadel-room',currency:'shards',room,level,item:'citadel-'+room+'-'+level,name:'Fixture',cost,ts:1});
const richer=structuredClone(good);richer.docs['cfg/new-awakening'].d=p;
const path='buys/citadel-rest-2';richer.docs[path]={d:purchase('rest',2,5),u:1};
assert.equal(validateDocuments(richer),richer);
for(const mutate of [
 d=>d[path].d.cost=-5,
 d=>d[path].d.currency='abyss',
 d=>d[path].d.kind='irl',
 d=>d[path].d.room='vault',
 d=>d['buys/citadel-vault-2']={d:purchase('vault',2,5),u:1},
 d=>d['buys/citadel-study-3']={d:purchase('study',3,12),u:1},
 d=>d['buys/duplicate']={d:purchase('rest',2,5),u:1}
]){const bad=structuredClone(richer);mutate(bad.docs);assert.throws(()=>validateDocuments(bad));}
let vault={control:{epoch},active:good,archives:{}};
const store={read:async()=>vault,transact:async(uid,f)=>{vault=f(vault);return vault;}};
const server=createServer(createGatewayHandler({verifyToken:async token=>({uid:token,edition:'original-awakening'}),store,allowedOrigin:'http://127.0.0.1:19876',testMode:true}));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
 const url='http://127.0.0.1:'+server.address().port+'/profile';
 const req=(token,packet)=>fetch(url,{method:packet?'PUT':'GET',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:packet?JSON.stringify({expectedRevision:1,packet}):undefined});
 assert.equal((await req(owner)).status,200);
 assert.equal((await req('different-owner')).status,409); // a misconfigured store cannot leak owner data
 const bad=structuredClone(good);bad.revision=2;bad.docs['cfg/new-awakening'].d.earnedDays[startDay]=1000;
 assert.equal((await req(owner,encodeProfile(bad))).status,400);assert.equal(vault.active.revision,1);
 const good2=structuredClone(richer);good2.revision=2;assert.equal((await req(owner,encodeProfile(good2))).status,200);
 const remove=structuredClone(good2);remove.revision=3;remove.docs[path]={d:null,u:3};
 const response=await fetch(url,{method:'PUT',headers:{authorization:'Bearer '+owner,'content-type':'application/json'},body:JSON.stringify({expectedRevision:2,packet:encodeProfile(remove)})});
 assert.equal(response.status,409);assert(vault.active.docs[path].d);
}finally{await new Promise(r=>server.close(r));}
console.log('PASS profile schema: actual domain data, 22 invalid personal/financial/food/reward records, 7 forged purchases, immutable paid room, wrong-owner GET and atomic rejected PUT');
