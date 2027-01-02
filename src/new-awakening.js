/* New Awakening domain model. No browser storage, cloud calls, or production profile mutation.
 * Private profile settings are supplied at runtime, never compiled into a public bundle. */
(function(root){
  'use strict';
  const EXERCISES=['chair-squat','wall-pushup','supported-pushup','gentle-core','other'];
  const DAY=86400000, MODES=['normal','light','recovery','return'];
  const RITUALS=Object.freeze({morning:['teeth-am','wash','skin-am'],day:['meditation'],evening:['teeth-pm','skin-pm','shower']});
  const copy=x=>JSON.parse(JSON.stringify(x));
  const fail=reason=>{throw new Error(reason);};
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  function dayNumber(d){
    if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)) fail('invalid day');
    const t=Date.parse(d+'T00:00:00Z');
    if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==d)fail('invalid day');
    return t/DAY;
  }
  function localDay(date=new Date()){
    return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
  }
  function week(day){const n=dayNumber(day),weekday=new Date(n*DAY).getUTCDay();return new Date((n-(weekday+6)%7)*DAY).toISOString().slice(0,10);}
  function number(n,min,max){if(typeof n!=='number'||!Number.isFinite(n)||n<min||n>max)fail('invalid number');return n;}
  function integer(n,min,max){number(n,min,max);if(!Number.isInteger(n))fail('invalid integer');return n;}
  function id(x){if(typeof x!=='string'||!/^[-a-zA-Z0-9_]{1,100}$/.test(x)||['__proto__','prototype','constructor'].includes(x))fail('invalid id');return x;}
  function str(x,max){if(typeof x!=='string'||x.length>max)fail('invalid text');return x;}
  function stamp(at){const d=new Date(at);if(!Number.isFinite(d.getTime()))fail('invalid time');return {at:d.toISOString(),localDay:localDay(d),localTime:[d.getHours(),d.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':'),offsetMinutes:-d.getTimezoneOffset()||0,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||null};}
  function profile({epoch,startDay,gymEarliest,stepGoal,stepCeiling=stepGoal,startWeight=null,targetWeight=null,calorieBands=null}){
    id(epoch);dayNumber(startDay);dayNumber(gymEarliest);if(gymEarliest<startDay)fail('gym before start');
    integer(stepGoal,0,50000);integer(stepCeiling,stepGoal,50000);
    if(startWeight!==null)number(startWeight,1,1000);if(targetWeight!==null)number(targetWeight,1,1000);
    if(calorieBands!==null){number(calorieBands.low,1,100000);number(calorieBands.high,calorieBands.low,100000);}
    return {schema:1,epoch,startDay,gymEarliest,stepGoal,stepCeiling,startWeight,targetWeight,calorieBands:copy(calorieBands),mode:'normal',readiness:null,phases:{reading:null,gym:null},days:{},weeks:{},weeklyDefs:{},deferredUntil:{},books:{},journal:{},journalDays:{},draft:null,weights:{},goals:{},checks:{},seals:{},earnedDays:{},reminders:{},growthEvidence:{},recoveryDays:{},workoutDays:[2,5],gymDays:[],exerciseFocus:null,exerciseFocusHistory:[],exerciseDeferredUntil:null,meditationTarget:300,savingsGoal:null,history:[{kind:'start',day:startDay}],lastIncrease:null,lastActivation:null};
  }
  function active(p,day){if(dayNumber(day)<dayNumber(p.startDay))fail('before awakening');}
  function dayRow(p,d){active(p,d);return p.days[d]??(p.days[d]={rituals:{},steps:null,stepGoal:p.stepGoal,meditationSeconds:0,meditationTarget:p.meditationTarget??300,reading:{},workouts:{}});}
  function seal(p,key,day){if(!own(p.seals,key)){p.seals[key]=day;p.history.push({kind:'seal',key,day});}}
  function weeklyCount(p,w,type){return Object.entries(p.days).filter(([d,row])=>week(d)===w&&Object.values(row.workouts).some(x=>x.type===type)).length;}
  function freshReadiness(p,day){const latest=Object.keys(p.checks).filter(d=>d<=day).sort().at(-1);return !!latest&&dayNumber(day)-dayNumber(latest)<=7&&p.checks[latest]==='easy'&&p.readiness==='easy';}
  function eligible(p,kind,day){
    active(p,day);if(!['reading','gym'].includes(kind))fail('unknown phase');
    if(p.phases[kind]||(p.deferredUntil?.[kind]&&day<p.deferredUntil[kind]))return false;
    if(dayNumber(day)-dayNumber(p.startDay)<14||p.mode!=='normal'||!freshReadiness(p,day))return false;
    if(p.lastActivation&&dayNumber(day)-dayNumber(p.lastActivation)<14)return false;
    if(kind==='gym'&&day<p.gymEarliest)return false;
    // An observed rhythm, not perfection: voluntary marks on at least four distinct days.
    return Object.entries(p.days).filter(([d,r])=>d<day&&dayNumber(day)-dayNumber(d)<=14&&Object.values(r.rituals).some(Boolean)).length>=4;
  }
  function nextStep(p,day){
    active(p,day);if(p.mode!=='normal'||!freshReadiness(p,day)||dayNumber(day)-dayNumber(p.startDay)<14)return null;
    if(p.lastActivation&&dayNumber(day)-dayNumber(p.lastActivation)<14)return null;
    if(p.lastIncrease&&day.slice(0,7)<=p.lastIncrease.slice(0,7))return null;
    const monthIndex=x=>Number(x.slice(0,4))*12+Number(x.slice(5,7));
    if(monthIndex(day)-monthIndex(p.startDay)>6)return null;
    if(!p.lastIncrease&&day.slice(0,7)===p.startDay.slice(0,7))return null;
    if(Object.entries(p.days).filter(([d,r])=>d<day&&dayNumber(day)-dayNumber(d)<=14&&r.steps!==null&&r.steps>=r.stepGoal).length<4)return null;
    return p.stepGoal<p.stepCeiling?Math.min(p.stepCeiling,p.stepGoal+1000):null;
  }
  function exerciseProposal(p,day){
    active(p,day);
    if(p.mode!=='normal'||!freshReadiness(p,day)||dayNumber(day)-dayNumber(p.startDay)<14||p.exerciseFocus||p.exerciseDeferredUntil&&day<p.exerciseDeferredUntil||p.lastActivation&&dayNumber(day)-dayNumber(p.lastActivation)<14)return [];
    const marks=new Map();let hard=false;
    for(const [d,row] of Object.entries(p.days)){
      if(d>=day||dayNumber(day)-dayNumber(d)>14)continue;
      for(const w of Object.values(row.workouts||{})){
        if(w.type!=='home')continue;
        if(w.effort==='hard')hard=true;
        if(!['easy','normal'].includes(w.effort))continue;
        for(const x of w.exercises||[]){if(x.kind==='other')continue;if(!marks.has(x.kind))marks.set(x.kind,new Set());marks.get(x.kind).add(d);}
      }
    }
    if(hard)return [];
    return [...marks].filter(([,dates])=>dates.size>=2).map(([kind])=>kind);
  }
  function apply(state,event){
    const p=copy(state), e=event, d=e.day;
    if(e.epoch!==p.epoch)fail('foreign history');active(p,d);
    switch(e.type){
      case 'ritual':{
        if(!Object.values(RITUALS).flat().filter(x=>x!=='meditation').includes(e.key))fail('unknown ritual');
        dayRow(p,d).rituals[e.key]=!!e.done;break;}
      case 'steps':dayRow(p,d).steps=integer(e.amount,0,1000000);break;
      case 'check':{
        if(!['easy','normal','hard'].includes(e.value))fail('unknown readiness');p.readiness=e.value;p.checks[d]=e.value;
        if(e.value==='hard')p.mode='light';break;}
      case 'mode':if(!MODES.includes(e.value))fail('unknown mode');p.mode=e.value;break;
      case 'activate':{
        if(!eligible(p,e.kind,d)||e.confirmed!==true)fail('phase not ready');p.phases[e.kind]=d;p.lastActivation=d;
        seal(p,'first-breath',d);p.history.push({kind:'phase',key:e.kind,day:d});break;}
      case 'phase-defer':{
        if(!['reading','gym'].includes(e.kind)||p.phases[e.kind])fail('unknown or active phase');
        p.deferredUntil??={};p.deferredUntil[e.kind]=new Date((dayNumber(d)+integer(e.days,1,60))*DAY).toISOString().slice(0,10);break;}
      case 'step-goal':{
        const v=integer(e.amount,0,p.stepCeiling),proposal=nextStep(p,d);
        if(v>p.stepGoal&&(e.confirmed!==true||v!==proposal))fail('increase not ready');
        if(v>p.stepGoal){p.lastIncrease=d;p.lastActivation=d;}p.stepGoal=v;if(p.days[d])p.days[d].stepGoal=v;break;}
      case 'workout':{
        const r=dayRow(p,d),key=id(e.id);if(own(r.workouts,key))break;
        if(!['home','gym'].includes(e.kind)||e.kind==='gym'&&(!p.phases.gym||d<p.phases.gym))fail('workout unavailable');
        const exercises=(e.exercises??[]);if(!Array.isArray(exercises)||exercises.length>20)fail('invalid exercise list');
        const details=exercises.map(x=>{if(!EXERCISES.includes(x.kind))fail('unknown exercise');return {kind:x.kind,sets:integer(x.sets,1,100),reps:x.reps==null?null:integer(x.reps,1,1000)};});
        if(e.effort!=null&&!['easy','normal','hard'].includes(e.effort))fail('invalid effort');
        r.workouts[key]={type:e.kind,minutes:integer(e.minutes,1,600),notes:str(e.notes||'',1000),exercises:details,effort:e.effort??null};
        if(e.effort==='hard'){p.readiness='hard';p.mode='light';p.checks[d]='hard';}
        if(e.kind==='gym'&&Object.entries(p.days).filter(([day,row])=>day<=d&&Object.values(row.workouts).some(w=>w.type==='gym')).length>=2)seal(p,'strength',d);break;}
      case 'exercise-focus':{
        if(e.confirmed!==true||!exerciseProposal(p,d).includes(e.exercise)||!['technique','reps','variation','set'].includes(e.focus))fail('exercise change not ready');
        p.exerciseFocus={exercise:e.exercise,focus:e.focus,day:d};p.lastActivation=d;break;}
      case 'exercise-focus-close':{
        if(!p.exerciseFocus||!['keep','ease','defer'].includes(e.result))fail('no active exercise focus');
        p.exerciseFocusHistory??=[];p.exerciseFocusHistory.push({...p.exerciseFocus,ended:d,result:e.result});p.exerciseFocus=null;
        if(e.result!=='keep')p.exerciseDeferredUntil=new Date((dayNumber(d)+7)*DAY).toISOString().slice(0,10);
        if(e.result==='ease'){p.mode='light';p.readiness='hard';p.checks[d]='hard';}break;}
      case 'exercise-defer':p.exerciseDeferredUntil=new Date((dayNumber(d)+7)*DAY).toISOString().slice(0,10);break;
      case 'workout-days':{
        if(!Array.isArray(e.days)||e.days.length>2||new Set(e.days).size!==e.days.length)fail('invalid schedule');
        if(e.kind==='gym'&&(!p.phases.gym||d<p.phases.gym))fail('gym unavailable');
        if(e.kind!=null&&!['home','gym'].includes(e.kind))fail('unknown workout kind');
        p[e.kind==='gym'?'gymDays':'workoutDays']=e.days.map(x=>integer(x,0,6));break;}
      case 'meditation-target':p.meditationTarget=integer(e.seconds,60,3600);if(p.days[d])p.days[d].meditationTarget=p.meditationTarget;break;
      case 'savings-goal':p.savingsGoal=e.amount==null?null:number(e.amount,1,1e12);break;
      case 'meditation':{
        // A session receipt replaces, never adds, on duplicate delivery.
        const r=dayRow(p,d),key=id(e.id);r.sessions??={};
        if(!own(r.sessions,key)){r.sessions[key]=integer(e.seconds,1,86400);r.meditationSeconds=Object.values(r.sessions).reduce((a,b)=>a+b,0);}
        if(r.meditationSeconds>=300)seal(p,'inner-silence',d);break;}
      case 'journal-draft':p.draft={title:str(e.title||'',200),body:str(e.body||'',30000),mood:e.mood==null?null:integer(e.mood,1,5)};break;
      case 'journal-create':{
        const key=id(e.id);if(own(p.journal,key))break;
        const body=str(e.body||'',30000),title=str(e.title||'',200);if(!body.trim())fail('empty entry');
        const created=stamp(e.at);if(created.localDay!==d)fail('day mismatch');
        p.journal[key]={id:key,title,body,created,updatedAt:created.at,mood:e.mood==null?null:integer(e.mood,1,5),deleted:false};p.draft=null;p.journalDays??={};p.journalDays[d]=true;seal(p,'first-lines',d);
        if(Object.keys(p.journalDays).filter(day=>day<=d&&dayNumber(d)-dayNumber(day)<14).length>=7)seal(p,'journal-rhythm',d);break;}
      case 'journal-edit':case 'journal-delete':case 'journal-restore':{
        const j=p.journal[id(e.id)];if(!j)fail('unknown entry');
        if(e.expected!==j.updatedAt)fail('entry changed');
        const updated=stamp(e.at).at;if(updated<=j.updatedAt)fail('stale edit');
        if(e.type==='journal-edit'){if(j.deleted)fail('deleted entry');if(!str(e.body||'',30000).trim())fail('empty entry');j.title=str(e.title||'',200);j.body=str(e.body||'',30000);j.mood=e.mood==null?null:integer(e.mood,1,5);}
        else j.deleted=e.type==='journal-delete';j.updatedAt=updated;break;}
      case 'book':{
        if(!p.phases.reading||d<p.phases.reading)fail('reading not active');
        const key=id(e.id);if(own(p.books,key))break;const title=str(e.title,300).trim();if(!title)fail('book title required');
        const total=e.total==null?null:integer(e.total,1,100000),page=integer(e.page??0,0,total??100000);
        if(total!==null&&page===total)fail('book already finished');
        p.books[key]={title,author:str(e.author||'',300),total,page,finished:false};break;}
      case 'book-edit':{
        const b=p.books[id(e.id)];if(!b)fail('unknown book');const title=str(e.title,300).trim();if(!title)fail('book title required');
        b.title=title;b.author=str(e.author||'',300);b.total=e.total==null?null:integer(e.total,Math.max(1,b.page),100000);if(!b.finished&&b.total!==null&&b.page===b.total){if(!Object.values(p.days).some(row=>Object.values(row.reading).some(x=>x.book===e.id)))fail('book not ready');b.finished=true;seal(p,'first-book',d);}break;}
      case 'book-finish':{
        const key=id(e.id),b=p.books[key];if(!b)fail('unknown book');if(b.finished)break;
        if(e.confirmed!==true||b.total!==null||!Object.values(p.days).some(row=>Object.values(row.reading).some(x=>x.book===key)))fail('book not ready');
        b.finished=true;seal(p,'first-book',d);break;}
      case 'read':{
        if(!p.phases.reading||d<p.phases.reading)fail('reading not active');
        const key=id(e.id),b=p.books[key];if(!b)fail('unknown book');const row=dayRow(p,d),session=id(e.session);
        if(own(row.reading,session))break;if(b.finished)fail('book completed');
        const amount=integer(e.pages,1,100000);if(b.total!==null&&b.page+amount>b.total)fail('above total');
        row.reading[session]={book:key,pages:amount};b.page+=amount;if(b.total!==null&&b.page===b.total){b.finished=true;seal(p,'first-book',d);}seal(p,'open-book',d);break;}
      case 'weight':p.weights[d]=number(e.amount,1,1000);break;
      case 'weekly-definition':{
        const key=id(e.id),title=str(e.title,300).trim();if(!title)fail('weekly title required');p.weeklyDefs??={};p.weeklyDefs[key]={title,archived:!!e.archived};break;}
      case 'settings':{
        if(e.calorieBands!==undefined){const b=e.calorieBands;if(b!==null){number(b.low,1,100000);number(b.high,b.low,100000);}p.calorieBands=copy(b);}
        if(e.startWeight!==undefined)p.startWeight=e.startWeight===null?null:number(e.startWeight,1,1000);
        if(e.targetWeight!==undefined)p.targetWeight=e.targetWeight===null?null:number(e.targetWeight,1,1000);break;}
      case 'weekly':{
        const w=week(d);p.weeks[w]??={};p.weeks[w][id(e.id)]=!!e.done;break;}
      case 'goal':{
        const key=id(e.id);if(e.status&&!['active','archived','done'].includes(e.status))fail('unknown status');
        const title=str(e.title,300).trim();if(!title)fail('goal title required');p.goals[key]={title,description:str(e.description||'',2000),status:e.status||'active'};break;}
      case 'reminder':{
        if(!['hygiene','meditation','reading','workout','review','journal'].includes(e.key))fail('unknown reminder');p.reminders[e.key]=!!e.enabled;break;}
      default:fail('unknown action');
    }
    const priorDays=Object.entries(p.days).filter(([k,r])=>k<d&&Object.values(r.rituals).some(Boolean)).map(([k])=>k).sort();
    if(e.type==='ritual'&&e.done){
      const previous=priorDays.at(-1);if(previous&&dayNumber(d)-dayNumber(previous)>=4)seal(p,'return',d);
      if(dayNumber(d)-dayNumber(p.startDay)>=14&&priorDays.length>=7)seal(p,'foundation',d);
    }
    if(e.type==='check'&&e.value!=='hard'&&dayNumber(d)-dayNumber(p.startDay)>=14&&priorDays.length>=4)seal(p,'first-breath',d);
    p.recoveryDays??={};
    if(e.type==='mode'&&e.value==='recovery')p.recoveryDays[d]=true;
    if(e.type==='ritual'&&e.done&&priorDays.length>=4&&Object.keys(p.recoveryDays).some(day=>day<d))seal(p,'keeper',d);
    if(p.phases.reading&&dayNumber(d)-dayNumber(p.phases.reading)>=29&&Object.entries(p.days).filter(([day,row])=>day<=d&&dayNumber(d)-dayNumber(day)<30&&Object.keys(row.reading).length).length>=15)seal(p,'reading-month',d);
    p.growthEvidence??={};const evidence=p.growthEvidence[d]??(p.growthEvidence[d]={}),r=p.days[d];
    if(r?.steps>0||Object.keys(r?.workouts||{}).length)evidence.body=true;
    if(Object.values(r?.rituals||{}).some(Boolean)||p.journalDays?.[d])evidence.will=true;
    if(r?.meditationSeconds>0||Object.keys(r?.reading||{}).length)evidence.mind=true;
    if(e.type==='activate'||e.type==='goal'&&e.status==='done'&&state.goals[e.id]?.status!=='done')evidence.path=true;
    if(e.type==='goal'&&e.status==='done'&&!p.history.some(x=>x.kind==='goal'&&x.key===e.id))p.history.push({kind:'goal',key:e.id,day:d});
    p.earnedDays??={};
    p.earnedDays[d]=Math.max(p.earnedDays[d]||0,rewards(p,d));
    return p;
  }
  // One shared balance contract for the laboratory UI and candidate gateway.
  const roomRanks=Object.freeze({throne:1,observatory:5,rest:1,study:1,archive:10,forge:5,gatehouse:1,refectory:5,cloister:8,vault:20});
  const secondRoomRanks=Object.freeze({throne:11,observatory:13,rest:8,study:9,archive:18,forge:12,gatehouse:10,refectory:14,cloister:16,vault:23});
  function rankNeed(rank){integer(rank,1,1000000000);return rank<=23?34+2*(rank-1):78+12*(rank-23);}
  function roomOffer(room,level){
    if(!own(roomRanks,room)||![2,3].includes(level))return null;
    const base=roomRanks[room],rank=level===2?Math.max(base,2):secondRoomRanks[room];
    return {room,level,rank,cost:level===2?14+3*(base-1):30+6*(base-1)};
  }
  function economy(p,purchases=[]){
    const earned=Object.values(p?.earnedDays||{}).reduce((a,b)=>a+b,0)+Object.keys(p?.seals||{}).length+Object.keys(p?.journalDays||{}).length;
    const spent=purchases.filter(x=>x.kind==='citadel-room'&&x.currency==='shards').reduce((n,x)=>n+(Number(x.cost)||0),0);
    let L=1,P=earned,need=rankNeed(L);while(P>=need){P-=need;L++;need=rankNeed(L);}
    return {earned,spent,L,P,need,avail:Math.max(0,earned-spent),upgrades:L-1,lossY:0,missY:[],missToday:0,kRun:0,shields:0,shieldUsedY:false};
  }
  function construction(p,purchases=[]){
    const wallet=economy(p,purchases),completed=new Set(purchases.filter(b=>b.kind==='citadel-room'&&b.currency==='shards'&&roomOffer(b.room,b.level)).map(b=>b.room+':'+b.level));
    const offers=Object.keys(roomRanks).flatMap(room=>{
      const level=completed.has(room+':2')?completed.has(room+':3')?null:3:2;
      if(level===null)return [];
      const offer=roomOffer(room,level);return [{...offer,status:wallet.L<offer.rank?'rank':wallet.avail<offer.cost?'shards':'available'}];
    }).sort((a,b)=>a.rank-b.rank||a.cost-b.cost||a.room.localeCompare(b.room));
    return {wallet,built:completed.size,total:20,offers};
  }
  function journalList(p,{day,month,query='',deleted=false}={}){
    const q=query.toLocaleLowerCase();return Object.values(p.journal).filter(j=>j.deleted===deleted&&(!day||j.created.localDay===day)&&(!month||j.created.localDay.startsWith(month))&&(!q||(j.title+' '+j.body).toLocaleLowerCase().includes(q))).sort((a,b)=>b.created.at.localeCompare(a.created.at));
  }
  function rewards(p,day){
    const r=p.days[day];if(!r)return 0;
    // No reward for low calorie intake, changing weight, typing journal text, or exceeding targets.
    // The test economy is a capped, nonnegative preview only; not wired into the live rank.
    const hygiene=Object.values(r.rituals).filter(Boolean).length;
    const reading=p.phases.reading&&day>=p.phases.reading&&Object.values(r.reading).reduce((n,x)=>n+x.pages,0)>=10;
    return Math.min(7,hygiene+(r.stepGoal>0&&r.steps!==null&&r.steps>=r.stepGoal?1:0)+(r.meditationSeconds>=(r.meditationTarget??300)?1:0)+(Object.keys(r.workouts).length?1:0)+(reading?1:0));
  }
  function phaseLabel(p,day){active(p,day);if(p.phases.gym&&day>=p.phases.gym)return dayNumber(day)-dayNumber(p.phases.gym)>=14?'Укрепление':'Пробуждение Силы';if(p.phases.reading&&day>=p.phases.reading)return 'Путь Знаний';return 'Первое дыхание';}
  function plan(p,day){
    active(p,day);const recovery=p.mode==='recovery',normal=p.mode==='normal',weekday=new Date(dayNumber(day)*DAY).getUTCDay(),r=p.days[day],scheduled=[];
    if(!recovery&&normal&&p.phases.reading&&day>=p.phases.reading)scheduled.push('reading');
    const gym=normal&&p.phases.gym&&day>=p.phases.gym&&(p.gymDays??[]).includes(weekday)&&weeklyCount(p,week(day),'gym')<2;
    if(gym)scheduled.push('gym-workout');
    else if(normal&&weeklyCount(p,week(day),'home')<2&&(p.workoutDays??[2,5]).includes(weekday))scheduled.push('home-workout');
    // The exercise entry is visible every day; only the planned sessions are obligations.
    // Saved sessions stay visible even when the weekly quota or recovery changes the schedule.
    const workoutDone=Object.keys(r?.workouts||{}).length>0;
    const workoutPlanned=scheduled.some(k=>k.endsWith('-workout'));
    const workoutStatus=workoutDone?'done':p.adaptive?.session?.day===day?'active':workoutPlanned?'planned':recovery?'rest':'optional';
    const dayItems=recovery?[]:normal?['food-log','steps','meditation']:['food-log','meditation'];
    const optional=recovery?['journal']:normal?[]:['steps','reading'];
    (workoutPlanned?dayItems:optional).push('workout');
    return {morning:RITUALS.morning.slice(),day:dayItems,evening:[...RITUALS.evening,...(recovery?[]:['journal'])],optional,scheduled,workoutStatus,weekly:['workout-review','nutrition-review','wellbeing-review'],mode:p.mode,journalDone:journalList(p,{day}).length>0,stepsDone:r?.steps!=null&&r.stepGoal>0&&r.steps>=r.stepGoal,meditationDone:(r?.meditationSeconds??0)>=(r?.meditationTarget??p.meditationTarget??300),readingPages:Object.values(r?.reading||{}).reduce((n,x)=>n+x.pages,0),workoutDone};
  }
  function journalCalendar(p,month){
    if(!/^\d{4}-\d{2}$/.test(month))fail('invalid month');
    const first=dayNumber(month+'-01'),n=new Date(first*DAY),days=[];
    const offset=(n.getUTCDay()+6)%7;
    for(let d=first;new Date(d*DAY).toISOString().startsWith(month);d++){
      const day=new Date(d*DAY).toISOString().slice(0,10);days.push({day,count:journalList(p,{day}).length});
    }
    return {offset,days};
  }
  function reminderList(p,day,hour){
    active(p,day);if(p.mode==='recovery')return [];
    const r=p.days[day],planToday=plan(p,day),result=[];
    const add=(key,condition)=>{if(p.reminders[key]&&condition)result.push(key);};
    add('hygiene',(hour>=8&&hour<12&&RITUALS.morning.some(k=>!r?.rituals[k]))||(hour>=20&&RITUALS.evening.some(k=>!r?.rituals[k])));
    add('journal',hour>=20&&!planToday.journalDone);
    add('meditation',hour>=18&&!planToday.meditationDone);
    add('reading',hour>=18&&planToday.scheduled.includes('reading')&&Object.values(r?.reading||{}).reduce((n,x)=>n+x.pages,0)<10);
    add('workout',hour>=17&&planToday.scheduled.some(k=>k.endsWith('-workout'))&&!planToday.workoutDone);
    add('review',hour>=17&&new Date(dayNumber(day)*DAY).getUTCDay()===0&&!p.weeks[week(day)]?.['nutrition-review']);
    return result;
  }
  function financeProjection(p,tx=[],jar=[],items=[],today){
    const money=x=>typeof x==='number'&&Number.isFinite(x)?x:0;
    const valid=x=>typeof x.date==='string'&&x.date>=p.startDay&&x.date<=today;
    const actual=tx.filter(x=>valid(x)&&x.counted!==false&&!x.pending&&x.cat!=='Долг');
    const balance=jar.filter(valid).reduce((n,x)=>n+money(x.a),0);
    const income=actual.filter(x=>x.kind==='in').reduce((n,x)=>n+money(x.amt),0);
    const expense=actual.filter(x=>x.kind==='out').reduce((n,x)=>n+money(x.amt),0);
    const pending=items.filter(x=>['comm','subs'].includes(x.list)).reduce((n,x)=>n+money(x.amt),0);
    const net=new Map();for(const x of jar.filter(valid))net.set(x.date,(net.get(x.date)||0)+money(x.a));
    const dates=[...net].filter(([,amount])=>amount>0).map(([d])=>d);
    return {balance,income,expense,pending,goal:p.savingsGoal??null,progress:p.savingsGoal?Math.max(0,Math.min(1,balance/p.savingsGoal)):null,days:dates.length,recent:dates.filter(d=>dayNumber(today)-dayNumber(d)<=13).length};
  }
  function growth(p,today,purchases=[],finance={days:0,recent:0}){
    const marks={body:new Set(),will:new Set(),mind:new Set(),path:new Set(),citadel:new Set()};
    const add=(k,d)=>{if(d>=p.startDay&&d<=today)marks[k].add(d);};
    for(const [d,flags] of Object.entries(p.growthEvidence||{}))for(const k of Object.keys(marks))if(flags[k])add(k,d);
    for(const [d,r] of Object.entries(p.days)){if(r.steps>0||Object.keys(r.workouts).length)add('body',d);if(Object.values(r.rituals).some(Boolean))add('will',d);if(r.meditationSeconds||Object.keys(r.reading).length)add('mind',d);}
    for(const d of Object.values(p.phases).filter(Boolean))add('path',d);
    for(const x of purchases)if(x.kind==='citadel-room'&&x.currency==='shards'&&x.date)add('citadel',x.date);
    const result={capital:finance};for(const [k,days] of Object.entries(marks))result[k]={days:days.size,recent:[...days].filter(d=>dayNumber(today)-dayNumber(d)<=13).length};
    return result;
  }
  function treeUnlocks(p,today,purchases,finance,ledger={},now=Date.now()){
    const evidence=growth(p,today,purchases,finance),nodes={...ledger.nodes};
    const owned=purchases.filter(x=>x.kind==='citadel-room'&&x.currency==='shards'&&x.date>=p.startDay&&x.date<=today);
    const thresholds={body:[2,5,9],will:[2,5,9],mind:[2,5,9],path:[1,3,5],citadel:[1,3,7],capital:[2,7,21]};
    for(const [key,limits] of Object.entries(thresholds)){
      const count=key==='citadel'?owned.length:evidence[key]?.days||0;
      limits.forEach((limit,index)=>{if(count>=limit)nodes[key+'-'+(index+1)]??=now;});
    }
    if(nodes['will-1']&&p.seals['journal-rhythm'])nodes['will-hidden-1']??=now;
    if(nodes['will-hidden-1']&&p.seals.keeper)nodes['will-hidden-2']??=now;
    if(nodes['body-2']&&evidence.body.days>=14)nodes['body-hidden-1']??=now;
    if(nodes['body-hidden-1']&&p.seals.strength)nodes['body-hidden-2']??=now;
    if(nodes['citadel-1']&&owned.length>=5)nodes['citadel-hidden-1']??=now;
    if(nodes['citadel-hidden-1']&&owned.length>=10)nodes['citadel-hidden-2']??=now;
    return {...ledger,version:1,nodes};
  }
  function chronicle(p,purchases=[]){
    const events=p.history.map(x=>({day:x.day,kind:x.kind,...(['phase','seal'].includes(x.kind)?{key:x.key}:{})}));
    for(const d of new Set(journalList(p).map(j=>j.created.localDay)))events.push({day:d,kind:'journal'});
    for(const x of purchases)if(x.kind==='citadel-room'&&x.currency==='shards'&&x.date)events.push({day:x.date,kind:'room',level:x.level});
    return events.sort((a,b)=>b.day.localeCompare(a.day));
  }
  function parseMealEstimate(raw){
    const value=typeof raw==='string'?JSON.parse(str(raw,40000)):raw;
    if(!Array.isArray(value)||!value.length||value.length>24)fail('meal expects 1–24 positions');
    return value.map(x=>{if(!x||typeof x!=='object'||Array.isArray(x))fail('invalid food position');const name=str(x.name,120).trim();if(!name)fail('food name required');
      const grams=number(x.grams,0.001,10000000),values={};for(const k of ['kcal','protein','fat','carbs'])values[k]=x[k]==null?null:number(x[k],0,10000000);
      if(Object.values(values).every(v=>v===null))fail('estimate requires at least one nutrient');
      return {name,grams,base:grams,mode:'estimate',values};
    });
  }
  function calorieBand(total,bands){number(total,0,100000);if(!bands)return 'unconfigured';number(bands.low,1,100000);number(bands.high,bands.low,100000);return total===0?'no-data':total<=bands.low?'below-first-boundary':total<=bands.high?'between-boundaries':'above-second-boundary';}
  function weightTrend(p){const rows=Object.entries(p.weights).sort(([a],[b])=>a.localeCompare(b));if(!rows.length&&p.startWeight==null)return null;const latest=rows.at(-1),current=latest?.[1]??p.startWeight,anchor=latest?dayNumber(latest[0]):dayNumber(p.startDay),recent=rows.filter(([d])=>anchor-dayNumber(d)<=6),month=rows.filter(([d])=>anchor-dayNumber(d)<=30);return {current,fromStart:p.startWeight==null?null:current-p.startWeight,monthChange:month.length>1?current-month[0][1]:null,average:recent.length?recent.reduce((n,[,v])=>n+v,0)/recent.length:current,progress:p.startWeight!=null&&p.targetWeight!=null&&p.startWeight!==p.targetWeight?Math.min(1,Math.max(0,(current-p.startWeight)/(p.targetWeight-p.startWeight))):null};}
  function timer(state,action,now){number(now,0,Number.MAX_SAFE_INTEGER);const s=copy(state||{status:'idle',elapsed:0,since:null});if(action==='start'&&s.status==='idle'||action==='resume'&&s.status==='paused'){s.status='running';s.since=now;}else if(['pause','finish'].includes(action)&&s.status==='running'){s.elapsed+=Math.max(0,now-s.since);s.since=null;s.status=action==='pause'?'paused':'finished';}else if(action==='finish'&&s.status==='paused')s.status='finished';return s;}
  function elapsed(s,now){return Math.floor((s.elapsed+(s.status==='running'?Math.max(0,now-s.since):0))/1000);}
  root.VkachNewAwakening=Object.freeze({roomRanks,rankNeed,roomOffer,construction,exerciseProposal,phaseLabel,parseMealEstimate,weeklyCount,freshReadiness,profile,apply,eligible,nextStep,localDay,week,plan,journalList,rewards,economy,calorieBand,weightTrend,timer,elapsed,financeProjection,growth,chronicle,journalCalendar,reminderList,treeUnlocks});
})(typeof window==='undefined'?globalThis:window);
