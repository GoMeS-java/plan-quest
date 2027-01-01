/* Read-only scene catalog. No reward, profile mutation, private titles or record contents. */
(function(root){
 'use strict';
 const roomNames={throne:'Тронный зал',observatory:'Обсерватория',rest:'Личные покои',study:'Кабинет',archive:'Архив',forge:'Мастерская',gatehouse:'Караульная',refectory:'Трапезная',cloister:'Крытая галерея',vault:'Казначейство'};
 const rituals={'teeth-am':'Утренний ритуал','wash':'Омовение','skin-am':'Утренний уход','teeth-pm':'Вечерний ритуал','skin-pm':'Вечерний уход','shower':'Ритуал воды'};
 const branches={body:'Тело',will:'Воля',mind:'Разум',path:'Путь',citadel:'Цитадель',capital:'Капитал'};
 const floors=['Верхний ярус','Жилой ярус','Нижний ярус','Входной ярус','Подземный ярус'];
 const sealNames={'first-breath':'Первый вдох','inner-silence':'Тишина внутри','first-lines':'Первые строки','open-book':'Открытая книга','first-book':'Первая прочитанная книга','strength':'Пробуждение Силы','return':'Возвращение','foundation':'Фундамент','keeper':'Хранитель Равновесия','reading-month':'Месяц чтения','journal-rhythm':'Чернила памяти'};
 const validKey=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,160}$/.test(x);
 const dayKey=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x);
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 const rewards=xs=>Array.isArray(xs)?xs.filter(x=>typeof x==='string'&&x.trim()).map(x=>x.slice(0,160)).slice(0,12):[];
 const micro={ritual:['rest','care','Ты позаботился о себе.'],steps:['gatehouse','walk','Ещё один след на дороге.'],meditation:['cloister','quiet','Мгновение тишины.'],journal:['study','write','Одна страница сохранена.'],read:['archive','write','Ещё одна страница пути.'],home:['forge','train','Посильное движение.'],gym:['forge','train','Посильное движение.'],weekly:['study','write','Недельная запись сохранена.'],food:['refectory','care','Трапезная сохранила запись.'],weight:['rest','quiet','Наблюдение сохранено.'],finance:['vault','write','Запись сохранена.']};
 const microTitles={steps:'След странника',meditation:'Тишина разума',journal:'Дневник Спящего',read:'Путь Знаний',home:'Домашняя тренировка',gym:'Тренировка в зале',weekly:'Недельное дело',food:'Трапезная',weight:'Запись наблюдения',finance:'Запись в Казне'};
 function collect({p,today,rank=1,world={},buys=[],ward={},collection={},tree={},realm=[],legends=[],fate=[],logs={},labels={},sealRewards={}}){
  if(!p||!dayKey(p.startDay)||!dayKey(today))return [];
  const out=[],within=d=>dayKey(d)&&d>=p.startDay&&d<=today;
  const add=(id,kind,day,title,room,extra={})=>{if(within(day))out.push({id,kind,day,title,room,...extra});};
  const action=(kind,d,key='',title=microTitles[kind])=>{if(!micro[kind])return;const [room,pose,line]=micro[kind];add('action:'+kind+':'+d+':'+key,'micro',d,title,room,{pose,line});};
  for(const [d,r] of Object.entries(p.days||{})){
   if(!within(d))continue;
   for(const [key,done] of Object.entries(r.rituals||{}))if(done&&own(rituals,key))action('ritual',d,key,rituals[key]);
   if(r.steps!==null&&Number.isFinite(r.steps)&&r.steps>0)action('steps',d);
   if(r.meditationSeconds>0)action('meditation',d);
   if(Object.keys(r.reading||{}).length)action('read',d);
   const types=new Set(Object.values(r.workouts||{}).map(w=>w.type));
   for(const type of ['home','gym'])if(types.has(type))action(type,d);
  }
  for(const d of Object.keys(p.journalDays||{}))if(p.journalDays[d])action('journal',d);
  for(const [d,tasks] of Object.entries(p.weeks||{}))for(const [key,done] of Object.entries(tasks||{}))if(done&&validKey(key))action('weekly',d<p.startDay?p.startDay:d,key);
  for(const kind of ['food','weight','finance'])for(const d of new Set(logs[kind]||[]))action(kind,d);
  for(const c of root.VkachAwakeningProgress?.story(p,today)||[])if(c.day)add('chapter:'+c.id,'chapter',c.day,c.title,c.room,{line:c.line,reply:c.reply});
  for(const [key,d] of Object.entries(p.seals||{}))if(own(sealNames,key))add('seal:'+key,'seal',d,sealNames[key],'throne',{rewards:rewards(sealRewards[key]||['+1 осколок судьбы'])});
  for(const [key,d] of Object.entries(p.phases||{}))if(d&&['reading','gym'].includes(key))add('phase:'+key,'phase',d,key==='reading'?'Путь Знаний':'Пробуждение Силы',key==='reading'?'archive':'forge');
  for(const e of p.history||[])if(e.kind==='goal'&&validKey(e.key))add('goal:'+e.key,'goal',e.day,'Дальний рубеж','throne');
  // Rank and room availability are the existing world rules, never new unlock criteria.
  for(let n=2;n<=Math.min(1000,Math.floor(rank));n++)add('rank:'+n,'rank',today,'Ранг '+n,'throne',{level:n});
  for(const [room,n] of Object.entries(world.ranks||{}))if(own(roomNames,room)&&n>1&&rank>=n)add('room:'+room,'room',today,roomNames[room],room);
  for(const [i,rooms] of (world.floors||[]).entries())if(i<floors.length&&rooms.length&&rooms.every(r=>own(roomNames,r)&&rank>=world.ranks[r])&&rooms.some(r=>world.ranks[r]>1))add('floor:'+i,'floor',today,floors[i]+' открыт полностью',rooms.at(-1),{level:i});
  // Level 3 needs the existing level 2 receipt. Ignore unrelated purchase types/currencies.
  const bought=buys.filter(b=>b.kind==='citadel-room'&&b.currency==='shards'&&own(roomNames,b.room)&&within(b.date)&&[2,3].includes(b.level)&&(b.id||b.item)==='citadel-'+b.room+'-'+b.level);
  for(const b of bought)if(b.level===2||bought.some(a=>a.room===b.room&&a.level===2))add('upgrade:'+b.room+':'+b.level,'upgrade',b.date,roomNames[b.room]+' · улучшение '+(b.level-1),b.room,{level:b.level});
  if(ward.epoch===p.epoch){
   for(const [level,d] of Object.entries(ward.stages||{}))if(/^[2-5]$/.test(level))add('wardrobe:'+level,'wardrobe',d,'Ступень гардероба '+level,'rest',{level:Number(level)});
   for(const [key,d] of Object.entries(ward.items||{}))if(validKey(key))add('garment:'+key,'garment',d,labels[key]?'Дар · '+labels[key]:'Дар Заклятия','rest',{item:key,rewards:labels[key]?['Одежда «'+labels[key]+'»']:[]});
  }
  if(collection.epoch===p.epoch)for(const kind of ['cosmetics','decor'])for(const [key,d] of Object.entries(collection[kind]||{}))if(validKey(key))add(kind+':'+key,'collection',d,labels[key]||(kind==='decor'?'Дар Убежища':'Новое оформление'),'rest',{item:key,collectionKind:kind,rewards:labels[key]?[(kind==='decor'?'Предмет':'Оформление')+' «'+labels[key]+'»']:[]});
  for(const [key,d] of Object.entries(tree||{})){const branch=key.split('-')[0];if(own(branches,branch)&&/^(body|will|mind|path|citadel|capital)(-hidden)?-[1-3]$/.test(key)&&within(d))add('tree:'+key,'tree',d,'Древо Судьбы · '+branches[branch],'throne',{branch});}
  for(const [kind,rows] of [['realm',realm],['legend',legends],['fate',fate]])for(const e of rows)if(validKey(e.id))add(kind+':'+e.id,kind,e.day,typeof e.title==='string'?e.title.slice(0,100):'Открытие Заклятия',own(roomNames,e.room)?e.room:'throne',{rewards:rewards(e.rewards)});
  return [...new Map(out.map(e=>[e.id,e])).values()].sort((a,b)=>a.day.localeCompare(b.day)||a.id.localeCompare(b.id));
 }
 const PRIORITY={chapter:-1,phase:0,rank:1,upgrade:2,room:3,floor:4,wardrobe:5,tree:6,seal:7,goal:8,realm:9,legend:10,fate:11,garment:12,collection:13,micro:14};
 function observe(previous,epoch,events,today){
  const fresh=!previous||previous.epoch!==epoch||previous.version!==1||!previous.seen||typeof previous.seen!=='object';
  const seen=Object.assign(Object.create(null),fresh?{}:previous.seen),added=[];
  for(const e of events)if(!own(seen,e.id)){seen[e.id]=e.day;if(!fresh&&e.day===today)added.push(e);}
  return {ledger:{version:1,epoch,seen},added:added.sort((a,b)=>(PRIORITY[a.kind]??99)-(PRIORITY[b.kind]??99)||a.id.localeCompare(b.id))};
 }
 function scenes(e){
  const make=(id,duration,line,room=e.room,extra={})=>({id,duration,speaker:e.title,line,room,...extra,...(e.rewards?.length?{rewards:rewards(e.rewards)}:{})});
  if(e.kind==='chapter')return [make('mirror',6500,e.line,null),make(['chapter:self-trust','chapter:new-horizon'].includes(e.id)?'moment-reconcile':'moment-rank',6500,e.reply,null),make('moment-restored',7000,'Твоя история продолжается в реальных делах.')];
  if(e.kind==='micro')return [make('moment-'+e.pose,3000,e.line)];
  if(e.kind==='upgrade')return [make('moment-build',5000,'Спящий возвращает комнате прежнюю жизнь.',e.room,{level:e.level-1}),make('moment-restored',5000,'Камень хранит результат твоих усилий.',e.room,{level:e.level})];
  if(e.kind==='room'||e.kind==='floor')return [make('moment-door',4500,'Печать на древних вратах рассыпается.'),make('moment-restored',5500,'Стены встречают Спящего. Новый путь открыт.')];
  if(e.kind==='rank'){
   const release=e.level===20;
   return [make('mirror',4500,'Отражение вновь появляется. Ты узнаёшь его.',null,{rank:e.level}),make(release?'moment-reconcile':'moment-rank',release?10000:5500,release?'Мечи опущены. Путь больше не требует войны с собой.':'Ты стал опытнее. Не каждый шаг требует битвы.',null,{rank:e.level})];
  }
  if(e.kind==='wardrobe'||e.kind==='garment')return [make('moment-gift',4500,'Открылся новый дар гардероба.'),make('moment-outfit',5500,'Заклятие сохранило новый облик. Он останется с тобой.')];
  if(e.kind==='collection'){
   const decor=e.collectionKind==='decor'||e.id?.startsWith('decor:');
   const reward={item:e.item,collectionKind:decor?'decor':'cosmetics'};
   return [make('moment-gift',4500,decor?'В коллекции Убежища появился новый предмет.':'Открыто новое оформление.',e.room,reward),make('moment-seal',5500,decor?'Теперь этот предмет можно разместить в комнате.':'Оформление доступно в коллекции.',e.room,reward)];
  }
  if(e.kind==='tree')return [make('moment-tree',5000,'По корням проходит тихая волна.',e.room,{branch:e.branch}),make('moment-tree-lit',5000,'На Древе Судьбы пробудилась ветвь.',e.room,{branch:e.branch})];
  if(e.kind==='phase')return [make('moment-door',8000,'Спящий замечает новый путь.'),make('moment-restored',12000,'Ты можешь идти в своём ритме. Новая глава открыта.')];
  return [make('moment-gift',4500,'В тишине проступает знак.'),make('moment-seal',5500,'Эта веха останется в твоей истории.')];
 }
 root.VkachAwakeningMoments=Object.freeze({collect,observe,scenes});
})(typeof window==='undefined'?globalThis:window);
