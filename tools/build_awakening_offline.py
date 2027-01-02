#!/usr/bin/env python3
"""Android offline PREVIEW asset bundle, independent from both deployed apps."""
from pathlib import Path
import shutil, subprocess, sys, re, json, os
release=os.environ.get("VKACH_RELEASE")=="1"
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
if release:
 s=re.sub(r'window.APP_VERSION="[^"]+"', 'window.APP_VERSION="'+os.environ.get('VKACH_VERSION_NAME','2.0.0')+'"',s,count=1)
 s=s.replace('Вкач · Новое Пробуждение — проверка','Заклятие Кошмара').replace('ПРОВЕРОЧНАЯ СБОРКА · Не вводи личные данные','НОВОЕ ПРОБУЖДЕНИЕ')
 # Before the agreed start, do not initialize or write a profile.
 gate_html='<!doctype html><meta charset=utf-8><meta name=viewport content=width=device-width,initial-scale=1><title>Новое Пробуждение</title><body style="background:#17121f;color:#e5d1b3;font:18px Georgia;padding:32px"><h1>Новое Пробуждение</h1><p>История начнётся 2 января 2027 года.</p><button onclick="location.reload()">Обновить</button></body>'
 gate='<script>if(new Date(2027,0,2)>new Date()){document.open();document.write('+json.dumps(gate_html,ensure_ascii=False)+');document.close();throw Error("До начала истории");}</script>'
 s=s.replace('<script src="config.js"></script>',gate+'<script src="config.js"></script>',1)
page.write_text(s)
(out/'config.js').write_text("window.PLAN_CONFIG=Object.freeze({testMode:true,awakeningLab:true,offlinePreview:true,releaseOffline:"+("true" if release else "false")+",cloudEnabled:false,clientId:'',allowedOrigin:'',productionClientId:'',fileName:'offline-only'});\n")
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
s=s[:start]+"   const localData=group(p,'compact-local-data','Локальные данные');text(localData,'Только вымышленные записи. Импорт и облако отключены.');button(localData,'Скачать копию',()=>PlanSync.exportBackup());\n"+s[stop:]
s=s.replace("epoch:'lab-'+crypto.randomUUID(),startDay:d,gymEarliest:A.localDay(next),stepGoal:1000,stepCeiling:7000","epoch:'offline-preview-'+crypto.randomUUID(),startDay:d,gymEarliest:'2027-02-01'<d?d:'2027-02-01',stepGoal:6000,stepCeiling:12000")
# Preview can be rehearsed before Jan 2; the actual start remains separately gated.
s=s.replace("Тестовый профиль ещё не готов","Локальный профиль ещё не готов")
a=s.index("button(p,'Экспорт записей',()=>{const blob=");b=s.index('});',a)+3
s=s[:a]+"button(p,'Экспорт записей',()=>{if(!window.AwakeningFiles.save('journal-awakening-'+date()+'.json',JSON.stringify(A.journalList(profile),null,2)))throw Error('Не удалось подготовить файл');});"+s[b:]
if release:
 s=s.replace("epoch:'offline-preview-'+crypto.randomUUID(),startDay:d,gymEarliest:'2027-02-01'<d?d:'2027-02-01'","epoch:'offline-release-'+crypto.randomUUID(),startDay:'2027-01-02',gymEarliest:'2027-02-01'")
 s=s.replace('Только вымышленные записи. Импорт и облако отключены.','Данные хранятся на устройстве. Сохрани копию перед обновлением.')
p.write_text(s)
manifest=json.loads((out/'manifest.json').read_text());manifest.update(name='Заклятие Кошмара' if release else 'Вкач · Проверка',short_name='Вкач' if release else 'Вкач Проверка',id='./offline-release' if release else './offline-preview');(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False))

# Independent full-screen notebook; keep the original directed in-engine scenes.
for file in ['journal.js','intro.js','compact.css','compact-layout.js','adaptive.js']:
 shutil.copy(root/'android-offline/web'/file,out/file)
change('index.html','<script src="new-awakening-prologue.js"></script>','<script src="new-awakening-prologue.js"></script><script src="intro.js"></script><script src="journal.js"></script><script src="compact-layout.js"></script>')
change('index.html','<script src="new-awakening-lab.js"></script>','<script src="adaptive.js"></script><script src="new-awakening-lab.js"></script>')
change('index.html','</head>','<link rel="stylesheet" href="compact.css"></head>')
# Retain the hourglass DOM for legacy layout calculations but make it invisible/inert.
change('index.html','id="fate-hourglass" type="button"','id="fate-hourglass" type="button" tabindex="-1" inert aria-hidden="true"')
change('index.html',"todayPanel.open=true;","todayPanel.open=false;")
change('index.html',"window.PLAN_CONFIG?.testMode?'ТЕСТ '+window.APP_VERSION+' · ':'')+'Ранг '","window.PLAN_CONFIG?.testMode?'':'')+'Ранг '")
# Keep the separate notebook one tap away; the treasury remains in the full menu.
change('index.html',"['wardrobe','Профиль'],['shop','Казна']].forEach","['wardrobe','Профиль'],['journal','Дневник']].forEach")
change('index.html',"}else if(id==='destiny')destinyScene?.open(dockMenu);","}else if(id==='journal')VkachOfflineJournal.open();\n      else if(id==='destiny')destinyScene?.open(dockMenu);")
# The original multi-step tutorial is optional via Settings and must not cover the prologue.
change('index.html','<script src="awakening.js"></script>','<script>if(!localStorage.getItem("plan.awakening-offline-preview.awakening.v1"))localStorage.setItem("plan.awakening-offline-preview.awakening.v1",JSON.stringify({version:1,step:0,status:"skipped"}));</script><script src="awakening.js"></script>')
# Keep Today simple: current plan + progress button; secondary tools behind a disclosure.
change('new-awakening-lab.js',"function tab(t){activeTab=t;","function tab(t){if(t==='journal'){window.VkachOfflineJournal.open();return;}activeTab=t;")
# A fresh entry to Tasks or Weight always starts at its compact primary view.
change('index.html',"dialog.querySelector('#citadel-system-title').textContent=label;","dialog.querySelector('#citadel-system-title').textContent=label;window.VkachAwakeningLab?.enterCompactSection(id);")

change('index.html',"week:'Хроника'","week:'Задания недели'")
# Journal routes from rooms/NPCs go straight to the separate notebook rather than opening Today underneath.
change('new-awakening-lab.js',"function openAmbientRoute(key){const route=ambientRoute(key);if(route.tab==='food')","function openAmbientRoute(key){const route=ambientRoute(key);if(route.section==='journal'){window.VkachOfflineJournal.open();return;}if(route.tab==='food')")
change('new-awakening-moments-lab.js',"document.hidden||root.VkachAwakeningPrologue?.isOpen()||","document.hidden||root.VkachOfflineJournal?.isOpen()||root.VkachAwakeningPrologue?.isOpen()||")
# Remove the identical decorative sconces from all ten castle rooms.
# Keep the ambient illumination layer and room-specific painted scenery.
p=out/'index.html';s=p.read_text()
sconce='<span class="citadel-sconce" aria-hidden="true"></span>'
assert s.count(sconce)==10,s.count(sconce)
p.write_text(s.replace(sconce,''))
print('Built offline Android preview assets; no real profile, no cloud, no deployment.')
