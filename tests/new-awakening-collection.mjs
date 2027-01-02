import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../src/new-awakening.js';
import '../src/new-awakening-world.js';
import '../src/shelter-items.js';
import '../src/new-awakening-collection.js';
const A=globalThis.VkachNewAwakening,C=globalThis.VkachAwakeningCollection,S=globalThis.VkachShelter;
const start='2027-01-02',today='2027-01-16';let p=A.profile({epoch:'collection-fixture',startDay:start,gymEarliest:'2027-02-01',stepGoal:6000});
let l=C.reconcile(p,today,null);assert.deepEqual(l,C.blank(p.epoch));assert(C.valid(l,p));
assert.throws(()=>C.choose(l,{},'aura','au_soft'));
assert.deepEqual(C.look(l,{bg:'b_abyss',frame:'fr_wood',title:'__none__'}),{title:'__none__'});
assert.deepEqual(C.shelter(l,{owned:{clock:1},placements:{clock:{room:'rest',slot:'wall',at:1}}}).owned,{});
const event=(day,type,extra)=>{p=A.apply(p,{epoch:p.epoch,day,type,...extra});};
event(start,'meditation',{id:'fixture',seconds:300});l=C.reconcile(p,start,l);
assert(C.owns(l,'aura','au_soft'));assert(!C.owns(l,'frame','au_soft'));assert(l.decor.lamp);
assert.equal(C.choose(l,{},'aura','au_soft').aura,'au_soft');
assert(!l.cosmetics.fr_wood);assert(!l.cosmetics.fr_abyss);
for(let n=0;n<8;n++){const d=new Date(Date.parse(start)+n*86400000).toISOString().slice(0,10);event(d,'ritual',{key:'wash',done:true});}
event(today,'check',{value:'normal'});event(today,'ritual',{key:'wash',done:true});
const reward=A.economy(p).earned;l=C.reconcile(p,today,l);assert(l.cosmetics.fr_wood);assert(l.decor.mirror);assert.equal(A.economy(p).earned,reward);
let room=C.shelter(l,null);room=S.place(room,'mirror','rest','wall',1,null,Date.now());assert(room);assert.equal(S.occupant(room,'rest','wall'),'mirror');assert.equal(S.place(room,'abyssobelisk','rest','floor',3,null,Date.now()),null);
assert.deepEqual(C.shelter(l,room),room);assert.deepEqual(C.reconcile({...p,days:{},growthEvidence:{},seals:{},mode:'recovery'},today,l),l);
assert.deepEqual(C.shelter(C.blank('new'),room).placements,{});assert.deepEqual(C.reconcile({...p,epoch:'new',days:{},growthEvidence:{},seals:{}},today,l),C.blank('new'));
assert(!C.valid({...l,cosmetics:{constructor:today}},p));assert(!C.valid({...l,decor:{clock:'2027-02-30'}},p));
const late='2027-07-02';for(let n=0;n<125;n++){const d=new Date(Date.parse(start)+n*86400000).toISOString().slice(0,10);event(d,'ritual',{key:'wash',done:true});}
p.seals.keeper='2027-05-01';
const mature=C.reconcile(p,late,l,{rooms:6,fateComplete:false});assert(mature.cosmetics.fr_neon);assert(!mature.cosmetics.fr_abyss);
const rare=C.reconcile(p,late,mature,{rooms:6,fateComplete:true,realm:{rebuild11:{at:1,version:1}}});assert(rare.cosmetics.fr_abyss);assert(rare.decor.abyssobelisk);assert(rare.cosmetics.fr_rebuilt);assert.deepEqual(C.reconcile(p,late,rare),rare);
// The original static artwork library must not become unreachable or silently add unknown assets.
const source=readFileSync(new URL('../src/game.html',import.meta.url),'utf8');
const ids=new Set([...source.matchAll(/COS\.(\w+) = \{ cat: '(\w+)'/g)].map(m=>m[1]));
for(const m of source.matchAll(/\['(\w+)', '(?:fx|lv|frame|aura|font|snd|pat|chk|bg|coin|bar|tab)',/g))if(m[1].includes('_'))ids.add(m[1]);
for(const m of source.matchAll(/"id": "(t_\w+)"/g))ids.add(m[1]);
assert.deepEqual([...C.ids('cosmetics')].sort(),[...ids].sort());
const roomMap=source.match(/var ROOM_OF = \{([^}]+)\}/)[1];assert.deepEqual([...C.ids('decor')].sort(),[...roomMap.matchAll(/: '(\w+)'/g)].map(m=>m[1]).sort());
console.log('PASS visual collection: all static art IDs, early rewards, hidden gating, no shards, permanent ownership, placement and epoch isolation');
