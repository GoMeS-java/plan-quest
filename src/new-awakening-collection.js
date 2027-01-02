/* Earned visual collections for the original Awakening. All IDs refer to existing art. */
(function(root){
 'use strict';
 const PATH='cfg/awakening-collection';
 const groups=[
  // Early gifts are different from wardrobe milestones. None requires a perfect streak.
  ['first-lines','', 'clock'],
  ['inner-silence','au_soft','lamp'],
  ['first-breath','fr_wood b_dawn t_grafit t_ametist c_round r_round','mirror bag kettle'],
  ['foundation','au_warm fr_double b_forest t_myata t_med pa_dots fo_shadow ck_star','cat garland rug'],
  ['walk-7','b_rain au_green t_hvoya t_nefrit c_leaf fr_vine','pennant globe'],
  ['mind-7','b_library au_focus t_indigo t_siren fo_type pa_grid','owl shelf'],
  ['training-3','au_pulse r_fire fx_spark t_rubin t_rzhavchina','dart medal'],
  ['review-3','fr_pixel b_attic t_serebro fo_wide ck_heart','scale desk'],
  ['return','au_hearth b_sunrise t_persik fx_petal','lantern'],
  ['open-book','fr_dash t_lavanda t_nebo tb_round','poster1'],
  ['first-book','b_winter fr_ice au_cold t_led b_watch','poster2'],
  ['active-14','t_malina t_izum t_biryuza t_sapfir t_laym t_lazur t_orhideya t_korall t_rumyanets t_fistashka c_star r_dots pa_stripe sn_soft','trophy'],
  ['active-30','b_sunset b_beach fr_sunset au_violet t_vishnya t_okean c_heart r_stripes r_wave fx_star fo_outline ck_flower tb_notch','poster3 tapestry'],
  ['active-60','b_city b_cave b_peaks fr_gold au_flame c_gem r_pixel sn_8bit lv_ripple fx_coin pa_diag ck_bolt p_breath','monitors'],
  ['active-90','b_space b_storm b_aurora au_nebula au_orbit fr_vitrage fr_rgb p_day c_hex c_drop r_glow lv_rain fx_bubble pa_stars sn_bell','pc banner'],
  ['active-120','fr_neon fr_scan t_neon_rozov t_neon_zel t_neon_gol p_rainbow p_matrix r_neon c_cross fo_neon fx_conf lv_firework sn_arcade',''],
  ['room','fr_shard th_zakl','bolt'],
  ['rooms-3','p_gold','safe'],
  ['rooms-6','p_mirror lv_bolt','gate shard'],
  ['keeper','au_smoke b_chamber fo_curse','darkmirror chains'],
  ['secret','th_abyss b_abyss fr_abyss au_abyss','abyssobelisk'],
  ['rebuild11','fr_rebuilt',''],
  ['rebuild12','b_rebuilt au_rebuilt',''],
  ['rebuild13','b_stillnight fr_constellation',''],
  ['rebuild14','au_memory','']
 ];
 const prefix={t:'theme',p:'theme',th:'theme',b:'bg',fr:'frame',au:'aura',c:'coin',r:'bar',pa:'pat',fo:'font',ck:'chk',tb:'tab',fx:'fx',lv:'lv',sn:'snd'};
 const split=s=>s?s.split(' '):[];
 const catalog={cosmetics:Object.fromEntries(groups.flatMap(([key,ids])=>split(ids).map(id=>[id,key]))),decor:Object.fromEntries(groups.flatMap(([key,_,ids])=>split(ids).map(id=>[id,key])))};
 const cat=id=>prefix[id.split('_')[0]];
 const day=(d,p,today='9999-12-31')=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=p.startDay&&d<=today&&Number.isFinite(Date.parse(d))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
 function blank(epoch){return {version:1,epoch,cosmetics:{},decor:{}};}
 function valid(l,p){return !!l&&l.version===1&&l.epoch===p?.epoch&&Object.keys(l).sort().join(',')==='cosmetics,decor,epoch,version'&&['cosmetics','decor'].every(k=>l[k]&&typeof l[k]==='object'&&!Array.isArray(l[k])&&Object.entries(l[k]).every(([id,d])=>Object.hasOwn(catalog[k],id)&&day(d,p)));}
 function reconcile(p,today,old,proof={}){
   if(!p||!day(today,p,today))return blank(p?.epoch??'unstarted');
   const l=old?.epoch===p.epoch?(valid(old,p)?structuredClone(old):(()=>{throw Error('damaged visual collection');})()):blank(p.epoch);
   const f=root.VkachAwakeningWorld.facts(p,today),active=new Set([...f.active,...Object.entries(p.growthEvidence||{}).filter(([d,v])=>day(d,p,today)&&['will','mind','body'].some(k=>v[k])).map(([d])=>d)]).size;
   const facts={...f.seals,'walk-7':f.walk.length>=7,'mind-7':f.mind.length>=7,'training-3':f.training.length>=3,'review-3':f.reviewWeeks.length>=3,room:proof.rooms>=1,'rooms-3':proof.rooms>=3,'rooms-6':proof.rooms>=6,secret:proof.fateComplete&&!!f.seals.keeper&&active>=120};
   for(const n of [14,30,60,90,120])facts['active-'+n]=active>=n;
   for(const key of ['rebuild11','rebuild12','rebuild13','rebuild14'])facts[key]=!!proof.realm?.[key];
   for(const k of ['cosmetics','decor'])for(const [id,key] of Object.entries(catalog[k]))if(!l[k][id]&&facts[key])l[k][id]=today;
   return l;
 }
 function rewards(l,key){return Object.fromEntries(['cosmetics','decor'].map(k=>[k,Object.keys(l[k]).filter(id=>catalog[k][id]===key)]));}
 function owns(l,category,id){return typeof id==='string'&&(id===''||cat(id)===category&&Object.hasOwn(l?.cosmetics||{},id));}
 function look(l,saved){const next={...(saved||{})};for(const category of Object.values(prefix))if(!owns(l,category,next[category]))delete next[category];return next;}
 function choose(l,saved,category,id){if(!Object.values(prefix).includes(category)||!owns(l,category,id))throw Error('locked cosmetic');return {...look(l,saved),[category]:id};}
 function shelter(l,saved){
   const s=root.VkachShelter.state(saved);
   return {epoch:l.epoch,owned:Object.fromEntries(Object.entries(l.decor).map(([id,d])=>[id,Date.parse(d+'T12:00:00Z')])),placements:saved?.epoch===l.epoch?Object.fromEntries(Object.entries(s.placements).filter(([id])=>Object.hasOwn(l.decor,id))):{}};
 }
 root.VkachAwakeningCollection=Object.freeze({PATH,blank,valid,reconcile,rewards,owns,look,choose,shelter,category:cat,ids:k=>Object.keys(catalog[k]||{}),total:k=>Object.keys(catalog[k]||{}).filter(id=>!['secret','rebuild11','rebuild12','rebuild13','rebuild14'].includes(catalog[k][id])).length});
})(typeof window==='undefined'?globalThis:window);
