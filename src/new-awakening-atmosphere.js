/* A read-only projection of earned, non-sensitive game milestones.
 * No clocks, randomness, save writes, task scores, journal content or medical data. */
(function(root){
 'use strict';
 const stages=['Тишина руин','Первый огонь','Свет странника','Возрождение Цитадели','Сияние Цитадели'];
 const phases={breath:'Первое дыхание',knowledge:'Путь Знаний',strength:'Пробуждение Силы',consolidation:'Укрепление'};
 const rooms=['throne','observatory','rest','study','archive','forge','gatehouse','refectory','cloister','vault'];
 const palette=['140,146,190','207,164,119','231,178,106','243,190,130','252,216,157'];
 const sky=['100,110,162','169,122,142','181,148,193','217,164,114','242,205,147'];
 const roomText={
  rest:['В старых покоях ещё есть место для отдыха.','Огонь в покоях уже не кажется таким одиноким.','Здесь можно остановиться и собрать силы для следующего шага.','Покои хранят тепло долгого пути.','Даже владыке Цитадели нужен тихий вечер.'],
  throne:['Своды пусты, но трон ещё стоит.','Под сводом впервые проступил тёплый свет.','Зал хранит свидетельства твоего пути.','На камне танцуют золотистые отблески.','Своды сияют, а путь остаётся открытым.'],
  study:['На столе лежит чистая книга.','У стола зажглась лампа.','Новые главы обретают своё место.','Свет ложится на страницы и старые карты.','Кабинет помнит множество новых начал.'],
  archive:['Старые тома ждут своего часа.','В глубине архива тлеет свет.','Между полками больше не так темно.','Старинные страницы оживают в мягком свете.','Летопись продолжает расти.'],
  forge:['Горн ещё почти холоден.','Угли медленно разгораются.','Свет горна ложится на снаряжение.','У горна светло и спокойно.','Мастерская сияет, но огонь требует заботы.'],
  gatehouse:['У ворот слышен только ветер.','На стенах появились первые огни.','Вратам знакомы следы странника.','Тёплые фонари освещают проход.','Дозорные огни встречают возвращение домой.'],
  observatory:['В линзе отражается далёкое небо.','Под куполом мерцает первый луч.','Звёзды проступают в лёгкой дымке.','Созвездия сияют над старой башней.','Небо хранит тайны, которые ещё предстоит открыть.'],
  refectory:['Пустой стол ждёт гостей.','У очага стало немного теплее.','Под сводами слышны спокойные разговоры.','Свет на длинном столе становится золотистым.','Тепло очага остаётся доступным в любой день.'],
  cloister:['Под сводами тихо.','Сквозь арки проходит полоска света.','Галерея наполнена мягким сиянием.','Свет отражается от влажных камней.','Под арками всегда есть место тишине.'],
  vault:['Старые сундуки покоятся в тени.','Лампа освещает книгу учёта.','Свет ложится на каменные стены.','Кованные сундуки видны в золотистом свете.','Здесь хранятся следы честного обустройства.']
 };
 function project(p,today,ward,buys=[]){
   const stage=root.VkachAwakeningWardrobe.validLedger(ward,p)?ward.stage:1;
   const eligible=d=>typeof d==='string'&&d>=p?.startDay&&d<=today;
   let phase='breath';
   if(eligible(p?.phases?.gym))phase=Date.parse(today)-Date.parse(p.phases.gym)>=14*86400000?'consolidation':'strength';
   else if(eligible(p?.phases?.reading))phase='knowledge';
   const mode=['normal','light','recovery','return'].includes(p?.mode)?p.mode:'normal';
   const levels=Object.fromEntries(rooms.map(room=>[room,1]));
   for(const room of rooms)for(const level of [2,3]){
     if(buys.some(b=>b.kind==='citadel-room'&&b.currency==='shards'&&b.room===room&&b.level===level&&b.id==='citadel-'+room+'-'+level)&&levels[room]===level-1)levels[room]=level;
   }
   return {stage,phase,mode,levels,restored:Object.values(levels).filter(v=>v>1).length};
 }
 function label(stage){return stages[stage-1]||stages[0];}
 function phaseLabel(phase){return phases[phase]||phases.breath;}
 function light(view,room,level){
   const stage=view.stage,base=[.34,.46,.58,.73,.85][stage-1]||.34;
   const color=room==='observatory'?'176,164,242':room==='cloister'?'148,202,192':room==='forge'?'255,148,86':palette[stage-1]||palette[0];
   return {power:Math.min(.98,base+Math.max(0,Math.min(2,(Number(level)||1)-1))*.09),color,sky:sky[stage-1]||sky[0],skyPower:[.12,.22,.38,.53,.69][stage-1]||.12};
 }
 function room(view,id,level){
   const base=roomText[id]?.[view.stage-1]||'Цитадель хранит твой путь.';
   const addition=view.mode==='recovery'&&['rest','cloister'].includes(id)?' Сегодня Цитадель не требует спешки.':view.phase==='knowledge'&&['study','archive'].includes(id)?' Путь Знаний открыт.':view.phase==='strength'&&id==='forge'?' Началась новая глава силы.':view.phase==='consolidation'&&id==='forge'?' Сейчас важнее закрепить привычный ритм.':'';
   // Lighting does not claim that a room was rebuilt when only hero progression changed.
   return base+addition+(level===3?' Обстановка полностью восстановлена.':level===2?' Первое улучшение уже построено.':'');
 }
 const voices={
  guardian:['Дозор встретит тебя и в трудный день.','Первый огонь уже разгорелся. Береги его, не торопясь.','Твои шаги оставили след у ворот. Не нужно спешить дальше.','Дозор помнит твой долгий путь.','Врата открыты для тебя и в день отдыха.'],
  archivist:['Чистая страница ждёт тебя, когда захочешь к ней вернуться.','У этой истории появилась первая глава.','История становится богаче с каждой новой главой.','Летопись хранит не только победы, но и возвращения.','Даже большой том начинается с одной строки.'],
  smith:['Снаряжение создаётся понемногу, как и хороший клинок.','Первое одеяние уже не на ветру.','Одежда, которую ты заслужил, останется у тебя.','Долгая работа видна в твоём одеянии.','Даже лучшее снаряжение не отменяет отдыха у огня.'],
  treasurer:['Казна служит Цитадели, а не задаёт тебе сроков.','Первый огонь не требует платы.','Заслуженные находки остаются в коллекции.','Камни крепнут постепенно, по одному улучшению за раз.','Цитадель хранит всё, что было построено.']
 };
 function resident(view,key,activity){
   if(activity==='moving')return ''; // the existing route announcement is sufficient
   if(view.mode==='recovery')return ({guardian:'Сегодня ворота охраняю я. Можешь передохнуть.',archivist:'Страницы никуда не уйдут. Отдохни, если нужно.',smith:'Пусть горн отдыхает рядом с тобой.',treasurer:'Сегодня никаких новых обязательств.'})[key]||'Отдых тоже часть пути.';
   if(view.mode==='light')return 'Сегодня достаточно посильного ритма.';
   if(view.mode==='return')return ({guardian:'Рад видеть тебя снова. Не нужно наверстывать вчерашнее.',archivist:'Продолжим с новой строки, не переписывая прошлое.',smith:'Вернёмся к работе без спешки.',treasurer:'Заслуженное осталось на месте.'})[key]||'Добро пожаловать обратно.';
   if(activity==='rest')return 'Поговорим завтра, если захочешь. Сейчас время тишины.';
   if(key==='archivist'&&view.phase==='knowledge')return 'Путь Знаний открыт. Книги здесь будут ждать в твоём темпе.';
   if(key==='smith'&&view.phase==='strength')return 'Новая глава силы началась. Хорошая техника важнее спешки.';
   if(view.phase==='consolidation'&&key==='guardian')return 'Сейчас можно просто укреплять то, что уже освоено.';
   if(key==='smith'&&view.restored>0)return 'Свет уже вернулся в некоторые комнаты. Новые улучшения не обязаны появляться сегодня.';
   return voices[key]?.[view.stage-1]||'Цитадель помнит твой путь.';
 }
 root.VkachAwakeningAtmosphere=Object.freeze({project,label,phaseLabel,light,room,resident,rooms:Object.freeze(rooms)});
})(typeof window==='undefined'?globalThis:window);
