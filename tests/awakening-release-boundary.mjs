// Build outputs are not a production security boundary; this checks accidental shipping only.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {runInNewContext} from 'node:vm';
const read=(dir,file)=>readFileSync(resolve(dir,file),'utf8');
const config=dir=>{const x={window:{}};runInNewContext(read(dir,'config.js'),x);return x.window.PLAN_CONFIG;};
const prod=config('docs'),test=config('android-test'),lab=config('awakening-lab');
assert(!prod.awakeningLab&&!test.awakeningLab);assert.equal(lab.awakeningLab,true);assert.equal(lab.testMode,true);assert.equal(lab.cloudEnabled,false);assert.equal(lab.clientId,'');
const manifest=dir=>JSON.parse(read(dir,'manifest.json'));
assert.notEqual(manifest('awakening-lab').id,manifest('android-test').id);assert.notEqual(manifest('awakening-lab').id,manifest('docs').id);
for(const dir of ['docs','android-test']){
 assert(!readdirSync(dir).some(f=>f.startsWith('new-awakening-')));assert(!existsSync(resolve(dir,'assets/awakening-foley')));
 for(const file of ['index.html','sw.js'])assert(!/new-awakening-(?:lab|prologue|cinematic|sync-lab)\.|awakening-foley\//.test(read(dir,file)),dir+'/'+file);
}
assert(read('awakening-lab','sw.js').includes('plan-awakening-lab-shell-'));
assert(!read('docs','sw.js').includes('plan-awakening-lab-shell-'));
assert(!read('android-test','sw.js').includes('plan-awakening-lab-shell-'));
const guard=read('awakening-lab','new-awakening-prologue.js');assert(guard.includes("['localhost','127.0.0.1'].includes(location.hostname)"));
console.log('PASS release boundary: laboratory assets, scripts, cache and manifest excluded from both other builds; cloud off, loopback guard');
