/* Explicit local laboratory adapter; not shipped in production or regular Android test.
 * Uses the existing PlanDB and shell. Never accepts real profiles, imports or cloud. */
(function(){
 'use strict';
 const C=window.PLAN_CONFIG;
 if(!C?.awakeningLab||!C.testMode||C.cloudEnabled!==false||C.clientId||!['localhost','127.0.0.1'].includes(location.hostname))return;
 const A=window.VkachNewAwakening, PATH='cfg/new-awakening-lab', date=()=>A.localDay(), state=()=>PlanSync._docs()[PATH]?.d;
 let booting=false,activeTab='today',editId=null,search='',month='',selectedDay='',timerTick=null,renderKey='',pendingDraft=Promise.resolve();
 let todayFood=null,bodyFoodSummary=null,weightEdit=null,weightLimit=12,weightRange=90,bodyView='main';const panels={}, openedGroups=new Map(), renderSignatures=new Map();
 const names={'teeth-am':'Почистить зубы','wash':'Умыться','skin-am':'Уход за кожей','teeth-pm':'Почистить зубы','skin-pm':'Вечерний уход','shower':'Душ'};
 const sealNames={'first-breath':'Первый вдох','inner-silence':'Тишина внутри','first-lines':'Первые строки','open-book':'Открытая книга','first-book':'Первая прочитанная книга','strength':'Пробуждение Силы','return':'Возвращение','foundation':'Фундамент','keeper':'Хранитель Равновесия','reading-month':'Месяц чтения','journal-rhythm':'Чернила памяти'};
 const sealInfo={'first-breath':['Путь','Завершить первичное привыкание'],'foundation':['Воля','Освоить базовые ритуалы'],'inner-silence':['Разум','Записать пять минут медитации'],'first-lines':['Воля','Сохранить первую личную запись'],'open-book':['Разум','Начать чтение'],'first-book':['Разум','Завершить книгу'],'reading-month':['Разум','Поддерживать чтение на протяжении месяца'],'strength':['Тело','Освоить начальные занятия в зале'],'keeper':['Воля','Совместить отдых и возвращение к ритму'],'return':['Воля','Вернуться к привычкам после перерыва'],'journal-rhythm':['Воля','Сохранять личную историю в разные дни']};
 const secretSeals=new Set(['return','journal-rhythm']);
 const reminderNames={hygiene:'Ритуалы заботы',journal:'Дневник',meditation:'Медитация',reading:'Чтение',workout:'Домашняя тренировка',review:'Недельный обзор'};
 const modes={normal:'Обычный',light:'Лёгкий',recovery:'Восстановление',return:'Возвращение'};
 const weekTasks={'workout-review':'Две домашние тренировки (ориентир)','nutrition-review':'Обзор питания и веса','wellbeing-review':'Оценка самочувствия'};
 function make(tag,text,parent){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(parent)parent.append(n);return n;}
 function button(parent,label,fn,pressed){const b=make('button',label,parent);b.type='button';b.className='na-button';if(pressed!==undefined)b.setAttribute('aria-pressed',String(pressed));b.onclick=async()=>{b.disabled=true;try{await fn();}catch(e){const status=b.closest('.na-panel')?.querySelector('.na-status');if(status)status.textContent='Не сохранено: '+e.message;}finally{b.disabled=false;}};return b;}
 function field(parent,label,value='',type='text'){const l=make('label',label,parent),i=make('input',null,l);i.type=type;i.value=value??'';return i;}
 function title(parent,text){make('h3',text,parent);}
 function text(parent,t){const p=make('p',t,parent);p.className='na-muted';return p;}
 function row(parent){const d=make('div',null,parent);d.className='na-row';return d;}
 function group(parent,key,label){const d=make('details',null,parent);d.className='na-group';d.open=openedGroups.has(key)?openedGroups.get(key):!C.offlinePreview;d.ontoggle=()=>openedGroups.set(key,d.open);make('summary',label,d);return d;}
 function ensure(){if(state()||booting)return;booting=true;const d=date(),next=new Date();next.setMonth(next.getMonth()+1,1);PlanDB.runTransaction(tx=>{if(!tx.get(PATH))tx.set(PATH,A.profile({epoch:'lab-'+crypto.randomUUID(),startDay:d,gymEarliest:A.localDay(next),stepGoal:1000,stepCeiling:7000}));}).finally(()=>{booting=false;});}
 function event(type,extra={},day=date()){return PlanDB.runTransaction(tx=>{const p=tx.get(PATH);if(!p)throw Error('Тестовый профиль ещё не готов');const next=A.apply(p,{epoch:p.epoch,type,day,...extra});tx.set(PATH,next);return next;});}
 function adaptive(action,day=date()){return PlanDB.runTransaction(tx=>{const p=tx.get(PATH);if(!p)throw Error('Профиль ещё не готов');const next=window.VkachAdaptive.apply(p,day,action);tx.set(PATH,next);return next;});}
 function ratings(parent,fn){const r=row(parent);r.classList.add('na-rating');for(const [v,label] of [['easy','Легко'],['normal','Нормально'],['hard','Тяжело']])button(r,label,()=>fn(v));return r;}
 function adaptiveWorkout(p,profile){
   const coach=window.VkachAdaptive,a=coach.get(profile),session=a.session;
   if(session){
     const item=session.plan[session.index];
     if(item&&session.day===date()){
       const card=compactSection(p,'Упражнение '+(session.index+1)+' из '+session.plan.length);
       title(card,item.label);const count=make('strong',item.reps+' повторений · 1 подход',card);count.className='na-prescription';
       const adjust=group(card,'adaptive-reps-'+item.kind,'Изменить число повторений');const actual=field(adjust,'Сколько сделал',item.reps,'number');actual.min=1;actual.max=item.reps;actual.inputMode='numeric';
       text(card,'Как далось упражнение?');ratings(card,rating=>adaptive({type:'exercise',id:session.id,index:session.index,reps:Number(actual.value),rating}));
       button(card,'Пропустить',()=>adaptive({type:'exercise',id:session.id,index:session.index,skip:true}));text(card,'Не продолжай через боль. Можно остановиться в любой момент.');
     }else{title(p,session.done.length?'Занятие завершено':'Отдых');text(p,session.done.length?'Выполнено упражнений: '+session.done.length:'Выполненных упражнений нет.');}
     if(session.done.length)button(p,'Сохранить занятие',async()=>{await adaptive({type:'finish',id:session.id,now:Date.now()});tab('today');}).classList.add('na-primary-action');
     else button(p,'Закончить без записи',()=>adaptive({type:'finish',id:session.id,discard:true}));
     return true;
   }
   const done=Object.values(profile.days[date()]?.workouts||{}).some(w=>w.type==='home');
   if(done)text(p,'Домашнее занятие сегодня записано.');
   const plan=coach.plan(profile,profile.mode!=='normal');const section=compactSection(p,'Твой план');
   for(const x of plan){const line=make('div',null,section);line.className='na-adaptive-plan';make('span',x.label,line);make('strong',x.reps+' × 1',line);}
   if(a.notice&&a.notice.day===date())text(p,a.notice.text);
   text(p,'Около 5 минут · в комфортном темпе. При боли или плохом самочувствии остановись.');
   if(!done&&profile.mode!=='recovery'){button(p,'Начать тренировку',()=>adaptive({type:'begin',id:crypto.randomUUID(),now:Date.now()})).classList.add('na-primary-action');}
   if(!done)button(p,'Лёгкий вариант',()=>adaptive({type:'begin',id:crypto.randomUUID(),light:true,now:Date.now()}));
   return false;
 }
 function openPrologue(fromStart=false){return window.VkachAwakeningPrologue?.open(window.__awakeningPrologueSprite?.(),{onFinish:fromStart?()=>window.__citadelShell?.tutorialNavigate('overview'):undefined});}
 function tab(t){activeTab=t;editId=null;renderKey='';render('today',true);if(compact){compactTitle(compactTitles[t]||'Сегодня');const p=panels.today;if(p)topOfPanel(p);}}
 function host(id){if(panels[id])return panels[id];const target=document.getElementById(id);if(!target)return null;Array.from(target.children).forEach(n=>{n.classList.add('na-legacy');n.inert=true;});const p=make('div',null,target);p.className='na-panel';panels[id]=p;return p;}
 function end(p){make('div',null,p).className='na-status';}
 async function resetRehearsal(){
   const R=window.VkachAwakeningReset,old={edition:'original',owner:'fixture-only',epoch:'fixture-old',revision:4,docs:{'days/fixture':{d:{done:true},u:1},'journal/fixture':{d:{body:'synthetic only'},u:2}}};
   const saved=await R.archive(old),restored=await R.verify(saved),newProfile=A.profile({epoch:'fixture-new',startDay:'2027-01-02',gymEarliest:'2027-02-01',stepGoal:1000,stepCeiling:7000});
   const initialDocs={[PATH]:{d:newProfile,u:3}},vault={active:old,archives:{}};
   const rotated=await R.rotate(vault,saved,{newEpoch:'fixture-new',initialDocs,confirmed:true});
   const inspection=await R.restoreToSandbox(rotated,'fixture-old','fixture-only');
   if(JSON.stringify(restored)!==JSON.stringify(old)||!inspection.readOnly||R.accepts(rotated.active,old)||Object.keys(rotated.active.docs).length!==1||A.economy(newProfile).earned!==0)throw Error('rehearsal failed');
   return true;
 }
 // Native preview's compact navigation: one task page or one secondary page at a time.
 const compact=C.offlinePreview===true;
 const compactTitles={today:'Сегодня',progress:'Отчёт за 7 дней',chronicle:'Летопись',balance:'Равновесие',meditation:'Тишина Разума',books:'Чтение',workouts:'Тренировки',seals:'Печати Пробуждения'};
 function compactTitle(label){const h=document.getElementById('citadel-system-title');if(h)h.textContent=label;}
 function topOfPanel(p){const scroller=p.closest('.citadel-system-content');if(scroller)scroller.scrollTop=0;}
 function compactBack(p,fn,label='Сегодня'){button(p,'‹ '+label,fn).classList.add('na-compact-back');}
 function compactTask(parent,label,detail,fn,done){
   const b=button(parent,null,fn,done===undefined?undefined:!!done);b.classList.add('na-task-row');
   make('span',label,b).className='na-task-label';
   if(detail)make('span',detail,b).className='na-task-value';
   const mark=make('span',done===undefined?'›':done?'✓':'○',b);mark.className='na-task-mark';mark.setAttribute('aria-hidden','true');
   b.setAttribute('aria-label',label+(detail?' · '+detail:''));
   return b;
 }
 function compactSection(p,label,summary){const section=make('section',null,p);section.className='na-compact-section';const h=make('div',null,section);h.className='na-compact-heading';make('h3',label,h);if(summary)make('small',summary,h);return section;}
 function compactLinkGrid(p){const links=make('div',null,p);links.className='na-compact-links';
   button(links,'Отчёт за 7 дней',()=>tab('progress'));button(links,'Вес',()=>window.__citadelShell.openSystem('diet','Вес'));button(links,'Летопись',()=>tab('chronicle'));
   const more=make('details',null,p);more.className='na-nav-more';make('summary','Другие разделы',more);const sub=make('div',null,more);sub.className='na-compact-links na-compact-more';
   for(const [id,label] of [['balance','Равновесие'],['meditation','Медитация'],['books','Книги'],['seals','Печати']])button(sub,label,()=>tab(id));
   button(sub,'Задания недели',()=>window.__citadelShell.openSystem('week','Задания недели'));
   button(sub,'Долгосрочные цели',()=>window.__citadelShell.openSystem('goals','Цели'));
 }
 function compactToday(p,profile){
   const plan=A.plan(profile,date()),record=profile.days[date()]||{rituals:{}};
   const head=make('div',null,p);head.className='na-compact-phase';make('span',A.phaseLabel(profile,date()),head);button(head,modes[profile.mode],()=>tab('balance'));
   const notices=A.reminderList(profile,date(),new Date().getHours());if(notices.length)text(p,notices.map(k=>reminderNames[k]).join(' · '));
   function ritual(key,label){
     const completed=plan[key].filter(id=>id==='journal'?plan.journalDone:record.rituals[id]).length;
     const section=compactSection(p,label,completed+'/'+plan[key].length);
     for(const id of plan[key]){
       if(id==='journal')compactTask(section,'Дневник',plan.journalDone?'Запись есть':'',()=>tab('journal'),plan.journalDone);
       else compactTask(section,names[id],'',()=>event('ritual',{key:id,done:!record.rituals[id]}),!!record.rituals[id]);
     }
   }
   ritual('morning','Утро');
   if(plan.day.length||plan.optional.includes('steps')||plan.optional.includes('workout')){
     const day=compactSection(p,'День');
     if(plan.day.includes('steps')||plan.optional.includes('steps')){
       const steps=make('details',null,day);steps.className='na-step-entry';
       const summary=make('summary',null,steps);make('span',record.steps==null?'Записать шаги':'Изменить шаги',summary).className='na-task-label';make('span',(record.steps==null?'—':record.steps.toLocaleString('ru-RU'))+' / '+(record.stepGoal??profile.stepGoal).toLocaleString('ru-RU')+(plan.stepsDone?' ✓':''),summary).className='na-task-value';summary.setAttribute('aria-label','Шаги: внести или исправить');
       const form=make('div',null,steps);form.className='na-step-form';const input=field(form,'Шагов за сегодня',record.steps,'number');input.setAttribute('aria-label','Фактические шаги');input.inputMode='numeric';input.min='0';input.max='1000000';input.step='1';input.placeholder='Например, 3200';
       let selectedRating=null;
       if(window.VkachAdaptive){const label=make('span','Как далась ходьба? (необязательно)',form);label.className='na-step-rating-label';const r=ratings(form,rating=>{selectedRating=selectedRating===rating?null:rating;Array.from(r.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(['easy','normal','hard'][i]===selectedRating)));});for(const b of r.children)b.setAttribute('aria-pressed','false');}
       button(form,'Сохранить шаги',async()=>{if(input.value===''||!input.validity.valid)throw Error('Введите целое число шагов от 0 до 1 000 000');const amount=Number(input.value);if(selectedRating)await adaptive({type:'steps',amount,rating:selectedRating});else await event('steps',{amount});}).classList.add('na-primary-action');
     }
     if(plan.day.includes('food-log'))compactTask(day,'Питание',todayFood?.complete?'День закрыт':todayFood?.items?'Есть записи':'Открыть дневник',()=>window.__citadelShell.openFood(false),!!todayFood?.complete);
     if(plan.day.includes('meditation'))compactTask(day,'Медитация',plan.meditationDone?'Выполнено':(profile.meditationTarget??300)/60+' мин',()=>tab('meditation'),plan.meditationDone);
     const workoutLabel=plan.scheduled.includes('gym-workout')?'Тренировка в зале':'Упражнения';
     const workoutDetail={done:'Выполнено',active:'Продолжить',planned:'По плану',rest:'Отдых',optional:'По желанию'}[plan.workoutStatus];
     compactTask(day,workoutLabel,workoutDetail,()=>tab('workouts'),plan.workoutDone?true:plan.workoutStatus==='planned'?false:undefined);

   }
   ritual('evening','Вечер');
   if(plan.optional.includes('journal'))compactTask(p,'Дневник','По желанию',()=>tab('journal'),plan.journalDone);
   if(plan.scheduled.includes('reading')){const s=compactSection(p,'По расписанию');compactTask(s,'Чтение',plan.readingPages+'/10 стр.',()=>tab('books'),plan.readingPages>=10);}
   if(window.VkachAdaptive){const ready=['reading','gym'].find(k=>A.eligible(profile,k,date()));if(ready){const offer=compactSection(p,'Доступна новая фаза');text(offer,ready==='reading'?'Путь Знаний':'Пробуждение Силы');button(offer,'Начать',()=>event('activate',{kind:ready,confirmed:true}));button(offer,'Не сейчас',()=>event('phase-defer',{kind:ready,days:7}));}}
   compactLinkGrid(p);
 }
 function compactReport(p,prof){
   const v=personalProgress(prof),w=v.week;const list=make('dl',null,p);list.className='na-report-list';
   function datum(label,value){const r=make('div',null,list);make('dt',label,r);make('dd',value,r);}
   datum('Дни заботы',String(w.care));datum('Шаги · среднее',w.stepMean===null?'Нет замеров':w.stepMean.toLocaleString('ru-RU')+' ('+w.steps+' дн.)');datum('Тренировки',String(w.sessions));datum('Питание · дней',String(w.food));datum('Медитация',Math.floor(w.meditation/60)+' мин');datum('Дневник · записанных дней',String(w.journal));if(prof.phases.reading)datum('Чтение',w.pages+' стр.');
   const weight=compactSection(p,'Вес');
   compactTask(weight,'Последний замер',v.weight.current===null?'Нет записи':kg(v.weight.current),()=>window.__citadelShell.openSystem('diet','Вес'));
   if(v.weight.change!==null)text(weight,'От старта: '+signed(v.weight.change));
   const links=make('div',null,p);links.className='na-compact-links';
   button(links,'Задания недели',()=>window.__citadelShell.openSystem('week','Задания недели'));
   button(links,'Тренировки',()=>tab('workouts'));button(links,'Равновесие',()=>tab('balance'));
 }
 function compactChronicle(p,prof){
   const v=personalProgress(prof),story=compactSection(p,'История Спящего');
   for(const c of v.story.filter(c=>c.day))compactTask(story,c.title,c.day,()=>VkachAwakeningMomentsLab.replay('chapter:'+c.id));
   if(!v.story.some(c=>c.day))text(story,'Главы пока не открыты.');
   const archive=make('div',null,p);archive.className='na-compact-archive';window.VkachAwakeningMomentsLab?.renderArchive(archive);
   button(p,'Пересмотреть пролог',openPrologue);
   const events=group(p,'compact-chronicle-events','События');events.open=openedGroups.get('compact-chronicle-events')===true;
   for(const e of chronicle())if(e.kind!=='chapter')text(events,e.day+' · '+chronicleText(e));
   const build=A.construction(prof,purchases());
   const castle=group(p,'compact-citadel','Цитадель · '+build.built+'/'+build.total+' улучшений');castle.open=openedGroups.get('compact-citadel')===true;
   text(castle,'Ранг '+build.wallet.L+' · '+build.wallet.avail+' осколков');
   const next=build.offers[0];if(next)text(castle,window.CitadelWorld.names[next.room]+' · ранг '+next.rank+' · '+next.cost+' осколков');
   button(p,'Печати Пробуждения',()=>tab('seals'));
 }
 function compactWeekly(p,prof){
   p.dataset.compactSection='week';const w=prof.weeks[A.week(date())]||{},defs=Object.entries(prof.weeklyDefs||{}),n=A.weeklyCount(prof,A.week(date()),'home'),target=(prof.workoutDays??[2,5]).length;
   compactTask(p,'Домашние тренировки',n+' / '+target,()=>{window.__citadelShell.openSystem('today','Сегодня');tab('workouts');});
   for(const [id,label] of Object.entries(weekTasks))if(id!=='workout-review')compactTask(p,label,'',()=>event('weekly',{id,done:!w[id]}),!!w[id]);
   for(const [id,task] of defs.filter(([,t])=>!t.archived))compactTask(p,task.title,'',()=>event('weekly',{id,done:!w[id]}),!!w[id]);
   const add=group(p,'compact-week-add','＋ Новое задание');const input=field(add,'Название');button(add,'Добавить',async()=>{await event('weekly-definition',{id:crypto.randomUUID(),title:input.value});openedGroups.set('compact-week-add',false);render('week',true);});
   if(defs.length){const edit=group(p,'compact-week-manage','Управление заданиями');for(const [id,task] of defs.filter(([,t])=>!t.archived)){const card=group(edit,'weekly-'+id,task.title);const name=field(card,'Название задания',task.title);button(card,'Сохранить',()=>event('weekly-definition',{id,title:name.value,archived:false}));button(card,'Архивировать',()=>event('weekly-definition',{id,title:task.title,archived:true}));}
     const archived=defs.filter(([,t])=>t.archived);if(archived.length){const archive=group(edit,'compact-week-archive','Архив · '+archived.length);for(const [id,task] of archived)compactTask(archive,task.title,'Вернуть',()=>event('weekly-definition',{id,title:task.title,archived:false}));}}
   const links=make('div',null,p);links.className='na-compact-links na-body-links';button(links,'Долгосрочные цели',()=>window.__citadelShell.openSystem('goals','Цели'));button(links,'Отчёт за 7 дней',()=>{window.__citadelShell.openSystem('today','Сегодня');tab('progress');});
 }
 function compactGoals(p,prof){
   p.dataset.compactSection='goals';const trend=personalProgress(prof).weight,f=finance();
   compactTask(p,'Вес',trend.current===null?'Нет замера':kg(trend.current),()=>window.__citadelShell.openSystem('diet','Вес'));
   compactTask(p,'Накопления',f.balance.toLocaleString('ru-RU')+' ₽',()=>window.__citadelShell.openSystem('money','Финансы'));
   compactTask(p,'Активность',prof.stepGoal.toLocaleString('ru-RU')+' шагов',()=>{window.__citadelShell.openSystem('today','Сегодня');tab('balance');});
   const all=Object.entries(prof.goals||{}),active=all.filter(([,g])=>g.status==='active');
   if(active.length){const s=compactSection(p,'Мои цели');for(const [id,g] of active){const item=group(s,'goal-'+id,g.title);if(g.description)text(item,g.description);button(item,'Завершить',()=>event('goal',{id,...g,status:'done'}));const edit=group(item,'goal-edit-'+id,'Редактировать');const name=field(edit,'Название',g.title),desc=field(edit,'Описание',g.description);button(edit,'Сохранить',()=>event('goal',{id,title:name.value,description:desc.value,status:'active'}));button(edit,'Архивировать',()=>event('goal',{id,...g,status:'archived'}));}}
   const add=group(p,'compact-goal-add','＋ Новая цель');const name=field(add,'Название цели'),desc=field(add,'Описание цели');button(add,'Добавить цель',async()=>{await event('goal',{id:crypto.randomUUID(),title:name.value,description:desc.value});openedGroups.set('compact-goal-add',false);render('goals',true);});
   for(const [status,label] of [['done','Завершённые'],['archived','Архив']]){const rows=all.filter(([,g])=>g.status===status);if(!rows.length)continue;const list=group(p,'compact-goals-'+status,label+' · '+rows.length);for(const [id,g] of rows){const item=group(list,'goal-'+id,g.title);if(g.description)text(item,g.description);button(item,'Возобновить',()=>event('goal',{id,...g,status:'active'}));if(status==='done')button(item,'Архивировать',()=>event('goal',{id,...g,status:'archived'}));const edit=group(item,'goal-edit-'+id,'Редактировать');const name=field(edit,'Название',g.title),desc=field(edit,'Описание',g.description);button(edit,'Сохранить',()=>event('goal',{id,title:name.value,description:desc.value,status}));}}
 }
 function compactMeditation(p,profile){
   const output=make('div','00:00',p);output.className='na-clock';
   const current=profile.timer?.state?.status||'idle',controls=make('div',null,p);controls.className='na-compact-links na-body-links';
   const awaiting=window.VkachAdaptive&&current==='finished'&&profile.timer.recorded&&!profile.timer.feedback&&A.elapsed(profile.timer.state,0)>0;
   if(awaiting){text(p,'Как прошла медитация?');ratings(p,rating=>adaptive({type:'meditation',id:profile.timer.id,rating},profile.timer.day||date()));button(p,'Без оценки',()=>adaptive({type:'meditation',id:profile.timer.id,rating:'skip'},profile.timer.day||date()));}
   if(current==='running'){button(controls,'Пауза',()=>timerAction('pause'));button(controls,'Завершить',()=>timerAction('finish'));}
   else if(current==='paused'){button(controls,'Продолжить',()=>timerAction('resume'));button(controls,'Завершить',()=>timerAction('finish'));}
   else if(!awaiting)button(controls,'Начать',()=>timerAction('start')).classList.add('na-primary-action');
   const tick=()=>{const t=state()?.timer?.state,sec=t?A.elapsed(t,Date.now()):0;const remaining=t&&['running','paused'].includes(t.status)?Math.max(0,(state()?.timer?.target??profile.meditationTarget??300)-sec):t?.status==='finished'?sec:profile.meditationTarget??300;output.textContent=String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0');};tick();timerTick=setInterval(tick,250);
   text(p,'Сегодня: '+Math.floor((profile.days[date()]?.meditationSeconds??0)/60)+' мин · ориентир '+(profile.meditationTarget??300)/60+' мин');
   const settings=group(p,'compact-meditation-settings','Настройки таймера');const target=field(settings,'Продолжительность (мин.)',(profile.meditationTarget??300)/60,'number');button(settings,'Сохранить ориентир',()=>event('meditation-target',{seconds:Number(target.value)*60}));
 }
 function todayPanel(p,profile){
  if(compact){
   p.dataset.compactPage=activeTab;
   if(activeTab==='today'){compactToday(p,profile);return;}
   compactBack(p,()=>tab('today'));
   if(activeTab==='progress'){compactReport(p,profile);return;}
   if(activeTab==='chronicle'){compactChronicle(p,profile);return;}
   if(activeTab==='meditation'){compactMeditation(p,profile);return;}
  }else{
  title(p,A.phaseLabel(profile,date()));text(p,date()+' · '+modes[profile.mode]);const nav=row(p);for(const [id,label] of [['today','Сегодня'],['progress','Мой прогресс'],['meditation','Тишина'],['journal','Дневник'],['balance','Равновесие'],['books','Книги'],['workouts','Тренировки'],['seals','Печати']])button(nav,label,()=>tab(id),activeTab===id);
  }
  if(activeTab==='today'){
   progressSummary(p,profile);
   const plan=A.plan(profile,date()),notices=A.reminderList(profile,date(),new Date().getHours());if(notices.length)text(p,'Напоминания: '+notices.map(k=>reminderNames[k]).join(' · '));const record=profile.days[date()]||{rituals:{}};
   function ritual(key,label){const completed=plan[key].filter(id=>id==='journal'?plan.journalDone:record.rituals[id]).length;const g=group(p,key,label+' · '+completed+'/'+plan[key].length);for(const id of plan[key]){if(id==='journal'){button(g,plan.journalDone?'Дневник · запись сохранена':'Дневник · запись за сегодня',()=>tab('journal'),plan.journalDone).classList.add('na-full');continue;}button(g,names[id],()=>event('ritual',{key:id,done:!record.rituals[id]}),!!record.rituals[id]).classList.add('na-full');}}
   ritual('morning','Утро');const day=group(p,'day','День');if(plan.day.includes('steps')||plan.optional.includes('steps')){const i=field(day,plan.day.includes('steps')?'Фактические шаги':'Фактические шаги (по желанию)',record.steps,'number');text(day,'Ориентир: '+profile.stepGoal+(plan.stepsDone?' · выполнено':''));button(day,'Сохранить шаги',()=>{if(i.value==='')throw Error('Введите количество');return event('steps',{amount:Number(i.value)});});}button(day,todayFood?.complete?'Трапезная · дневник заполнен':todayFood?.items?'Трапезная · есть записи':'Открыть Трапезную',()=>window.__citadelShell.openFood(true),!!todayFood?.complete);if(plan.day.includes('meditation'))button(day,plan.meditationDone?'Тишина разума · выполнено':'Тишина разума',()=>tab('meditation'),plan.meditationDone);ritual('evening','Вечер');if(plan.optional.includes('journal'))button(p,'Дневник (день восстановления)',()=>tab('journal'),plan.journalDone);
   button(day,plan.workoutDone?'Упражнения · выполнено':plan.workoutStatus==='planned'?'Упражнения · по плану':plan.workoutStatus==='active'?'Упражнения · продолжить':plan.workoutStatus==='rest'?'Упражнения · отдых':'Упражнения · по желанию',()=>tab('workouts'),plan.workoutDone);
   if(plan.scheduled.includes('reading'))button(p,'Путь Знаний · '+plan.readingPages+'/10 стр.',()=>tab('books'),plan.readingPages>=10);
  }else if(activeTab==='progress'){
   progressPanel(p,profile);
  }else if(activeTab==='balance'){
   if(!compact)title(p,'Хранитель Равновесия');if(!compact){const momentPrefs=make('div',null,p);window.VkachAwakeningMomentsLab?.renderArchive(momentPrefs);}
   const coach=compact&&window.VkachAdaptive?window.VkachAdaptive.get(profile):null;
   if(coach){title(p,'Твой ритм · '+modes[profile.mode]);text(p,coach.notice?.text||'План подстраивается по отметкам после занятий.');}
   const rhythm=coach?group(p,'adaptive-rhythm','Изменить режим вручную'):p;
   text(rhythm,'Как тебе текущий ритм?');const r=row(rhythm);for(const [id,label] of [['easy','Легко'],['normal','Нормально'],['hard','Тяжело']])button(r,label,()=>event('check',{value:id}),profile.readiness===id);
   title(rhythm,'Режим дня');const m=row(rhythm);for(const [id,label] of Object.entries(modes))button(m,label,()=>event('mode',{value:id}),profile.mode===id);
   for(const [id,label] of [['reading','Путь Знаний'],['gym','Пробуждение Силы']]){if(compact&&!profile.phases[id]&&!A.eligible(profile,id,date()))continue;title(p,label);if(profile.phases[id])text(p,'Открыто добровольно');else if(A.eligible(profile,id,date())){button(p,'Начать',()=>event('activate',{kind:id,confirmed:true}));button(p,'Отложить на неделю',()=>event('phase-defer',{kind:id,days:7}));button(p,'Продлить адаптацию',()=>event('phase-defer',{kind:id,days:14}));}else text(p,'Не требуется сейчас');}
   if(coach){const settings=group(p,'adaptive-settings','Автопрогрессия');text(settings,'После 3 лёгких занятий — небольшой рост, после 2 тяжёлых — облегчение. Первые 14 дней без повышения.');button(settings,coach.enabled?'Отключить повышение':'Включить повышение',()=>adaptive({type:'preferences',enabled:!coach.enabled}));}
   const next=A.nextStep(profile,date());if(next!==null&&!coach)button(p,'Принять новый ориентир '+next,()=>event('step-goal',{amount:next,confirmed:true}));const stepsSettings=compact?group(p,'compact-step-settings','Ориентир шагов'):p;const i=field(stepsSettings,'Облегчить ориентир шагов',profile.stepGoal,'number');button(stepsSettings,'Сохранить',()=>event('step-goal',{amount:Number(i.value)}));
   const reset=group(p,'reset-rehearsal','Проверка нового старта');text(reset,'Только искусственный пример. Активные записи не читаются, не изменяются и не удаляются.');const result=text(reset,'');button(reset,'Проверить резервную копию и новое начало',async()=>{await resetRehearsal();result.textContent='Копия проверена · восстановление из архива проверено · старое поколение отвергнуто.';});
   if(window.VkachAwakeningStartLab){
     const start=group(p,'start-vault','Новое Пробуждение · репетиция');
     text(start,'2 января 2027 · отдельное искусственное хранилище. Даже подтверждение здесь не сбрасывает действующий игровой профиль.');
     const info=text(start,'Проверка хранилища…');info.setAttribute('role','status');
     const phrase=field(start,'Фраза подтверждения');let reviewedChecksum=null;
     const prep=button(start,'Подготовить и проверить копию',async()=>{await VkachAwakeningStartLab.prepare({stepGoal:1000,stepCeiling:7000});await refresh();});
     const confirm=button(start,'Начать новую тестовую историю',async()=>{await VkachAwakeningStartLab.confirm({phrase:phrase.value,checksum:reviewedChecksum});phrase.value='';await refresh();openPrologue(true);});
     const restore=button(start,'Проверить восстановление из архива',async()=>{const v=await VkachAwakeningStartLab.inspect();info.textContent='Архив проверен · '+v.documents+' записей · только просмотр.';});
     const refresh=async()=>{const v=await VkachAwakeningStartLab.status();reviewedChecksum=v.checksum;prep.hidden=v.stage!=='ready';confirm.hidden=phrase.parentElement.hidden=v.stage!=='prepared';restore.hidden=v.stage==='ready';info.textContent=v.stage==='complete'?'Новая тестовая история начата · 2 января 2027 · 0 осколков · архив сохранён.':v.stage==='prepared'?'Копия сохранена и восстановление проверено. Введи НОВОЕ ПРОБУЖДЕНИЕ для подтверждения.':'Готово к подготовке искусственной копии.';};
     refresh().catch(()=>{info.textContent='Хранилище недоступно. Ничего не изменено.';prep.disabled=confirm.disabled=restore.disabled=true;});
   }
   if(window.VkachAwakeningSyncLab){
     const sync=group(p,'sync-lab','Синхронизация · тестовый контур');
     text(sync,'Только искусственный профиль. При конфликте текущие записи сохраняются; новой истории старые записи не передаются.');
     const indicator=text(sync,'Готово к проверке');indicator.setAttribute('role','status');
     const labels={ok:'Снимок подтверждён сервером.',offline:'Нет связи. Локальные записи сохранены.',conflict:'Конфликт сохранений. Локальные записи не изменены.',generation:'Другое поколение. Отправка остановлена.',remote_changed:'На сервере другая версия. Отправка остановлена.',unpaired:'Начальные снимки различаются. Привязка запрещена.',blocked:'Сервер отклонил запись. Локальные записи сохранены.'};
     const refresh=async()=>{const v=await VkachAwakeningSyncLab.status();indicator.textContent=v.conflict?labels.conflict:v.pending?'Есть ожидающая отправка.':v.paired?'Связь с тестовым профилем подтверждена.':'Тестовый профиль ещё не привязан.';};
     refresh().catch(()=>{indicator.textContent='Хранилище синхронизации недоступно.';});
     button(sync,'Синхронизировать тестовый профиль',async()=>{indicator.textContent='Проверка…';try{indicator.textContent=labels[await VkachAwakeningSyncLab.run()]||'Проверка остановлена.';}catch{indicator.textContent='Синхронизация остановлена. Локальные записи не изменены.';}});
   }
   const reminders=compact?group(p,'compact-reminders','Личные напоминания'):p;if(!compact)title(p,'Личные напоминания');text(reminders,'По умолчанию выключены. Показываются в разделе «Сегодня», когда приложение открыто.');for(const [key,label] of Object.entries(reminderNames))button(reminders,label,()=>event('reminder',{key,enabled:!profile.reminders[key]}),!!profile.reminders[key]);
  }else if(activeTab==='meditation'){
   title(p,'Тишина Разума');text(p,(profile.meditationTarget??300)/60+' мин — личный ориентир. Завершить можно раньше.');const target=field(p,'Продолжительность (мин.)',(profile.meditationTarget??300)/60,'number');button(p,'Сохранить ориентир',()=>event('meditation-target',{seconds:Number(target.value)*60}));const output=make('div','00:00',p);output.className='na-clock';const controls=row(p);button(controls,'Старт',()=>timerAction('start'));button(controls,'Пауза',()=>timerAction('pause'));button(controls,'Продолжить',()=>timerAction('resume'));button(controls,'Завершить',()=>timerAction('finish'));const tick=()=>{const t=state()?.timer?.state,sec=t?A.elapsed(t,Date.now()):0;output.textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');};tick();timerTick=setInterval(tick,250);text(p,'Фактически сегодня: '+(profile.days[date()]?.meditationSeconds??0)+' сек.');
  }else if(activeTab==='journal'){
   title(p,'Дневник Спящего');text(p,A.plan(profile,date()).journalDone?'Ритуал сегодня выполнен.':'Одна короткая личная запись за день. Размер текста не влияет на награду.');const j=editId?profile.journal[editId]:null,t=field(p,'Заголовок',j?.title??profile.draft?.title),l=make('label','Запись',p),body=make('textarea',null,l);body.value=j?.body??profile.draft?.body??'';
   const mood=make('select',null,make('label','Настроение (необязательно)',p));for(const [v,label] of [['','Не отмечать'],['1','Очень тяжело'],['2','Тяжело'],['3','Нормально'],['4','Хорошо'],['5','Отлично']]){const opt=make('option',label,mood);opt.value=v;}mood.value=String(j?.mood??profile.draft?.mood??'');
   const dateLabel=d=>new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
   if(j)text(p,dateLabel(j.created.localDay)+' · '+j.created.localTime);
   function draft(){if(editId)return;const v={title:t.value,body:body.value,mood:mood.value?Number(mood.value):null};pendingDraft=pendingDraft.catch(()=>{}).then(()=>event('journal-draft',v));pendingDraft.catch(()=>{p.querySelector('.na-status').textContent='Черновик не сохранён';});}t.oninput=body.oninput=mood.onchange=draft;
   button(p,'Сохранить запись',async()=>{await pendingDraft;const at=new Date().toISOString(),data={title:t.value,body:body.value,mood:mood.value?Number(mood.value):null,at};await event(j?'journal-edit':'journal-create',j?{...data,id:j.id,expected:j.updatedAt}:{...data,id:crypto.randomUUID()});editId=null;renderKey='';render('today',true);});if(j){button(p,'Удалить',async()=>{await event('journal-delete',{id:j.id,expected:j.updatedAt,at:new Date().toISOString()});editId=null;render('today',true);});button(p,'Новая запись',()=>{editId=null;render('today',true);});}
   title(p,'Календарь');const filter=field(p,'Поиск',search),cal=field(p,'Месяц',month||date().slice(0,7),'month');button(p,'Показать',()=>{search=filter.value;month=cal.value;selectedDay='';render('today',true);});const calendar=A.journalCalendar(profile,month||date().slice(0,7)),grid=make('div',null,p);grid.className='na-calendar';for(const label of ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'])make('span',label,grid);for(let n=0;n<calendar.offset;n++)make('span','',grid);for(const d of calendar.days){const b=button(grid,String(Number(d.day.slice(-2)))+(d.count?' •':''),()=>{selectedDay=d.day;render('today',true);},selectedDay===d.day);b.setAttribute('aria-label',dateLabel(d.day)+(d.count?' · есть запись':''));}
   if(selectedDay){text(p,dateLabel(selectedDay));button(p,'Все даты месяца',()=>{selectedDay='';render('today',true);});}
   let last='';for(const j of A.journalList(profile,{query:search,month:search&&!month&&!selectedDay?undefined:(month||date().slice(0,7)),day:selectedDay||undefined})){if(j.created.localDay!==last){last=j.created.localDay;text(p,dateLabel(last));}button(p,(j.title||'Без заголовка')+' · '+j.created.localTime,()=>{editId=j.id;render('today',true);}).classList.add('na-full');}for(const j of A.journalList(profile,{deleted:true}))button(p,'Восстановить: '+(j.title||'Без заголовка'),()=>event('journal-restore',{id:j.id,expected:j.updatedAt,at:new Date().toISOString()}));button(p,'Экспорт записей',()=>{const blob=new Blob([JSON.stringify(A.journalList(profile),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=make('a',null,document.body);a.href=url;a.download='journal-lab.json';a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);});

  }else if(activeTab==='books'){
   if(!compact)title(p,'Путь Знаний');if(!profile.phases.reading){text(p,'Привычка откроется после адаптации и твоего согласия.');return;}
   const plan=A.plan(profile,date());text(p,'Сегодня: '+plan.readingPages+' стр. · ориентир 10 страниц. Любой фактический объём сохраняется.');
   const addBook=compact?group(p,'compact-book-add','＋ Новая книга'):p;const t=field(addBook,'Название'),a=field(addBook,'Автор'),total=field(addBook,'Всего страниц (необязательно)','','number'),current=field(addBook,'Уже прочитано (необязательно)','','number');button(addBook,'Добавить книгу',()=>event('book',{id:crypto.randomUUID(),title:t.value,author:a.value,total:total.value?Number(total.value):null,page:current.value?Number(current.value):0}));
   for(const finished of [false,true]){const list=Object.entries(profile.books).filter(([,b])=>b.finished===finished);if(compact&&!list.length)continue;const bookHost=compact&&finished?group(p,'compact-book-finished','Завершённые · '+list.length):p;if(!compact)title(p,finished?'Завершённые книги':'Начатые книги');for(const [id,b] of list){
     const card=group(bookHost,'book-'+id,b.title);text(card,(b.author?b.author+' · ':'')+b.page+(b.total?'/'+b.total:'')+' страниц');
     if(!finished){const quick=compact?Math.min(10,b.total===null?10:b.total-b.page):0;if(quick>0)button(card,'Прочитал '+quick+' стр.',()=>event('read',{id,session:crypto.randomUUID(),pages:quick})).classList.add('na-primary-action');const manualRead=compact?group(card,'book-custom-'+id,'Другое количество'):card;const i=field(manualRead,'Прочитано страниц','','number');button(manualRead,'Записать',()=>event('read',{id,session:crypto.randomUUID(),pages:Number(i.value)}));if(b.total===null)button(card,'Завершить книгу',()=>{if(confirm('Отметить книгу завершённой?'))return event('book-finish',{id,confirmed:true});});}
     const edit=group(card,'book-edit-'+id,'Редактировать сведения');const name=field(edit,'Название книги',b.title),author=field(edit,'Автор книги',b.author),size=field(edit,'Объём книги',b.total,'number');button(edit,'Сохранить сведения',()=>event('book-edit',{id,title:name.value,author:author.value,total:size.value?Number(size.value):null}));}
   }
   const readHistory=compact?group(p,'compact-read-history','История чтения'):p;if(!compact)title(p,'История чтения');for(const [d,r] of Object.entries(profile.days).sort(([a],[b])=>b.localeCompare(a))){const sessions=Object.values(r.reading);if(sessions.length)text(readHistory,d+' · '+sessions.map(x=>(profile.books[x.book]?.title||'Книга')+' — '+x.pages+' стр.').join('; '));}

  }else if(activeTab==='workouts'){
   if(!compact){title(p,'Движение по готовности');text(p,'Записывай фактическую нагрузку. Можно изменить дни, облегчить или пропустить занятие.');}
   const adaptiveUI=compact&&window.VkachAdaptive;if(adaptiveUI&&adaptiveWorkout(p,profile))return;
   const manual=adaptiveUI?group(p,'compact-workout-manual','Записать своё занятие'):p;
   const labels={'chair-squat':'Приседание до стула','wall-pushup':'Отжимания от стены','supported-pushup':'Отжимания от высокой опоры','gentle-core':'Щадящее упражнение для кора','other':'Другое движение'};
   const focusLabels={technique:'Поработать над техникой',reps:'Обсудить количество повторений',variation:'Выбрать другой вариант',set:'Обсудить дополнительный подход'};
   const workoutSettings=compact?make('div',null):p;const focus=group(workoutSettings,'exercise-focus','Мягкая прогрессия');
   if(profile.exerciseFocus){text(focus,labels[profile.exerciseFocus.exercise]+' · '+focusLabels[profile.exerciseFocus.focus]);text(focus,'Только одно направление. Не нужно повышать объём автоматически.');for(const [result,label] of [['keep','Закрепить и завершить'],['ease','Облегчить'],['defer','Отложить']])button(focus,label,()=>event('exercise-focus-close',{result}));}
   else{const choices=A.exerciseProposal(profile,date());if(choices.length){text(focus,'Если готов, выбери одно упражнение и одно направление. Можно ничего не менять.');const exercise=make('select',null,make('label','Упражнение для прогрессии',focus));for(const kind of choices){const opt=make('option',labels[kind],exercise);opt.value=kind;}const direction=make('select',null,make('label','Направление прогрессии',focus));for(const [key,label] of Object.entries(focusLabels)){const opt=make('option',label,direction);opt.value=key;}button(focus,'Принять предложение',()=>event('exercise-focus',{exercise:exercise.value,focus:direction.value,confirmed:true}));button(focus,'Не сейчас',()=>event('exercise-defer'));}
   else text(focus,'Пока нет необходимости повышать нагрузку.');}
   const days=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];const scheduleHost=compact?group(workoutSettings,'compact-workout-schedule','Расписание тренировок'):p;
   for(const kind of profile.phases.gym?['home','gym']:['home']){text(scheduleHost,kind==='home'?'Дни домашних занятий':'Дни зала (не более двух)');const selected=new Set(kind==='gym'?(profile.gymDays??[]):(profile.workoutDays??[2,5])),schedule=row(scheduleHost);
   for(let i=0;i<7;i++)button(schedule,days[i],()=>{const next=new Set(selected);if(next.has(i))next.delete(i);else if(next.size<2)next.add(i);else throw Error('Выбери не более двух дней');return event('workout-days',{kind,days:[...next]});},selected.has(i));}
   const minutes=field(manual,'Фактическое время, мин.','','number'),entries=[];minutes.inputMode='numeric';const exerciseHost=compact?group(manual,'compact-exercises','Упражнения (подходы и повторения)'):p;
   for(const [kind,label] of Object.entries(labels)){const g=group(exerciseHost,'exercise-'+kind,label);const sets=field(g,'Подходы (если выполнялись)','','number'),reps=field(g,'Повторения в подходе (необязательно)','','number');entries.push({kind,sets,reps});}
   const extra=compact?group(manual,'compact-workout-extra','Самочувствие и комментарий'):p;const effort=make('select',null,make('label','Самочувствие после занятия',extra));for(const [v,l] of [['','Не отмечать'],['easy','Легко'],['normal','Нормально'],['hard','Тяжело']]){const opt=make('option',l,effort);opt.value=v;}
   const notes=field(extra,'Комментарий (необязательно)');
   const save=kind=>event('workout',{id:crypto.randomUUID(),kind,minutes:Number(minutes.value),notes:notes.value,effort:effort.value||null,exercises:entries.filter(x=>x.sets.value).map(x=>({kind:x.kind,sets:Number(x.sets.value),reps:x.reps.value?Number(x.reps.value):null}))});
   button(manual,'Записать домашнюю тренировку',()=>save('home')).classList.add('na-primary-action');if(profile.phases.gym)button(manual,'Записать тренировку в зале',()=>save('gym'));if(compact){const settings=group(p,'compact-workout-settings','Настройки тренировок');settings.append(workoutSettings);}
   const workoutHistory=compact?group(p,'compact-training-history','История тренировок'):p;if(!compact)title(p,'История тренировок');for(const [d,r] of Object.entries(profile.days).sort(([a],[b])=>b.localeCompare(a)))for(const w of Object.values(r.workouts)){text(workoutHistory,d+' · '+(w.type==='gym'?'Зал':'Дом')+' · '+w.minutes+' мин.');for(const x of w.exercises||[])text(workoutHistory,labels[x.kind]+' · '+x.sets+' подходов'+(x.reps?' × '+x.reps:''));}
  }else if(activeTab==='seals'){if(!compact)title(p,'Печати Пробуждения');const lockedSeals=compact?make('div',null):p;if(!Object.keys(profile.seals).length)text(p,'Печати появятся в процессе развития.');for(const [id,[branch,description]] of Object.entries(sealInfo)){const d=profile.seals[id];if(!d&&secretSeals.has(id))continue;const card=group(compact&&!d?lockedSeals:p,'seal-'+id,(d?'✦ ':'◇ ')+sealNames[id]);text(card,branch+' · '+(d?'Открыто '+d+' · +1 осколок':description));}if(compact){group(p,'compact-seals-locked','Неоткрытые печати').append(lockedSeals);button(p,'Летопись',()=>tab('chronicle'));return;}text(p,'Некоторые печати остаются тайной.');title(p,'Летопись');const moments=make('div',null,p);window.VkachAwakeningMomentsLab?.renderArchive(moments);button(p,'Пересмотреть пролог · Враг в отражении',openPrologue);for(const e of A.chronicle(profile,purchases()))text(p,e.day+' · '+chronicleText(e));}
 }
 async function timerAction(action){await PlanDB.runTransaction(tx=>{const p=tx.get(PATH);let t=p.timer;if(action==='start'&&(!t||t.state.status==='finished'))t={id:crypto.randomUUID(),state:A.timer(null,'start',Date.now()),...(compact&&window.VkachAdaptive?{target:p.meditationTarget??300,day:date()}:{} )};else if(t)t={...t,state:A.timer(t.state,action,Date.now())};if(!t)return;if(action==='finish'&&t.state.status==='finished'&&!t.recorded){const sec=A.elapsed(t.state,Date.now());let next=p;if(sec>0)next=A.apply(p,{epoch:p.epoch,day:t.day||date(),type:'meditation',id:t.id,seconds:sec});next.timer={...t,recorded:true};tx.set(PATH,next);}else tx.set(PATH,{...p,timer:t});});}
 function weekPanel(p,prof){if(compact){compactWeekly(p,prof);return;}title(p,'Квесты недели');button(p,'Долгосрочные цели',()=>window.__citadelShell.openSystem('goals','Цели'));const w=prof.weeks[A.week(date())]||{};
   for(const [k,v] of Object.entries(weekTasks)){if(k==='workout-review')text(p,v+': '+A.weeklyCount(prof,A.week(date()),'home')+' из '+(prof.workoutDays??[2,5]).length);else button(p,v,()=>event('weekly',{id:k,done:!w[k]}),!!w[k]);}
   const i=field(p,'Своё еженедельное задание');button(p,'Добавить',()=>event('weekly-definition',{id:crypto.randomUUID(),title:i.value}));
   for(const archived of [false,true]){if(archived)title(p,'Архив');for(const [id,task] of Object.entries(prof.weeklyDefs||{}).filter(([,t])=>!!t.archived===archived)){const card=group(p,'weekly-'+id,task.title);if(!archived)button(card,w[id]?'Выполнено':'Отметить выполнение',()=>event('weekly',{id,done:!w[id]}),!!w[id]);const name=field(card,'Название задания',task.title);button(card,'Сохранить название',()=>event('weekly-definition',{id,title:name.value,archived}));button(card,archived?'Восстановить':'Архивировать',()=>event('weekly-definition',{id,title:task.title,archived:!archived}));}}
   text(p,'Неделя доступна с первого дня; ничего наверстывать не нужно.');
 }
 function roomRituals(history){const p=state();if(!p)return [];const plan=A.plan(p,date());return [...plan.morning,...plan.evening].filter(k=>k!=='journal').map(k=>({id:k,label:names[k],done:!!p.days[date()]?.rituals[k],streak:0,history:Object.fromEntries(history.map(d=>[d,d<p.startDay?null:!!p.days[d]?.rituals[k]]))}));}
 function toggleRoomRitual(id){const p=state();if(!p||!Object.hasOwn(names,id))return;return event('ritual',{key:id,done:!p.days[date()]?.rituals[id]});}
 function roomTasks(){const p=state();if(!p)return [];const d=date(),plan=A.plan(p,d),r=p.days[d],w=p.weeks[A.week(d)]||{};return [...plan.morning,...plan.evening].map(k=>({id:k,label:k==='journal'?'Дневник Спящего':names[k],done:k==='journal'?plan.journalDone:!!r?.rituals[k]})).concat(Object.entries(weekTasks).map(([id,label])=>({id,label,done:id==='workout-review'?A.weeklyCount(p,A.week(d),'home')>=(p.workoutDays??[2,5]).length:!!w[id]})),Object.entries(p.weeklyDefs||{}).filter(([,t])=>!t.archived).map(([id,t])=>({id,label:t.title,done:!!w[id]})));}
 function roomSavings(){const p=state();if(!p)return [];const f=finance();return ['Копилка · '+f.balance.toLocaleString('ru-RU')+' ₽'+(f.goal?' / '+f.goal.toLocaleString('ru-RU')+' ₽':'')];}
 function roomValue(metric,d){const p=state(),r=p?.days[d];if(!p||d<p.startDay)return null;if(metric==='activity')return r?.steps??null;if(metric==='habits')return r?100*Object.values(r.rituals).filter(Boolean).length/6:null;if(metric==='aspects')return Object.values(p.seals).filter(x=>x===d).length||null;if(metric==='tasks'){if(!r&&!p.journalDays?.[d])return null;const n=6+1;return 100*(Object.values(r?.rituals||{}).filter(Boolean).length+(p.journalDays?.[d]?1:0))/n;}return null;}
 function weightRecords(prof){return Object.entries(PlanSync._docs()).filter(([k,v])=>k.startsWith('weights/')&&v.d&&Number.isFinite(v.d.kg)&&v.d.kg>0&&typeof v.d.date==='string'&&v.d.date>=prof.startDay&&v.d.date<=date()).map(([path,v])=>({...v.d,path})).sort((a,b)=>a.date.localeCompare(b.date)||(a.ts||0)-(b.ts||0));}
 function weightData(prof){return Object.fromEntries(weightRecords(prof).map(w=>[w.date,w.kg]));}
 function personalProgress(prof){const rs=weightRecords(prof);return VkachAwakeningProgress.project(compact&&prof.startWeight==null&&rs.length?{...prof,startWeight:rs[0].kg}:prof,date(),rs,{food:records('food-meals').filter(x=>!x.deleted).map(x=>x.date),completeFood:records('food-days').filter(x=>x.complete).map(x=>x.date)});}
 const kg=x=>Number(x).toLocaleString('ru-RU',{maximumFractionDigits:1})+' кг';
 const signed=x=>(x>0?'+':x<0?'−':'')+kg(Math.abs(x));
 function metric(host,label,value,note){const n=make('div',null,host);n.className='na-self-metric';make('span',label,n);make('strong',value,n);if(note)make('small',note,n);}
 function progressSummary(p,prof){const v=personalProgress(prof),card=make('section',null,p);card.className='na-self-card';const top=make('div',null,card);top.className='na-self-top';title(top,'Мой реальный прогресс');button(top,'Подробнее',()=>tab('progress'));const metrics=make('div',null,card);metrics.className='na-self-metrics';metric(metrics,'Последний вес',v.weight.current===null?'Нет замера':kg(v.weight.current),v.weight.day||'Запись по желанию');metric(metrics,'Дни развития',String(v.week.active),'За последние 7 дней');if(v.weight.current!==null&&v.weight.start!==null)text(card,'От старта: '+signed(v.weight.change)+(v.weight.mean!==null?' · среднее: '+kg(v.weight.mean):''));}
 function drawWeightChart(parent,weight,range=90){
   const current=VkachAwakeningProgress.dayNumber(date()),points=weight.points.filter(x=>range===0||current-VkachAwakeningProgress.dayNumber(x.day)<range);
   if(!points.length){text(parent,'Нет измерений за этот период.');return;}
   const cv=make('canvas',null,parent);cv.className='na-weight-chart';cv.width=640;cv.height=235;cv.setAttribute('role','img');cv.setAttribute('aria-label','График измерений и среднего за 7 дней; значения доступны в истории ниже');
   const ctx=cv.getContext('2d'),left=64,right=620,top=20,bottom=193;
   const values=points.flatMap(x=>[x.kg,x.mean]),min=Math.min(...values),max=Math.max(...values),pad=Math.max(0.5,(max-min)*.12),lo=min-pad,hi=max+pad;
   const first=VkachAwakeningProgress.dayNumber(points[0].day),last=VkachAwakeningProgress.dayNumber(points.at(-1).day);
   const x=d=>first===last?(left+right)/2:left+(VkachAwakeningProgress.dayNumber(d)-first)/(last-first)*(right-left),y=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
   ctx.font='18px system-ui';ctx.fillStyle='#c9b9d4';ctx.strokeStyle='#4b3b58';ctx.lineWidth=1;
   for(let i=0;i<4;i++){const value=lo+(hi-lo)*i/3,yy=y(value);ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(right,yy);ctx.stroke();ctx.fillText(value.toFixed(1),5,yy+6);}
   ctx.textAlign='left';ctx.fillText(points[0].day.slice(5).split('-').reverse().join('.'),left,220);if(first!==last){ctx.textAlign='right';ctx.fillText(points.at(-1).day.slice(5).split('-').reverse().join('.'),right,220);}
   for(const [key,color,width] of [['kg','#bd9add',2],['mean','#e2c29b',3]]){ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=width;ctx.beginPath();points.forEach((v,i)=>{if(i===0)ctx.moveTo(x(v.day),y(v[key]));else ctx.lineTo(x(v.day),y(v[key]));});ctx.stroke();for(const v of points){ctx.beginPath();ctx.arc(x(v.day),y(v[key]),key==='kg'?3:2,0,Math.PI*2);ctx.fill();}}
   const legend=make('div',null,parent);legend.className='na-weight-legend';make('span','Измерения',legend);make('span','Среднее за 7 дней',legend);
 }
 function weightOverview(host,w){const metrics=make('div',null,host);metrics.className='na-self-metrics';metric(metrics,'Последнее измерение',w.current===null?'Нет записи':kg(w.current),w.day||'');metric(metrics,'Среднее на дату замера',w.mean===null?'—':kg(w.mean),w.samples?w.samples+' измер. за 7 дней':'');metric(metrics,'От стартового веса',w.change===null?'—':signed(w.change),w.start!==null?'Старт: '+kg(w.start):'Старт не задан');metric(metrics,'За последние 30 дней',w.month===null?'—':signed(w.month),'По фактическим замерам');if(w.target!==null){text(host,'Личная цель: '+kg(w.target));if(w.progress!==null){const bar=make('progress',null,host);bar.max=1;bar.value=w.progress;bar.setAttribute('aria-label','Текущая динамика к личной цели');text(host,Math.round(w.progress*100)+'% к выбранной цели (по последнему замеру)');}}if(w.stale)text(host,'Последняя запись была более недели назад. Можно внести новую, когда удобно.');}
 function progressPanel(p,prof){const v=personalProgress(prof);title(p,'Реальное развитие');const weight=group(p,'progress-weight','Вес и долгосрочная динамика');weightOverview(weight,v.weight);drawWeightChart(weight,v.weight,90);button(weight,'Записать или исправить измерение',()=>window.__citadelShell.openSystem('diet','Динамика тела'));
   const h=group(p,'progress-habits','Последние 7 дней');const metrics=make('div',null,h);metrics.className='na-self-metrics';const w=v.week;
   metric(metrics,'Дни заботы',String(w.care),'Отмеченные ритуалы');metric(metrics,'Ходьба',w.stepMean===null?'—':w.stepMean.toLocaleString('ru-RU'),'Среднее по '+w.steps+' дням с записью');metric(metrics,'Тренировки',String(w.sessions),w.trainingDays+' дней');metric(metrics,'Дневник питания',String(w.food),'Дней с записями');metric(metrics,'Медитация',Math.floor(w.meditation/60)+' мин','Фактическое время');metric(metrics,'Дневник',String(w.journal),'Дней с записью');if(prof.phases.reading)metric(metrics,'Чтение',String(w.pages),'Страниц');text(h,'Это наблюдения, а не процент успешности. Не нужно наверстывать пропущенные дни.');
   const routes=make('div',null,h);routes.className='na-self-route';button(routes,'Питание',()=>window.__citadelShell.openFood(false));button(routes,'Тренировки',()=>tab('workouts'));button(routes,'Равновесие',()=>tab('balance'));
   const story=group(p,'progress-story','История Спящего');for(const c of v.story.filter(c=>c.day)){const n=make('div',null,story);n.className='na-chapter';make('strong',c.title+' · '+c.day,n);text(n,c.line);button(n,'Пересмотреть',()=>VkachAwakeningMomentsLab.replay('chapter:'+c.id));}const next=v.story.find(c=>!c.day);if(next)text(story,next.hint);text(story,'Главы отражают реальные устойчивые привычки. Вес, штрафы и идеальные серии не открывают сюжет.');
   const castle=group(p,'progress-citadel','Отражение пути · Цитадель'),build=A.construction(prof,purchases());
   text(castle,'Ранг '+build.wallet.L+' · '+build.built+' из '+build.total+' улучшений · '+build.wallet.avail+' осколков');
   const possible=build.offers.filter(o=>o.status==='available');if(possible.length){for(const offer of possible.slice(0,3))text(castle,window.CitadelWorld.names[offer.room]+' · '+(offer.level-1)+'-е улучшение · '+offer.cost+' осколков');if(possible.length>3)text(castle,'И другие доступные улучшения в Цитадели.');}else if(build.offers.length){const next=build.offers[0];text(castle,'Ближайшее улучшение: '+window.CitadelWorld.names[next.room]+' · ранг '+next.rank+' · '+next.cost+' осколков.');}else text(castle,'Все комнаты восстановлены. Твой личный путь продолжается.');
   text(castle,'Украшения и ранг отражают твои действия, но не определяют ценность твоего дня.');
 }
 async function saveWeight(prof,d,value,existing){
   if(!Number.isFinite(VkachAwakeningProgress.dayNumber(d))||d<prof.startDay||d>date()||!Number.isFinite(value)||value<=30||value>=400)throw Error('Проверь дату и значение измерения');
   const path=existing?.path||'weights/aw-'+crypto.randomUUID();
   await PlanDB.runTransaction(tx=>{if(tx.get(PATH)?.epoch!==prof.epoch)throw Error('История изменилась');const old=tx.get(path);if(existing&&(!old||old.ts!==existing.ts||old.kg!==existing.kg||old.date!==existing.date))throw Error('Запись уже изменилась');tx.set(path,{date:d,kg:Math.round(value*10)/10,ts:Math.max(Date.now(),(old?.ts||0)+1)});});
   weightEdit=null;renderBody(bodyFoodSummary,true);
 }
 async function deleteWeight(prof,entry){if(!window.confirm('Удалить выбранное измерение из истории?'))return;await PlanDB.runTransaction(tx=>{if(tx.get(PATH)?.epoch!==prof.epoch)throw Error('История изменилась');const old=tx.get(entry.path);if(!old||old.ts!==entry.ts||old.kg!==entry.kg||old.date!==entry.date)throw Error('Запись уже изменилась');tx.delete(entry.path);});if(weightEdit?.path===entry.path)weightEdit=null;renderBody(bodyFoodSummary,true);}

 function meter(p,fraction,label){if(fraction==null)return;const m=make('progress',null,p);m.max=1;m.value=fraction;m.setAttribute('aria-label',label);text(p,Math.round(fraction*100)+'%');}
 function goalsPanel(p,prof){if(compact){compactGoals(p,prof);return;}title(p,'Долгосрочный путь');
   const weight=group(p,'goal-weight','Динамика веса'),trend=personalProgress(prof).weight;if(compact){text(weight,trend.current===null?'Нет замера':kg(trend.current));}else weightOverview(weight,trend);button(weight,'Открыть учёт тела',()=>window.__citadelShell.openSystem('diet','Динамика тела'));
   const capital=group(p,'goal-capital','Накопления'),f=finance();text(capital,'Копилка: '+f.balance.toLocaleString('ru-RU')+' ₽'+(f.goal?' · цель: '+f.goal.toLocaleString('ru-RU')+' ₽':''));meter(capital,f.progress,'Прогресс накоплений');button(capital,'Открыть финансы',()=>window.__citadelShell.openSystem('money','Финансы'));
   const activity=group(p,'goal-activity','Посильная активность');text(activity,'Текущий ориентир: '+prof.stepGoal+' шагов. Дни с отметками активности: '+A.growth(prof,date()).body.days);button(activity,'Хранитель Равновесия',()=>{window.__citadelShell.openSystem('today','Сегодня');tab('balance');});
   const input=field(p,'Название цели'),description=field(p,'Описание цели');button(p,'Добавить цель',()=>event('goal',{id:crypto.randomUUID(),title:input.value,description:description.value}));
   for(const [status,label] of [['active','Текущие'],['done','Завершённые'],['archived','Архив']]){title(p,label);for(const [key,g] of Object.entries(prof.goals).filter(([,g])=>g.status===status)){const card=group(p,'goal-'+key,g.title);const name=field(card,'Название',g.title),desc=field(card,'Описание',g.description);button(card,'Сохранить изменения',()=>event('goal',{id:key,title:name.value,description:desc.value,status}));for(const [next,label] of [['active','Возобновить'],['done','Завершить'],['archived','Архивировать']])if(status!==next)button(card,label,()=>event('goal',{id:key,...g,status:next}));}}
 }
 function render(id,force=false){ensure();const prof=state(),p=host(id);if(!p||!prof)return;let data;if(id==='today'&&activeTab==='today')data=[A.plan(prof,date()),prof.days[date()],prof.mode,prof.stepGoal,prof.phases,prof.reminders,prof.adaptive,todayFood,...(compact?[]:[personalProgress(prof)])];else if(id==='today'&&['progress','chronicle'].includes(activeTab))data=[personalProgress(prof),A.construction(prof,purchases()),...(activeTab==='chronicle'?[chronicle(),visualLedger(),clothingLedger()]:[])];else if(id==='week')data=[prof.weeks,prof.weeklyDefs,prof.workoutDays,A.weeklyCount(prof,A.week(date()),'home')];else if(id==='goals')data=[prof.goals,prof.startWeight,prof.targetWeight,weightData(prof),finance(),prof.stepGoal,A.growth(prof,date()).body];else if(id==='shop')data=economy();else data=prof;
   const sig=JSON.stringify([id,data,activeTab,editId,search,month,selectedDay,date(),new Date().getHours()]);if(!force&&(p.contains(document.activeElement)&&document.activeElement.matches('input,textarea,select')||renderSignatures.get(id)===sig))return;renderSignatures.set(id,sig);if(id==='today'){renderKey=sig;clearInterval(timerTick);}p.replaceChildren();if(id==='today')todayPanel(p,prof);else if(id==='week')weekPanel(p,prof);else if(id==='goals')goalsPanel(p,prof);else if(id==='shop'){title(p,'Осколки судьбы');const e=economy();text(p,'Доступно: '+e.avail+' · Всего заработано: '+e.earned+' · Потрачено: '+e.spent);if(!compact)text(p,'Расходуются только на игровые улучшения. Отдых и удовольствия не требуют разрешения.');}end(p);
 }
 function updateFood(summary){todayFood={items:summary?.items?.length??0,complete:!!summary?.complete};}
 function compactBody(node,p,rs,w){
   node.dataset.bodyPage=bodyView;
   const go=(view)=>{bodyView=view;weightEdit=null;renderBody(bodyFoodSummary,true);topOfPanel(node);compactTitle(view==='history'?'История веса':view==='settings'?'Настройки веса':'Вес');};
   if(bodyView!=='main')compactBack(node,()=>go('main'),'Вес');
   if(bodyView==='main'){
     const hero=make('section',null,node);hero.className='na-mass-summary';
     make('span','Последний замер',hero);make('strong',w.current===null?'Нет замера':kg(w.current),hero);if(w.day)make('small',w.day.split('-').reverse().join('.'),hero);
     if(w.change!==null)make('span','От старта: '+signed(w.change),hero);if(w.samples>=2)make('small','Среднее за 7 дней: '+kg(w.mean)+' · '+w.samples+' зам.',hero);
     if(w.target!==null)make('span','Цель: '+kg(w.target),hero);
     const edit=compactSection(node,weightEdit?'Исправить измерение':'Новый замер');
     const value=field(edit,'Вес, кг',weightEdit?.kg??'','number');value.step='0.1';value.inputMode='decimal';value.placeholder='кг';
     const time=make('details',null,edit);time.className='na-nav-more';time.open=!!weightEdit;make('summary',weightEdit?'Дата измерения':'Дата: сегодня',time);
     const d=field(time,'Дата измерения',weightEdit?.date||date(),'date');d.min=p.startDay;d.max=date();
     d.onchange=()=>{time.querySelector('summary').textContent='Дата: '+d.value.split('-').reverse().join('.');};
     button(edit,weightEdit?'Сохранить исправление':'Сохранить измерение',async()=>{if(!value.value)throw Error('Введите вес');await saveWeight(p,d.value,Number(value.value),weightEdit);}).classList.add('na-primary-action');
     if(weightEdit)button(edit,'Отмена',()=>go('history'));
     const links=make('div',null,node);links.className='na-compact-links na-body-links';
     button(links,'История и график',()=>go('history'));button(links,'Настройки',()=>go('settings'));
   }else if(bodyView==='history'){
     const summary=make('div',null,node);summary.className='na-weight-detail';weightOverview(summary,w);
     const ranges=row(node);ranges.classList.add('na-compact-ranges');for(const n of [30,90,0])button(ranges,n?n+' дней':'Всё',()=>{weightRange=n;renderBody(bodyFoodSummary,true);},weightRange===n);
     drawWeightChart(node,w,weightRange);
     const history=compactSection(node,'Измерения');
     if(!rs.length)text(history,'Нет записей.');
     for(const r of [...rs].reverse().slice(0,weightLimit)){
       const line=make('div',null,history);line.className='na-weight-row';make('strong',r.date.split('-').reverse().join('.')+' · '+kg(r.kg),line);
       const actions=row(line);button(actions,'Исправить',()=>{bodyView='main';weightEdit=r;renderBody(bodyFoodSummary,true);compactTitle('Вес');topOfPanel(node);});button(actions,'Удалить',()=>deleteWeight(p,r));
     }
     if(rs.length>weightLimit)button(history,'Показать ещё',()=>{weightLimit+=12;renderBody(bodyFoodSummary,true);});
   }else{
     const settings=compactSection(node,'Личная цель');const initial=field(settings,'Стартовый вес (необязательно)',p.startWeight,'number'),goal=field(settings,'Личная цель (необязательно)',p.targetWeight,'number');initial.step=goal.step='0.1';
     button(settings,'Сохранить параметры',async()=>{await event('settings',{startWeight:initial.value?Number(initial.value):null,targetWeight:goal.value?Number(goal.value):null});renderBody(bodyFoodSummary,true);});
     const food=group(node,'compact-body-food','Диапазоны питания');const low=field(food,'Первая граница',p.calorieBands?.low,'number'),high=field(food,'Вторая граница',p.calorieBands?.high,'number');
     button(food,'Сохранить диапазоны',async()=>{await event('settings',{calorieBands:low.value&&high.value?{low:Number(low.value),high:Number(high.value)}:null});renderBody(bodyFoodSummary,true);});text(food,'Информационные границы, не награды и не штрафы.');
   }
   end(node);
 }
 function enterCompactSection(id){
   if(!compact)return;
   if(id==='today'){tab('today');}
   else if(id==='diet'){bodyView='main';weightEdit=null;renderBody(bodyFoodSummary,true);compactTitle('Вес');}
 }
 function renderBody(foodSummary,force=false){if(foodSummary)bodyFoodSummary=foodSummary;updateFood(bodyFoodSummary);const p=state(),target=document.getElementById('diet');if(!p||!target)return;let node=target.querySelector('.na-body');
   if(!node){const appearance=target.querySelector('#body-goal')?.closest('details');for(const child of [...target.children]){child.classList.add('na-legacy');child.inert=true;}node=make('div',null,target);node.className='na-panel na-body';if(appearance){target.append(appearance);appearance.querySelector('summary').textContent='Внешность героя · отдельно от реального прогресса';}}
   if(!force&&node.contains(document.activeElement)&&document.activeElement.matches('input,textarea,select'))return;
   const rs=weightRecords(p),w=VkachAwakeningProgress.weights(compact&&p.startWeight==null&&rs.length?{...p,startWeight:rs[0].kg}:p,date(),rs),sig=JSON.stringify([rs,w,p.calorieBands,p.startWeight,p.targetWeight,bodyFoodSummary?.kcal,weightRange,weightLimit,weightEdit?.path,bodyView]);
   if(!force&&node.dataset.signature===sig)return;node.dataset.signature=sig;node.replaceChildren();if(compact){const appearance=target.querySelector('#body-goal')?.closest('details');if(appearance){appearance.hidden=bodyView!=='settings';if(appearance.hidden)appearance.open=false;}compactBody(node,p,rs,w);return;}title(node,'Динамика тела');weightOverview(node,w);
   const ranges=row(node);for(const n of [30,90,0])button(ranges,n?n+' дней':'Вся история',()=>{weightRange=n;renderBody(bodyFoodSummary,true);},weightRange===n);drawWeightChart(node,w,weightRange);
   const edit=group(node,'weight-edit',weightEdit?'Исправить измерение':'Записать измерение'),d=field(edit,'Дата измерения',weightEdit?.date||date(),'date');d.min=p.startDay;d.max=date();
   const value=field(edit,'Вес, кг',weightEdit?.kg??'','number');value.step='0.1';value.inputMode='decimal';button(edit,weightEdit?'Сохранить исправление':'Сохранить измерение',()=>saveWeight(p,d.value,Number(value.value),weightEdit));if(weightEdit)button(edit,'Отмена',()=>{weightEdit=null;renderBody(bodyFoodSummary,true);});
   const history=group(node,'weight-history','История измерений');if(!rs.length)text(history,'Нет записей.');for(const r of [...rs].reverse().slice(0,weightLimit)){const line=make('div',null,history);line.className='na-weight-row';make('strong',r.date+' · '+kg(r.kg),line);const controls=row(line);button(controls,'Исправить',()=>{weightEdit=r;renderBody(bodyFoodSummary,true);});button(controls,'Удалить',()=>deleteWeight(p,r));}if(rs.length>weightLimit)button(history,'Показать ещё',()=>{weightLimit+=12;renderBody(bodyFoodSummary,true);});
   const settings=group(node,'weight-settings','Личная цель');const initial=field(settings,'Стартовый вес (необязательно)',p.startWeight,'number'),goal=field(settings,'Личная цель (необязательно)',p.targetWeight,'number');initial.step=goal.step='0.1';button(settings,'Сохранить параметры',async()=>{await event('settings',{startWeight:initial.value?Number(initial.value):null,targetWeight:goal.value?Number(goal.value):null});renderBody(bodyFoodSummary,true);});text(settings,'Без обязательной даты и без игровых наград за изменение веса.');
   const food=group(node,'body-food','Информационные диапазоны');text(food,bodyFoodSummary?.kcal==null?'Питание: нет полного расчёта':'Записано: '+bodyFoodSummary.kcal+' ккал');if(p.calorieBands&&bodyFoodSummary?.kcal!=null){const band=A.calorieBand(bodyFoodSummary.kcal,p.calorieBands);text(food,({'below-first-boundary':'До первой границы','between-boundaries':'Между границами','above-second-boundary':'Выше второй границы','no-data':'Нет данных'})[band]);}const low=field(food,'Первая граница',p.calorieBands?.low,'number'),high=field(food,'Вторая граница',p.calorieBands?.high,'number');button(food,'Сохранить диапазоны',async()=>{await event('settings',{calorieBands:low.value&&high.value?{low:Number(low.value),high:Number(high.value)}:null});renderBody(bodyFoodSummary,true);});text(food,'Это наблюдения, а не оценка дня и не источник наград.');end(node);
 }
 function economy(purchases,p){return A.economy(p??state(),purchases??Object.entries(PlanSync._docs()).filter(([k,v])=>k.startsWith('buys/')&&v.d).map(([,v])=>v.d));}
 function records(collection){return Object.entries(PlanSync._docs()).filter(([k,v])=>k.startsWith(collection+'/')&&v.d).map(([,v])=>v.d);}
 function purchases(){return records('buys').map(x=>({...x,date:x.date||(x.ts?A.localDay(new Date(x.ts)):null)}));}
 function finance(today=date()){return A.financeProjection(state(),records('tx'),records('jar'),records('items'),today);}
 function renderFinance(){const p=state(),target=document.getElementById('money');if(!p||!target)return;let panel=target.querySelector('.na-finance');if(!panel){panel=make('div',null,target);panel.className='na-panel na-finance';}if(panel.contains(document.activeElement)&&document.activeElement.matches('input'))return;const f=finance(),sig=JSON.stringify(f);if(panel.dataset.signature===sig)return;panel.dataset.signature=sig;panel.replaceChildren();title(panel,'Долгосрочные накопления');const fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';text(panel,'Копилка: '+fmt(f.balance));text(panel,'Доходы с начала истории: '+fmt(f.income)+' · Расходы: '+fmt(f.expense));text(panel,'Комиссии и подписные к получению: '+fmt(f.pending));if(f.progress!==null){const meter=make('progress',null,panel);meter.max=1;meter.value=f.progress;meter.setAttribute('aria-label','Прогресс накоплений');text(panel,Math.round(f.progress*100)+'% от личной цели');}const goal=field(panel,'Цель накоплений (необязательно)',f.goal,'number');button(panel,'Сохранить цель',()=>event('savings-goal',{amount:goal.value?Number(goal.value):null}));text(panel,'Без сроков и обязательных пополнений. Переводы не считаются доходом.');end(panel);}
 function tree(today,capital){const p=state();return p?A.growth(p,today,purchases(),finance(today)):{capital};}
 let treeBusy=false;
 function treeRows(ledger,progress){const rows=VkachAscension.view(ledger,progress),hints={body:'Отмечай посильную активность в разные дни.',will:'Сохраняй ритм заботы о себе и личных записей.',mind:'Отмечай медитацию и чтение по готовности.',path:'Продвигайся по своим целям и этапам.',citadel:'Восстанавливай комнаты за Осколки судьбы.',capital:'Учитывай реальные накопления без обязательных пополнений.'};return rows.map(r=>({...r,nodes:r.nodes.map(n=>({...n,description:n.state==='open'?'Заклятие сохранило этот рубеж.':n.name==='Тайна Заклятия'||n.name==='Печать в тумане'?'Условия пока скрыты.':hints[r.id]||'Продолжай свой путь.',ready:false}))}));}
 function reconcileTree(){if(treeBusy||!state())return;const old=PlanSync._docs()[VkachAscension.path]?.d||{},next=A.treeUnlocks(state(),date(),purchases(),finance(),old);if(Object.keys(old.nodes||{}).length===Object.keys(next.nodes).length)return;treeBusy=true;PlanDB.runTransaction(tx=>{const p=tx.get(PATH),ledger=tx.get(VkachAscension.path)||{};if(!p)return;const today=date(),buys=tx.list('buys').map(x=>({...x,date:x.date||(x.ts?A.localDay(new Date(x.ts)):null)})),f=A.financeProjection(p,tx.list('tx'),tx.list('jar'),tx.list('items'),today);tx.set(VkachAscension.path,A.treeUnlocks(p,today,buys,f,ledger));}).finally(()=>{treeBusy=false;});}
 function achievementRows(){return Object.entries(state()?.seals||{}).filter(([id])=>sealInfo[id]).map(([id,d])=>{const rewards=Collection.rewards(visualLedger(),id);return {id:'awakening-'+id,kind:secretSeals.has(id)?'rare':'mark',name:sealNames[id],description:'Печати Пробуждения · '+sealInfo[id][1],direction:sealInfo[id][0],action:'Событие сохранено',date:d,points:1,cos:rewards.cosmetics[0]||'',cosmetics:rewards.cosmetics,room:rewards.decor[0]||''};});}
 function chronicleText(e){return e.kind==='chapter'?'Глава · '+e.title:e.kind==='visual'?'Пополнение коллекции · '+e.count+' предметов оформления':e.kind==='clothing'?'Преображение героя · '+Ward.tiers[e.level-1]:e.kind==='start'?'День, когда Спящий решил пробудиться':e.kind==='journal'?'Есть личная запись':e.kind==='room'?'Улучшение Цитадели · ступень '+e.level:e.kind==='goal'?'Долгосрочная цель завершена':e.kind==='phase'?({reading:'Путь Знаний',gym:'Пробуждение Силы'}[e.key]||'Новая фаза'):sealNames[e.key]||'Печать Пробуждения';}
 function chronicle(){if(!state())return [];return A.chronicle(state(),purchases()).concat(Object.entries(clothingLedger().stages).map(([level,day])=>({day,kind:'clothing',level:Number(level)}))).concat(visualChronicle()).concat(VkachAwakeningProgress.story(state(),date()).filter(c=>c.day).map(c=>({day:c.day,kind:'chapter',title:c.title}))).sort((a,b)=>b.day.localeCompare(a.day));}

 const Ward=window.VkachAwakeningWardrobe;
 function clothingLedger(){const p=state(),l=PlanSync._docs()[Ward.PATH]?.d;return Ward.validLedger(l,p)?l:Ward.blank(p?.epoch??'unstarted');}
 function clothingStage(){return clothingLedger().stage;}
 function clothingProof(read){
   const realm=read.get('cfg/realm-achievements')?.unlocked||{},tree=read.get('cfg/ascension')?.nodes||{},fate=read.get('cfg/fate')?.entries||{};
   return {rooms:new Set(read.list('buys').filter(b=>b.kind==='citadel-room'&&b.currency==='shards').map(b=>b.room)).size,capital:!!tree['capital-1'],realm,fateComplete:Object.values(fate).some(x=>Object.keys(x.pieces||{}).length===4)};
 }
 function documentReader(){return {get:k=>PlanSync._docs()[k]?.d,list:k=>records(k)};}
 let clothingBusy=false;
 function reconcileClothing(){
   const p=state();if(!p||clothingBusy)return;
   const current=PlanSync._docs()[Ward.PATH]?.d;if(current?.epoch===p.epoch&&!Ward.validLedger(current,p))return;const next=Ward.reconcile(p,date(),current,clothingProof(documentReader()));
   if(JSON.stringify(current)===JSON.stringify(next))return;
   clothingBusy=true;PlanDB.runTransaction(tx=>{const profile=tx.get(PATH);if(!profile)return;const old=tx.get(Ward.PATH),next=Ward.reconcile(profile,date(),old,clothingProof(tx));if(JSON.stringify(old)!==JSON.stringify(next))tx.set(Ward.PATH,next);}).finally(()=>{clothingBusy=false;});
 }
 function clothingItems(built,custom,shapes){
   const available=Ward.available(clothingLedger());
   return available.flatMap(m=>{const base=built.find(x=>x.id===m.id)||custom.find(x=>x.id===m.id)||m;if(!base.shape||!base.c)return [];return [{...base,...m,c:{...(shapes[base.shape]||{}),...base.c,...(m.c||{})},reward:false}];});
 }
 function clothingOutfit(saved){return Ward.resolve(clothingLedger(),saved);}
 async function equipClothing(slot,id){
   const status=document.getElementById('wardrobe-status');
   try{await PlanDB.runTransaction(tx=>{const p=tx.get(PATH),l=tx.get(Ward.PATH);if(!p||l?.epoch!==p.epoch)throw Error('Гардероб закрыт');const current=tx.get('cfg/outfit')||{};tx.set('cfg/outfit',Ward.select(l,current,slot,id));});if(status)status.textContent='Экипировка сохранена.';}catch{if(status)status.textContent='Эта вещь ещё не открыта.';}
 }
 function rarityName(r){return ({ordinary:'Обычная',uncommon:'Необычная',rare:'Редкая',epic:'Эпическая',legendary:'Легендарная',mythic:'Мифическая'})[r]||'';}
 function renderClothingGift(host){const l=clothingLedger(),arrivals=Ward.pending(l);if(!arrivals.length)return;const gift=make('div',null,host);gift.className='na-panel na-group';title(gift,'Дар Заклятия');text(gift,'На кровати лежит сложенная одежда. Заклятие заметило твой путь.');text(gift,arrivals.map(r=>Ward.byId(r.id).name).join(' · '));button(gift,'Открыть гардероб',()=>{window.__citadelShell.openSystem('wardrobe','Гардероб');document.getElementById('profile-wardrobe').open=true;});}
 function renderClothing(){
   const host=document.getElementById('profile-wardrobe'),l=clothingLedger();if(!host)return;
   let panel=host.querySelector('.na-clothing');if(!panel){panel=make('div');panel.className='na-panel na-clothing';host.querySelector('summary').after(panel);}
   const sig=JSON.stringify(l);if(panel.dataset.signature===sig)return;panel.dataset.signature=sig;panel.replaceChildren();
   title(panel,Ward.tiers[l.stage-1]);text(panel,'Ступень гардероба '+l.stage+' из 5 · Открыто вещей: '+Ward.available(l).length);
   if(l.stage===1)text(panel,'Гардероб запечатан до завершения первой адаптации. Начальная одежда останется в коллекции.');
   else text(panel,'Заработанная одежда остаётся навсегда. Открытия не требуют Осколков судьбы.');
   const arrivals=Ward.pending(l);
   if(arrivals.length){const gift=group(panel,'clothing-gift','Дар Заклятия');text(gift,'В твоих покоях ждёт новое одеяние. Заклятие заметило твой путь.');for(const r of arrivals){const m=Ward.byId(r.id);const actual=document.querySelector('[data-item="'+r.id+'"] span');text(gift,m.name||actual?.textContent||'Новая вещь · '+rarityName(m.rarity));}button(gift,'Отметить дар полученным',()=>PlanDB.runTransaction(tx=>{const old=tx.get(Ward.PATH);if(old&&old.epoch===tx.get(PATH)?.epoch)tx.set(Ward.PATH,Ward.acknowledge(old));}));}
 }
 const Collection=window.VkachAwakeningCollection;
 function visualLedger(){const p=state(),l=PlanSync._docs()[Collection.PATH]?.d;return Collection.valid(l,p)?l:Collection.blank(p?.epoch??'unstarted');}
 function visualChronicle(){const counts={};for(const d of [...Object.values(visualLedger().cosmetics),...Object.values(visualLedger().decor)])counts[d]=(counts[d]||0)+1;return Object.entries(counts).map(([day,count])=>({day,count,kind:'visual'}));}
 function visualCosmetics(){return Object.fromEntries(Object.keys(visualLedger().cosmetics).map(id=>[id,true]));}
 function visualShelter(saved){return Collection.shelter(visualLedger(),saved);}
 let collectionBusy=false;
 async function reconcileCollections(){
   const p=state();if(!p||collectionBusy)return;
   const read=documentReader(),old=read.get(Collection.PATH);if(old?.epoch===p.epoch&&!Collection.valid(old,p))return;
   const fresh=Collection.reconcile(p,date(),old,clothingProof(read)),saved=read.get(VkachShelter.path),shelter=Collection.shelter(fresh,saved);
   if(JSON.stringify(old)===JSON.stringify(fresh)&&JSON.stringify(saved)===JSON.stringify(shelter))return;
   collectionBusy=true;
   try{await PlanDB.runTransaction(tx=>{const profile=tx.get(PATH);if(!profile)return;const old=tx.get(Collection.PATH),fresh=Collection.reconcile(profile,date(),old,clothingProof(tx)),saved=tx.get(VkachShelter.path),shelter=Collection.shelter(fresh,saved);
     if(JSON.stringify(old)!==JSON.stringify(fresh))tx.set(Collection.PATH,fresh);
     if(JSON.stringify(saved)!==JSON.stringify(shelter))tx.set(VkachShelter.path,shelter);
   });}catch{}finally{collectionBusy=false;}
 }
 async function equipVisual(category,id){
   try{await PlanDB.runTransaction(tx=>{const p=tx.get(PATH),l=tx.get(Collection.PATH);if(!Collection.valid(l,p))throw Error('Коллекция закрыта');tx.set('cfg/look',Collection.choose(l,tx.get('cfg/look'),category,id));});return true;}catch{return false;}
 }
 function collectionCategory(category){return Collection.ids('cosmetics').some(id=>Collection.category(id)===category);}
 function renderVisualProgress(){
   const host=document.getElementById('looklist');if(!host)return;let panel=document.getElementById('na-visual-progress');
   if(!panel){panel=make('p');panel.id='na-visual-progress';panel.className='na-muted';host.before(panel);}
   const l=visualLedger();panel.textContent='Оформлений получено: '+Object.keys(l.cosmetics).length+' · Предметов Убежища: '+Object.keys(l.decor).length+'. Новые вещи открываются за разные рубежи пути, а не за идеальные серии.';
 }
 const Atmosphere=window.VkachAwakeningAtmosphere;
 function ambientState(){return Atmosphere.project(state(),date(),clothingLedger(),purchases());}
 function ambientRoom(room,level){return Atmosphere.room(ambientState(),room,level);}
 function ambientResident(person,mode){return Atmosphere.resident(ambientState(),person,mode);}
 function ambientRoute(key){
   const routes={throne:['goals','Путь'],observatory:['today','Тишина разума','meditation'],rest:['today','Дневник Спящего','journal'],study:['today','Сегодня','today'],archive:['today','Путь Знаний','books'],forge:['today','Тренировки','workouts'],gatehouse:['today','Хранитель Равновесия','balance'],refectory:['food','Трапезная'],cloister:['today','Тишина разума','meditation'],vault:['shop','Казна'],guardian:['today','Хранитель Равновесия','balance'],archivist:state()?.phases.reading?['today','Путь Знаний','books']:['today','Дневник Спящего','journal'],smith:['wardrobe','Гардероб'],treasurer:['shop','Казна']};
   const [tab,label,section]=routes[key]||routes.study;return {tab,label,section};
 }
 function openAmbientRoute(key){const route=ambientRoute(key);if(route.tab==='food')window.__citadelShell.openFood(false);else{window.__citadelShell.openSystem(route.tab,route.label);if(route.section)tab(route.section);}}
 function renderAtmosphere(selected,rank){
   const view=ambientState(),root=document.documentElement;
   root.dataset.awakeningWorld=String(view.stage);root.dataset.awakeningRhythm=view.mode;root.dataset.awakeningPhase=view.phase;
   const update=(scene,room,level,open)=>{if(!scene)return;if(!open){delete scene.dataset.awakeningLight;scene.style.removeProperty('--aw-light-power');scene.style.removeProperty('--aw-light-color');return;}const light=Atmosphere.light(view,room,level);scene.dataset.awakeningLight=String(view.stage);scene.style.setProperty('--aw-light-power',String(light.power));scene.style.setProperty('--aw-light-color',light.color);};
   for(const scene of document.querySelectorAll('[data-croom]'))update(scene,scene.dataset.croom,Number(scene.dataset.roomLevel)||1,scene.dataset.revealed==='true');
   const stage=document.getElementById('citadel-interior-stage');if(stage)update(stage,stage.dataset.room,Number(stage.dataset.level)||1,window.CitadelWorld.available(stage.dataset.room,rank));
   const skyHost=document.querySelector('.citadel-sky');if(skyHost){let glow=skyHost.querySelector('.awakening-sky-glow');if(!glow){glow=make('span',null,skyHost);glow.className='awakening-sky-glow';glow.setAttribute('aria-hidden','true');}const light=Atmosphere.light(view,'throne',1);glow.style.setProperty('--aw-sky-power',String(light.skyPower));glow.style.setProperty('--aw-sky-color',light.sky);}
   const summary=document.getElementById('citadel-summary');if(summary)summary.textContent='РАНГ '+rank+' · '+Atmosphere.label(view.stage);
   const skyline=document.querySelector('.citadel-skyline');if(skyline&&skyline.firstChild?.nodeType===Node.TEXT_NODE)skyline.firstChild.nodeValue=Atmosphere.label(view.stage).toLocaleUpperCase('ru');
   if(window.CitadelWorld.available(selected,rank)){const caption=document.getElementById('citadel-interior-caption');if(caption)caption.textContent=Atmosphere.room(view,selected,view.levels[selected]);}
 }
 function ambientHistoryActivity(day){const p=state(),r=p?.days[day];if(!r)return {steps:0,sets:0,reps:0,tasks:0};let sets=0,reps=0;for(const w of Object.values(r.workouts||{}))for(const e of w.exercises||[]){sets+=e.sets||0;reps+=(e.sets||0)*(e.reps||0);}return {steps:r.steps||0,sets,reps,tasks:Object.values(r.rituals||{}).filter(Boolean).length+Number(!!p.journalDays?.[day])};}
 function worldFacts(){return VkachAwakeningWorld.facts(state(),date());}
 function fateEvidence(){return VkachAwakeningWorld.fateEvidence(state(),date(),purchases());}
 function openForge(){window.__citadelShell.openSystem('week','Кузница · план недели');}
 function searchRows(){const p=state();if(!p)return [];const plan=A.plan(p,date());return [...plan.morning,...plan.evening,...plan.day,...plan.optional.filter(k=>k==='workout'),...plan.scheduled.filter(k=>!k.endsWith('-workout'))].map(k=>({tab:'today',label:names[k]||({journal:'Дневник Спящего',meditation:'Тишина разума',steps:'Ходьба',workout:'Упражнения',reading:'Путь Знаний','home-workout':'Домашняя тренировка','gym-workout':'Тренировка в зале','food-log':'Дневник питания'})[k]||k})).concat(Object.values(weekTasks).map(label=>({tab:'week',label})),Object.values(p.weeklyDefs||{}).filter(x=>!x.archived).map(x=>({tab:'week',label:x.title})),Object.values(p.goals||{}).filter(x=>x.status!=='archived').map(x=>({tab:'goals',label:x.title})),[{tab:'goals',label:'Динамика веса'},{tab:'goals',label:'Накопления'},{tab:'goals',label:'Посильная активность'}]);}
 function momentSnapshot(){
   const p=state();if(!p)return null;
   const today=date(),docs=PlanSync._docs(),atDay=ts=>Number.isFinite(ts)&&ts>0?A.localDay(new Date(ts)):null;
   const label=id=>window.__awakeningMomentLabel?.(id)||'';
   const sealRewards=Object.fromEntries(Object.keys(p.seals||{}).map(id=>{const r=Collection.rewards(visualLedger(),id);return [id,['+1 осколок судьбы',...r.cosmetics.map(label).filter(Boolean).map(n=>'Оформление «'+n+'»'),...r.decor.map(label).filter(Boolean).map(n=>'Предмет «'+n+'»')]];}));
   const realm=window.VkachRealm?.owned(docs['cfg/realm-achievements']?.d).map(x=>({id:x.id,title:x.name,day:atDay(x.at),rewards:[...(x.title?['Титул «'+x.title+'»']:[]),...(x.cos||[]).map(label).filter(Boolean).map(n=>'Оформление «'+n+'»'),...(x.clothes&&label(x.clothes)?['Одежда «'+label(x.clothes)+'»']:[])]}))||[];
   const legends=window.VkachLegends?.earned(docs['cfg/legends']?.d).map(x=>({id:x.id,title:x.name,day:atDay(x.at),room:x.room,rewards:['Образ «'+x.name+'»']}))||[];
   const fate=(window.VkachFate?.discovered(docs['cfg/fate']?.d)||[]).flatMap(x=>x.revealed.map(n=>({id:x.id+'-'+n,title:x.complete&&n===3?x.name:'Осколок тайны',room:x.complete?x.room:'rest',rewards:['Фрагмент '+(n+1)+' из 4'],day:atDay(docs['cfg/fate']?.d?.entries?.[x.id]?.pieces?.[n]?.at)})));
   const tree=Object.fromEntries(Object.entries(docs[VkachAscension.path]?.d?.nodes||{}).map(([k,ts])=>[k,atDay(ts)]));
   const ward=clothingLedger(),collection=visualLedger(),labels=Object.fromEntries([...Object.keys(ward.items),...Object.keys(collection.cosmetics),...Object.keys(collection.decor)].map(id=>[id,window.__awakeningMomentLabel?.(id)||'']));
   return {p,today,rank:economy().L,world:window.CitadelWorld,buys:purchases(),ward,collection,tree,realm,legends,fate,labels,sealRewards,logs:{food:records('food-meals').filter(x=>!x.deleted).map(x=>x.date),weight:records('weights').map(x=>x.date),finance:records('tx').filter(x=>x.counted===true).map(x=>x.date)}};
 }
 window.VkachAwakeningMomentsLab?.start(momentSnapshot,e=>window.__awakeningMomentSprite?.(e));
 window.VkachAwakeningLab=Object.freeze({enterCompactSection,openPrologue,ambientState,ambientRoom,ambientResident,ambientRoute,openAmbientRoute,renderAtmosphere,ambientHistoryActivity,visualLedger,visualCosmetics,visualShelter,reconcileCollections,equipVisual,collectionCategory,renderVisualProgress,clothingLedger,clothingStage,clothingItems,clothingOutfit,equipClothing,reconcileClothing,renderClothing,renderClothingGift,rarityName,worldFacts,fateEvidence,openForge,searchRows,PATH,ensure,state,event,render,renderBody,updateFood,economy,tree,renderFinance,chronicle,chronicleText,achievementRows,treeRows,reconcileTree,roomRituals,toggleRoomRitual,roomTasks,roomSavings,roomValue,resetRehearsal});
})();
