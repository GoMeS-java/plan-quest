/* Original-only cinematic. Playback is read-only: no profile, receipts or cloud writes. */
(function(root){
 'use strict';
 const cfg=root.PLAN_CONFIG;
 if(!cfg?.awakeningLab||!cfg.testMode||cfg.cloudEnabled!==false||cfg.clientId||!['localhost','127.0.0.1'].includes(location.hostname))return;
 const scenes=Object.freeze([
  {id:'mirror',duration:8000,speaker:'Спящий',line:'Я узнал его сразу. Мои глаза. Мои руки. Моё отражение.'},
  {id:'challenge',duration:8500,speaker:'Отражение',line:'Ты знаешь, что мешает тебе двигаться вперёд. Но сможешь ли ты сделать первый шаг?'},
  {id:'duel',duration:9500,speaker:'Спящий',line:'Я сражался с собственной тенью. Каждый удар возвращался ко мне.'},
  {id:'fracture',duration:9000,speaker:'Спящий',line:'Мне не нужно разрушать себя, чтобы стать сильнее. Мне нужно продолжать путь.'},
  {id:'fall',duration:6500,speaker:'Отражение',line:'Наш поединок ещё не окончен. Но сегодня ты можешь начать снова.'},
  {id:'awake',duration:8500,speaker:'Новое Пробуждение',line:'2 января 2027 года. День, когда Спящий решил пробудиться.'}
 ].map(Object.freeze));
 let current=null;
 function open(sprite,options={}){
  if(current||!sprite||!Array.isArray(sprite.pixels)||sprite.pixels.length!==sprite.width*sprite.height)return false;
  const sequence=options.scenes||scenes;if(!Array.isArray(sequence)||!sequence.length)return false;
  const heading=options.title||'Враг в отражении';
  const previous=document.activeElement,dialog=document.createElement('dialog');dialog.id='awakening-prologue';dialog.setAttribute('aria-label',heading);
  function node(tag,cls,parent,label){const n=document.createElement(tag);if(cls)n.className=cls;if(label)n.textContent=label;parent.append(n);return n;}
  const wrap=node('div','ap-wrap',dialog),head=node('header','ap-head',wrap);
  node('h2','',head,heading);const counter=node('span','ap-counter',head);
  const stage=node('div','ap-stage',wrap);stage.setAttribute('aria-hidden','true');stage.dataset.directed='true';
  node('div','ap-glass',stage);node('div','ap-floor',stage);
  for(let i=0;i<18;i++){const f=node('i','ap-fragment',stage);f.style.setProperty('--x',((i*37+11)%94)+'%');f.style.setProperty('--y',((i*29+17)%78)+'%');f.style.setProperty('--r',((i*47)%180)+'deg');}
  const canvases=[];
  for(const kind of ['hero','double']){
   const actor=node('div','ap-actor ap-'+kind,stage);
   const cv=node('canvas','ap-sprite',actor);cv.width=sprite.width;cv.height=sprite.height;
   const ctx=cv.getContext('2d');sprite.pixels.forEach((v,i)=>{if(v){ctx.fillStyle=v;ctx.fillRect(i%sprite.width,Math.floor(i/sprite.width),1,1);}});
   // Both canvases receive precisely the same pixel data. The double is only reflected and color-filtered in CSS.
   const reflection=node('canvas','ap-reflection',actor);reflection.width=cv.width;reflection.height=cv.height;reflection.getContext('2d').drawImage(cv,0,0);canvases.push({cv,reflection});node('i','ap-blade',actor);
  }
  node('i','ap-impact',stage);const prop=node('div','ap-moment-prop',stage),roomArt=node('div','ap-room-art',stage);
  const dust=node('div','ap-dust',stage);for(let i=0;i<10;i++){const mote=node('i','ap-mote',dust);mote.style.setProperty('--dx',((i*37)%85-42)+'px');mote.style.setProperty('--dy',(-10-(i*17)%65)+'px');}node('div','ap-shot-light',stage);
  const caption=node('div','ap-caption',wrap),speaker=node('strong','',caption),line=node('p','',caption);caption.setAttribute('aria-live','polite');const rewardBox=node('div','ap-reward',caption);rewardBox.hidden=true;
  const progress=node('progress','ap-progress',wrap);progress.max=sequence.reduce((n,s)=>n+s.duration,0);progress.setAttribute('aria-label','Ход сцены');
  const controls=node('div','ap-controls',wrap);
  function button(label,fn){const b=node('button','',controls,label);b.type='button';b.onclick=fn;return b;}
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const cinema=root.VkachAwakeningCinematic;
  const audio=cinema.audioSession({makeAudio:()=>new Audio(),enabled:cinema.preference(localStorage)});
  let index=0,elapsed=0,last=null,raf=0,paused=motion.matches,ended=false;
  function soundState(){if(paused||document.hidden)audio.pause();else audio.resume();}
  function paintMotion(){const v=cinema.frame(sequence[index],motion.matches?0:elapsed);
   for(const [k,value] of Object.entries(v))stage.style.setProperty('--shot-'+k,String(value));
   audio.tick(elapsed);
  }
  const play=button('Пауза',()=>{paused=!paused;last=null;soundState();update();});const next=button('Далее',()=>advance());button('Пропустить',()=>finish());const mute=button(audio.enabled()?'Звук: вкл.':'Звук: выкл.',()=>{const on=!audio.enabled();cinema.setPreference(localStorage,on);audio.setEnabled(on,elapsed);mute.textContent=on?'Звук: вкл.':'Звук: выкл.';mute.setAttribute('aria-pressed',String(on));});mute.setAttribute('aria-pressed',String(audio.enabled()));if(options.onSkipAll)button('Пропустить очередь',()=>{options.onSkipAll();finish();});
  let drawn=sprite;
  function update(){const s=sequence[index],desired=options.sceneSprites?.[s.id]||sprite;if(desired!==drawn&&desired?.pixels?.length===sprite.pixels.length){for(const {cv,reflection} of canvases){const ctx=cv.getContext('2d');ctx.clearRect(0,0,cv.width,cv.height);desired.pixels.forEach((v,i)=>{if(v){ctx.fillStyle=v;ctx.fillRect(i%cv.width,Math.floor(i/cv.width),1,1);}});const rc=reflection.getContext('2d');rc.clearRect(0,0,cv.width,cv.height);rc.drawImage(cv,0,0);}drawn=desired;}stage.style.setProperty('--twin-bright',String(.46+Math.min(20,s.rank||1)*.025));stage.style.setProperty('--branch-glow',({body:'#92cbe8',will:'#f2bb8a',mind:'#bdb0fb',path:'#9cdbbf',citadel:'#c2d8fa',capital:'#f4cc79'})[s.branch]||'#b18ae9');stage.dataset.scene=s.id;const room=s.id==='awake'?'gatehouse':s.room;
   const validRoom=room&&/^(throne|observatory|rest|study|archive|forge|gatehouse|refectory|cloister|vault)$/.test(room);
   const level=validRoom?Math.min(3,Math.max(1,s.id==='awake'?1:s.level||root.__awakeningMomentRoomLevel?.(room)||1)):1;
   stage.dataset.room=validRoom?room:'';stage.dataset.level=String(level);
   if(validRoom)stage.style.setProperty('--moment-room','url(assets/citadel/'+room+'-interior-'+level+'.svg)');
   else stage.style.removeProperty('--moment-room');
   if(roomArt.dataset.shot!==String(index)){
    roomArt.dataset.shot=String(index);roomArt.replaceChildren();prop.replaceChildren();delete prop.dataset.item;
    if(s.id==='moment-tree'||s.id==='moment-tree-lit'){const tree=root.__awakeningMomentTree?.();if(tree)roomArt.append(tree);}
    if(s.item){const item=root.__awakeningMomentItem?.(s);if(item){prop.dataset.item=s.item;prop.append(item);}}
   }
   stage.dataset.paused=String(paused);stage.dataset.motion=motion.matches?'reduced':'full';counter.textContent=(index+1)+' / '+sequence.length;speaker.textContent=s.speaker;line.textContent=s.line;if(rewardBox.dataset.shot!==String(index)){rewardBox.dataset.shot=String(index);rewardBox.replaceChildren();const rewards=Array.isArray(s.rewards)?s.rewards:[];rewardBox.hidden=!rewards.length;if(rewards.length){node('strong','',rewardBox,'Получено');for(const reward of rewards)node('div','ap-reward-line',rewardBox,reward);}}play.textContent=paused?'Продолжить':'Пауза';next.textContent=index===sequence.length-1?(options.finishLabel||'Войти в Цитадель'):'Далее';progress.value=sequence.slice(0,index).reduce((n,s)=>n+s.duration,0)+elapsed;paintMotion();}
  function advance(){if(index===sequence.length-1){finish();return;}index++;elapsed=0;last=null;audio.enter(sequence[index]);update();}
  function frame(t){if(ended)return;if(!paused&&!document.hidden&&last!==null){elapsed+=Math.min(100,t-last);if(elapsed>=sequence[index].duration)advance();else{progress.value=sequence.slice(0,index).reduce((n,s)=>n+s.duration,0)+elapsed;paintMotion();}}last=t;if(!ended)raf=requestAnimationFrame(frame);}
  function visibility(){last=null;stage.dataset.paused=String(paused||document.hidden);soundState();}
  function onMotion(){if(motion.matches)paused=true;last=null;soundState();update();}
  function onKey(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();finish();}}
  function finish(){if(ended)return;ended=true;audio.close();cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',visibility);motion.removeEventListener('change',onMotion);window.removeEventListener('keydown',onKey,true);dialog.close();dialog.remove();current=null;if(previous?.isConnected)previous.focus({preventScroll:true});options.onFinish?.();}
  dialog.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();finish();});
  dialog.addEventListener('close',finish);document.addEventListener('visibilitychange',visibility);motion.addEventListener('change',onMotion);window.addEventListener('keydown',onKey,true);
  document.body.append(dialog);current=dialog;audio.enter(sequence[index]);soundState();update();dialog.showModal();next.focus();raf=requestAnimationFrame(frame);return true;
 }
 root.VkachAwakeningPrologue=Object.freeze({open,scenes,isOpen:()=>!!current});
})(window);
