/* First launch for the separate local preview; the original scene engine is untouched. */
(function(){
 'use strict';
 const cfg=window.PLAN_CONFIG;
 if(!cfg?.offlinePreview||location.origin!=='https://vkach-awakening.local.invalid'||!window.AwakeningFiles)return;
 const key='plan.awakening-offline-preview.prologue-scenes.v3';
 let opened=false;
 function first(){
  if(opened||localStorage.getItem(key)==='seen'){clearInterval(timer);return;}
  if(document.hidden||!window.VkachAwakeningLab?.state()||!window.__citadelShell||!window.__awakeningPrologueSprite||window.VkachAwakeningPrologue?.isOpen())return;
  if(document.querySelector('dialog[open]')||['setup','trophy'].some(id=>{const n=document.getElementById(id);return n&&!n.hidden;}))return;
  const sprite=window.__awakeningPrologueSprite();
  if(window.VkachAwakeningPrologue.open(sprite,{onFinish:()=>localStorage.setItem(key,'seen')})){
   opened=true;clearInterval(timer);
  }
 }
 const timer=setInterval(first,350);
})();
