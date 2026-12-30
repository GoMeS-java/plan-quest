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
for name in ['new-awakening.js','new-awakening-reset.js','new-awakening-start.js','new-awakening-start-lab.js','new-awakening-lab.js']:
    shutil.copy(src/name,out/name)
shutil.copy(src/'new-awakening-sync-lab.mjs',out/'new-awakening-sync-lab.mjs')
shutil.copy(root/'cloud/awakening-candidate/sync-client.mjs',out/'awakening-sync-client.mjs')
page=out/'index.html'; g=page.read_text();
def patch(old,new):
    global g
    if g.count(old)!=1: raise RuntimeError(f'Expected exactly one patch anchor: {old[:120]} ({g.count(old)})')
    g=g.replace(old,new,1)
patch('<script src="localdb.js"></script>','<script src="localdb.js"></script><script src="new-awakening.js"></script><script src="new-awakening-reset.js"></script><script src="new-awakening-start.js"></script><script src="new-awakening-start-lab.js"></script><script src="new-awakening-lab.js"></script><script type="module" src="new-awakening-sync-lab.mjs"></script>')
patch("  function activeIdx(k) {", "  function activeIdx(k) { return []; /* laboratory disables legacy daily rules */ }\n  function oldActiveIdx(k) {")
patch('  function trialOf(k) {','  function trialOf(k) { return null; }\n  function oldTrialOf(k) {')
patch('    lastGI = GI;\n    Object.keys(GI.pts)', '    lastGI = GI;\n    if(window.VkachAwakeningLab)return VkachAwakeningLab.economy();\n    Object.keys(GI.pts)')
for fn,tab in [('renderToday','today'),('renderWeek','week'),('renderGoals','goals'),('renderShop','shop')]:
    refresh='VkachAwakeningLab.updateFood(food.summary(dkey(new Date())));' if tab=='today' else ''
    patch(f'  function {fn}() {{', f"  function {fn}() {{ if(window.VkachAwakeningLab){{{refresh}VkachAwakeningLab.render('{tab}');return;}}")
patch('function abyssReconcile(){','function abyssReconcile(){ if(window.VkachAwakeningLab)return;')
patch('function abyssBalance(e,purchases){','function abyssBalance(e,purchases){ if(window.VkachAwakeningLab)return VkachAwakeningLab.economy(purchases).avail;')
patch('function purchasePoints(tx) {','function purchasePoints(tx) { if(window.VkachAwakeningLab)return VkachAwakeningLab.economy(tx.list(\'buys\'),tx.get(VkachAwakeningLab.PATH));')
patch("if(abyssBalance(tx.get('cfg/abyss-economy'),purchases)<offer.cost)return 'Не хватает Эссенции Бездны.';", "if(p.avail<offer.cost)return 'Не хватает Осколков судьбы.';")
patch("currency:'abyss',room:room,level:offer.level", "currency:'shards',room:room,level:offer.level")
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
patch('  function chronicleText(event){', "  function chronicleText(event){ if(event.kind==='awakening')return VkachAwakeningLab.chronicleText(event.entry);")
patch('    chronicle.showModal();', '''    if(window.VkachAwakeningLab){
      var framesOnly=chronicleDays.filter(function(day){return day.frame;}).map(function(day){return {date:day.date,frame:day.frame,events:[]};});
      var byDay=new Map(framesOnly.map(function(day){return [day.date,day];}));
      VkachAwakeningLab.chronicle().forEach(function(entry){if(!byDay.has(entry.day))byDay.set(entry.day,{date:entry.day,frame:null,events:[]});byDay.get(entry.day).events.push({kind:'awakening',entry:entry});});
      chronicleDays=Array.from(byDay.values()).sort(function(a,b){return b.date.localeCompare(a.date);});
      var filter=$('chronicle-filter');if(!filter.querySelector('option[value=awakening]')){var choice=el('option',null,'Новое Пробуждение');choice.value='awakening';filter.appendChild(choice);}filter.value='all';
    }
    chronicle.showModal();''')
# Existing achievement collection and profile showcase receive the new earned seals.
patch("    return rows.sort(function(a,b){return b.date.localeCompare(a.date)||a.id.localeCompare(b.id);});", "    if(window.VkachAwakeningLab)rows.push(...VkachAwakeningLab.achievementRows());return rows.sort(function(a,b){return b.date.localeCompare(a.date)||a.id.localeCompare(b.id);});")
patch('!!window.__COS_ALL,previews]);','!!window.__COS_ALL,previews,window.VkachAwakeningLab?.state()?.seals]);')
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
page.write_text(g)
conf=out/'config.js';conf.write_text(conf.read_text()+'\nwindow.PLAN_CONFIG.awakeningLab=true;\n')
db=out/'localdb.js';s=db.read_text().replace("var PREFIX = CFG.testMode ? 'plan.android-test.' : 'plan.';","if(!CFG.awakeningLab||!CFG.testMode||CFG.cloudEnabled!==false||CFG.clientId||!['localhost','127.0.0.1'].includes(location.hostname))return;\n  var PREFIX = 'plan.awakening-lab.';");s=s.replace('  window.PlanSync = {', '  window.PlanAwakeningLabDB = Object.freeze({read:function(){if(!navigator.locks||upgradeBlocked||loadConflict())return Promise.reject(storageError());return exclusive(persistedDocs);}});\n  window.PlanSync = {')
db.write_text(s)
m=out/'manifest.json';manifest=json.loads(m.read_text());manifest.update(name='Вкач · Лаборатория',short_name='Вкач LAB',id='./awakening-lab');m.write_text(json.dumps(manifest,ensure_ascii=False))
# Quick estimate import is a draft in the same food editor, never a new ledger.
food_ui=out/'food-ui.js';food_code=food_ui.read_text()
anchor='      body.append(total, complete);'
assert food_code.count(anchor)==1
food_code=food_code.replace(anchor,anchor+'''
      const quick=element('details',null,'food-entry');
      quick.append(element('summary','Добавить расчёт КБЖУ из ChatGPT'));
      quick.append(element('p','Вставь подтверждённый расчёт. Все значения — на всю указанную порцию; запись будет приблизительной.'));
      const kindSelect=element('select');kindSelect.setAttribute('aria-label','Приём пищи для расчёта');
      for(const [kind,label] of Object.entries(model.kinds)){const opt=element('option',label);opt.value=kind;kindSelect.append(opt);}
      const raw=element('textarea');raw.setAttribute('aria-label','Расчёт КБЖУ JSON');raw.maxLength=40000;raw.rows=4;
      raw.placeholder='[{"name":"Название","grams":100,"kcal":120,"protein":5,"fat":4,"carbs":16}]';
      quick.append(kindSelect,raw,button('Открыть черновик расчёта',()=>{
        try{const items=VkachNewAwakening.parseMealEstimate(raw.value).map(x=>model.position({...x,id:model.makeId()}));editorFor(day,kindSelect.value,items);}catch(e){report('Проверь формат расчёта: '+e.message);}
      }));body.append(quick);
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
room_ui.write_text(room_code)
sw=out/'sw.js';s=sw.read_text().replace("'plan-shell-'","'plan-awakening-lab-shell-'");s=s.replace('var SHELL = [','var SHELL = ["new-awakening.js", "new-awakening-reset.js", "new-awakening-start.js", "new-awakening-start-lab.js", "new-awakening-lab.js", "new-awakening-sync-lab.mjs", "awakening-sync-client.mjs", ');s=s.replace("  var url = new URL(req.url);","  var url = new URL(req.url);\n  if(url.origin===location.origin && url.pathname==='/profile')return;");digest=hashlib.sha256((g+''.join((out/n).read_text() for n in ['new-awakening.js','new-awakening-reset.js','new-awakening-start.js','new-awakening-start-lab.js','new-awakening-lab.js','new-awakening-sync-lab.mjs','awakening-sync-client.mjs','config.js','localdb.js','food-ui.js','room-workspace.js'])).encode()).hexdigest()[:10];s=re.sub(r"var VERSION = '[^']+';",f"var VERSION = '{digest}';",s,count=1);sw.write_text(s)
print('Built test-only awakening-lab; serve only from fresh localhost origin; no docs changes.')
