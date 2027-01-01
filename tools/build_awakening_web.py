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
args = parser.parse_args()
if args.local_test_origin:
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
               env={**os.environ, 'VKACH_RELEASE': '1', 'VKACH_VERSION_NAME': '2.0.0'}, check=True)
shutil.copytree(ROOT/'awakening-offline-preview', OUT)
for p in OUT.rglob('*'):
    if p.suffix in ('.js', '.html'):
        s = p.read_text()
        s = s.replace(NATIVE, origin).replace('plan.awakening-offline-preview.', PREFIX)
        p.write_text(s)

page = OUT/'index.html'
html = page.read_text()
html, count = re.subn(r'window\.APP_VERSION\s*=\s*"[^"]+"', 'window.APP_VERSION = "2.0.0"', html, count=1)
assert count == 1
# Staging uses real release UI but explicitly prohibits real personal data.
html = html.replace('НОВОЕ ПРОБУЖДЕНИЕ', 'ПРОВЕРКА ВЕБ-ВЕРСИИ · Только тестовые данные')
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
m.update(id='/vkach-awakening-web-staging',name='Вкач · Проверка веб-версии',short_name='Вкач Проверка',start_url='/',scope='/')
manifest.write_text(json.dumps(m,ensure_ascii=False))
# Immutable local asset allowlist. No API responses, credentials or profile
# documents can enter Cache Storage. Only this build's own caches are retired.
files=['/'+p.relative_to(OUT).as_posix() for p in sorted(OUT.rglob('*')) if p.is_file()]
digest=hashlib.sha256()
for path in files:
    digest.update(path.encode()); digest.update((OUT/path.lstrip('/')).read_bytes())
build=digest.hexdigest()[:20]
sw='''const ORIGIN=__ORIGIN__, PREFIX="vkach-awakening-web-staging-", BUILD=__BUILD__, CACHE=PREFIX+BUILD;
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
'''.replace('__ORIGIN__',q(origin)).replace('__BUILD__',q(build)).replace('__ASSETS__',q(files))
(OUT/'sw.js').write_text(sw)
# Static-only Firebase Hosting configuration is intentionally not wired to
# any existing project. No deploy job and no database rules overwrite.
print('Built isolated web staging assets; cloud/identity disabled; not deployed.')
