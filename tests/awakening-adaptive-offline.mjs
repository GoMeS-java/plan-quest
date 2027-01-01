import assert from 'node:assert/strict';
await import('../src/new-awakening.js');
await import('../android-offline/web/adaptive.js');
const A=globalThis.VkachNewAwakening,C=globalThis.VkachAdaptive;
const profile=()=>A.profile({epoch:'qa',startDay:'2027-01-02',gymEarliest:'2027-02-01',stepGoal:6000,stepCeiling:12000});
const act=(p,d,a)=>C.apply(p,d,a);
const time=d=>Date.parse(d+'T10:00:00Z');
function exercise(p,d,rating,id='s'+d){
 p=act(p,d,{type:'begin',id,now:time(d)});
 for(let index=0;index<3&&C.get(p).session.index<3;index++){
  const item=C.get(p).session.plan[index];
  p=act(p,d,{type:'exercise',id,index,reps:item.reps,rating});
 }
 return act(p,d,{type:'finish',id,now:time(d)+300000});
}
let p=profile();for(const d of ['2027-01-02','2027-01-05','2027-01-09'])p=exercise(p,d,'easy');
assert.equal(C.get(p).targets['chair-squat'],5);
p=exercise(p,'2027-01-16','easy');
assert.equal(C.get(p).targets['chair-squat'],6);assert.equal(C.get(p).targets['wall-pushup'],5);assert.equal(C.get(p).targets['gentle-core'],5);
p=exercise(p,'2027-01-16','easy','same-day');assert.equal(C.get(p).targets['chair-squat'],6);
p=exercise(p,'2027-01-19','hard');p=exercise(p,'2027-01-22','hard');assert.equal(C.get(p).targets['chair-squat'],5);assert.equal(p.mode,'light');
assert.equal(p.days['2027-01-22'].workouts['s2027-01-22'].exercises.length,1);
assert.equal(Object.keys(p.days['2027-01-22'].workouts).length,1);p=act(p,'2027-01-22',{type:'finish',id:'s2027-01-22',now:time('2027-01-22')});assert.equal(Object.keys(p.days['2027-01-22'].workouts).length,1);
let q=profile();for(const d of ['2027-01-20','2027-01-24','2027-01-27','2027-01-31','2027-02-02'])q=act(q,d,{type:'steps',amount:6000,rating:'easy'});assert.equal(q.stepGoal,6500);assert.equal(q.days['2027-02-02'].stepGoal,6000);
q=act(q,'2027-02-03',{type:'steps',amount:6600,rating:'normal'});assert.equal(q.stepGoal,6500);
q=act(q,'2027-02-04',{type:'steps',amount:5000,rating:'hard'});q=act(q,'2027-02-05',{type:'steps',amount:4000,rating:'hard'});assert.equal(q.stepGoal,6000);
let m=profile();for(const d of ['2027-01-15','2027-01-16','2027-01-17']){
 m=A.apply(m,{epoch:m.epoch,day:d,type:'meditation',id:d,seconds:300});m.timer={id:d,day:d,target:300,state:{status:'finished',elapsed:300000,since:null},recorded:true};
 m=act(m,d,{type:'meditation',id:d,rating:'easy'});
}
assert.equal(m.meditationTarget,360);assert.equal(m.days['2027-01-17'].meditationTarget,300);
m=act(m,'2027-01-17',{type:'meditation',id:'2027-01-17',rating:'easy'});assert.equal(m.meditationTarget,360);
let z=act(profile(),'2027-01-20',{type:'preferences',enabled:false});for(const d of ['2027-01-20','2027-01-23','2027-01-26'])z=exercise(z,d,'easy');assert.equal(C.get(z).targets['chair-squat'],5);
z=act(z,'2027-01-27',{type:'begin',id:'skip',now:time('2027-01-27')});z=act(z,'2027-01-27',{type:'exercise',id:'skip',index:0,skip:true});z=act(z,'2027-01-27',{type:'finish',id:'skip',discard:true});assert.equal(z.days['2027-01-27'],undefined);
assert.equal(z.targetWeight,null);assert.equal(z.calorieBands,null);
console.log('PASS adaptive coach: completed actual records, duplicate guard, adaptation period, single physical increase, moderate feedback holds, repeated hard eases, meditation target history, skip and opt-out');
