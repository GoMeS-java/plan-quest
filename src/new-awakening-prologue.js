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
  const previous=document.activeElement,dialog=document.createElement('dialog');dialog.id='awakening-prologue';dialog.setAttribute('aria-label','Враг в отражении');
  function node(tag,cls,parent,label){const n=document.createElement(tag);if(cls)n.className=cls;if(label)n.textContent=label;parent.append(n);return n;}
  const wrap=node('div','ap-wrap',dialog),head=node('header','ap-head',wrap);
  node('h2','',head,'Враг в отражении');const counter=node('span','ap-counter',head);
  const stage=node('div','ap-stage',wrap);stage.setAttribute('aria-hidden','true');
  node('div','ap-glass',stage);node('div','ap-floor',stage);
  for(let i=0;i<18;i++){const f=node('i','ap-fragment',stage);f.style.setProperty('--x',((i*37+11)%94)+'%');f.style.setProperty('--y',((i*29+17)%78)+'%');f.style.setProperty('--r',((i*47)%180)+'deg');}
  for(const kind of ['hero','double']){
   const actor=node('div','ap-actor ap-'+kind,stage);
   const cv=node('canvas','ap-sprite',actor);cv.width=sprite.width;cv.height=sprite.height;
   const ctx=cv.getContext('2d');sprite.pixels.forEach((v,i)=>{if(v){ctx.fillStyle=v;ctx.fillRect(i%sprite.width,Math.floor(i/sprite.width),1,1);}});
   // Both canvases receive precisely the same pixel data. The double is only reflected and color-filtered in CSS.
   const reflection=node('canvas','ap-reflection',actor);reflection.width=cv.width;reflection.height=cv.height;reflection.getContext('2d').drawImage(cv,0,0);node('i','ap-blade',actor);
  }
  node('i','ap-impact',stage);
  const caption=node('div','ap-caption',wrap),speaker=node('strong','',caption),line=node('p','',caption);caption.setAttribute('aria-live','polite');
  const progress=node('progress','ap-progress',wrap);progress.max=scenes.reduce((n,s)=>n+s.duration,0);progress.setAttribute('aria-label','Ход пролога');
  const controls=node('div','ap-controls',wrap);
  function button(label,fn){const b=node('button','',controls,label);b.type='button';b.onclick=fn;return b;}
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let index=0,elapsed=0,last=null,raf=0,paused=motion.matches,ended=false;
  const play=button('Пауза',()=>{paused=!paused;last=null;update();});const next=button('Далее',()=>advance());button('Пропустить',()=>finish());
  function update(){const s=scenes[index];stage.dataset.scene=s.id;stage.dataset.paused=String(paused);stage.dataset.motion=motion.matches?'reduced':'full';counter.textContent=(index+1)+' / '+scenes.length;speaker.textContent=s.speaker;line.textContent=s.line;play.textContent=paused?'Продолжить':'Пауза';next.textContent=index===scenes.length-1?'Войти в Цитадель':'Далее';progress.value=scenes.slice(0,index).reduce((n,s)=>n+s.duration,0)+elapsed;}
  function advance(){if(index===scenes.length-1){finish();return;}index++;elapsed=0;last=null;update();}
  function frame(t){if(ended)return;if(!paused&&!document.hidden&&last!==null){elapsed+=Math.min(100,t-last);if(elapsed>=scenes[index].duration)advance();else progress.value=scenes.slice(0,index).reduce((n,s)=>n+s.duration,0)+elapsed;}last=t;if(!ended)raf=requestAnimationFrame(frame);}
  function visibility(){last=null;stage.dataset.paused=String(paused||document.hidden);}
  function onMotion(){if(motion.matches)paused=true;last=null;update();}
  function onKey(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();finish();}}
  function finish(){if(ended)return;ended=true;cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',visibility);motion.removeEventListener('change',onMotion);window.removeEventListener('keydown',onKey,true);dialog.close();dialog.remove();current=null;if(previous?.isConnected)previous.focus({preventScroll:true});options.onFinish?.();}
  dialog.addEventListener('cancel',e=>{e.preventDefault();e.stopPropagation();finish();});
  dialog.addEventListener('close',finish);document.addEventListener('visibilitychange',visibility);motion.addEventListener('change',onMotion);window.addEventListener('keydown',onKey,true);
  document.body.append(dialog);current=dialog;update();dialog.showModal();next.focus();raf=requestAnimationFrame(frame);return true;
 }
 root.VkachAwakeningPrologue=Object.freeze({open,scenes,isOpen:()=>!!current});
})(window);
