/* Deterministic cinematic direction. No profile writes, musical playback or network service. */
(function(root){
 'use strict';
 const KEY='plan.awakening-lab.cinematic-audio.v1';
 const files=Object.freeze(['mirror','clash','fracture','hammer','door','glow']);
 const clamp=x=>Math.max(0,Math.min(1,x)),lerp=(a,b,t)=>a+(b-a)*clamp(t),ease=t=>{t=clamp(t);return t*t*(3-2*t);};
 function sample(points,t){for(let i=1;i<points.length;i++){if(t<=points[i][0])return lerp(points[i-1][1],points[i][1],ease((t-points[i-1][0])/(points[i][0]-points[i-1][0])));}return points.at(-1)[1];}
 const cuesByScene=Object.freeze({
  mirror:[{at:0,fx:'mirror'}],challenge:[{at:260,fx:'mirror'}],duel:[{at:1750,fx:'clash'},{at:4750,fx:'clash'},{at:7750,fx:'clash'}],
  fracture:[{at:300,fx:'fracture'}],fall:[{at:250,fx:'mirror'}],awake:[{at:2600,fx:'glow'}],
  'moment-build':[{at:850,fx:'hammer'},{at:2350,fx:'hammer'},{at:3850,fx:'hammer'}],
  'moment-restored':[{at:350,fx:'glow'}],'moment-door':[{at:400,fx:'door'}],
  'moment-tree-lit':[{at:200,fx:'glow'}],'moment-outfit':[{at:250,fx:'glow'}],
  'moment-seal':[{at:220,fx:'glow'}],'moment-rank':[{at:250,fx:'mirror'}],'moment-reconcile':[{at:300,fx:'glow'}]
 });
 function cues(scene){return (cuesByScene[scene.id]||[]).filter(c=>c.at<scene.duration).map(c=>({...c}));}
 function frame(scene,ms){
  const t=clamp(ms/scene.duration),v={hx:0,hy:0,ha:0,tx:0,ty:0,ta:0,blade:-60,tblade:-60,impact:0,sparks:0,scatter:0,camera:1,light:0,body:1};
  switch(scene.id){
   case 'mirror':v.hx=lerp(-8,8,ease(t));v.tx=-v.hx;v.camera=lerp(1,1.055,t);break;
   case 'challenge':v.hx=lerp(0,18,ease(t));v.tx=-v.hx;v.blade=lerp(-60,-102,ease(t));v.tblade=v.blade;break;
   case 'duel':{
    const beat=(ms%3000)/3000,alternate=Math.floor(ms/3000)%2===1;
    const rush=sample([[0,0],[.22,-7],[.47,46],[.58,50],[.66,35],[1,0]],beat);
    v.hx=rush;v.tx=-rush;v.ha=(alternate?-1:1)*rush*.18;v.ta=-v.ha;
    v.blade=sample([[0,-95],[.22,-115],[.55,25],[.67,55],[1,-95]],beat);
    v.tblade=sample([[0,-85],[.22,-105],[.55,15],[.67,40],[1,-85]],beat);
    v.impact=Math.max(0,1-Math.abs(beat-.583)*18)*.68;v.sparks=Math.max(0,1-Math.abs(beat-.64)*6)*.8;v.camera=1+.025*v.impact;break;
   }
   case 'fracture':v.scatter=ease(t);v.sparks=1-t;v.hx=-18*t;v.tx=25*t;v.camera=1.04-.04*t;break;
   case 'fall':v.hy=lerp(0,38,ease(t));v.ha=lerp(0,-29,ease(t));v.body=lerp(1,.48,t);v.scatter=1;break;
   case 'awake':{const rise=ease((t-.18)/.57);v.hy=lerp(30,0,rise);v.ha=lerp(-29,0,rise);v.light=lerp(.05,.6,rise);v.camera=lerp(1.05,1,t);break;}
   case 'moment-build':{
    const beat=(ms%1500)/1500;v.ha=sample([[0,-5],[.38,-9],[.57,10],[.8,4],[1,-5]],beat);
    v.blade=sample([[0,-40],[.38,-55],[.57,65],[.72,35],[1,-40]],beat);
    v.sparks=Math.max(0,1-Math.abs(beat-.57)*7)*.8;v.impact=v.sparks*.5;v.camera=lerp(1.04,1,t);break;
   }
   case 'moment-restored':v.light=ease(t);v.camera=lerp(1.07,1,t);v.hx=lerp(-10,0,ease(t));break;
   case 'moment-door':v.light=ease(t);v.hx=lerp(-18,10,ease(t));break;
   case 'moment-reconcile':v.hx=lerp(-5,12,ease(t));v.tx=-v.hx;v.light=ease(t)*.5;break;
   case 'moment-quiet':v.hy=Math.sin(t*Math.PI*2)*2;v.light=.25+.2*Math.sin(t*Math.PI);break;
   default:break;
  }
  return v;
 }
 function preference(storage){try{return storage?.getItem(KEY)==='on';}catch{return false;}}
 function setPreference(storage,on){try{storage?.setItem(KEY,on?'on':'off');return true;}catch{return false;}}
 // Each cue plays at most once per scene; skipped cues never leak into a later scene.
 function audioSession({makeAudio,enabled=false}){
  let player=null,playing=false,allowed=enabled,scene=null,seen=new Set(),played=new Set(),paused=false;
  function stop(){if(player){player.pause();try{player.currentTime=0;}catch{}}playing=false;}
  function play(fx){if(!allowed||paused||!files.includes(fx))return false;
   try{if(!player)player=makeAudio();stop();player.src='assets/awakening-foley/'+fx+'.mp3';player.volume=.65;
    const result=player.play();playing=true;result?.catch?.(()=>{});return true;}catch{return false;}
  }
  return Object.freeze({
   enter(s){stop();scene=s;seen=new Set();played=new Set();},
   tick(ms){if(!scene||paused)return;for(const [i,c] of cues(scene).entries()){if(ms>=c.at&&!seen.has(i)){seen.add(i);if(ms-c.at<250&&play(c.fx))played.add(i);}}},
   setEnabled(on,ms=0){allowed=!!on;if(!allowed)stop();else if(scene&&!paused){for(const [i,c] of cues(scene).entries()){if(ms>=c.at&&ms-c.at<250&&!played.has(i)){seen.add(i);if(play(c.fx))played.add(i);}}}},
   pause(){paused=true;if(player)player.pause();},
   resume(){const wasPaused=paused;paused=false;if(wasPaused&&player&&playing&&allowed&&!player.ended){try{player.play()?.catch?.(()=>{});}catch{}}},
   close(){stop();scene=null;seen.clear();played.clear();if(player){player.removeAttribute?.('src');player.load?.();player=null;}},
   enabled:()=>allowed
  });
 }
 root.VkachAwakeningCinematic=Object.freeze({frame,cues,files,preference,setPreference,audioSession});
})(typeof window==='undefined'?globalThis:window);
