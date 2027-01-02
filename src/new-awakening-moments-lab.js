/* Playback controller for localhost lab only. UI metadata is local, never part of PlanDB or cloud snapshots. */
(function(root){
 'use strict';
 const cfg=root.PLAN_CONFIG;
 if(!cfg?.awakeningLab||!cfg.testMode||cfg.cloudEnabled!==false||cfg.clientId||!['localhost','127.0.0.1'].includes(location.hostname))return;
 const M=root.VkachAwakeningMoments,KEY='plan.awakening-lab.moments.v1',PREF='plan.awakening-lab.moments-mode.v1';
 let read=null,sprite=null,queue=[],epoch=null,observing=false,dirty=false,scheduled=0,pumpTimer=0,micro=null,microTimer=0;
 const modes=['all','major','off'];
 function load(){try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch{return null;}}
 function mode(){try{const m=localStorage.getItem(PREF);return modes.includes(m)?m:'all';}catch{return 'off';}}
 function setMode(m){if(!modes.includes(m))return false;try{localStorage.setItem(PREF,m);}catch{return false;}if(m==='off')skipQueue();else if(m==='major'){queue=queue.filter(e=>e.kind!=='micro');clearMicro();}return true;}
 function clearMicro(){clearTimeout(microTimer);if(micro){micro.remove();micro=null;}}
 function skipQueue(){queue=[];clearMicro();clearTimeout(pumpTimer);pumpTimer=0;}
 function node(tag,parent,label,cls){const n=document.createElement(tag);if(label)n.textContent=label;if(cls)n.className=cls;parent.append(n);return n;}
 function showMicro(e){
  const px=sprite?.(e);if(!px)return false;clearMicro();
  const panel=document.createElement('div');panel.className='ap-micro';panel.setAttribute('role','status');panel.dataset.moment=e.id;panel.dataset.pose=e.pose;
  const canvas=node('canvas',panel);canvas.width=px.width;canvas.height=px.height;canvas.setAttribute('aria-hidden','true');const ctx=canvas.getContext('2d');px.pixels.forEach((v,i)=>{if(v){ctx.fillStyle=v;ctx.fillRect(i%px.width,Math.floor(i/px.width),1,1);}});
  const content=node('div',panel);node('strong',content,e.title);node('p',content,e.line);
  const close=node('button',panel,'×');close.type='button';close.setAttribute('aria-label','Пропустить мгновение');close.onclick=()=>{clearMicro();pump();};
  const parent=document.activeElement?.closest('dialog[open]')||[...document.querySelectorAll('dialog:modal')].at(-1)||document.body;parent.append(panel);micro=panel;
  if(typeof panel.showPopover==='function'){try{panel.setAttribute('popover','manual');panel.showPopover();}catch{panel.removeAttribute('popover');}}
  microTimer=setTimeout(()=>{clearMicro();pump();},3000);return true;
 }
 function playback(e,auto=false){if(!e||!sprite||!root.VkachAwakeningPrologue)return false;const px=sprite();if(!px)return false;const preview=['wardrobe','garment'].includes(e.kind)?sprite(e):null;
  return root.VkachAwakeningPrologue.open(px,{title:e.title,scenes:M.scenes(e),sceneSprites:preview?{'moment-outfit':preview}:undefined,finishLabel:'Закрыть сцену',onFinish:()=>{if(auto)pump();},onSkipAll:auto?skipQueue:undefined});
 }
 function pump(){
  clearTimeout(pumpTimer);pumpTimer=0;
  if(!queue.length||mode()==='off'||micro)return;
  if(document.hidden||root.VkachAwakeningPrologue?.isOpen()||document.activeElement?.matches('input,textarea,select,[contenteditable=true]')){
   pumpTimer=setTimeout(pump,600);return;
  }
  const e=queue.shift();
  if(e.kind==='micro'&&mode()!=='all'){pump();return;}
  if(!(e.kind==='micro'?showMicro(e):playback(e,true))){pumpTimer=setTimeout(pump,100);}
 }
 async function observe(){
  if(!read||!navigator.locks||document.hidden)return; // Without a shared lock, autoplay fails closed. Replay still works.
  if(observing){dirty=true;return;}observing=true;
  try{await navigator.locks.request(KEY,async()=>{
   const snapshot=read();if(!snapshot?.p||document.hidden)return;const nextEpoch=snapshot.p.epoch;
   if(epoch!==nextEpoch){skipQueue();epoch=nextEpoch;}
   const prior=load(),events=M.collect(snapshot),result=M.observe(prior,nextEpoch,events,snapshot.today);
   if(JSON.stringify(prior)!==JSON.stringify(result.ledger)){try{localStorage.setItem(KEY,JSON.stringify(result.ledger));}catch{return;}}
   if(document.hidden||mode()==='off')return;
   // At most six automatic scenes per burst. All other earned moments remain replayable.
   // Batch mass clothing/collection unlocks: one automatic gift per type, all individual gifts in archive.
   const staged=new Set(queue.map(x=>x.kind)),fresh=result.added.filter(e=>{
    if(e.kind==='micro'&&mode()!=='all')return false;
    if(['collection','garment'].includes(e.kind)){if(staged.has(e.kind))return false;staged.add(e.kind);}
    return true;
   });
   const major=fresh.filter(e=>e.kind!=='micro'),small=fresh.filter(e=>e.kind==='micro');
   queue=[...queue.filter(e=>e.kind!=='micro'),...major,...queue.filter(e=>e.kind==='micro'),...small].slice(0,6);
  });}catch{}finally{observing=false;if(dirty){dirty=false;schedule();}pump();}
 }
 function schedule(){if(scheduled)return;scheduled=setTimeout(()=>{scheduled=0;observe();},120);}
 function start(reader,spriteProvider){read=reader;sprite=spriteProvider;schedule();}
 function list(){const s=read?.();if(!s?.p)return [];const prior=load(),seen=prior?.epoch===s.p.epoch?prior.seen||{}:{};return M.collect(s).map(e=>({...e,day:seen[e.id]||e.day})).sort((a,b)=>b.day.localeCompare(a.day)||a.id.localeCompare(b.id));}
 function replay(id){const e=list().find(x=>x.id===id);if(!e||root.VkachAwakeningPrologue?.isOpen())return false;skipQueue();return playback(e);}
 function renderArchive(host){
  if(!host)return;host.replaceChildren();
  const details=node('details',host);node('summary',details,'Мгновения Восхождения');
  const controls=node('div',details,null,'na-row'),select=node('select',controls);select.setAttribute('aria-label','Автовоспроизведение кат-сцен');
  for(const [id,title] of [['all','Все сцены'],['major','Только важные'],['off','Только по запросу']]){const opt=node('option',select,title);opt.value=id;}select.value=mode();select.onchange=()=>setMode(select.value);
  const cinema=root.VkachAwakeningCinematic;
  const sound=node('button',controls,cinema.preference(localStorage)?'Звук: вкл.':'Звук: выкл.','na-button');sound.type='button';sound.setAttribute('aria-pressed',String(cinema.preference(localStorage)));sound.onclick=()=>{const on=!cinema.preference(localStorage);if(cinema.setPreference(localStorage,on)){sound.textContent=on?'Звук: вкл.':'Звук: выкл.';sound.setAttribute('aria-pressed',String(on));}};
  const skip=node('button',controls,'Пропустить очередь','na-button');skip.type='button';skip.onclick=skipQueue;
  const filter=node('select',details);filter.setAttribute('aria-label','Категория кат-сцен');
  for(const [id,title] of [['major','Важные события'],['micro','Ежедневные мгновения'],['all','Все события']]){const o=node('option',filter,title);o.value=id;}
  const rows=node('div',details),more=node('button',details,'Показать ещё','na-button');more.type='button';let limit=20;
  function refresh(){const events=list().filter(e=>filter.value==='all'||(filter.value==='micro')===(e.kind==='micro'));rows.replaceChildren();if(!events.length)node('p',rows,'Пока нет открытых сцен.');
   for(const e of events.slice(0,limit)){const b=node('button',rows,e.day+' · '+e.title,'na-button na-full');b.type='button';b.dataset.moment=e.id;b.onclick=()=>replay(e.id);}more.hidden=events.length<=limit;}
  filter.onchange=()=>{limit=20;refresh();};more.onclick=()=>{limit+=20;refresh();};details.ontoggle=()=>{if(details.open)refresh();};refresh();
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearMicro();skipQueue();}else schedule();});
 root.VkachAwakeningMomentsLab=Object.freeze({start,schedule,list,replay,mode,setMode,skipQueue,renderArchive,pending:()=>queue.length});
})(window);
