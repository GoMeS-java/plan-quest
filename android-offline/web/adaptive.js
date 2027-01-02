/* Local-only adaptive coach. No health predictions, network, or reward currency.
 * Feedback is linked to actual activity, at most one observation per kind/day. */
(function(root){
 'use strict';
 const A=root.VkachNewAwakening, DAY=86400000;
 const keys=['chair-squat','wall-pushup','gentle-core'];
 const labels={'chair-squat':'Вставание со стула','wall-pushup':'Отжимания от стены','gentle-core':'Подъём коленей сидя'};
 const age=(a,b)=>(Date.parse(a)-Date.parse(b))/DAY;
 const clone=x=>JSON.parse(JSON.stringify(x));
 const validRate=r=>['easy','normal','hard'].includes(r);
 const get=p=>p.adaptive??{enabled:true,targets:{'chair-squat':5,'wall-pushup':5,'gentle-core':5},marks:{},changes:{},lastPhysical:null,session:null,notice:null};
 function draft(profile){const p=clone(profile);p.adaptive=get(p);return p;}
 const domain=(p,day,type,extra)=>A.apply(p,{epoch:p.epoch,day,type,...extra});
 function plan(p,light=false){const a=get(p);return keys.map(kind=>({kind,label:labels[kind],reps:Math.max(1,light?Math.floor(a.targets[kind]/2):a.targets[kind])}));}
 function record(p,day,kind,rating,full=true){
   if(!validRate(rating)||![...keys,'steps','meditation'].includes(kind))throw Error('Выбери самочувствие');
   const a=p.adaptive, marks=a.marks[kind]??(a.marks[kind]={});
   // First observation counts; a later hard rating may override it for safety.
   if(marks[day]&&rating!=='hard')return p;
   if(marks[day]?.rating==='hard')return p;
   marks[day]={rating,full:!!full};
   const recent=Object.entries(marks).filter(([d])=>age(day,d)>=0&&age(day,d)<=35&&(!a.changes[kind]||d>a.changes[kind])).sort(([x],[y])=>x.localeCompare(y)).map(([,v])=>v);
   const hard=recent.slice(-3).filter(x=>x.rating==='hard').length>=2;
   const easy=recent.length>=3&&recent.slice(-3).every(x=>x.rating==='easy'&&x.full);
   const eligible=easy&&a.enabled&&age(day,p.startDay)>=14&&p.mode==='normal'&&(!a.changes[kind]||age(day,a.changes[kind])>=14);
   const physical=kind!=='meditation';
   if(hard){
     let before,after;
     if(kind==='steps'){before=p.stepGoal;after=Math.max(0,before-500);p.stepGoal=after;}
     else if(kind==='meditation'){before=p.meditationTarget??300;after=Math.max(60,before-60);p.meditationTarget=after;}
     else{before=a.targets[kind];after=Math.max(1,before-1);a.targets[kind]=after;}
     a.changes[kind]=day;if(before!==after)a.notice={day,text:(labels[kind]||({steps:'Ходьба',meditation:'Медитация'}[kind]))+' · следующий ориентир облегчен'};
   }else if(eligible&&(!physical||!a.lastPhysical||age(day,a.lastPhysical)>=14)&&(!physical||!p.lastActivation||age(day,p.lastActivation)>=14)){
     let changed=false;
     if(kind==='steps'){
       // Existing monthly/phase gate, based on actual walking records. Never exceed the configured ceiling.
       const proposal=A.nextStep(p,day);
       if(proposal!==null){p.stepGoal=Math.min(proposal,p.stepGoal+500);p.lastIncrease=day;changed=true;}
     }else if(kind==='meditation'){const before=p.meditationTarget??300;p.meditationTarget=Math.min(600,before+60);changed=p.meditationTarget!==before;}
     else if(a.targets[kind]<10){a.targets[kind]++;changed=true;}
     if(changed){a.changes[kind]=day;if(physical){a.lastPhysical=day;p.lastActivation=day;}a.notice={day,text:(labels[kind]||({steps:'Ходьба',meditation:'Медитация'}[kind]))+' · следующий ориентир немного вырос'};}
   }
   return p;
 }
 function readiness(p,day,rating){
   if(p.mode==='recovery'||p.mode==='return')return p;
   const a=p.adaptive;
   if(rating==='hard'){if(p.mode==='normal')a.autoLight=true;p=domain(p,day,'check',{value:'hard'});}
   else{
     if(p.checks[day]==='hard')return p;
     p=domain(p,day,'check',{value:rating});
     const m=p.adaptive;if(m.autoLight&&rating==='easy'&&Object.entries(p.checks).filter(([d,r])=>r==='easy'&&age(day,d)>=0&&age(day,d)<=7).length>=2){p=domain(p,day,'mode',{value:'normal'});p.adaptive.autoLight=false;}
   }
   return p;
 }
 function apply(profile,day,action){
   if(day<profile.startDay||!Number.isFinite(Date.parse(day)))throw Error('Неверная дата');
   let p=draft(profile),a=p.adaptive;const s=a.session;
   switch(action.type){
     case 'preferences':a.enabled=!!action.enabled;break;
     case 'begin':{
       if(s)break;
       if(typeof action.id!=='string'||!Number.isFinite(action.now))throw Error('Не удалось начать');
       if(p.mode==='recovery'&&!action.light)throw Error('Выбери лёгкий вариант');
       a.session={id:action.id,day,started:action.now,plan:plan(p,!!action.light||p.mode!=='normal'),index:0,done:[]};break;
     }
     case 'exercise':{
       if(!s||s.id!==action.id||s.index!==action.index||s.day!==day)throw Error('Занятие изменилось');
       const item=s.plan[s.index];if(!item)throw Error('Занятие завершено');
       if(action.skip){s.index++;break;}
       if(!validRate(action.rating)||!Number.isInteger(action.reps)||action.reps<1||action.reps>item.reps)throw Error('Укажи выполненные повторения');
       s.done.push({kind:item.kind,reps:action.reps,rating:action.rating,full:action.reps===item.reps});s.index++;
       if(action.rating==='hard')s.index=s.plan.length;
       break;
     }
     case 'finish':{
       if(!s||s.id!==action.id)break;
       if(action.discard||!s.done.length){a.session=null;break;}
       const elapsed=Math.max(1,Math.min(600,Math.round((action.now-s.started)/60000)));
       const effort=s.done.some(x=>x.rating==='hard')?'hard':s.done.every(x=>x.rating==='easy')?'easy':'normal';
       // Only completed exercises are logged. A partial/light plan is never evidence for increasing load.
       p=readiness(p,s.day,effort);
       for(const x of s.done)record(p,s.day,x.kind,x.rating,x.full&&x.reps===p.adaptive.targets[x.kind]);
       p=domain(p,s.day,'workout',{id:s.id,kind:'home',minutes:elapsed,effort,exercises:s.done.map(x=>({kind:x.kind,sets:1,reps:x.reps})),notes:''});
       p.adaptive.session=null;break;
     }
     case 'steps':{
       if(!validRate(action.rating))throw Error('Выбери самочувствие');
       p=domain(p,day,'steps',{amount:action.amount});p=readiness(p,day,action.rating);
       p=record(p,day,'steps',action.rating,action.amount>=p.days[day].stepGoal);break;
     }
     case 'meditation':{
       const timer=p.timer;
       if(!timer||timer.id!==action.id||timer.state.status!=='finished'||!timer.recorded||timer.feedback)break;
       const duration=A.elapsed(timer.state,0);
       if(duration>0&&action.rating!=='skip'){record(p,day,'meditation',action.rating,duration>=(timer.target??p.meditationTarget??300));}
       timer.feedback=action.rating;break;
     }
     default:throw Error('Неизвестное действие');
   }
   return p;
 }
 root.VkachAdaptive=Object.freeze({get,plan,apply});
})(typeof window==='undefined'?globalThis:window);
