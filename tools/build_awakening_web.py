#!/usr/bin/env python3
"""Build a guarded browser staging bundle, never modify docs/ or deploy.

The browser port shares the Android release UI, but deliberately has no live
identity or sync until dedicated infrastructure and permissions are verified.
"""
import argparse, hashlib, json, os, re, shutil, subprocess, sys
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'awakening-web-staging'
NATIVE = 'https://vkach-awakening.local.invalid'
PREFIX = 'plan.awakening-web-staging.'
parser = argparse.ArgumentParser(description=__doc__)
modes = parser.add_mutually_exclusive_group(required=True)
modes.add_argument('--local-test-origin', help='Exact HTTP loopback origin, including port')
modes.add_argument('--topology', type=Path, help='Private topology JSON; distinct HTTPS root origin')
modes.add_argument('--original-config', type=Path, help='SDK config retrieved from the new dedicated original project only')
args = parser.parse_args()
production = args.original_config is not None
version = '2.0.2' if production else '2.0.0'
if production:
    cfg = json.loads(args.original_config.read_text())
    project = 'vkach-original-270102'
    if (cfg.get('projectId') != project or cfg.get('authDomain') != project+'.firebaseapp.com'
        or cfg.get('databaseURL','').rstrip('/') != 'https://'+project+'-default-rtdb.europe-west1.firebasedatabase.app'
        or not all(isinstance(cfg.get(k),str) and cfg[k] for k in ('appId','apiKey'))):
        parser.error('Dedicated original Firebase configuration required')
    origin = 'https://'+cfg['authDomain']
    OUT = ROOT/'awakening-web-original'
    PREFIX = 'plan.awakening-original-v2.'

elif args.local_test_origin:
    origin = args.local_test_origin
    u = urlsplit(origin)
    if not (u.scheme == 'http' and u.hostname == '127.0.0.1' and u.port and
            origin == f'http://127.0.0.1:{u.port}'):
        parser.error('Local testing requires an exact 127.0.0.1 origin with port')
else:
    result = subprocess.run(['node', 'tools/check_awakening_topology.mjs', str(args.topology.resolve())],
                            cwd=ROOT, capture_output=True, text=True)
    if result.returncode or json.loads(result.stdout)['status'] != 'declared-topology-distinct':
        parser.error('Distinct declared topology required; no staging output built')
    u = urlsplit(json.loads(args.topology.read_text())['candidate']['appUrl'])
    if u.path not in ('', '/') or u.hostname == 'gomes-java.github.io':
        parser.error('Dedicated root origin required; shared GitHub Pages origin forbidden')
    origin = f'https://{u.netloc}'
if OUT.exists():
    shutil.rmtree(OUT)
# The underlying source of truth is the released Android UI, not the older lab.
subprocess.run([sys.executable, 'tools/build_awakening_offline.py'], cwd=ROOT,
               env={**os.environ, 'VKACH_RELEASE': '1', 'VKACH_VERSION_NAME': version}, check=True)
shutil.copytree(ROOT/'awakening-offline-preview', OUT)
for p in OUT.rglob('*'):
    if p.suffix in ('.js', '.html'):
        s = p.read_text()
        s = s.replace(NATIVE, origin).replace('plan.awakening-offline-preview.', PREFIX)
        p.write_text(s)

page = OUT/'index.html'
html = page.read_text()
html, count = re.subn(r'window\.APP_VERSION\s*=\s*"[^"]+"', f'window.APP_VERSION = "{version}"', html)
assert count >= 1
# Staging uses real release UI but explicitly prohibits real personal data.
if not production:
    html = html.replace('НОВОЕ ПРОБУЖДЕНИЕ', 'ПРОВЕРКА ВЕБ-ВЕРСИИ · Только тестовые данные')
else:
    html=html.replace('Правила Заклятия: каждая невыполненная ежедневная задача забирает 1 осколок. Ниже нуля осколки не уходят, ранг не падает. Если вернёшься после пропущенного дня, Заклятие начислит +3.', 'Выполненные задания дают награды. За пропуски штрафов нет.')
    # Preserve the compact release UI while enabling only the separate Firebase
    # adapter. The old Google Drive transport remains disabled.
    html = html.replace('<script src="localdb.js"></script>', '<script src="cloud-sync.js"></script><script src="cloud-firebase.js"></script><script src="localdb.js"></script>')
    for name in ('cloud-sync.js','cloud-firebase.js'):
        shutil.copy(ROOT/'src'/name, OUT/name)
    cloud = OUT/'cloud-firebase.js'
    cloud.write_text(cloud.read_text().replace("'vaults/' + uid", "'originalAwakeningV2/' + uid").replace(
        "auth.onAuthStateChanged(session,user=>{", "auth.onAuthStateChanged(session,async user=>{").replace(
        "onUser(user ? {uid:user.uid,email:user.email || ''} : null);",
        "if(user){ try { const setup=(await db.get(ref('ownerSetup'))).val(); if(session.currentUser?.uid!==user.uid)return; await root.VkachOriginalSetup?.(setup); } catch(_) { /* Server denies other accounts. */ } if(session.currentUser?.uid!==user.uid)return; } onUser(user ? {uid:user.uid,email:user.email || ''} : null);"))

    def edit(name, old, new):
        path=OUT/name
        contents=path.read_text()
        assert contents.count(old)==1,(name,old[:80],contents.count(old))
        path.write_text(contents.replace(old,new,1))
    # No old realm, OAuth/Drive credentials or imports. Every remote snapshot
    # must identify the original edition and new generation.
    config = dict(testMode=True, awakeningLab=True, offlinePreview=True,
                  releaseOffline=True, cloudEnabled=False, clientId='', fileName='offline-only',
                  originalCloud=True, cloud=dict(enabled=True, origin=origin, authMode='redirect',firebase=cfg))
    (OUT/'config.js').write_text('window.PLAN_CONFIG=Object.freeze('+json.dumps(config,ensure_ascii=True)+');')
    edit('localdb.js','var firebaseConfigured = !CFG.testMode &&', 'var firebaseConfigured = CFG.originalCloud === true &&')
    edit('localdb.js',"appVersion: window.APP_VERSION || 'legacy', docs:", "appVersion: window.APP_VERSION || 'legacy', edition:'original-awakening-v2', generation:'2027-01-02', docs:")
    edit('localdb.js',"if (o.format !== 'vkach-backup' ||", "if (o.edition !== 'original-awakening-v2' || o.generation !== '2027-01-02' || o.format !== 'vkach-backup' ||")
    edit('localdb.js',"if (envelope?.v !== 2)", "if (envelope?.v !== 2 || envelope.edition !== 'original-awakening-v2' || envelope.generation !== '2027-01-02' || envelope.docs?.['cfg/new-awakening-lab']?.d?.epoch !== 'original-2027-01-02')")
    edit('localdb.js',"if (CFG.testMode) menu.appendChild", "if (CFG.testMode && !CFG.originalCloud) menu.appendChild")
    edit('localdb.js',"CFG.testMode ? 'vkach-test-backup' : 'vkach-backup'", "'vkach-original-backup'")
    edit('localdb.js','window.PlanAwakeningLabDB = Object.freeze(', '''window.VkachOriginalSetup = async function(setup) {
      if (!setup || setup.generation !== '2027-01-02') return;
      const weight = setup.startWeight, target = setup.targetWeight;
      if (!Number.isFinite(weight) || !Number.isFinite(target) || weight <= 0 || target <= 0) return;
      await db.runTransaction(tx=> {
        const path='cfg/new-awakening-lab', p=tx.get(path);
        if (!p || p.epoch !== 'original-2027-01-02' || p.ownerSetupApplied) return;
        tx.set(path,{...p,startWeight:p.startWeight ?? weight,targetWeight:p.targetWeight ?? target,ownerSetupApplied:true});
      });
    };
    window.PlanAwakeningLabDB = Object.freeze(''')
    edit('new-awakening-lab.js',"epoch:'offline-release-'+crypto.randomUUID(),startDay:'2027-01-02',gymEarliest:'2027-02-01',stepGoal:6000,stepCeiling:12000", "epoch:'original-2027-01-02',startDay:'2027-01-02',gymEarliest:'2027-02-01',stepGoal:6000,stepCeiling:12000")
    edit('new-awakening-lab.js',"Данные хранятся на устройстве. Сохрани копию перед обновлением.", "Локальные данные и резервные копии. Облако доступно в меню аккаунта.")
    # Keep the new app's private data out of all API caches and omit unused
    # legacy files/claims. No shared hostname or path is accepted.
    (OUT/'privacy.html').write_text('<!doctype html><meta charset="utf-8"><title>Конфиденциальность Вкача</title><p>Данные хранятся на устройстве и, после входа и включения синхронизации, в отдельном Firebase-проекте оригинального Вкача. Доступ разрешён только владельцу. Старые сохранения не импортируются автоматически. Личные данные не публикуются.</p>')

# The initial document contains no app or storage code at all; the game markup
# is injected only after the actual location origin and top-level are checked.
q = lambda x: json.dumps(x, ensure_ascii=True)
boot = '''(function () {
"use strict";
if (location.origin !== ORIGIN || self !== top) return;
window.AwakeningFiles=Object.freeze({save(name,content){
    if (!/^[a-zA-Z0-9._-]+$/.test(name) || typeof content !== "string") return false;
    const url=URL.createObjectURL(new Blob([content],{type:"application/json"}));
    const a=document.createElement("a"); a.href=url; a.download=name; a.hidden=true;
    document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),60000);
    return true;
}});
const start=()=>{document.open(); document.write(PAGE); document.close();};
if(document.readyState==="complete") start(); else window.addEventListener("load",start,{once:true});
})();
'''.replace('ORIGIN',q(origin),1).replace('PAGE',q(html),1)
(OUT/'boot.js').write_text(boot)
page.write_text('''<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Вкач — отдельная веб-версия</title><link rel="manifest" href="manifest.json"><style>body{background:#17121f;color:#e5d1b3;font:18px Georgia;padding:32px}</style></head><body><h1>Вкач 2.0</h1><p>Проверочная сборка доступна только на выделенном адресе.</p><script src="boot.js"></script></body></html>''')
db = OUT/'localdb.js'
s=db.read_text()
s=s.replace('function registerSW() { return; /* Native bundled assets; no service worker or update network. */','function registerSW() {')
db.write_text(s)
manifest=OUT/'manifest.json'
m=json.loads(manifest.read_text())
m.update(id='/vkach-awakening-original-v2' if production else '/vkach-awakening-web-staging',name='Заклятие Кошмара' if production else 'Вкач · Проверка веб-версии',short_name='Вкач' if production else 'Вкач Проверка',start_url='/',scope='/')
manifest.write_text(json.dumps(m,ensure_ascii=False))
# Immutable local asset allowlist. No API responses, credentials or profile
# documents can enter Cache Storage. Only this build's own caches are retired.
files=['/'+p.relative_to(OUT).as_posix() for p in sorted(OUT.rglob('*')) if p.is_file()]
digest=hashlib.sha256()
for path in files:
    digest.update(path.encode()); digest.update((OUT/path.lstrip('/')).read_bytes())
build=digest.hexdigest()[:20]
sw='''const ORIGIN=__ORIGIN__, PREFIX=__PREFIX__, BUILD=__BUILD__, CACHE=PREFIX+BUILD;
const ASSETS=new Set(__ASSETS__);
self.addEventListener("install",e=>e.waitUntil((async()=>{
 if(self.location.origin!==ORIGIN || self.registration.scope!==ORIGIN+"/") throw Error("wrong origin");
 const cache=await caches.open(CACHE);
 await cache.addAll([...ASSETS].map(p=>new Request(p,{cache:"reload",credentials:"omit"})));
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 if(self.location.origin!==ORIGIN || self.registration.scope!==ORIGIN+"/") return;
 for(const key of await caches.keys()) if(key.startsWith(PREFIX)&&key!==CACHE) await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener("message",e=>{
 if(e.data==="APP_BUILD") e.ports[0]?.postMessage(BUILD);
 if(e.data==="SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("fetch",e=>{
 const u=new URL(e.request.url), p=u.pathname==="/"?"/index.html":u.pathname;
 if(self.location.origin!==ORIGIN || self.registration.scope!==ORIGIN+"/" || e.request.method!=="GET" || u.origin!==ORIGIN || u.search || !ASSETS.has(p)) return;
 e.respondWith((async()=>{
  const cache=await caches.open(CACHE), hit=await cache.match(p);
  return hit || fetch(e.request);
 })());
});
'''.replace('__ORIGIN__',q(origin)).replace('__PREFIX__',q('vkach-awakening-original-v2-' if production else 'vkach-awakening-web-staging-')).replace('__BUILD__',q(build)).replace('__ASSETS__',q(files))
(OUT/'sw.js').write_text(sw)
# Static-only Firebase Hosting configuration is intentionally not wired to
# any existing project. No deploy job and no database rules overwrite.
print('Built isolated original web assets; new cloud config only; not deployed.' if production else 'Built isolated web staging assets; cloud/identity disabled; not deployed.')
