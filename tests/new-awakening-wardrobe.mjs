import assert from 'node:assert/strict';
import '../src/new-awakening.js';
import '../src/new-awakening-world.js';
import '../src/new-awakening-wardrobe.js';
const A=globalThis.VkachNewAwakening,W=globalThis.VkachAwakeningWardrobe;
const start='2027-01-02',end='2027-07-02';
let p=A.profile({epoch:'wardrobe-fixture',startDay:start,gymEarliest:'2027-02-01',stepGoal:1000});
let ledger=W.reconcile(p,end,null);
assert.deepEqual(W.resolve(ledger,{top:'knit_beige',bottom:'pants_black',outer:'aw_royal'}),W.DEFAULT);
assert.equal(ledger.stage,1);assert.equal(W.available(ledger).length,2);assert.throws(()=>W.select(ledger,{},'top','aw_rag_top'));
assert.throws(()=>W.select(ledger,{},'outer','aw_royal'));assert.equal(W.pending(ledger).length,0);
const e=(day,type,extra)=>{p=A.apply(p,{epoch:p.epoch,day,type,...extra});};
for(let i=0;i<8;i++){const day=new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10);e(day,'ritual',{key:'wash',done:true});}
e('2027-01-16','check',{value:'normal'});e('2027-01-16','ritual',{key:'wash',done:true});
const rewardBefore=A.economy(p).earned;ledger=W.reconcile(p,'2027-01-16',ledger);assert.equal(ledger.stage,2);assert(W.owns(ledger,'top','knit_beige'));assert(!W.owns(ledger,'outer','aw_royal'));assert.throws(()=>W.select(ledger,{},'bottom','knit_beige'));
assert.equal(W.select(ledger,{},'top','knit_beige').top,'knit_beige');assert(W.pending(ledger).length>0);
const ack=W.acknowledge(ledger);assert.equal(W.pending(ack).length,0);assert.deepEqual(W.reconcile(p,'2027-01-16',ack),ack);assert.equal(A.economy(p).earned,rewardBefore);
e('2027-01-20','meditation',{id:'fixture-med',seconds:300}); // actual meditation receipt
for(let i=0;i<130;i++){const d=new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10);e(d,'ritual',{key:'wash',done:true});}
p.seals['open-book']='2027-02-10';p.seals['first-book']='2027-03-10';p.seals.keeper='2027-05-01';
const mature=W.reconcile(p,end,ack,{rooms:3,capital:true,fateComplete:true});
assert.equal(mature.stage,5);assert(W.owns(mature,'outer','aw_night'));assert(W.owns(mature,'outer','aw_capital_coat'));assert.equal(Object.keys(mature.stages).length,4);
const reduced={...p,days:{},growthEvidence:{},mode:'recovery'};
assert.deepEqual(W.reconcile(reduced,end,mature,{}),mature);
assert.equal(W.reconcile({...p,epoch:'new',days:{},growthEvidence:{},seals:{},phases:{}},end,mature).stage,1);
console.log('PASS wardrobe: starter rags, calendar alone insufficient, tier/slot gating, one-time receipts, no currency, permanent earned clothing, new epoch isolation');
