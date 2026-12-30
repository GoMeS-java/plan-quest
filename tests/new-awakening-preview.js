/* Explicit localhost-only synthetic preview in the existing Android test shell.
 * Never included in the production build. Uses the test PlanDB transaction API. */
(function(){
  'use strict';
  if(!['localhost','127.0.0.1'].includes(location.hostname)||window.PLAN_CONFIG?.testMode!==true||PLAN_CONFIG.cloudEnabled!==false||PLAN_CONFIG.clientId)throw Error('preview is test-only');
  const A=window.VkachNewAwakening, path='new-awakening-test/profile';
  const day=()=>A.localDay();
  let p=null, timer=null, session=null, tab='today', selected=null, unsubscribe=null;
  const root=document.createElement('dialog');root.id='new-awakening-preview';root.setAttribute('aria-label','Новое Пробуждение — тест');
  const style=document.createElement('style');style.textContent=`#new-awakening-preview{color:#e8dbed;background:#17121f;border:1px solid #735b89;border-radius:14px;width:min(92vw,480px);max-height:86dvh;overflow:auto;padding:16px;box-sizing:border-box;font:15px system-ui}#new-awakening-preview::backdrop{background:#07050bd9}#new-awakening-preview h2{color:#efd9b5;font-family:Georgia,serif;font-size:23px;margin:6px 0 12px}#new-awakening-preview h3{margin:14px 0 6px;color:#cdb4e6}#new-awakening-preview button,#new-awakening-preview input,#new-awakening-preview textarea{font:inherit;color:inherit;background:#21182c;border:1px solid #604b74;border-radius:8px;padding:8px;box-sizing:border-box}#new-awakening-preview button{min-height:40px}#new-awakening-preview input,#new-awakening-preview textarea{width:100%;margin:5px 0}#new-awakening-preview textarea{min-height:150px;resize:vertical}#new-awakening-preview .na-row{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}#new-awakening-preview .na-ritual{display:block;width:100%;text-align:left;margin:4px 0}#new-awakening-preview .na-ritual[aria-pressed=true]{border-color:#7b9f82;color:#c0e0bd}#new-awakening-preview small{color:#b4a1bf}#new-awakening-preview .na-time{font-size:38px;text-align:center;padding:22px;border:1px solid #674b83;background:radial-gradient(ellipse,#3b2952,#17121f 70%);border-radius:16px;font-variant-numeric:tabular-nums}#new-awakening-preview .na-status{color:#eacfb0;min-height:20px}#new-awakening-preview .na-entry{display:block;width:100%;text-align:left;margin:5px 0}`;document.head.append(style);document.body.append(root);
  function el(tag,text,parent=root){const n=document.createElement(tag);if(text!=null)n.textContent=text;parent.append(n);return n;}
  function btn(label,fn,parent=root){const b=el('button',label,parent);b.type='button';b.onclick=async()=>{try{await fn();}catch(e){const status=root.querySelector('.na-status');if(status)status.textContent='Не сохранено: '+e.message;}};return b;}
  function val(label,value,parent=root,tag='input'){const l=el('label',label,parent),n=el(tag,null,l);n.value=value||'';return n;}
  function row(){const r=el('div');r.className='na-row';return r;}
  function send(type,extra={}){return PlanDB.runTransaction(tx=>{const cur=tx.get(path);if(!cur)throw Error('no test profile');const next=A.apply(cur,{epoch:cur.epoch,day:day(),type,...extra});tx.set(path,next);return next;}).then(v=>{p=v;});}
  const names={'teeth-am':'Почистить зубы','wash':'Умыться','skin-am':'Уход за кожей','teeth-pm':'Почистить зубы','skin-pm':'Вечерний уход','shower':'Душ'};
  function display(){
    root.replaceChildren();const top=row();btn('← В Цитадель',()=>root.close(),top);el('small','Синтетический тест · без облака',top);el('h2','Новое Пробуждение');
    const nav=row();for(const [key,label] of [['today','Сегодня'],['journal','Дневник'],['meditation','Тишина'],['balance','Равновесие']])btn(label,()=>{tab=key;selected=null;display();},nav);
    if(!p){el('p','Создаётся отдельный тестовый профиль…');return;}
    if(tab==='today'){
      el('small','Первое дыхание · '+day());const plan=A.plan(p,day()),r=p.days[day()]||{rituals:{}};
      for(const [key,label] of [['morning','Утро'],['evening','Вечер']]){el('h3',label);for(const id of plan[key]){const b=btn(names[id],async()=>{await send('ritual',{key:id,done:!r.rituals[id]});display();});b.className='na-ritual';b.setAttribute('aria-pressed',String(!!r.rituals[id]));}}
      el('h3','День');const steps=val('Фактические шаги',r.steps??'');steps.type='number';steps.min='0';btn('Сохранить шаги',async()=>{if(steps.value==='')throw Error('введите факт');await send('steps',{amount:Number(steps.value)});display();});
      el('small','Сделанное сохраняется. Пропуски не отнимают прогресс.');
    }else if(tab==='journal'){
      el('h3','Дневник Спящего');const j=selected?p.journal[selected]:null;const title=val('Заголовок',j?.title??p.draft?.title),body=val('Запись',j?.body??p.draft?.body,root,'textarea');
      let queue=Promise.resolve();function draft(){if(!selected){const v={title:title.value,body:body.value};queue=queue.catch(()=>{}).then(()=>send('journal-draft',v));queue.catch(()=>{root.querySelector('.na-status').textContent='Черновик не сохранён';});}}
      title.oninput=draft;body.oninput=draft;
      btn('Сохранить запись',async()=>{await queue;const at=new Date().toISOString();if(j)await send('journal-edit',{id:j.id,title:title.value,body:body.value,expected:j.updatedAt,at});else await send('journal-create',{id:crypto.randomUUID(),title:title.value,body:body.value,at});selected=null;display();});
      if(j){btn('Удалить запись',async()=>{await send('journal-delete',{id:j.id,expected:j.updatedAt,at:new Date().toISOString()});selected=null;display();});}
      el('h3','Записи');for(const j of A.journalList(p)){const b=btn((j.title||'Без заголовка')+' · '+j.created.localDay+' '+j.created.localTime,()=>{selected=j.id;display();});b.className='na-entry';}
      for(const j of A.journalList(p,{deleted:true}))btn('Восстановить: '+(j.title||'Без заголовка'),async()=>{await send('journal-restore',{id:j.id,expected:j.updatedAt,at:new Date().toISOString()});display();});
    }else if(tab==='meditation'){
      el('h3','Тишина Разума');el('p','Пять минут — ориентир. Можно закончить раньше.');const t=el('div','00:00');t.className='na-time';
      const controls=row();btn('Старт',()=>{if(!timer||timer.status==='finished'){timer=A.timer(null,'start',Date.now());session=crypto.randomUUID();}},controls);btn('Пауза',()=>{timer=A.timer(timer,'pause',Date.now());},controls);btn('Продолжить',()=>{timer=A.timer(timer,'resume',Date.now());},controls);btn('Завершить',async()=>{if(!timer||!session)return;timer=A.timer(timer,'finish',Date.now());const seconds=A.elapsed(timer,Date.now());if(seconds>0)await send('meditation',{id:session,seconds});display();},controls);
      el('small','Сегодня записано: '+(p.days[day()]?.meditationSeconds??0)+' сек.');
    }else{
      el('h3','Хранитель Равновесия');el('p','Как тебе текущий ритм?');const r=row();for(const [value,label] of [['easy','Легко'],['normal','Нормально'],['hard','Тяжело']])btn(label,async()=>{await send('check',{value});display();},r);
      el('h3','Режим дня');const m=row();for(const [value,label] of [['normal','Обычный'],['light','Лёгкий'],['recovery','Восстановление'],['return','Возвращение']]){const b=btn(label,async()=>{await send('mode',{value});display();},m);b.setAttribute('aria-pressed',String(p.mode===value));}
      for(const [kind,label] of [['reading','Путь Знаний'],['gym','Пробуждение Силы']]){el('h3',label);if(p.phases[kind])el('small','Открыто добровольно');else if(A.eligible(p,kind,day()))btn('Начать',async()=>{await send('activate',{kind,confirmed:true});display();});else el('small','Не требуется сейчас');}
    }
    el('div',null).className='na-status';
  }
  setInterval(()=>{const t=root.querySelector('.na-time');if(t){const sec=timer?A.elapsed(timer,Date.now()):0;t.textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');}},250);
  function open(){root.showModal();display();}
  const button=el('button','Новое Пробуждение · тест',document.querySelector('.citadel-today-panel')||document.body);button.id='new-awakening-open';button.onclick=open;
  PlanDB.runTransaction(tx=>{if(!tx.get(path)){const start=day();tx.set(path,A.profile({epoch:'synthetic-preview',startDay:start,gymEarliest:'2099-01-01',stepGoal:1000,stepCeiling:7000}));}return tx.get(path);}).then(v=>{p=v;if(root.open)display();});
})();
