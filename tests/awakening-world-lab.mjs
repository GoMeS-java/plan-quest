import assert from 'node:assert/strict';
import '../src/new-awakening.js';
import '../src/new-awakening-world.js';
import '../src/new-awakening-wardrobe.js';
import '../src/shelter-items.js';
import '../src/new-awakening-collection.js';
import '../awakening-lab/realm-achievements.js';
import '../awakening-lab/legends.js';
import '../awakening-lab/fate.js';
const A=globalThis.VkachNewAwakening,W=globalThis.VkachAwakeningWorld,Realm=globalThis.VkachRealm,Fate=globalThis.VkachFate,Legends=globalThis.VkachLegends;
const start='2027-01-02',today='2027-02-20',stamp=Date.parse(today+'T12:00:00Z');
let p=A.profile({epoch:'world-fixture',startDay:start,gymEarliest:'2027-02-01',stepGoal:1000});
const data={'cfg/new-awakening-lab':p};
const tx={get:k=>data[k],set:(k,v)=>data[k]=structuredClone(v),list:c=>Object.entries(data).filter(([k])=>k.startsWith(c+'/')).map(([k,v])=>({...v,id:k.slice(c.length+1)}))};
// Legacy records must not count as today's activity or become hidden rewards.
for(let i=1;i<=29;i++){const day='2027-01-'+String(i).padStart(2,'0');data['days/'+day]={q:Array(10).fill(true),steps:10000,kcal:100};data['per/'+day]={squat:[stamp],pushup:[stamp]};}
data['cfg/chains-discoveries']={'chains-free':start};
assert.equal(W.facts(p,today).active.length,0);assert.equal(W.presentation(p,today).st.steps,0);
Realm.reconcile(tx,today,stamp,{calorieTarget:2000,exerciseThresholds:{squat:1,pushup:1}});assert.equal(Realm.owned(data[Realm.path]).length,0);
Legends.reconcile(tx,today,stamp);assert.equal(Legends.earned(data['cfg/legends']).length,0);
const apply=(day,type,extra)=>{p=A.apply(p,{epoch:p.epoch,day,type,...extra});data['cfg/new-awakening-lab']=p;};
for(const day of ['2027-01-02','2027-01-04','2027-01-06','2027-01-10','2027-01-12','2027-01-14','2027-01-18']){apply(day,'ritual',{key:'wash',done:true});apply(day,'steps',{amount:1000});}
apply('2027-01-18','workout',{id:'fixture',kind:'home',minutes:4,exercises:[{kind:'chair-squat',sets:2,reps:3}]});
const f=W.facts(p,today);assert.equal(f.active.length,7);assert.equal(f.steps,7000);assert.equal(f.sq,6);assert.equal(f.sets,2);assert.equal(W.presentation(p,today).st.steps,7000);
data['buys/citadel-rest-2']={kind:'citadel-room',currency:'shards',room:'rest',level:2,cost:5,ts:stamp};
Realm.reconcile(tx,today,stamp,{});const earned=Realm.owned(data[Realm.path]);assert(earned.some(x=>x.id==='rebuild01'));assert(earned.some(x=>x.id==='ascent-rhythm'));assert.equal(earned.some(x=>x.id==='ascent-chains'),Boolean(p.seals.return));
Fate.reconcile(tx,W.fateEvidence(p,today,tx.list('buys')),stamp);assert(Fate.discovered(data['cfg/fate']).length>0);
const snapshot=JSON.stringify(data['cfg/fate']);Fate.reconcile(tx,W.fateEvidence(p,today,tx.list('buys')),stamp+1);assert.equal(JSON.stringify(data['cfg/fate']),snapshot);
console.log('PASS awakening-world: ignored old habit records, new activity and room evidence, persistent hidden discoveries, no duplicate receipts');

// Execute the generated original-only UI offer function with its real balance
// module. This parity check does not need a browser and covers all 20 offers.
const {readFileSync}=await import('node:fs'),{runInNewContext}=await import('node:vm');
const generated=readFileSync(new URL('../awakening-lab/index.html',import.meta.url),'utf8');
const offerStart=generated.indexOf('function citadelUpgradeOffer(room,level)'),offerEnd=generated.indexOf('// v1: existing room purchases',offerStart);
assert(offerStart>=0&&offerEnd>offerStart);
const renovations=Object.fromEntries(Object.keys(A.roomRanks).map(room=>[room,['Fixture 1','Fixture 2']]));
const context={citadelRenovations:renovations,document:{querySelector:()=>({dataset:{minRank:'1'}})},VkachNewAwakening:A};
runInNewContext(generated.slice(offerStart,offerEnd),context);
for(const room of Object.keys(A.roomRanks))for(const level of [2,3]){
 const ui=context.citadelUpgradeOffer(room,level-1),expected=A.roomOffer(room,level);
 assert.equal(ui.cost,expected.cost);assert.equal(ui.rank,expected.rank);assert.equal(ui.level,expected.level);
}
assert.equal(context.citadelUpgradeOffer('rest',3),null);
console.log('PASS generated lab UI: all 20 offers use the same price and rank contract as the candidate server');

// Offline cinematic media is exclusively packaged by the isolated lab builder.
const sw=readFileSync(new URL('../awakening-lab/sw.js',import.meta.url),'utf8');
assert(generated.indexOf('src="new-awakening-cinematic.js"')<generated.indexOf('src="new-awakening-prologue.js"'));
assert(sw.includes('"new-awakening-cinematic.js"'));
for(const fx of ['mirror','clash','fracture','hammer','door','glow']){
 const path='awakening-foley/'+fx+'.mp3';
 assert(sw.includes('"assets/'+path+'"'));
 assert.deepEqual(readFileSync(new URL('../awakening-lab/assets/'+path,import.meta.url)),readFileSync(new URL('../lab-assets/'+path,import.meta.url)));
}
console.log('PASS isolated cinematic bundle: script order, six exact offline media files, service worker precache');
