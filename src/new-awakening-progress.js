/* Private self-development projection and story milestones. No rewards or profile mutations. */
(function(root){
 'use strict';
 const DAY=86400000;
 const dayNumber=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d?Date.parse(d)/DAY:NaN;
 const validMass=x=>typeof x==='number'&&Number.isFinite(x)&&x>0&&x<=1000;
 const round=x=>Math.round(x*10)/10;
 const clamp=x=>Math.max(0,Math.min(1,x));
 function weights(p,today,records=[]){
  const first=dayNumber(p.startDay),now=dayNumber(today),byDay=new Map();
  for(const r of records){const day=dayNumber(r?.date);if(!(day>=first&&day<=now)||!validMass(r.kg))continue;
   const old=byDay.get(r.date),ts=Number.isFinite(r.ts)?r.ts:0;
   if(!old||ts>=old.ts)byDay.set(r.date,{day:r.date,kg:r.kg,ts});
  }
  const rows=[...byDay.values()].sort((a,b)=>a.day.localeCompare(b.day));
  let head=0,total=0;const points=rows.map((r,i)=>{const end=dayNumber(r.day);total+=r.kg;while(end-dayNumber(rows[head].day)>6)total-=rows[head++].kg;const samples=i-head+1;return {day:r.day,kg:r.kg,mean:round(total/samples),samples};});
  const latest=points.at(-1),start=validMass(p.startWeight)?p.startWeight:null,target=validMass(p.targetWeight)?p.targetWeight:null;
  const recent=points.filter(x=>now-dayNumber(x.day)<=29),previous=recent[0],change=latest&&start!==null?round(latest.kg-start):null;
  const progress=latest&&start!==null&&target!==null&&target!==start?clamp((latest.kg-start)/(target-start)):null;
  return {start,target,current:latest?.kg??null,day:latest?.day??null,mean:latest?.mean??null,samples:latest?.samples??0,stale:latest?now-dayNumber(latest.day)>7:false,change,month:recent.length>=2?round(recent.at(-1).kg-previous.kg):null,progress,points};
 }
 const chapters=Object.freeze([
  {id:'first-step',title:'Первый шаг',hint:'Каждое небольшое настоящее действие оставляет след.',line:'Зеркало дрогнуло. Ты сделал нечто простое, но настоящее.',reply:'Не обещание. Первый шаг.',room:'gatehouse'},
  {id:'foundation',title:'Свет в руинах',hint:'Освой базовый ритм, не спеша переходить к новым нагрузкам.',line:'Ты возвращался к простым вещам, даже когда путь был неровным.',reply:'Теперь в руинах есть огонь.',room:'rest'},
  {id:'rhythm',title:'Собственный ритм',hint:'Продолжай заботу о себе, посильное движение и занятия для разума.',line:'Движение, забота и тишина стали частью твоих дней.',reply:'Тебе больше не нужно доказывать мне всё за один день.',room:'cloister'},
  {id:'road',title:'За пределами стен',hint:'Дай своим привычкам время закрепиться. Новые нагрузки необязательны.',line:'Твой путь уже состоит из многих маленьких решений.',reply:'Ты можешь продолжать, даже когда не видишь весь путь.',room:'gatehouse'},
  {id:'self-trust',title:'Доверие к себе',hint:'Возвращайся к выбранному ритму столько, сколько тебе нужно.',line:'Ты не стал другим человеком за одну ночь. Ты научился идти дальше.',reply:'Я всё ещё твоё отражение. Но мы можем смотреть в одну сторону.',room:'throne'},
  {id:'steady-flame',title:'Несгасший огонь',hint:'Продолжай жить в своём ритме — даже если он иногда меняется.',line:'В Цитадели сменялись дни и ночи, но огонь всё ещё горел.',reply:'Ты возвращаешься не потому, что обязан. Потому что выбрал свой путь.',room:'rest'},
  {id:'new-horizon',title:'Новый горизонт',hint:'Не спеши. Дай себе время продолжать то, что уже стало важным.',line:'В зеркале больше нет врага. За воротами открывается новый горизонт.',reply:'Это не конец истории. Теперь ты сам решаешь, куда идти.',room:'gatehouse'}
 ].map(Object.freeze));
 function story(p,today){
  const valid=d=>dayNumber(d)>=dayNumber(p.startDay)&&dayNumber(d)<=dayNumber(today);
  const receipts=Object.entries(p.growthEvidence||{}).filter(([d,f])=>valid(d)&&f&&['body','will','mind'].some(k=>f[k]===true)).sort(([a],[b])=>a.localeCompare(b));
  const active=receipts.map(([d])=>d),branch=k=>receipts.filter(([,f])=>f[k]===true).map(([d])=>d);
  const body=branch('body'),will=branch('will'),mind=branch('mind'),seals=p.seals||{};
  // Count distinct observed days, never consecutive runs, pace, weight, meals or spending.
  const at=(a,n)=>a[n-1]||null,max=(...ds)=>ds.every(valid)?ds.sort().at(-1):null;
  const first=at(active,1),foundation=max(first,seals['first-breath'],seals.foundation);
  const rhythm=max(foundation,at(active,14),at(body,7),at(will,7),at(mind,4));
  const road=max(rhythm,at(active,30),at(body,14),at(will,14),at(mind,7));
  const self=max(road,at(active,60),at(body,30),at(will,30),at(mind,14));
  const flame=max(self,at(active,100),at(body,40),at(will,50),at(mind,20));
  const horizon=max(flame,at(active,150),at(body,60),at(will,75),at(mind,30));
  return chapters.map((c,i)=>({...c,day:[first,foundation,rhythm,road,self,flame,horizon][i]||null}));
 }
 function project(p,today,records=[],logs={}){
  const now=dayNumber(today),first=dayNumber(p.startDay),within=(d,n)=>dayNumber(d)>=first&&dayNumber(d)<=now&&now-dayNumber(d)<n;
  const unique=(rows,n)=>new Set(rows.filter(d=>within(d,n))).size;
  const rows=Object.entries(p.days||{}).filter(([d])=>within(d,7)),sum=(fn)=>rows.reduce((n,[,r])=>n+fn(r),0);
  const evidence=Object.entries(p.growthEvidence||{}).filter(([d,f])=>within(d,7)&&f&&['will','body','mind'].some(k=>f[k]===true)).map(([d])=>d);
  const stepRows=rows.filter(([,r])=>Number.isFinite(r.steps)&&r.steps>=0),sessions=sum(r=>Object.keys(r.workouts||{}).length);
  return {weight:weights(p,today,records),week:{active:unique(evidence,7),care:sum(r=>Number(Object.values(r.rituals||{}).some(Boolean))),steps:stepRows.length,stepMean:stepRows.length?Math.round(stepRows.reduce((n,[,r])=>n+r.steps,0)/stepRows.length):null,trainingDays:sum(r=>Number(Object.keys(r.workouts||{}).length>0)),sessions,meditation:sum(r=>Number.isFinite(r.meditationSeconds)?r.meditationSeconds:0),pages:sum(r=>Object.values(r.reading||{}).reduce((n,x)=>n+(Number.isFinite(x.pages)?x.pages:0),0)),journal:unique(Object.keys(p.journalDays||{}).filter(d=>p.journalDays[d]),7),food:unique(logs.food||[],7),completeFood:unique(logs.completeFood||[],7),measurements:unique(records.filter(r=>validMass(r?.kg)).map(r=>r.date),7)},story:story(p,today)};
 }
 root.VkachAwakeningProgress=Object.freeze({weights,story,project,dayNumber});
})(typeof window==='undefined'?globalThis:window);
