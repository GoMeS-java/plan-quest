#!/usr/bin/env python3
"""Android offline PREVIEW asset bundle, independent from both deployed apps."""
from pathlib import Path
import shutil, subprocess, sys, re, json
root=Path(__file__).resolve().parents[1]; out=root/'awakening-offline-preview'; lab=root/'awakening-lab'
subprocess.run([sys.executable,'tools/build_awakening_lab.py'],cwd=root,check=True)
if out.exists(): shutil.rmtree(out)
shutil.copytree(lab,out)
def change(name,old,new):
 p=out/name;s=p.read_text();assert s.count(old)==1,(name,old[:90],s.count(old));p.write_text(s.replace(old,new,1))
host='vkach-awakening.local.invalid'
# No fixture, no sync bridge, no old Google/Firebase SDK, no synthetic reset service.
for name in ['new-awakening-start-lab.js','new-awakening-sync-lab.mjs','awakening-sync-client.mjs','cloud-sync.js','cloud-firebase.js','sw.js']:
 (out/name).unlink(missing_ok=True)
page=out/'index.html';s=page.read_text()
for name in ['new-awakening-start-lab.js','new-awakening-sync-lab.mjs','cloud-sync.js','cloud-firebase.js']:
 s=re.sub(r'<script(?: type="module")? src="'+re.escape(name)+r'"></script>','',s)
s=s.replace('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap">','')
old='if(!["localhost","127.0.0.1"].includes(location.hostname))';assert s.count(old)==1
s=s.replace(old,'if(location.origin!=="https://'+host+'"||!window.AwakeningFiles)')
s=s.replace('Local test only','Только отдельное Android-приложение').replace('Вкач · ТЕСТ','Вкач · Новое Пробуждение — проверка').replace('ЛАБОРАТОРИЯ НОВОГО ПРОБУЖДЕНИЯ · Только синтетика','ПРОВЕРОЧНАЯ СБОРКА · Не вводи личные данные')
page.write_text(s)
(out/'config.js').write_text("window.PLAN_CONFIG=Object.freeze({testMode:true,awakeningLab:true,offlinePreview:true,cloudEnabled:false,clientId:'',allowedOrigin:'',productionClientId:'',fileName:'offline-only'});\n")
for p in out.glob('*.js'):
 s=p.read_text();s=s.replace("!['localhost','127.0.0.1'].includes(location.hostname)",f"(location.origin!=='https://{host}'||!window.AwakeningFiles)")
 s=s.replace('plan.awakening-lab.','plan.awakening-offline-preview.');p.write_text(s)
page.write_text(page.read_text().replace('plan.awakening-lab.','plan.awakening-offline-preview.'))
change('localdb.js',"function registerSW() {","function registerSW() { return; /* Native bundled assets; no service worker or update network. */")
change('localdb.js',"function downloadSnapshot(value, name) {","function downloadSnapshot(value, name) { if(!window.AwakeningFiles.save('vkach-awakening-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(value,null,2)))throw Error('Не удалось подготовить файл'); return; /* Native file picker. */")
change('localdb.js',"Файл копии подготовлен. Проверьте его в загрузках устройства.","Выбери папку для файла и проверь записанную копию.")
# Preview is a separate new sandbox; no real/legacy import, no synthetic reset UI.
p=out/'new-awakening-lab.js';s=p.read_text();start=s.index("   const reset=group(p,'reset-rehearsal'");end=s.index('   if(window.VkachAwakeningSyncLab)',start) if '   if(window.VkachAwakeningSyncLab)' in s[start:] else -1
# The source has a fixture-only reset group followed by optional sync; remove only known enclosing block.
stop=s.index('   if(window.VkachAwakeningSyncLab)',start) if end>=0 else s.index("  }else if(activeTab==='meditation')",start)
s=s[:start]+"   title(p,'Локальные данные');text(p,'Проверочная сборка. Сохраняй только вымышленные записи. Импорт и облако отключены.');button(p,'Скачать копию',()=>PlanSync.exportBackup());button(p,'Вступительная кат-сцена',()=>openPrologue());\n"+s[stop:]
s=s.replace("epoch:'lab-'+crypto.randomUUID(),startDay:d,gymEarliest:A.localDay(next),stepGoal:1000,stepCeiling:7000","epoch:'offline-preview-'+crypto.randomUUID(),startDay:d,gymEarliest:'2027-02-01'<d?d:'2027-02-01',stepGoal:6000,stepCeiling:12000")
# Preview can be rehearsed before Jan 2; the actual start remains separately gated.
s=s.replace("Тестовый профиль ещё не готов","Локальный профиль ещё не готов")
a=s.index("button(p,'Экспорт записей',()=>{const blob=");b=s.index('});',a)+3
s=s[:a]+"button(p,'Экспорт записей',()=>{if(!window.AwakeningFiles.save('journal-awakening-'+date()+'.json',JSON.stringify(A.journalList(profile),null,2)))throw Error('Не удалось подготовить файл');});"+s[b:]
p.write_text(s)
manifest=json.loads((out/'manifest.json').read_text());manifest.update(name='Вкач · Проверка',short_name='Вкач Проверка',id='./offline-preview');(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False))

# Second preview: independent full-screen notebook and native-compatible MP4 playback.
for file in ['journal.js','video.js','compact.css']:
 shutil.copy(root/'android-offline/web'/file,out/file)
change('index.html','<script src="new-awakening-prologue.js"></script>','<script src="new-awakening-prologue.js"></script><script src="video.js"></script><script src="journal.js"></script>')
change('index.html','</head>','<link rel="stylesheet" href="compact.css"></head>')
# Retain the hourglass DOM for legacy layout calculations but make it invisible/inert.
change('index.html','id="fate-hourglass" type="button"','id="fate-hourglass" type="button" tabindex="-1" inert aria-hidden="true"')
change('index.html',"todayPanel.open=true;","todayPanel.open=false;")
change('index.html',"window.PLAN_CONFIG?.testMode?'ТЕСТ '+window.APP_VERSION+' · ':'')+'Ранг '","window.PLAN_CONFIG?.testMode?'':'')+'Ранг '")
# Keep the separate notebook one tap away; the treasury remains in the full menu.
change('index.html',"['wardrobe','Профиль'],['shop','Казна']].forEach","['wardrobe','Профиль'],['journal','Дневник']].forEach")
change('index.html',"}else if(id==='destiny')destinyScene?.open(dockMenu);","}else if(id==='journal')VkachOfflineJournal.open();\n      else if(id==='destiny')destinyScene?.open(dockMenu);")
# The original multi-step tutorial is optional via Settings and must not cover the film.
change('index.html','<script src="awakening.js"></script>','<script>if(!localStorage.getItem("plan.awakening-offline-preview.awakening.v1"))localStorage.setItem("plan.awakening-offline-preview.awakening.v1",JSON.stringify({version:1,step:0,status:"skipped"}));</script><script src="awakening.js"></script>')
# Keep Today simple: current plan + progress button; secondary tools behind a disclosure.
change('new-awakening-lab.js',"function tab(t){activeTab=t;","function tab(t){if(t==='journal'){window.VkachOfflineJournal.open();return;}activeTab=t;")
change('new-awakening-lab.js',"const nav=row(p);for(const [id,label] of [['today','Сегодня'],['progress','Мой прогресс'],['meditation','Тишина'],['journal','Дневник'],['balance','Равновесие'],['books','Книги'],['workouts','Тренировки'],['seals','Печати']])button(nav,label,()=>tab(id),activeTab===id);","const nav=row(p);for(const [id,label] of [['today','Сегодня'],['progress','Прогресс'],['journal','Дневник']])button(nav,label,()=>tab(id),activeTab===id);const more=make('details',null,p);more.className='na-nav-more';make('summary','Другие разделы',more);const sub=row(more);for(const [id,label] of [['meditation','Тишина'],['balance','Равновесие'],['books','Книги'],['workouts','Тренировки'],['seals','Печати']])button(sub,label,()=>tab(id),activeTab===id);")
# Journal routes from rooms/NPCs go straight to the separate notebook rather than opening Today underneath.
change('new-awakening-lab.js',"function openAmbientRoute(key){const route=ambientRoute(key);if(route.tab==='food')","function openAmbientRoute(key){const route=ambientRoute(key);if(route.section==='journal'){window.VkachOfflineJournal.open();return;}if(route.tab==='food')")
change('new-awakening-lab.js',"function openPrologue(fromStart=false){return window.VkachAwakeningPrologue?.open(window.__awakeningPrologueSprite?.(),","function openPrologue(fromStart=false){return window.VkachAwakeningPrologue?.open(null,")
change('new-awakening-moments-lab.js',"title:e.title,scenes:M.scenes(e),","title:e.title,event:e,scenes:M.scenes(e),")
change('new-awakening-moments-lab.js',"e.kind==='micro'?showMicro(e):playback(e,true)","playback(e,true)")
change('new-awakening-moments-lab.js',"document.hidden||root.VkachAwakeningPrologue?.isOpen()||","document.hidden||root.VkachOfflineJournal?.isOpen()||root.VkachAwakeningPrologue?.isOpen()||")
# All preview clips are bundled at build time, not downloaded or generated on the phone.
subprocess.run([sys.executable,str(root/'android-offline/render_videos.py'),str(out)],cwd=root,check=True)

print('Built offline Android preview assets; no real profile, no cloud, no deployment.')
