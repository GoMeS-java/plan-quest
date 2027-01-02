/* Original Awakening wardrobe: epoch-bound, monotonic receipts, no currency or real-life rules. */
(function(root){
 'use strict';
 const PATH='cfg/awakening-wardrobe',DEFAULT=Object.freeze({top:'aw_rag_top',bottom:'aw_rag_bottom',outer:'none'});
 const tiers=['Спящий','Пробудившийся','Странник','Возвысившийся','Владыка Цитадели'];
 const rgb=(base,alt,shade,extra={})=>({base,alt,shade,...extra});
 const custom=[
  {id:DEFAULT.top,slot:'top',name:'Обрывки рубахи',shape:'knit',c:rgb('#625d58','#777169','#393633'),detail:'rag',tier:1,rarity:'ordinary'},
  {id:DEFAULT.bottom,slot:'bottom',name:'Потрёпанные штаны',shape:'pants',c:rgb('#49413c','#615548','#322c29'),detail:'rag',tier:1,rarity:'ordinary'},
  {id:'aw_linen',slot:'top',name:'Льняная рубаха',shape:'knit',c:rgb('#b9ad91','#d4c6a9','#82765e'),tier:2,rarity:'ordinary'},
  {id:'aw_trail_coat',slot:'outer',name:'Плащ северных врат',shape:'coat',c:rgb('#534b3a','#76654b','#312e29',{btn:'#bb9f6b'}),detail:'trail',tier:3,rarity:'rare'},
  {id:'aw_mind_mantle',slot:'outer',name:'Мантия тихого архива',shape:'coat',c:rgb('#463b61','#6b5b88','#2e2743',{btn:'#d9c3aa'}),detail:'rune',tier:3,rarity:'rare'},
  {id:'aw_will_coat',slot:'outer',name:'Плащ несгасшего огня',shape:'coat',c:rgb('#593b39','#81564a','#382625',{btn:'#e6ab74'}),detail:'trail',tier:3,rarity:'rare'},
  {id:'aw_capital_coat',slot:'outer',name:'Камзол казначея',shape:'coat',c:rgb('#304b43','#577568','#202d29',{btn:'#d5b06d'}),detail:'silver',tier:3,rarity:'rare'},
  {id:'aw_silver',slot:'outer',name:'Серебряное одеяние',shape:'coat',c:rgb('#343244','#57566f','#201e30',{btn:'#d2dbe8'}),detail:'silver',tier:4,rarity:'epic'},
  {id:'aw_court_top',slot:'top',name:'Камзол сумеречного двора',shape:'knit',c:rgb('#373047','#625274','#222031'),detail:'rune',tier:4,rarity:'epic'},
  {id:'aw_royal',slot:'outer',name:'Плащ Владыки',shape:'coat',c:rgb('#242237','#51426c','#151325',{btn:'#d8b06f'}),detail:'royal',tier:5,rarity:'legendary'},
  {id:'aw_night',slot:'outer',name:'Одеяние безымянной ночи',shape:'coat',c:rgb('#252540','#4d4679','#15152f',{btn:'#c8b7fd'}),detail:'rune',tier:5,rarity:'mythic',hidden:true}
 ];
 const names={knit_beige:'Бежевый свитер',pants_brown:'Коричневые штаны',sweatshirt_gray:'Серый свитшот',knit_black:'Чёрный свитер',pants_black:'Чёрные штаны',jacket_black:'Чёрная куртка',coat_camel:'Пальто',plaid_sherpa:'Клетчатая куртка',puffer_black:'Чёрный пуховик',rw_knit:'Свитер хранителя',rw_coat:'Пальто зодчего',rw_memory:'Куртка летописца'};
 const meta=[
  ['knit_beige','top',2,'ordinary'],['pants_brown','bottom',2,'ordinary'],['sweatshirt_gray','top',2,'uncommon'],
  ['knit_black','top',3,'uncommon'],['pants_black','bottom',3,'uncommon'],['jacket_black','outer',3,'rare'],
  ['coat_camel','outer',4,'epic'],['plaid_sherpa','outer',4,'epic'],['puffer_black','outer',5,'legendary'],
  ['rw_knit','top',3,'rare'],['rw_coat','outer',4,'epic'],['rw_memory','outer',5,'legendary']
 ].map(([id,slot,tier,rarity])=>({id,slot,tier,rarity,name:names[id]}));
 const catalog=[...custom,...meta],byId=id=>catalog.find(x=>x.id===id);
 const early=new Set([DEFAULT.top,DEFAULT.bottom]);
 const baseTier=new Set(['knit_beige','pants_brown','sweatshirt_gray','aw_linen','knit_black','pants_black','jacket_black','coat_camel','plaid_sherpa','aw_silver','aw_court_top','puffer_black','aw_royal']);
 function blank(epoch){return {version:1,epoch,stage:1,stages:{},items:{},seen:{}};}
 function validDay(d,p,today){return typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=p.startDay&&d<=today&&Number.isFinite(Date.parse(d))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;}
 function reconcile(p,today,old,proof={}){
   if(!p||!validDay(today,p,today))return blank(p?.epoch??'unstarted');
   const ledger=old?.epoch===p.epoch?(validLedger(old,p)?structuredClone(old):(()=>{throw Error('damaged wardrobe ledger');})()):blank(p.epoch);
   const f=root.VkachAwakeningWorld.facts(p,today),seals=f.seals,days=new Set([...f.active,...Object.entries(p.growthEvidence||{}).filter(([d,v])=>validDay(d,p,today)&&['will','mind','body'].some(k=>v[k])).map(([d])=>d)]).size;
   let stage=1;
   if(seals['first-breath'])stage=2;
   const growth=root.VkachNewAwakening.growth(p,today);
   if(stage>=2&&days>=21&&seals.foundation&&(['reading','gym'].some(k=>validDay(p.phases?.[k],p,today))||seals['inner-silence']||growth.mind.days>=4))stage=3;
   const branches=(body,will,mind)=>growth.body.days>=body&&growth.will.days>=will&&growth.mind.days>=mind;
   if(stage>=3&&days>=60&&(Object.keys(seals).length>=4||branches(15,30,12)))stage=4;
   if(stage>=4&&days>=120&&(Object.keys(seals).length>=6||branches(40,60,24)))stage=5;
   for(let n=ledger.stage+1;n<=stage;n++)ledger.stages[n]=today;
   ledger.stage=Math.max(ledger.stage,stage);
   const eligible=x=>baseTier.has(x.id)||({
     aw_trail_coat:f.walk.length>=7,aw_mind_mantle:!!seals['open-book']||!!seals['inner-silence'],
     aw_will_coat:!!seals.keeper||!!seals.return,aw_capital_coat:!!proof.capital,
     rw_knit:!!proof.realm?.rebuild05,rw_coat:!!proof.realm?.rebuild12,rw_memory:!!proof.realm?.rebuild14,
     aw_night:!!proof.fateComplete&&!!seals.keeper
   })[x.id];
   for(const x of catalog)if(x.tier>1&&x.tier<=ledger.stage&&!ledger.items[x.id]&&eligible(x))ledger.items[x.id]=today;
   return ledger;
 }
 function validLedger(l,p){
   if(!l||l.version!==1||l.epoch!==p?.epoch||!Number.isInteger(l.stage)||l.stage<1||l.stage>5||!l.stages||!l.items||!l.seen)return false;
   const day=d=>validDay(d,p,'9999-12-31');
   if(Object.keys(l.stages).length!==l.stage-1)return false;
   for(let n=2;n<=l.stage;n++)if(!day(l.stages[n]))return false;
   for(const [id,d] of Object.entries(l.items)){const x=byId(id);if(!x||x.tier===1||x.tier>l.stage||!day(d)||d<l.stages[x.tier])return false;}
   return Object.entries(l.seen).every(([id,d])=>l.items[id]===d);
 }
 function owns(ledger,slot,id){const item=byId(id);return slot==='outer'&&id==='none'||!!item&&item.slot===slot&&(early.has(id)||ledger?.stage>=2&&Object.hasOwn(ledger?.items||{},id));}
 function resolve(ledger,saved={}){saved=saved||{};return Object.fromEntries(Object.keys(DEFAULT).map(slot=>[slot,owns(ledger,slot,saved[slot])?saved[slot]:DEFAULT[slot]]));}
 function select(ledger,saved,slot,id){if(!Object.hasOwn(DEFAULT,slot)||!(ledger?.stage>=2)||!owns(ledger,slot,id))throw Error('locked garment');return {...resolve(ledger,saved),[slot]:id};}
 function available(ledger){return catalog.filter(x=>owns(ledger,x.slot,x.id)).map(x=>structuredClone(x));}
 function pending(ledger){return Object.entries(ledger?.items||{}).filter(([id])=>!ledger?.seen?.[id]&&byId(id)).map(([id,day])=>({id,day}));}
 function acknowledge(ledger){const next=structuredClone(ledger);for(const {id,day} of pending(next))next.seen[id]=day;return next;}
 root.VkachAwakeningWardrobe=Object.freeze({PATH,DEFAULT,tiers:Object.freeze(tiers),blank,reconcile,validLedger,resolve,select,owns,available,pending,acknowledge,byId:id=>{const x=byId(id);return x?structuredClone(x):null;},total:catalog.filter(x=>!x.hidden).length});
})(typeof window==='undefined'?globalThis:window);
