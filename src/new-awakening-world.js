/* Projection of the new profile into the existing world's presentation and discovery engines.
 * No private text, food quantity, weight change, debt or historical legacy task input. */
(function(root){
 'use strict';
 function facts(p,today){
   const f={active:[],walk:[],training:[],mind:[],care:[],squat:[],pushup:[],reviewWeeks:[],readingWeeks:[],customWeeks:[],steps:0,sq:0,pu:0,sets:0,checks:0,goals:0,seals:{}};
   if(!p)return f;
   const valid=d=>d>=p.startDay&&d<=today,readingWeeks=new Map();
   for(const [d,r] of Object.entries(p.days||{}).sort(([a],[b])=>a.localeCompare(b))){
     if(!valid(d))continue;
     const rituals=Object.values(r.rituals||{}).filter(Boolean).length,workouts=Object.values(r.workouts||{}),reading=Object.values(r.reading||{}).some(x=>x.pages>0),mind=reading||r.meditationSeconds>0;
     if(rituals||workouts.length||mind||r.steps>0)f.active.push(d);
     if(rituals)f.care.push(d);if(mind)f.mind.push(d);
     if(r.steps>0){f.walk.push(d);f.steps+=r.steps;}
     if(workouts.length)f.training.push(d);
     const kinds=new Set();
     for(const w of workouts)for(const e of w.exercises||[]){
       f.sets+=e.sets||0;
       if(e.kind==='chair-squat'){kinds.add('squat');f.sq+=(e.sets||0)*(e.reps||0);}
       if(['wall-pushup','supported-pushup'].includes(e.kind)){kinds.add('pushup');f.pu+=(e.sets||0)*(e.reps||0);}
     }
     for(const k of kinds)f[k].push(d);
     if(reading){const w=root.VkachNewAwakening.week(d);readingWeeks.set(w,(readingWeeks.get(w)||0)+1);}
     f.checks+=rituals+Number(mind)+Number(workouts.length>0)+Number(r.steps>0);
   }
   for(const [w,row] of Object.entries(p.weeks||{})){
     if(w>today||root.VkachNewAwakening.week(p.startDay)>w)continue;
     if(row['nutrition-review']||row['wellbeing-review'])f.reviewWeeks.push(w);
     if(Object.keys(p.weeklyDefs||{}).some(k=>row[k]))f.customWeeks.push(w);
   }
   f.readingWeeks=[...readingWeeks].filter(([,n])=>n>=2).map(([w])=>w);
   f.goals=Object.values(p.goals||{}).filter(g=>g.status==='done').length;
   f.seals=Object.fromEntries(Object.entries(p.seals||{}).filter(([,d])=>valid(d)));
   return f;
 }
 function presentation(p,today){
   const f=facts(p,today);
   return {slots:{},pts:{},ach:{},ups:{squat:[],pushup:[]},nups:{},nlev:{},trials:{},forgeAspects:{},chainsAspect:null,st:{steps:f.steps,sq:f.sq,pu:f.pu,sets:f.sets},level:{squat:1,pushup:1}};
 }
 function realm(p,today,s){
   const f=facts(p,today);
   return Object.assign(s,{active:f.active.length,steps:f.steps,heavy:f.training.length,walkDays:f.walk.length,studyDays:f.mind.length,studyWeeks:f.readingWeeks.length,activeRun:0,calorieDays:0,squatDays:f.squat.length,pushupDays:f.pushup.length,exerciseAspects:Number(f.squat.length>0)+Number(f.pushup.length>0),goals:f.goals,forgeDaily:f.care.length>0,forgeWeekly:f.customWeeks.length>0,chains:false,reviewWeeks:f.reviewWeeks.length,returned:!!f.seals.return});
 }
 function mysteries(p,today,s,since){
   const f=facts(p,today);for(const [k,days] of [['walk',f.walk],['training',f.training],['active',f.active],['study',f.mind]])s[k]=new Set(days.filter(d=>d>since));return s;
 }
 function echoes(p,today){
   const f=facts(p,today);return {care:f.care.length,mind:f.mind.length,training:f.training.length,reviews:f.reviewWeeks.length,active:f.active.length};
 }
 function fateEvidence(p,today,buys=[]){
   const f=facts(p,today),e={...f.seals},d=today;
   for(const [key,days] of [['walk',f.walk],['training',f.training],['mind',f.mind],['care',f.care],['active',f.active],['review',f.reviewWeeks]])for(const n of [3,7,14,30])if(days.length>=n)e[key+'-'+n]=d;
   if(buys.some(b=>b.kind==='citadel-room'&&b.currency==='shards'))e.room=d;
   return e;
 }
 root.VkachAwakeningWorld=Object.freeze({facts,presentation,realm,mysteries,echoes,fateEvidence});
})(typeof window==='undefined'?globalThis:window);
