/* Offline MP4 player. A clip plays from start to finish, never a slide deck. */
(function(){
'use strict';
const cfg=window.PLAN_CONFIG;if(!cfg?.offlinePreview||location.origin!=='https://vkach-awakening.local.invalid'||!window.AwakeningFiles)return;
const scenes=window.VkachAwakeningPrologue.scenes,cinema=window.VkachAwakeningCinematic;
const rooms=new Set(['throne','observatory','rest','study','archive','forge','gatehouse','refectory','cloister','vault']);
const poses=new Set(['care','walk','quiet','write','train']);
const clip=(sequence,e)=>{
 if(!e)return 'prologue';
 const r=rooms.has(e.room)?e.room:'throne';
 if(e.kind==='room'||e.kind==='floor')return 'open-'+r;
 if(e.kind==='upgrade')return 'repair-'+r+'-'+(e.level===3?3:2);
 if(e.kind==='micro')return 'action-'+(poses.has(e.pose)?e.pose:'quiet');
 if(e.kind==='rank'||e.kind==='chapter')return 'rank';
 if(e.kind==='tree')return 'tree';
 if(e.kind==='garment'||e.kind==='wardrobe')return 'wardrobe';
 if(e.kind==='phase')return 'open-'+r;
 return 'seal';
};
let current=null,firstAttempted=false;
function open(sprite,options={}){
 if(current)return false;
 const seq=options.scenes||scenes,heading=options.title||'Враг в отражении',key=clip(seq,options.event);
 const d=document.createElement('dialog');d.id='awakening-prologue';d.setAttribute('aria-label',heading);
 const node=(tag,p,label,cls)=>{const n=document.createElement(tag);if(label)n.textContent=label;if(cls)n.className=cls;p.append(n);return n;};
 const wrap=node('div',d,null,'video-wrap');node('h2',wrap,heading);const video=node('video',wrap);video.src='assets/awakening-video/'+key+'.mp4';video.playsInline=true;video.preload='auto';video.muted=!cinema.preference(localStorage);video.setAttribute('aria-label',heading);
 const caption=node('p',wrap,seq[0].line,'video-caption'), progress=node('progress',wrap);progress.max=1;progress.value=0;progress.setAttribute('aria-label','Ход ролика');
 const controls=node('div',wrap,null,'video-actions');
 let complete=false,failed=false,wasPlaying=false;const prev=document.activeElement;
 function stop(completePlayback=true){if(complete)return;complete=true;video.pause();video.removeAttribute('src');video.load();document.removeEventListener('visibilitychange',visibility);d.close();d.remove();current=null;if(prev?.isConnected)prev.focus({preventScroll:true});if(completePlayback)options.onFinish?.();}
 function button(label,fn){const b=node('button',controls,label);b.type='button';b.onclick=fn;return b;}
 function play(){video.play().catch(()=>{if(!complete){toggle.textContent='Воспроизвести';caption.textContent='Нажми «Воспроизвести», чтобы начать.';}});}
 const toggle=button('Пауза',()=>{if(video.paused)play();else video.pause();});
 const audio=button(video.muted?'Включить звук':'Выключить звук',()=>{video.muted=!video.muted;cinema.setPreference(localStorage,!video.muted);audio.textContent=video.muted?'Включить звук':'Выключить звук';});
 button('Пропустить',()=>stop());if(options.onSkipAll)button('Пропустить очередь',()=>{options.onSkipAll();stop();});
 video.onplay=()=>{toggle.textContent='Пауза';};video.onpause=()=>{toggle.textContent='Продолжить';};
 video.ontimeupdate=()=>{if(!video.duration||failed)return;const ratio=Math.min(1,video.currentTime/video.duration);progress.value=ratio;let elapsed=ratio*seq.reduce((n,s)=>n+s.duration,0),i=0;while(i<seq.length-1&&elapsed>=seq[i].duration)elapsed-=seq[i++].duration;caption.textContent=seq[i].line;};
 video.onended=()=>stop();video.onerror=()=>{if(complete)return;failed=true;caption.textContent='Не удалось открыть ролик. Можно закрыть и повторить его позже в Летописи.';toggle.textContent='Повторить';toggle.onclick=()=>{failed=false;video.src='assets/awakening-video/'+key+'.mp4';play();};};
 function visibility(){if(document.hidden){wasPlaying=!video.paused;video.pause();}else if(wasPlaying){wasPlaying=false;play();}}
 document.addEventListener('visibilitychange',visibility);d.addEventListener('cancel',e=>{e.preventDefault();stop();});
 document.body.append(d);current=d;d.showModal(); if(!matchMedia('(prefers-reduced-motion: reduce)').matches)play();else toggle.textContent='Воспроизвести';return true;
}
window.VkachAwakeningPrologue=Object.freeze({open,scenes,isOpen:()=>!!current,clip});
/* First launch: wait for actual game initialization; persist only after finish/skip. */
const key='plan.awakening-offline-preview.prologue-video.v2';
function first(){if(firstAttempted||localStorage.getItem(key)==='seen'||!window.VkachAwakeningLab?.state()||!window.__citadelShell||current)return;
 // If the prior onboarding overlay is active, wait rather than displaying two modals.
 if(document.querySelector('dialog[open]')||['setup','trophy'].some(id=>{const n=document.getElementById(id);return n&&!n.hidden;}))return;
 if(open(null,{onFinish:()=>localStorage.setItem(key,'seen')})){firstAttempted=true;clearInterval(timer);}
}
const timer=setInterval(()=>{if(localStorage.getItem(key)==='seen')clearInterval(timer);else first();},350);
})();
