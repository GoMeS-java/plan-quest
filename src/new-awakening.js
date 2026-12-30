/* New Awakening domain model. No browser storage, cloud calls, or production profile mutation.
 * Private profile settings are supplied at runtime, never compiled into a public bundle. */
(function(root){
  'use strict';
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
  function stamp(at){const d=new Date(at);if(!Number.isFinite(d.getTime()))fail('invalid time');return {at:d.toISOString(),localDay:localDay(d),localTime:[d.getHours(),d.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':'),offsetMinutes:-d.getTimezoneOffset(),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||null};}
  function profile({epoch,startDay,gymEarliest,stepGoal,stepCeiling=stepGoal,startWeight=null,targetWeight=null,calorieBands=null}){
    id(epoch);dayNumber(startDay);dayNumber(gymEarliest);if(gymEarliest<startDay)fail('gym before start');
    integer(stepGoal,0,50000);integer(stepCeiling,stepGoal,50000);
    if(startWeight!==null)number(startWeight,1,1000);if(targetWeight!==null)number(targetWeight,1,1000);
    if(calorieBands!==null){number(calorieBands.low,1,100000);number(calorieBands.high,calorieBands.low,100000);}
    return {schema:1,epoch,startDay,gymEarliest,stepGoal,stepCeiling,startWeight,targetWeight,calorieBands:copy(calorieBands),mode:'normal',readiness:null,phases:{reading:null,gym:null},days:{},weeks:{},weeklyDefs:{},deferredUntil:{},books:{},journal:{},draft:null,weights:{},goals:{},checks:{},seals:{},earnedDays:{},reminders:{},history:[{kind:'start',day:startDay}],lastIncrease:null,lastActivation:null};
  }
  function active(p,day){if(dayNumber(day)<dayNumber(p.startDay))fail('before awakening');}
  function dayRow(p,d){active(p,d);return p.days[d]??(p.days[d]={rituals:{},steps:null,stepGoal:p.stepGoal,meditationSeconds:0,reading:{},workouts:{}});}
  function seal(p,key,day){if(!own(p.seals,key)){p.seals[key]=day;p.history.push({kind:'seal',key,day});}}
  function weeklyCount(p,w,type){return Object.entries(p.days).filter(([d])=>week(d)===w).reduce((n,[,row])=>n+Object.values(row.workouts).filter(x=>x.type===type).length,0);}
  function eligible(p,kind,day){
    active(p,day);if(!['reading','gym'].includes(kind))fail('unknown phase');
    if(p.phases[kind]||(p.deferredUntil?.[kind]&&day<p.deferredUntil[kind]))return false;
    if(dayNumber(day)-dayNumber(p.startDay)<14||p.mode!=='normal'||p.readiness!=='easy')return false;
    if(p.lastActivation&&dayNumber(day)-dayNumber(p.lastActivation)<14)return false;
    if(kind==='gym'&&day<p.gymEarliest)return false;
    // An observed rhythm, not perfection: voluntary marks on at least four distinct days.
    return Object.entries(p.days).filter(([d,r])=>d<day&&dayNumber(day)-dayNumber(d)<=14&&Object.values(r.rituals).some(Boolean)).length>=4;
  }
  function nextStep(p,day){
    active(p,day);if(p.mode!=='normal'||p.readiness!=='easy'||dayNumber(day)-dayNumber(p.startDay)<14)return null;
    if(p.lastActivation&&dayNumber(day)-dayNumber(p.lastActivation)<14)return null;
    if(p.lastIncrease&&day.slice(0,7)<=p.lastIncrease.slice(0,7))return null;
    const monthIndex=x=>Number(x.slice(0,4))*12+Number(x.slice(5,7));
    if(monthIndex(day)-monthIndex(p.startDay)>6)return null;
    if(!p.lastIncrease&&day.slice(0,7)===p.startDay.slice(0,7))return null;
    if(Object.entries(p.days).filter(([d,r])=>d<day&&dayNumber(day)-dayNumber(d)<=14&&r.steps!==null&&r.steps>=r.stepGoal).length<4)return null;
    return p.stepGoal<p.stepCeiling?Math.min(p.stepCeiling,p.stepGoal+1000):null;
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
        if(v>p.stepGoal){p.lastIncrease=d;p.lastActivation=d;}p.stepGoal=v;break;}
      case 'workout':{
        const r=dayRow(p,d),key=id(e.id);if(own(r.workouts,key))break;
        if(!['home','gym'].includes(e.kind)||e.kind==='gym'&&(!p.phases.gym||d<p.phases.gym))fail('workout unavailable');
        r.workouts[key]={type:e.kind,minutes:integer(e.minutes,1,600),notes:str(e.notes||'',1000)};
        if(e.kind==='gym')seal(p,'strength',d);break;}
      case 'meditation':{
        // A session receipt replaces, never adds, on duplicate delivery.
        const r=dayRow(p,d),key=id(e.id);r.sessions??={};
        if(!own(r.sessions,key)){r.sessions[key]=integer(e.seconds,1,86400);r.meditationSeconds=Object.values(r.sessions).reduce((a,b)=>a+b,0);}
        if(r.meditationSeconds>=300)seal(p,'inner-silence',d);break;}
      case 'journal-draft':p.draft={title:str(e.title||'',200),body:str(e.body||'',30000)};break;
      case 'journal-create':{
        const key=id(e.id);if(own(p.journal,key))break;
        const body=str(e.body||'',30000),title=str(e.title||'',200);if(!body.trim()&&!title.trim())fail('empty entry');
        const created=stamp(e.at);if(created.localDay!==d)fail('day mismatch');
        p.journal[key]={id:key,title,body,created,updatedAt:created.at,mood:e.mood==null?null:integer(e.mood,1,5),deleted:false};p.draft=null;seal(p,'first-lines',d);break;}
      case 'journal-edit':case 'journal-delete':case 'journal-restore':{
        const j=p.journal[id(e.id)];if(!j)fail('unknown entry');
        if(e.expected!==j.updatedAt)fail('entry changed');
        const updated=stamp(e.at).at;if(updated<=j.updatedAt)fail('stale edit');
        if(e.type==='journal-edit'){if(j.deleted)fail('deleted entry');j.title=str(e.title||'',200);j.body=str(e.body||'',30000);j.mood=e.mood==null?null:integer(e.mood,1,5);}
        else j.deleted=e.type==='journal-delete';j.updatedAt=updated;break;}
      case 'book':{
        if(!p.phases.reading||d<p.phases.reading)fail('reading not active');
        const key=id(e.id);if(own(p.books,key))break;const title=str(e.title,300).trim();if(!title)fail('book title required');
        p.books[key]={title,author:str(e.author||'',300),total:e.total==null?null:integer(e.total,1,100000),page:0,finished:false};break;}
      case 'read':{
        if(!p.phases.reading||d<p.phases.reading)fail('reading not active');
        const key=id(e.id),b=p.books[key];if(!b)fail('unknown book');const row=dayRow(p,d),session=id(e.session);
        if(own(row.reading,session))break;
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
        if(!['hygiene','meditation','reading','workout','review'].includes(e.key))fail('unknown reminder');p.reminders[e.key]=!!e.enabled;break;}
      default:fail('unknown action');
    }
    const priorDays=Object.entries(p.days).filter(([k,r])=>k<d&&Object.values(r.rituals).some(Boolean)).map(([k])=>k).sort();
    if(e.type==='ritual'&&e.done){
      const previous=priorDays.at(-1);if(previous&&dayNumber(d)-dayNumber(previous)>=4)seal(p,'return',d);
      if(dayNumber(d)-dayNumber(p.startDay)>=14&&priorDays.length>=7)seal(p,'foundation',d);
    }
    if(e.type==='check'&&e.value!=='hard'&&dayNumber(d)-dayNumber(p.startDay)>=14&&priorDays.length>=4)seal(p,'first-breath',d);
    if(e.type==='mode'&&e.value==='recovery'&&priorDays.length>=4)seal(p,'keeper',d);
    p.earnedDays??={};
    p.earnedDays[d]=Math.max(p.earnedDays[d]||0,rewards(p,d));
    return p;
  }
  function economy(p,purchases=[]){
    const earned=Object.values(p?.earnedDays||{}).reduce((a,b)=>a+b,0)+Object.keys(p?.seals||{}).length;
    const spent=purchases.filter(x=>x.kind==='citadel-room'&&x.currency==='shards').reduce((n,x)=>n+(Number(x.cost)||0),0);
    let L=1,P=earned,need=40;while(P>=need){P-=need;L++;need=40+20*(L-1);}
    return {earned,spent,L,P,need,avail:Math.max(0,earned-spent),upgrades:L-1,lossY:0,missY:[],missToday:0,kRun:0,shields:0,shieldUsedY:false};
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
    return Math.min(7,hygiene+(r.stepGoal>0&&r.steps!==null&&r.steps>=r.stepGoal?1:0)+(r.meditationSeconds>=300?1:0)+(Object.keys(r.workouts).length?1:0)+(reading?1:0));
  }
  function plan(p,day){active(p,day);const recovery=p.mode==='recovery';return {morning:RITUALS.morning.slice(),day:recovery?[]:['food-log','steps','meditation'],evening:RITUALS.evening.slice(),optional:['journal'],scheduled:recovery?[]:[...(p.phases.reading&&day>=p.phases.reading?['reading']:[]),...(p.mode==='normal'&&weeklyCount(p,week(day),'home')<2&&[2,5].includes(new Date(dayNumber(day)*DAY).getUTCDay())?['home-workout']:[])],weekly:['workout-review','nutrition-review','wellbeing-review'],mode:p.mode};}
  function calorieBand(total,bands){number(total,0,100000);if(!bands)return 'unconfigured';number(bands.low,1,100000);number(bands.high,bands.low,100000);return total===0?'no-data':total<=bands.low?'below-first-boundary':total<=bands.high?'between-boundaries':'above-second-boundary';}
  function weightTrend(p){const rows=Object.entries(p.weights).sort(([a],[b])=>a.localeCompare(b));if(!rows.length&&p.startWeight==null)return null;const latest=rows.at(-1),current=latest?.[1]??p.startWeight,anchor=latest?dayNumber(latest[0]):dayNumber(p.startDay),recent=rows.filter(([d])=>anchor-dayNumber(d)<=6),month=rows.filter(([d])=>anchor-dayNumber(d)<=30);return {current,fromStart:p.startWeight==null?null:current-p.startWeight,monthChange:month.length>1?current-month[0][1]:null,average:recent.length?recent.reduce((n,[,v])=>n+v,0)/recent.length:current,progress:p.startWeight!=null&&p.targetWeight!=null&&p.startWeight!==p.targetWeight?Math.min(1,Math.max(0,(current-p.startWeight)/(p.targetWeight-p.startWeight))):null};}
  function timer(state,action,now){number(now,0,Number.MAX_SAFE_INTEGER);const s=copy(state||{status:'idle',elapsed:0,since:null});if(action==='start'&&s.status==='idle'||action==='resume'&&s.status==='paused'){s.status='running';s.since=now;}else if(['pause','finish'].includes(action)&&s.status==='running'){s.elapsed+=Math.max(0,now-s.since);s.since=null;s.status=action==='pause'?'paused':'finished';}else if(action==='finish'&&s.status==='paused')s.status='finished';return s;}
  function elapsed(s,now){return Math.floor((s.elapsed+(s.status==='running'?Math.max(0,now-s.since):0))/1000);}
  root.VkachNewAwakening=Object.freeze({profile,apply,eligible,nextStep,localDay,week,plan,journalList,rewards,economy,calorieBand,weightTrend,timer,elapsed});
})(typeof window==='undefined'?globalThis:window);
