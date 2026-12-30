// Validation of the private Awakening model and high-risk existing record types.
// Snapshot validation is not proof that actions happened; no production wiring.
import '../../src/new-awakening.js';
import '../../src/food.js';
const A=globalThis.VkachNewAwakening,Food=globalThis.VkachFood;
const fail=()=>{throw Error('invalid private profile record');};
const require=(v)=>{if(!v)fail();};
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const entries=x=>{require(object(x));return Object.entries(x);};
const id=x=>typeof x==='string'&&/^[-a-zA-Z0-9_]{1,100}$/.test(x)&&!['__proto__','prototype','constructor'].includes(x);
const num=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const int=(x,min,max)=>Number.isSafeInteger(x)&&num(x,min,max);
const text=(x,max)=>typeof x==='string'&&x.length<=max;
const bool=x=>typeof x==='boolean';
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString().slice(0,10)===x;
const iso=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(Date.parse(x)).toISOString()===x;
const optional=(x,fn)=>x===null||fn(x);
const between=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/86400000);
const rituals=['teeth-am','wash','skin-am','teeth-pm','skin-pm','shower'];
const seals=['first-breath','foundation','inner-silence','first-lines','open-book','first-book','reading-month','strength','keeper','return','journal-rhythm'];
const efforts=['easy','normal','hard'];
const exercises=['chair-squat','wall-pushup','supported-pushup','gentle-core','other'];
const schedule=x=>Array.isArray(x)&&x.length<=2&&new Set(x).size===x.length&&x.every(v=>int(v,0,6));
const mood=x=>optional(x,v=>int(v,1,5));
const journalText=x=>object(x)&&text(x.title,200)&&text(x.body,30000)&&mood(x.mood);
const focus=x=>object(x)&&exercises.includes(x.exercise)&&['technique','reps','variation','set'].includes(x.focus);
function stamp(x){
  if(!object(x)||!iso(x.at)||!day(x.localDay)||!int(x.offsetMinutes,-840,840)||!optional(x.timezone,v=>text(v,100)))return false;
  const local=new Date(Date.parse(x.at)+60000*x.offsetMinutes).toISOString();
  return local.slice(0,10)===x.localDay&&local.slice(11,16)===x.localTime;
}
export function validateAwakening(p,epoch){
  require(object(p)&&p.schema===1&&p.epoch===epoch);
  const base=A.profile(p); // exact domain settings range validation
  require(Object.keys(base).every(k=>Object.hasOwn(p,k))&&Object.keys(p).every(k=>Object.hasOwn(base,k)||k==='timer'));
  const active=d=>day(d)&&d>=p.startDay;
  require(['normal','light','recovery','return'].includes(p.mode)&&optional(p.readiness,v=>efforts.includes(v)));
  require(object(p.phases)&&Object.keys(p.phases).sort().join(',')==='gym,reading');
  for(const [kind,d] of entries(p.phases))require(d===null||active(d)&&between(d,p.startDay)>=14&&(kind!=='gym'||d>=p.gymEarliest));
  if(p.phases.reading&&p.phases.gym)require(Math.abs(between(p.phases.reading,p.phases.gym))>=14);
  require(schedule(p.workoutDays)&&schedule(p.gymDays)&&(!p.gymDays.length||p.phases.gym));
  require(int(p.meditationTarget,60,3600)&&optional(p.savingsGoal,v=>num(v,1,1e12)));
  for(const key of ['lastIncrease','lastActivation','exerciseDeferredUntil'])require(optional(p[key],active));
  for(const [k,d] of entries(p.deferredUntil))require(['reading','gym'].includes(k)&&active(d));
  for(const [d,v] of entries(p.checks))require(active(d)&&efforts.includes(v));
  for(const [d,v] of entries(p.recoveryDays))require(active(d)&&v===true);
  for(const [k,v] of entries(p.reminders))require(['hygiene','meditation','reading','workout','review','journal'].includes(k)&&bool(v));
  require(optional(p.exerciseFocus,x=>focus(x)&&active(x.day)));
  require(Array.isArray(p.exerciseFocusHistory)&&p.exerciseFocusHistory.every(x=>focus(x)&&active(x.day)&&active(x.ended)&&x.ended>=x.day&&['keep','ease','defer'].includes(x.result)));
  for(const [k,b] of entries(p.books))require(id(k)&&object(b)&&text(b.title,300)&&b.title.trim()&&text(b.author,300)&&int(b.page,0,Number.MAX_SAFE_INTEGER)&&optional(b.total,v=>int(v,1,100000)&&v>=b.page)&&bool(b.finished));
  for(const [d,row] of entries(p.days)){
    require(active(d)&&object(row)&&optional(row.steps,v=>int(v,0,1000000))&&int(row.stepGoal,0,50000)&&int(row.meditationTarget,60,3600)&&int(row.meditationSeconds,0,Number.MAX_SAFE_INTEGER));
    for(const [k,v] of entries(row.rituals))require(rituals.includes(k)&&bool(v));
    let seconds=0;for(const [k,v] of entries(row.sessions??{})){require(id(k)&&int(v,1,86400));seconds+=v;}require(row.meditationSeconds===seconds);
    for(const [k,r] of entries(row.reading))require(id(k)&&object(r)&&p.phases.reading&&d>=p.phases.reading&&id(r.book)&&Object.hasOwn(p.books,r.book)&&int(r.pages,1,100000));
    for(const [k,w] of entries(row.workouts))require(id(k)&&object(w)&&['home','gym'].includes(w.type)&&(w.type!=='gym'||p.phases.gym&&d>=p.phases.gym)&&int(w.minutes,1,600)&&text(w.notes,1000)&&optional(w.effort,v=>efforts.includes(v))&&Array.isArray(w.exercises)&&w.exercises.length<=20&&w.exercises.every(x=>object(x)&&exercises.includes(x.kind)&&int(x.sets,1,100)&&optional(x.reps,v=>int(v,1,1000))));
  }
  for(const [d,marks] of entries(p.weeks)){require(day(d)&&A.week(d)===d&&between(d,p.startDay)>=-6);for(const [k,v] of entries(marks))require(id(k)&&bool(v));}
  for(const [k,v] of entries(p.weeklyDefs))require(id(k)&&object(v)&&text(v.title,300)&&v.title.trim()&&bool(v.archived));
  for(const [k,v] of entries(p.goals))require(id(k)&&object(v)&&text(v.title,300)&&v.title.trim()&&text(v.description,2000)&&['active','done','archived'].includes(v.status));
  for(const [d,v] of entries(p.weights))require(active(d)&&num(v,1,1000));
  require(optional(p.draft,journalText));
  const journalDays=new Set();
  for(const [k,j] of entries(p.journal)){
    require(id(k)&&journalText(j)&&j.id===k&&j.body.trim()&&stamp(j.created)&&active(j.created.localDay)&&iso(j.updatedAt)&&j.updatedAt>=j.created.at&&bool(j.deleted));
    journalDays.add(j.created.localDay);
  }
  for(const [d,v] of entries(p.journalDays))require(active(d)&&v===true&&journalDays.has(d));
  for(const d of journalDays)require(p.journalDays[d]===true);
  for(const [d,v] of entries(p.earnedDays))require(active(d)&&int(v,0,7)&&v>=A.rewards(p,d));
  for(const d of Object.keys(p.days))require((p.earnedDays[d]??0)>=A.rewards(p,d));
  for(const [k,d] of entries(p.seals))require(seals.includes(k)&&active(d));
  for(const [d,flags] of entries(p.growthEvidence)){require(active(d));for(const [k,v] of entries(flags))require(['body','will','mind','path','citadel'].includes(k)&&v===true);}
  require(Array.isArray(p.history)&&p.history[0]?.kind==='start'&&p.history[0].day===p.startDay);
  const seen=new Set();for(const [i,h] of p.history.entries()){
    require(object(h)&&active(h.day));
    if(i===0)continue;
    require(['seal','phase','goal'].includes(h.kind)&&id(h.key));const key=h.kind+':'+h.key;require(!seen.has(key));seen.add(key);
    require(h.kind==='seal'?p.seals[h.key]===h.day:h.kind==='phase'?p.phases[h.key]===h.day:Object.hasOwn(p.goals,h.key));
  }
  for(const k of Object.keys(p.seals))require(seen.has('seal:'+k));
  for(const k of Object.keys(p.phases))if(p.phases[k])require(seen.has('phase:'+k));
  if(p.timer!==undefined){const t=p.timer,s=t?.state;require(object(t)&&id(t.id)&&object(s)&&['idle','running','paused','finished'].includes(s.status)&&int(s.elapsed,0,Number.MAX_SAFE_INTEGER)&&(s.status==='running'?int(s.since,0,Number.MAX_SAFE_INTEGER):s.since===null)&&(t.recorded===undefined||bool(t.recorded)&&(!t.recorded||s.status==='finished')));}
}
export function validatePrivateRows(docs){
  const money=(x)=>num(x,0,1e15),ts=x=>int(x,0,Number.MAX_SAFE_INTEGER);
  for(const [path,{d:r}] of Object.entries(docs)){
    if(r===null)continue;const [group,key]=path.split('/');
    if(group==='weights')require(day(r.date)&&num(r.kg,1,1000)&&ts(r.ts));
    if(group==='tx')require(day(r.date)&&money(r.amt)&&['in','out','xfer'].includes(r.kind)&&ts(r.ts)&&(r.counted===undefined||bool(r.counted))&&(r.pending===undefined||bool(r.pending)));
    if(group==='jar')require(day(r.date)&&num(r.a,-1e15,1e15)&&ts(r.ts));
    if(group==='items')require(['comm','subs','debts'].includes(r.list)&&money(r.amt));
    const food=Object.entries(Food.collections).find(([,name])=>name===group)?.[0];
    if(food){require(Food.read({[path]:{d:r}},food).length===1&&ts(r.created)&&ts(r.updated)&&r.updated>=r.created);if(food==='meals')require(r.id===key&&bool(r.deleted));if(food==='days')require(r.date===key);}
  }
}

// The existing ten rooms and exact two-stage prices; no alternative reward shop.
const ranks={throne:1,observatory:5,rest:1,study:1,archive:10,forge:5,gatehouse:1,refectory:5,cloister:8,vault:20};
export function validatePurchases(docs,p){
  const purchases=Object.entries(docs).filter(([k,v])=>k.startsWith('buys/')&&v.d!==null);
  const wallet=A.economy(p);
  let cost=0;
  for(const [path,{d:r}] of purchases){
    require(Object.hasOwn(ranks,r.room)&&r.kind==='citadel-room'&&r.currency==='shards'&&[2,3].includes(r.level));
    const key='citadel-'+r.room+'-'+r.level;
    require(path==='buys/'+key&&r.item===key&&r.cost===(r.level===2?5:12)&&int(r.ts,0,Number.MAX_SAFE_INTEGER));
    require(wallet.L>=Math.max(ranks[r.room]+(r.level===3?3:0),r.level===2?3:8));
    if(r.level===3)require(docs['buys/citadel-'+r.room+'-2']?.d);
    cost+=r.cost;
  }
  require(cost<=wallet.earned);
}
