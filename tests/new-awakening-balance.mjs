import assert from 'node:assert/strict';
import '../src/new-awakening.js';
import '../src/new-awakening-world.js';
import '../src/new-awakening-wardrobe.js';
import '../src/new-awakening-progress.js';
import {validatePurchases} from '../cloud/awakening-candidate/profile-schema.mjs';
const A=globalThis.VkachNewAwakening,W=globalThis.VkachAwakeningWardrobe,P=globalThis.VkachAwakeningProgress;
const start='2027-01-02',end='2027-07-31';
const day=i=>new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10);
const fresh=()=>A.profile({epoch:'balance-fixture',startDay:start,gymEarliest:'2027-02-01',stepGoal:1000,stepCeiling:7000});
const ev=(p,d,type,extra)=>A.apply(p,{epoch:p.epoch,day:d,type,...extra});
const offers=Object.keys(A.roomRanks).flatMap(room=>[2,3].map(level=>A.roomOffer(room,level)));
assert.equal(offers.length,20);
assert.equal(offers.reduce((n,x)=>n+x.cost,0),863);
assert.equal(A.roomOffer('vault',3).rank,23);
assert.equal(A.roomOffer('fake',2),null);
let previous=0;
for(let rank=1;rank<=50;rank++){assert(A.rankNeed(rank)>=previous);assert(A.rankNeed(rank)<=40+20*(rank-1));previous=A.rankNeed(rank);}
const blank=fresh();assert.equal(A.construction(blank).built,0);assert(A.construction(blank).offers.every(o=>o.status==='rank'));assert(P.story(blank,end).every(c=>!c.day));assert.equal(W.reconcile(blank,end,null).stage,1);
function simulate(label,activeDays,breakFrom=-1,breakTo=-1){
 let p=fresh(),buys=[],ward=null,rows=[],milestones={},before=null;
 const total=Math.round((Date.parse(end)-Date.parse(start))/86400000)+1;
 for(let i=0;i<total;i++){
  const d=day(i),weekday=i%7,rest=i>=breakFrom&&i<breakTo;
  if(i===breakFrom)p=ev(p,d,'mode',{value:'recovery'});
  if(i===breakTo)p=ev(p,d,'mode',{value:'return'});
  if(!rest&&activeDays.includes(weekday)){
   for(const key of (activeDays.length===3?['wash','teeth-pm']:['teeth-am','wash','skin-am','teeth-pm']))p=ev(p,d,'ritual',{key,done:true});
   p=ev(p,d,'steps',{amount:activeDays.length===3?500:1000});
   if(i%2===0)p=ev(p,d,'meditation',{id:'m'+i,seconds:activeDays.length===3?60:300});
   if(i%2===1)p=ev(p,d,'journal-create',{id:'j'+i,body:'Fixture',at:new Date(d+'T12:00:00Z').toISOString()});
   if(i>=14&&i%7===0)p=ev(p,d,'check',{value:'normal'});
  }
  const construction=A.construction(p,buys),offer=construction.offers.find(x=>x.status==='available');
  if(offer&&!rest){const key='citadel-'+offer.room+'-'+offer.level;buys.push({kind:'citadel-room',currency:'shards',item:key,room:offer.room,level:offer.level,cost:offer.cost,ts:i+1});}
  const current=A.construction(p,buys);ward=W.reconcile(p,d,ward);
  const chapters=P.story(p,d).filter(c=>c.day).length;
  const snapshot={rank:current.wallet.L,earned:current.wallet.earned,balance:current.wallet.avail,built:current.built,wardrobe:ward.stage,chapters};
  for(const name of ['rank','earned','built','wardrobe','chapters'])if(before)assert(snapshot[name]>=before[name],label+' lost '+name);
  if(rest&&before)assert.deepEqual(snapshot,before,label+' changed while resting');
  if(snapshot.built>0&&!milestones.firstUpgrade)milestones.firstUpgrade=d;
  if(snapshot.rank>=20&&!milestones.vault)milestones.vault=d;
  if(snapshot.wardrobe===5&&!milestones.wardrobe5)milestones.wardrobe5=d;
  if(snapshot.chapters===7&&!milestones.lastChapter)milestones.lastChapter=d;
  if(d===end||day(i+1).slice(0,7)!==d.slice(0,7))rows.push({month:d.slice(0,7),...snapshot});
  before=snapshot;
 }
 const docs=Object.fromEntries(buys.map(b=>['buys/'+b.item,{d:b,u:b.ts}]));
 validatePurchases(docs,p,{});
 assert.equal(p.phases.gym,null);assert.equal(p.phases.reading,null); // optional advanced habits are never necessary
 assert(P.story(p,end)[0].day);assert.equal(A.economy(p,buys).L,A.economy(p).L);
 return {label,rows,milestones,p,buys,ward};
}
const gentle=simulate('Three active days/week',[0,2,4]);
const normal=simulate('Five active days/week',[0,1,2,3,4]);
const recovery=simulate('Six active days/week + 21-day break',[0,1,2,3,4,5],60,81);
assert(normal.rows.at(-1).rank>gentle.rows.at(-1).rank);
assert(normal.rows.at(-1).built>=10);
assert(normal.rows.at(-1).wardrobe===5);
assert(normal.rows.at(-1).chapters===7);
assert(recovery.rows.at(-1).wardrobe===5);
assert(recovery.rows.at(-1).chapters===7);
assert(gentle.rows.at(-1).chapters>=4);
assert(gentle.rows.at(-1).built>0);assert(gentle.rows.at(-1).wardrobe>=4);
// Older paid receipts remain valid at original cost, but a new purchase cannot use old prices.
const old=normal.buys[0],legacy={...old,cost:5},legacyPath='buys/'+old.item,legacyDocs={[legacyPath]:{d:legacy,u:1}};
validatePurchases(legacyDocs,normal.p);validatePurchases(legacyDocs,normal.p,legacyDocs);assert.throws(()=>validatePurchases(legacyDocs,normal.p,{}));
for(const result of [gentle,normal,recovery]){console.log(result.label,JSON.stringify(result.rows));console.log('  milestones',JSON.stringify(result.milestones));}
console.log('PASS seven-month economy: bounded prices, cumulative ranks, real evidence and no loss during 21-day break, optional phases, legacy paid receipts');
