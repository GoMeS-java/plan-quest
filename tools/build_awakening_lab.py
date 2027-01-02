#!/usr/bin/env python3
"""Local synthetic-only integration build. Never modifies src/game.html or docs/.
Serve on a fresh loopback origin. Do not publish this directory or use real data.
"""
import hashlib,json,re,shutil,subprocess,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]; out=root/'awakening-lab'; src=root/'src'
subprocess.run([sys.executable,'build.py','--test'],cwd=root,check=True,stdout=subprocess.DEVNULL)
if out.exists(): shutil.rmtree(out)
shutil.copytree(root/'android-test',out)
for name in ['new-awakening.js','new-awakening-reset.js','new-awakening-start.js','new-awakening-start-lab.js','new-awakening-world.js','new-awakening-wardrobe.js','new-awakening-collection.js','new-awakening-atmosphere.js','new-awakening-atmosphere.css','new-awakening-cinematic.js','new-awakening-prologue.js','new-awakening-prologue.css','new-awakening-progress.js','new-awakening-progress.css','new-awakening-moments.js','new-awakening-moments-lab.js','new-awakening-lab.js']:
    shutil.copy(src/name,out/name)
shutil.copytree(root/'lab-assets'/'awakening-foley',out/'assets'/'awakening-foley')
shutil.copy(src/'new-awakening-sync-lab.mjs',out/'new-awakening-sync-lab.mjs')
shutil.copy(root/'cloud/awakening-candidate/sync-client.mjs',out/'awakening-sync-client.mjs')
page=out/'index.html'; g=page.read_text();
def patch(old,new):
    global g
    if g.count(old)!=1: raise RuntimeError(f'Expected exactly one patch anchor: {old[:120]} ({g.count(old)})')
    g=g.replace(old,new,1)
patch('<script src="localdb.js"></script>','<script src="localdb.js"></script><script src="new-awakening.js"></script><script src="new-awakening-reset.js"></script><script src="new-awakening-start.js"></script><script src="new-awakening-start-lab.js"></script><script src="new-awakening-world.js"></script><script src="new-awakening-wardrobe.js"></script><script src="new-awakening-collection.js"></script><script src="new-awakening-atmosphere.js"></script><script src="new-awakening-cinematic.js"></script><script src="new-awakening-prologue.js"></script><script src="new-awakening-progress.js"></script><script src="new-awakening-moments.js"></script><script src="new-awakening-moments-lab.js"></script><script src="new-awakening-lab.js"></script><script type="module" src="new-awakening-sync-lab.mjs"></script>')
patch('  function checkLevel(p) {','  function checkLevel(p) { if(window.VkachAwakeningMomentsLab)return;')
patch('  function showNextAch() {','  function showNextAch() { if(window.VkachAwakeningMomentsLab){achQueue.length=0;return;}')
patch('ascensionSync(); recordWorldHistory();','ascensionSync(); recordWorldHistory();window.VkachAwakeningMomentsLab?.schedule();')
patch("  function activeIdx(k) {", "  function activeIdx(k) { return []; /* laboratory disables legacy daily rules */ }\n  function oldActiveIdx(k) {")
patch('  function trialOf(k) {','  function trialOf(k) { return null; }\n  function oldTrialOf(k) {')
patch('  function pointsInfo() {','  function pointsInfo() { if(window.VkachAwakeningLab){lastGI=VkachAwakeningWorld.presentation(VkachAwakeningLab.state(),dkey(new Date()));return VkachAwakeningLab.economy();}')
for fn,tab in [('renderToday','today'),('renderWeek','week'),('renderGoals','goals'),('renderShop','shop')]:
    refresh='VkachAwakeningLab.updateFood(food.summary(dkey(new Date())));' if tab=='today' else ''
    patch(f'  function {fn}() {{', f"  function {fn}() {{ if(window.VkachAwakeningLab){{{refresh}VkachAwakeningLab.render('{tab}');return;}}")
patch('function abyssReconcile(){','function abyssReconcile(){ if(window.VkachAwakeningLab)return;')
patch('function abyssBalance(e,purchases){','function abyssBalance(e,purchases){ if(window.VkachAwakeningLab)return VkachAwakeningLab.economy(purchases).avail;')
patch('function purchasePoints(tx) {','function purchasePoints(tx) { if(window.VkachAwakeningLab)return VkachAwakeningLab.economy(tx.list(\'buys\'),tx.get(VkachAwakeningLab.PATH));')
patch("if(abyssBalance(tx.get('cfg/abyss-economy'),purchases)<offer.cost)return 'Не хватает Эссенции Бездны.';", "if(p.avail<offer.cost)return 'Не хватает Осколков судьбы.';")
patch("currency:'abyss',room:room,level:offer.level", "currency:'shards',room:room,level:offer.level")
patch("return {level:next,cost:next===2?5:12,rank:Math.max(base+(next===3?3:0),next===2?3:8),name:citadelRenovations[room][next-2]};","var offer=VkachNewAwakening.roomOffer(room,next);return offer?{...offer,name:citadelRenovations[room][next-2]}:null;")

patch("'Построено: '+offer.name+'. Потрачено эссенций: '","'Построено: '+offer.name+'. Потрачено осколков: '")
patch("'Эссенция Бездны: '+essence+'. Ядра души сохранены для «Воспоминаний».'","'Осколки судьбы: '+essence+'. Только игровые улучшения.'")
patch("+' ЭССЕНЦИЙ'", "+' ОСКОЛКОВ'")
patch("+' эссенций.'", "+' осколков.'")
patch('  function buy(it) {','  function buy(it) { if(window.VkachAwakeningLab)return;')
patch('  function destinyGrowth(today,capital,progress){','  function destinyGrowth(today,capital,progress){ if(window.VkachAwakeningLab)return VkachAwakeningLab.tree(today,capital);')
patch('      var smoking=VkachChainsUI.todayStatus();','      var smoking=null;')
patch("tasks:'Задания '+idx.filter(function(i){return Boolean((item.q||[])[i]);}).length+'/'+idx.length,", "tasks:'Осколки '+VkachAwakeningLab.economy().avail,")
patch("steps:'Шаги '+(item.steps==null?'—':fmt(item.steps))", "steps:'Шаги '+(VkachAwakeningLab.state()?.days[day]?.steps??'—')")
patch("VkachChainsUI.mountQuick(home,dock);", "/* smoking quick entry disabled in laboratory */")
patch("VkachChainsUI.connect(db, enqueue, requestProfileRender, function(){window.__citadelShell?.refreshToday();});", "/* active smoking data not subscribed in laboratory */")
patch("var pinsKey=uiPrefix+'citadel.pins.v1',pins=['food','today','money','chains'];", "destinations=destinations.filter(function(x){return x[0]!=='chains';});var pinsKey=uiPrefix+'citadel.pins.v1',pins=['food','today','money','goals'];")
patch("items.forEach(function(entry){navAction(entry,content,false);});allFunctions.appendChild(group);", "items.filter(function(entry){return entry[0]!=='chains';}).forEach(function(entry){navAction(entry,content,false);});allFunctions.appendChild(group);")
patch("else if(id==='chains')citadelNavigate('today','chains-daily');", "else if(id==='chains')return;")
patch('  function renderDiet() {', '  function renderDiet() { if(window.VkachAwakeningLab){VkachAwakeningLab.renderBody(food.summary(dkey(new Date())));return;}')
patch("if(loaded)abyssSchedule();", "if(loaded&&!window.VkachAwakeningLab)abyssSchedule();")
patch("var p=pointsInfo();shellStatus.textContent=", "var p=pointsInfo();shellStatus.textContent=") # checked stable anchor
# Keep the existing transaction editor and use its records for the new savings projection.
patch('  function renderMoney() {', '  function renderMoney() { if(window.VkachAwakeningLab)VkachAwakeningLab.renderFinance();')
patch('<div id="chronicle-entries"></div>', '<button type="button" id="awakening-prologue-replay">Пересмотреть пролог · Враг в отражении</button><div id="awakening-moments-archive"></div><div id="chronicle-entries"></div>')
patch('  function chronicleText(event){', "  function chronicleText(event){ if(event.kind==='awakening')return VkachAwakeningLab.chronicleText(event.entry);")
patch('    chronicle.showModal();', '''    if(window.VkachAwakeningLab){
      var framesOnly=chronicleDays.filter(function(day){return day.frame;}).map(function(day){return {date:day.date,frame:day.frame,events:[]};});
      var byDay=new Map(framesOnly.map(function(day){return [day.date,day];}));
      VkachAwakeningLab.chronicle().forEach(function(entry){if(!byDay.has(entry.day))byDay.set(entry.day,{date:entry.day,frame:null,events:[]});byDay.get(entry.day).events.push({kind:'awakening',entry:entry});});
      chronicleDays=Array.from(byDay.values()).sort(function(a,b){return b.date.localeCompare(a.date);});
      var filter=$('chronicle-filter');if(!filter.querySelector('option[value=awakening]')){var choice=el('option',null,'Новое Пробуждение');choice.value='awakening';filter.appendChild(choice);}filter.value='all';
    }
    chronicle.showModal();
    $('awakening-prologue-replay').onclick=function(){VkachAwakeningLab.openPrologue();};VkachAwakeningMomentsLab.renderArchive($('awakening-moments-archive'));''')
# Existing achievement collection and profile showcase receive the new earned seals.
patch("    return rows.sort(function(a,b){return b.date.localeCompare(a.date)||a.id.localeCompare(b.id);});", "    if(window.VkachAwakeningLab)rows.push(...VkachAwakeningLab.achievementRows());return rows.sort(function(a,b){return b.date.localeCompare(a.date)||a.id.localeCompare(b.id);});")
patch('!!window.__COS_ALL,previews]);','!!window.__COS_ALL,previews,window.VkachAwakeningLab?.state()?.seals,window.VkachAwakeningLab?.visualLedger()]);')
# Keep the original tree geometry and persist unlocked nodes in existing lab ledger.
g=g.replace('VkachAscension.view(', 'VkachAwakeningLab.treeRows(')
patch('    if(ascensionBusy||!VkachAscension.reached(ledger,progress).length)return;', '    if(window.VkachAwakeningLab){VkachAwakeningLab.reconcileTree();return;}if(ascensionBusy||!VkachAscension.reached(ledger,progress).length)return;')
# Lab-only legacy copy and storage cleanup; do not alter original source or deployed edition.
for key in ['achSeen','bodySeen','look','lvlSeen','msum','plan.citadel.maxRank.v1','plan.shell.classic.v1','trialSeen','wsum']:
    for op in ['getItem','setItem','removeItem']:
        g=g.replace("localStorage."+op+"('"+key+"'", "localStorage."+op+"('plan.awakening-lab."+key+"'")
patch('  function renderHourglass() {','  function renderHourglass() { if(window.VkachAwakeningLab)return;')
g=g.replace('Вчерашнее испытание осталось незавершённым. Штраф учтён в основном пути; сегодня начни посильно.','Сегодня можно начать посильно; заслуженный прогресс сохранён.')
g=g.replace("line+=' На неделе: английский '+engWeek(mondayKey(day))+' / 7, питание '+kcalWeek(mondayKey(day))+' / 7.';", "line+=' Не нужно наверстывать пропущенные дни.';")
g=g.replace("line+=' '+(current.done===current.total?'Все основные записи сегодняшнего дня завершены.':'В сегодняшних записях выполнено '+current.done+' из '+current.total+' дел.');","line+=' Каждая сохранённая отметка становится частью пути.';")
g=g.replace("text='Летопись недели: английский '+engWeek(mk)+' / 7, питание '+kcalWeek(mk)+' / 7. Взвешивание и шаги — в хронике.';", "text='Архив хранит события твоего пути. Личный дневник открывается отдельно.';")
g=g.replace("text='Книга дня: '+done+' / '+idx.length+' основных дел. Отмечай выполненное в заданиях Заклятия.';", "text='Здесь можно свериться с сегодняшним ритмом и вечерними ритуалами.';")
g=g.replace("status.textContent=p?'Ядра души '+p.avail+' · Эссенция '+abyssBalance(S.abyss):", "status.textContent=p?'Осколки судьбы: '+p.avail:")
# Make the room panels read the same new state instead of legacy English, smoking and calorie quotas.
patch('  function roomRituals(history){','  function roomRituals(history){ if(window.VkachAwakeningLab)return VkachAwakeningLab.roomRituals(history);')
patch('  function roomProjectTasks(){','  function roomProjectTasks(){ if(window.VkachAwakeningLab)return VkachAwakeningLab.roomTasks();')
patch('  function roomFinanceGoals(){','  function roomFinanceGoals(){ if(window.VkachAwakeningLab)return VkachAwakeningLab.roomSavings();')
patch('    toggleRitual:function(index){','    toggleRitual:function(index){ if(window.VkachAwakeningLab)return VkachAwakeningLab.toggleRoomRitual(index);')
patch("      var day=dkey(new Date()),goal=forgeGoal('goal-study');", "      var day=dkey(new Date()),goal=forgeGoal('goal-study');if(window.VkachAwakeningLab){var profile=VkachAwakeningLab.state();return {goal:'Путь Знаний',task:profile?.phases.reading?'Сегодня прочитано: '+VkachNewAwakening.plan(profile,day).readingPages+' стр.':'Чтение откроется после адаптации и твоего согласия.'};}")
patch("      var item=S.days[date],value=null,approximate=false;", "      var item=S.days[date],value=null,approximate=false;if(window.VkachAwakeningLab&&['activity','habits','tasks','aspects','smoking'].includes(metric)){value=VkachAwakeningLab.roomValue(metric,date);return Number.isFinite(value)?[{date:date,value:value,approximate:false}]:[];}")
patch('  function toggleQ(i) {','  function toggleQ(i) { if(window.VkachAwakeningLab)return;')
patch('  function setTier(i, key, m) {','  function setTier(i, key, m) { if(window.VkachAwakeningLab)return;')
g=g.replace("$('quest-progress').textContent=idx.filter(function(i){return !!(record.q||[])[i];}).length+' / '+idx.length;", "$('quest-progress').textContent='Сегодня';")
# Rename old navigation to the in-game wallet. Old controls remain inert because
# legacy game listeners still reference their IDs; they cannot be clicked.
g=g.replace('Воспоминания','Казна').replace('ВОСПОМИНАНИЯ','КАЗНА').replace("['shop','Память']","['shop','Казна']")
g=g.replace('Ядра души','Осколки судьбы').replace('ЯДРА ДУШИ','ОСКОЛКИ СУДЬБЫ')
g=g.replace('Эссенция Бездны','Осколки судьбы')
css='''<style>.na-legacy,#room-reminders,#hg,#chains-settings-open,#chains-goal,#chains-profile,#chains-daily,#diet-sum,#diet-sum+.note,#citadel-trial,#citadel-daily-list,#citadel-weekly-list,#citadel-weekly-count{display:none!important}.na-panel{padding:10px 0;color:#e1d6e8;font:15px system-ui}.na-panel h3{margin:8px 0 10px;font:20px Georgia,serif;color:#e7cca8}.na-group{border:1px solid #604b74;border-radius:12px;padding:10px;margin:10px 0;background:#20192a}.na-group summary{font-weight:600;color:#cdb4e6;padding:6px;cursor:pointer}.na-button{color:inherit;background:#291e36;border:1px solid #785f91;border-radius:8px;padding:9px 12px;min-height:44px;font:inherit;margin:3px}.na-button[aria-pressed=true]{color:#ccedc8;border-color:#94bd8e;background:#283b32}.na-full{display:block;width:100%;text-align:left}.na-panel label{display:block;margin:10px 0;color:#cdbbd6}.na-panel input,.na-panel textarea{width:100%;font:inherit;background:#21182c;border:1px solid #6c5485;color:#f0e5f4;border-radius:8px;padding:10px;box-sizing:border-box}.na-panel select{width:100%;font:inherit;background:#21182c;color:#f0e5f4;border:1px solid #6c5485;border-radius:8px;padding:10px}.na-calendar{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;text-align:center}.na-calendar .na-button{min-width:0;padding:4px 1px;margin:0;font-size:12px}.na-calendar span{font-size:12px;padding:4px}.na-panel textarea{min-height:155px;resize:vertical}.na-row{display:flex;flex-wrap:wrap;gap:3px}.na-muted{font-size:13px;color:#c7b5cf;line-height:1.55}.na-clock{text-align:center;border:1px solid #765999;background:radial-gradient(ellipse,#4a3265,#17121f);font-size:44px;border-radius:18px;padding:28px;font-variant-numeric:tabular-nums}.na-status{color:#e5ba9f;padding:5px}</style>'''
patch('</head>',css+'</head>')
g=g.replace('ТЕСТОВАЯ ВЕРСИЯ · Отдельные сохранения','ЛАБОРАТОРИЯ НОВОГО ПРОБУЖДЕНИЯ · Только синтетика')
# Guard before all app scripts. If mistakenly opened remotely, replace document
# immediately. The local adapter and database also check configuration/origin.
patch('<script src="config.js"></script>', '<script>if(!["localhost","127.0.0.1"].includes(location.hostname)){document.open();document.write("<!doctype html><title>Local test only</title><p>Local test only</p>");document.close();throw Error("Local test only");}</script><script src="config.js"></script>')
# One shared sprite, wardrobe and portrait pipeline; only the lab changes.
patch('  function paintSprite(canvas, arr) {', """  window.__awakeningPrologueSprite=function(){return window.__awakeningMomentSprite();};
  window.__awakeningMomentRoomLevel=function(room){return citadelRoomLevel(room);};
  window.__awakeningMomentItem=function(scene){
    var key=scene.item;
    if(scene.collectionKind==='decor'&&Object.hasOwn(ROOM_ITEMS,key)){
      var prop=shelterArt(key),it=ROOM_ITEMS[key];
      var visual=document.createElement('span');visual.className='ap-item-art shelter-icon';
      visual.style.aspectRatio=(it.w||24)+' / '+(it.h||24);
      visual.appendChild(prop);return visual;
    }
    if(scene.collectionKind==='cosmetics'&&Object.hasOwn(COS,key)){
      var it=COS[key],cat=it.cat;
      if(cat==='aura')return auraPreview(it);
      if(cat==='frame')return framePreview(it);
      if(interfaceCategory(cat))return interfacePreview(cat,it);
      if(cat==='bg'){var url=lookLandscape(it.key);if(url){var img=document.createElement('img');img.className='ap-item-landscape';img.src=url;return img;}}
    }
    return null;
  };
  window.__awakeningMomentTree=function(){
    var source=document.querySelector('#destiny-world .destiny-world-art');
    if(!source?.querySelector('.destiny-heart-tree'))return null;
    var copy=source.cloneNode(true),ids=new Map();
    copy.setAttribute('viewBox','0 0 800 900');copy.setAttribute('aria-hidden','true');copy.removeAttribute('role');copy.removeAttribute('aria-label');
    copy.querySelectorAll('[id]').forEach(function(n){ids.set(n.id,'ap-'+n.id);n.id='ap-'+n.id;});
    copy.querySelectorAll('*').forEach(function(n){
      Array.from(n.attributes).forEach(function(a){var value=a.value.replace(/url\\(#([^)]*)\\)/g,function(m,id){return ids.has(id)?'url(#'+ids.get(id)+')':m;});if(value!==a.value)n.setAttribute(a.name,value);});
      n.removeAttribute('tabindex');n.removeAttribute('role');n.removeAttribute('aria-label');
    });
    return copy;
  };
  window.__awakeningMomentLabel=function(id){return VkachAwakeningWardrobe.byId(id)?.name||COS[id]?.n||ROOM_ITEMS[id]?.n||allItems().find(x=>x.id===id)?.name||'';};
  window.__awakeningMomentSprite=function(event){
    var prior=bodyShapeNow,priorGrid=g;
    try{bodyShapeNow=bodyShape();var items=allItems(),ids=outfitIds(),gift=event?.kind==='garment'?itemById(items,event.item):event?.kind==='wardrobe'?items.find(x=>x.tier===event.level&&x.slot==='outer')||items.find(x=>x.tier===event.level&&x.slot==='top'):null;
      if(gift)ids=Object.assign({},ids,{[gift.slot]:gift.id});
      return {width:W,height:H,pixels:buildSprite(outfitFrom(items,ids))};}
    finally{bodyShapeNow=prior;g=priorGrid;}
  };
  function paintSprite(canvas, arr) {""")
patch('  function allItems() {','  function allItems() { if(window.VkachAwakeningLab)return VkachAwakeningLab.clothingItems(BUILTIN,S.wardrobe,SHAPE_C);')
patch('  function outfitIds() {','  function outfitIds() { if(window.VkachAwakeningLab)return VkachAwakeningLab.clothingOutfit(S.outfit);')
patch("top: itemById(list, ids.top) || BUILTIN[0],","top: itemById(list, ids.top) || VkachAwakeningWardrobe.byId(VkachAwakeningWardrobe.DEFAULT.top),")
patch("bottom: itemById(list, ids.bottom) || BUILTIN[3],","bottom: itemById(list, ids.bottom) || VkachAwakeningWardrobe.byId(VkachAwakeningWardrobe.DEFAULT.bottom),")
patch('  function equipItem(slot,id){','  function equipItem(slot,id){ if(window.VkachAwakeningLab)return VkachAwakeningLab.equipClothing(slot,id);')
patch('  function renderWardrobe() {','  function renderWardrobe() { VkachAwakeningLab.reconcileClothing();VkachAwakeningLab.renderClothing();')
patch('var key = JSON.stringify([ids, bodyShapeNow, list.map(function (i) { return i.id; })]);','var key = JSON.stringify([ids, bodyShapeNow, list.map(function (i) { return i.id; }),VkachAwakeningLab.clothingStage()]);')
patch("btn.type = 'button';btn.disabled=wardrobeSaving;btn.dataset.item=it.id;","btn.type = 'button';btn.disabled=wardrobeSaving||VkachAwakeningLab.clothingStage()<2;btn.dataset.item=it.id;")
patch("        if(it.reward){btn.classList.add('is-achievement-reward');","        if(it.rarity){btn.dataset.rarity=it.rarity;btn.appendChild(el('small','wardrobe-reward',VkachAwakeningLab.rarityName(it.rarity)));} if(it.reward){btn.classList.add('is-achievement-reward');")
patch('    drawSocks();','''    drawSocks();
    if(o.bottom.detail==='rag'){
      rect(6,48,13,48,C.skin2);rect(18,48,25,48,C.skin2);rect(4,49,13,50,C.skin);rect(18,49,27,50,C.skin);span(50,4,13,C.skin2);span(50,18,27,C.skin2);
      [[5,44],[5,45],[6,46],[14,45],[17,46],[26,45],[25,46]].forEach(function(q){px(q[0],q[1],null);});span(43,8,11,C.skin2);px(9,44,C.skin);
    }
    if(o.top.detail==='rag'&&!o.outer){
      [[2,25],[2,26],[3,31],[4,32],[29,27],[28,28],[26,32],[6,31],[8,31],[9,30],[23,31]].forEach(function(q){px(q[0],q[1],null);});
      span(24,12,15,C.skin2);px(13,25,C.skin);span(28,19,21,o.top.c.shade);px(20,29,o.top.c.alt);
    }
    if(o.outer?.detail){var accent=o.outer.c.btn;
      for(var yy=19;yy<=43;yy+=3){px(12,yy,accent);px(19,yy,accent);}
      if(['silver','royal','rune'].includes(o.outer.detail)){
        for(var yy=35;yy<=43;yy+=2){px(7,yy,accent);px(24,yy,accent);}
        span(42,8,11,accent);span(42,20,23,accent);
      }
      if(o.outer.detail==='royal'){span(17,8,12,accent);span(17,19,23,accent);px(9,18,accent);px(22,18,accent);}
    }''')
# Existing appearance and room art now read permanent original-only collection receipts.
patch('  function unlockedCos() {','  function unlockedCos() { if(window.VkachAwakeningLab)return VkachAwakeningLab.visualCosmetics();')
patch('  function shelterSync() {','  function shelterSync() { if(window.VkachAwakeningLab){VkachAwakeningLab.reconcileCollections();return;}')
patch('  function roomOwned() {','  function roomOwned() { if(window.VkachAwakeningLab)return []; /* placement is controlled in the Citadel collection */')
g=g.replace('VkachShelter.active(S.shelter,','VkachShelter.active(VkachAwakeningLab.visualShelter(S.shelter),')
patch('    var saved = VkachShelter.state(S.shelter);','    var saved = VkachAwakeningLab.visualShelter(S.shelter);')
patch('        var saved = tx.get(VkachShelter.path);','        var ledger=tx.get(VkachAwakeningCollection.PATH);if(!VkachAwakeningCollection.valid(ledger,tx.get(VkachAwakeningLab.PATH)))return false;var saved=VkachAwakeningCollection.shelter(ledger,tx.get(VkachShelter.path));')
patch('  function setLook(cat, id) {','  function setLook(cat, id) { if(window.VkachAwakeningLab&&VkachAwakeningLab.collectionCategory(cat)){VkachAwakeningLab.equipVisual(cat,id||"").then(function(ok){if(!ok)toast("Это оформление ещё не открыто.");});return;}')
patch("    var nx = Object.assign({}, S.look || cachedLook || {});","    var nx = VkachAwakeningCollection.look(VkachAwakeningLab.visualLedger(),S.look || cachedLook || {});")
patch('  function renderLook() {','  function renderLook() { VkachAwakeningLab.renderVisualProgress();')
patch("    db.doc(VkachShelter.path).onSnapshot", "    db.doc(VkachAwakeningCollection.PATH).onSnapshot(function(){requestProfileRender();},dbErr);\n    db.doc(VkachShelter.path).onSnapshot")
g=g.replace("['cfg/look','cfg/outfit','cfg/citadel','cfg/realm-achievements'","['cfg/awakening-collection','cfg/shelter-items','cfg/look','cfg/outfit','cfg/citadel','cfg/realm-achievements'")
# Do not show raw unearned IDs or advertise collections that do not exist yet.
g=g.replace('Коллекция пока пуста.','Коллекция пока пуста. Предметы появятся за рубежи Пробуждения.')
# Narrative and lighting are a projection of earned stages, not daily scores.
patch('</head>', '<link rel="stylesheet" href="new-awakening-atmosphere.css"><link rel="stylesheet" href="new-awakening-prologue.css"><link rel="stylesheet" href="new-awakening-progress.css"></head>')
patch('function citadelPublicInfo(id){', 'function citadelPublicInfo(id){if(window.VkachAwakeningLab)return citadelRoomOpen(id)?VkachAwakeningLab.ambientRoom(id,citadelRoomLevel(id)):"Помещение ещё не открыто.";')
patch('function citadelObjectContext(){', 'function citadelObjectContext(){if(window.VkachAwakeningLab)return " "+VkachAwakeningLab.ambientRoom(citadelSelected,citadelRoomLevel(citadelSelected));')
patch("text+=' '+person.name+': '+replies[person.key];", "text+=' '+person.name+': «'+VkachAwakeningLab.ambientResident(person.key,citadelNpcState(person).mode)+'»';")
patch("function citadelNpcObserve(){", "function citadelNpcObserve(){if(window.VkachAwakeningLab){citadelNpcPrevious=null;citadelNpcEvents={};return;}")
patch('function citadelNpcProgress(){', 'function citadelNpcProgress(){if(window.VkachAwakeningLab)return {day:dkey(new Date())};')
a=g.index(' var event=citadelNpcEvents[key];if(event&&event.until>Date.now())')
b=g.index(" document.querySelectorAll('.citadel-interior-stage .citadel-person').forEach",a)
g=g[:a]+" line+=' '+VkachAwakeningLab.ambientResident(key,state.mode);\n"+g[b:]
patch('function citadelNpcTask(person){','function citadelNpcTask(person){if(window.VkachAwakeningLab)return VkachAwakeningLab.ambientRoute(person.key);')
g=g.replace('citadelNavigate(task.tab,task.focus);','VkachAwakeningLab.openAmbientRoute(person.key);')
patch('function citadelRoomJournal() {', """function citadelRoomJournal() {
 if(window.VkachAwakeningLab){if(!citadelRoomOpen(citadelSelected))return;var route=VkachAwakeningLab.ambientRoute(citadelSelected);$('citadel-room-journal').textContent=VkachAwakeningLab.ambientRoom(citadelSelected,citadelRoomLevel(citadelSelected));var b=$('citadel-room-journal-open');b.textContent='ОТКРЫТЬ · '+route.label;b.onclick=function(){VkachAwakeningLab.openAmbientRoute(citadelSelected);};return;}""")
patch("info.intro;$('citadel-activity-feedback')", "VkachAwakeningLab.ambientRoom(citadelSelected,citadelRoomLevel(citadelSelected));$('citadel-activity-feedback')")
patch("citadelRoomJournal();if(!$('citadel-interior').hidden)", "citadelRoomJournal();VkachAwakeningLab.renderAtmosphere(citadelSelected,p.L);if(!$('citadel-interior').hidden)")
patch("citadelRenderBuilding();citadelPositionInteriorResidents();", "citadelRenderBuilding();VkachAwakeningLab.renderAtmosphere(citadelSelected,pointsInfo().L);citadelPositionInteriorResidents();")
patch("function citadelActivityMessage(type){", "function citadelActivityMessage(type){if(type==='appearance')return 'Твой облик меняется вместе с заработанными ступенями гардероба.';if(type==='status')return 'Текущий ранг '+pointsInfo().L+' · '+VkachAwakeningAtmosphere.label(VkachAwakeningLab.ambientState().stage);")
patch("var host=$('citadel-npc-actions');if(host.dataset.person===key)return;host.dataset.person=key;", "var host=$('citadel-npc-actions'),routeSignature=key+'|'+citadelNpcTask(person).label;if(host.dataset.person===routeSignature)return;host.dataset.person=routeSignature;")
patch("if(citadelActivityRenderedRoom===citadelSelected&&$('citadel-activity-rank').textContent===rankText)return;", "if(citadelActivityRenderedRoom===citadelSelected&&$('citadel-activity-rank').textContent===rankText){$('citadel-activity-text').textContent=VkachAwakeningLab.ambientRoom(citadelSelected,citadelRoomLevel(citadelSelected));return;}")
patch("var frame=VkachWorldHistory.observation({","var ambient=VkachAwakeningLab.ambientState();var frame=VkachWorldHistory.observation({awakening:[ambient.stage,ambient.phase],")
patch("activity:VkachWorldHistory.activity(day,docs['days/'+day]?.d,docs['per/'+day]?.d,now),","activity:VkachAwakeningLab.ambientHistoryActivity(day),")
patch("weight:weight?{date:weight.date,kg:Number(weight.kg)}:null","weight:null")
patch("    var tree=VkachWorldHistory.treeState(frame.tree);","    if(frame.awakening)details.appendChild(el('p','chronicle-awakening',VkachAwakeningAtmosphere.label(frame.awakening[0])+' · '+VkachAwakeningAtmosphere.phaseLabel(frame.awakening[1])));var tree=VkachWorldHistory.treeState(frame.tree);")
# Connect all active presentation/entry points to the new profile.
patch('  function forgeOpen(fromShortcut){','  function forgeOpen(fromShortcut){ if(window.VkachAwakeningLab){VkachAwakeningLab.openForge();return;}')
patch('  function forgeSave(toggle){','  function forgeSave(toggle){ if(window.VkachAwakeningLab)return;')
patch('  function forgeAwardsSync(){','  function forgeAwardsSync(){ if(window.VkachAwakeningLab)return;')
patch('  function weeklySummary() {','  function weeklySummary() { if(window.VkachAwakeningLab)return;')
patch('  function trialAdd(k, key, d) {','  function trialAdd(k, key, d) { if(window.VkachAwakeningLab)return;')
patch('  function renderGlobal() {','  function renderGlobal() { if(window.VkachAwakeningLab)return;')
patch("    $('profile-essence').textContent=String(abyssBalance(S.abyss));","    $('profile-essence').textContent=String(p.earned||0);")
patch('<small>Эссенция</small><b id="profile-essence">','<small>Всего заработано</small><b id="profile-essence">')
patch("    $('profile-days').textContent=String(days);","    if(window.VkachAwakeningLab){var facts=VkachAwakeningWorld.facts(VkachAwakeningLab.state(),dkey(new Date()));days=facts.active.length;checks=facts.checks;} $('profile-days').textContent=String(days);")
patch("    var week=$('profile-week'),today=dkey(new Date()),total=0;clear(week);","    var week=$('profile-week'),today=dkey(new Date()),total=0;clear(week);")
patch("      var day=el('div','profile-day'+(key===today?' is-today':'')),label=", "      if(window.VkachAwakeningLab){var aw=VkachAwakeningLab.state()?.days[key];record={steps:aw?.steps};done=Object.values(aw?.rituals||{}).filter(Boolean).length+Number(!!aw?.meditationSeconds)+Number(!!Object.keys(aw?.workouts||{}).length)+Number(!!aw?.steps);active=Array(done).fill(0);total+=done;} var day=el('div','profile-day'+(key===today?' is-today':'')),label=")
patch("var signature=JSON.stringify([lastGI.ach,S.fate]);if(fateBusy||signature===fateSignature)return;fateBusy=true;","var evidence=VkachAwakeningLab.fateEvidence();var signature=JSON.stringify([evidence,S.fate]);if(fateBusy||signature===fateSignature)return;fateBusy=true;")
patch("var achievements=Object.assign({},lastGI.ach);","var achievements=evidence;")
g=g.replace("JSON.stringify([lastGI.ach,S.fate])!==signature","JSON.stringify([VkachAwakeningLab.fateEvidence(),S.fate])!==signature")
patch("return JSON.stringify([dkey(new Date()),S.days,S.spont,Object.keys(S.legends&&S.legends.unlocked||{})]);","return JSON.stringify([dkey(new Date()),VkachAwakeningLab.worldFacts(),Object.keys(S.legends&&S.legends.unlocked||{})]);")
patch("marks:Object.keys(lastGI&&lastGI.ach||{}),cos:", "marks:VkachAwakeningLab.achievementRows().map(x=>x.id),cos:")
patch("return JSON.stringify([dkey(new Date()),keys.sort().map(function(k){return [k,records[k].d];})]);","return JSON.stringify([dkey(new Date()),VkachAwakeningLab.worldFacts(),keys.sort().map(function(k){return [k,records[k].d];})]);")
patch("    var rooms=citadelRooms.filter(function(id){return citadelRoomOpen(id);}).map(function(id){","    if(window.VkachAwakeningLab){quests=VkachAwakeningLab.searchRows().filter(x=>x.tab!=='goals').map(x=>section(x.tab,x.label,'Задание'));goals=VkachAwakeningLab.searchRows().filter(x=>x.tab==='goals').map(x=>section('goals',x.label,'Цель'));} var rooms=citadelRooms.filter(function(id){return citadelRoomOpen(id);}).map(function(id){")
g=g.replace("done+' / '+active.length),bar=el('i','profile-day-bar')","String(done)),bar=el('i','profile-day-bar')").replace("key+': задания '+done+' из '+active.length+', шаги '","key+': отметки '+done+', шаги '").replace("key+' · '+done+' / '+active.length+' заданий · '","key+' · '+done+' отметок · '")
g=g.replace("label:'ПРОВЕРИТЬ ИСПЫТАНИЕ',tab:'today',focus:'trialbox'","label:'ПЛАН НА СЕГОДНЯ',tab:'today'").replace("label:'К ВОСПОМИНАНИЯМ'","label:'К КАЗНЕ'")
g=g.replace("smoking:smoking?'Сигареты '+smoking.count+'/'+smoking.limit:'Сигареты —',","smoking:'',")
g=g.replace('Эссенцией Бездны. Осколки судьбы остаются для «Воспоминаний».','Осколками судьбы.').replace('Эссенцию Бездны; ядра души остаются для Воспоминаний.','Осколки судьбы.').replace('общего запаса ядер души','общего запаса осколков судьбы').replace('Казна хранит Эссенцию Бездны','Казна хранит Осколки судьбы')
g=g.replace("' Осколки судьбы — для «Воспоминаний». Для обустройства: '+abyssBalance(S.abyss)+' Эссенции Бездны.'","' Осколки используются только для игровых улучшений.'")
g=g.replace("'Свободно ядер души: '","'Доступно осколков: '").replace("' эссенций. Осмотр ничего не списывает.'","' осколков. Осмотр ничего не списывает.'").replace("свободно ядер души: ","доступно осколков: ")

g=g.replace('plan.android-test.','plan.awakening-lab.')
page.write_text(g)
conf=out/'config.js';conf.write_text(conf.read_text()+'\nwindow.PLAN_CONFIG.awakeningLab=true;\n')
db=out/'localdb.js';s=db.read_text().replace("var PREFIX = CFG.testMode ? 'plan.android-test.' : 'plan.';","if(!CFG.awakeningLab||!CFG.testMode||CFG.cloudEnabled!==false||CFG.clientId||!['localhost','127.0.0.1'].includes(location.hostname))return;\n  var PREFIX = 'plan.awakening-lab.';");s=s.replace('  window.PlanSync = {', '  window.PlanAwakeningLabDB = Object.freeze({read:function(){if(!navigator.locks||upgradeBlocked||loadConflict())return Promise.reject(storageError());return exclusive(persistedDocs);}});\n  window.PlanSync = {')
s=s.replace('  function applyImport(incoming, restore, expected) {','  function applyImport(incoming, restore, expected) { return Promise.reject(new Error(\'В лаборатории импорт в активный профиль отключён. Используй репетицию нового старта.\')); }\n  function oldApplyImport(incoming, restore, expected) {')
db.write_text(s)
m=out/'manifest.json';manifest=json.loads(m.read_text());manifest.update(name='Вкач · Лаборатория',short_name='Вкач LAB',id='./awakening-lab');m.write_text(json.dumps(manifest,ensure_ascii=False))
# Quick estimate import is a draft in the same food editor, never a new ledger.
food_ui=out/'food-ui.js';food_code=food_ui.read_text()
anchor='      } else body.append(complete);'
assert food_code.count(anchor)==1
food_code=food_code.replace(anchor,anchor+'''
      if(!compact()){const quick=element('details',null,'food-entry');
      quick.append(element('summary','Добавить расчёт КБЖУ из ChatGPT'));
      quick.append(element('p','Вставь подтверждённый расчёт. Все значения — на всю указанную порцию; запись будет приблизительной.'));
      const kindSelect=element('select');kindSelect.setAttribute('aria-label','Приём пищи для расчёта');
      for(const [kind,label] of Object.entries(model.kinds)){const opt=element('option',label);opt.value=kind;kindSelect.append(opt);}
      const raw=element('textarea');raw.setAttribute('aria-label','Расчёт КБЖУ JSON');raw.maxLength=40000;raw.rows=4;
      raw.placeholder='[{"name":"Название","grams":100,"kcal":120,"protein":5,"fat":4,"carbs":16}]';
      quick.append(kindSelect,raw,button('Открыть черновик расчёта',()=>{
        try{const items=VkachNewAwakening.parseMealEstimate(raw.value).map(x=>model.position({...x,id:model.makeId()}));editorFor(day,kindSelect.value,items);}catch(e){report('Проверь формат расчёта: '+e.message);}
      }));body.append(quick);}
''')
# The estimate parser is local; remove remaining-target language from the lab food summary.
food_code=food_code.replace("""      if (view.kcal != null) {
        const rest = goal() - view.stats.metrics.kcal.sum;
        const estimate = view.stats.counts.estimate ? '≈ ' : '';
        total.append(element('p', (rest >= 0 ? 'Осталось ' : 'Сверх цели ') + estimate + format.format(Math.abs(rest)) + ' ккал'));""", """      if (view.kcal != null) {
        total.append(element('p', 'Это информационная запись, не оценка дня.'));""")
food_ui.write_text(food_code)
# Lab-only room UI removes the old smoking chart and consecutive-day pressure.
room_ui=out/'room-workspace.js';room_code=room_ui.read_text()
room_code=room_code.replace(", ['smoking', 'Разрыв оков', 'сиг.']", "")
room_code=room_code.replace("heading.append(node('strong',item.label),node('p','Серия: ' + item.streak + ' дн.','hint'));","heading.append(node('strong',item.label));")
room_code=room_code.replace("if (room === 'rest') recovery();","if (room === 'rest') {window.VkachAwakeningLab?.renderClothingGift(body);recovery();}")
room_ui.write_text(room_code)
# Keep laboratory onboarding and weather preferences scoped to the lab, not Android test.
guide=out/'awakening.js';r=guide.read_text().replace('plan.android-test.','plan.awakening-lab.')
r=r.replace("['today', 'Испытания Заклятия', '#trialbox .trial, #d-today', 'Если Заклятие назначило Испытание, оно появится над делами дня с таймером и действующими правилами. Если сейчас там тихо — продолжай свой путь. Обучение не назначает и не выполняет Испытания.']","['today', 'Хранитель Равновесия', '#today .na-panel', 'Ритм можно облегчить. Новые нагрузки открываются только по готовности; пропуски не отнимают прогресс.']")
r=r.replace('Восстановление заменяет записи — проверяй копию на отдельном тестовом профиле.','В лаборатории восстановление проверяется только на отдельной искусственной истории.')
guide.write_text(r)
weather=out/'citadel-weather.js';weather.write_text(weather.read_text().replace('plan.android-test.','plan.awakening-lab.'))
# Adapt only the generated world modules; preserve IDs, artwork and reveal machinery.
realm=out/'realm-achievements.js';r=realm.read_text()
r=r.replace("r.currency==='abyss'","r.currency==='shards'")
r=r.replace("test:s=>s.activeRun>=7","test:s=>s.active>=7").replace('Семь огней подряд','Семь огней').replace('Из ежедневных дел сложилась непрерывная цепочка.','Разные дни сохранили след привычек.')
r=r.replace("s.calorieDays>=14&&s.foodDays>=7","s.reviewWeeks>=3&&s.foodDays>=7").replace('Ты придерживался своей нормы и вёл записи питания.','Ты возвращался к обзору самочувствия и питания.')
r=r.replace("s.weightWeeks>=4&&s.weightChange>=1","s.weightWeeks>=4").replace('Журнал измерений сохранил изменение за несколько недель.','Журнал измерений сохранил несколько недель наблюдений.')
r=r.replace("test:s=>s.chains","test:s=>s.returned").replace('«Разрыв Оков» сохранил твою длительную серию.','Ты добровольно вернулся к привычкам после перерыва.')
r=r.replace('Отметки занятий английским в разные дни','Чтение и медитация в разные дни')
assert r.count('  return s;\n }')==1
r=r.replace('  return s;\n }',"  return root.VkachAwakeningWorld.mysteries(tx.get('cfg/new-awakening-lab'),today,s,since);\n }")
assert r.count('return s;\n }')==1 # facts return is at end of line
r=r.replace('return s;\n }',"return root.VkachAwakeningWorld.realm(tx.get('cfg/new-awakening-lab'),today,s);\n }")
# Clothing, artwork and furnishings use their earned receipt ledgers in discovery proofs.
r=r.replace("s.dressed=['coat_camel','jacket_black','puffer_black','plaid_sherpa'].includes(outfit.outer)||!!(lookup[outfit.outer]&&lookup[outfit.outer].slot==='outer');",
"var wardrobeLedger=tx.get(root.VkachAwakeningWardrobe.PATH),resolved=root.VkachAwakeningWardrobe.resolve(root.VkachAwakeningWardrobe.validLedger(wardrobeLedger,tx.get('cfg/new-awakening-lab'))?wardrobeLedger:null,outfit);s.dressed=resolved.outer!=='none'||(resolved.top!==root.VkachAwakeningWardrobe.DEFAULT.top&&resolved.bottom!==root.VkachAwakeningWardrobe.DEFAULT.bottom);")
r=r.replace("s.customEquipped=['top','bottom','outer'].some(slot=>lookup[outfit[slot]]&&lookup[outfit[slot]].slot===slot&&!lookup[outfit[slot]].reward);",
"s.customEquipped=['top','bottom','outer'].filter(slot=>resolved[slot]!==root.VkachAwakeningWardrobe.DEFAULT[slot]).length>=2;")
r=r.replace("var look=tx.get('cfg/look')||{},marks=new Set", "var visual=tx.get(root.VkachAwakeningCollection.PATH);if(!root.VkachAwakeningCollection.valid(visual,tx.get('cfg/new-awakening-lab')))visual=null;var interior=root.VkachAwakeningCollection.shelter(visual||root.VkachAwakeningCollection.blank('unstarted'),tx.get(root.VkachShelter.path));s.decor=Object.values(interior.placements).filter(row=>row.room).length;var look=root.VkachAwakeningCollection.look(visual,tx.get('cfg/look')),marks=new Set")
r=r.replace("cos=new Set(proof.cos||[])","cos=new Set(Object.keys(visual?.cosmetics||{}))")
realm.write_text(r)
leg=out/'legends.js';r=leg.read_text()
r=r.replace('s.care>=83&&s.home>=31&&s.english>=47','s.care>=30&&s.training>=8&&s.mind>=14').replace('s.english>=137&&s.recon>=97&&s.cook>=61','s.mind>=45&&s.reviews>=8&&s.active>=60').replace('s.care>=191&&s.english>=173&&s.home>=73&&s.recon>=151','s.care>=90&&s.mind>=60&&s.training>=20&&s.reviews>=12')
r=r.replace("s=facts(tx.list('days'),today,tx.list('spont'))","s=root.VkachAwakeningWorld.echoes(tx.get('cfg/new-awakening-lab'),today)")
leg.write_text(r)
fate=out/'fate.js';r=fate.read_text()
import ast
pairs=[
 ["walk-3","care-3","walk-7","active-7","walk-14","foundation","walk-30","room"],
 ["training-3","first-breath","training-7","foundation","training-14","strength","training-30","keeper"],
 ["mind-3","inner-silence","mind-7","open-book","mind-14","first-book","mind-30","reading-month"],
 ["care-3","first-lines","care-7","foundation","care-14","journal-rhythm","care-30","keeper"],
 ["review-3","first-breath","review-7","foundation","review-14","return","review-30","keeper"]]
i=iter(pairs)
r,n=re.subn(r"parts:\[\[.*?\]\]",lambda m:'parts:'+json.dumps([nextRow[j:j+2] for j in range(0,8,2)] if (nextRow:=next(i)) else []),r,count=5)
assert n==5;fate.write_text(r)
# Keep the visual milestone in the existing historical observation, without raw weight.
history=out/'world-history.js';r=history.read_text();anchor="      hero:[count(input.rank),count(input.bodyStage),Math.round(input.shape*1000)],"
assert r.count(anchor)==1
r=r.replace(anchor,anchor+"\n      ...(Array.isArray(input.awakening)&&Number.isInteger(input.awakening[0])&&input.awakening[0]>=1&&input.awakening[0]<=5&&['breath','knowledge','strength','consolidation'].includes(input.awakening[1])?{awakening:input.awakening.slice(0,2)}:{}),")
# Higher observation schema fences an older writer from erasing the earned visual fields.
assert r.count("const version=treeState(frame?.tree)?2:1;")==2
r=r.replace("const version=treeState(frame?.tree)?2:1;","const version=frame?.awakening?3:treeState(frame?.tree)?2:1;")
r=r.replace("if(previous&&![1,version].includes(previous.version))return 'unsupported';","if(previous&&(![1,2,3].includes(previous.version)||previous.version>version))return 'unsupported';")
r=r.replace("[1,2].includes(row?.d?.version)","[1,2,3].includes(row?.d?.version)")
history.write_text(r)
sw=out/'sw.js';s=sw.read_text().replace("'plan-shell-'","'plan-awakening-lab-shell-'");s=s.replace('var SHELL = [','var SHELL = ["new-awakening.js", "new-awakening-reset.js", "new-awakening-start.js", "new-awakening-start-lab.js", "new-awakening-world.js", "new-awakening-wardrobe.js", "new-awakening-collection.js", "new-awakening-atmosphere.js", "new-awakening-atmosphere.css", "new-awakening-cinematic.js", "new-awakening-prologue.js", "new-awakening-prologue.css", "assets/awakening-foley/mirror.mp3", "assets/awakening-foley/clash.mp3", "assets/awakening-foley/fracture.mp3", "assets/awakening-foley/hammer.mp3", "assets/awakening-foley/door.mp3", "assets/awakening-foley/glow.mp3", "new-awakening-progress.js", "new-awakening-progress.css", "new-awakening-moments.js", "new-awakening-moments-lab.js", "new-awakening-lab.js", "new-awakening-sync-lab.mjs", "awakening-sync-client.mjs", ');s=s.replace("  var url = new URL(req.url);","  var url = new URL(req.url);\n  if(url.origin===location.origin && url.pathname==='/profile')return;");digest=hashlib.sha256((g+''.join((out/n).read_text() for n in ['new-awakening.js','new-awakening-reset.js','new-awakening-start.js','new-awakening-start-lab.js','new-awakening-world.js','new-awakening-wardrobe.js','new-awakening-collection.js','new-awakening-atmosphere.js','new-awakening-atmosphere.css','new-awakening-cinematic.js','new-awakening-prologue.js','new-awakening-prologue.css','new-awakening-progress.js','new-awakening-progress.css','new-awakening-moments.js','new-awakening-moments-lab.js','new-awakening-lab.js','new-awakening-sync-lab.mjs','awakening-sync-client.mjs','config.js','localdb.js','food-ui.js','room-workspace.js','realm-achievements.js','legends.js','fate.js','awakening.js','citadel-weather.js','world-history.js'])).encode()+b''.join(p.read_bytes() for p in sorted((out/'assets'/'awakening-foley').glob('*.mp3')))).hexdigest()[:10];s=re.sub(r"var VERSION = '[^']+';",f"var VERSION = '{digest}';",s,count=1);sw.write_text(s)
print('Built test-only awakening-lab; serve only from fresh localhost origin; no docs changes.')
