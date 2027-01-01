import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const path='awakening-web-original/',read=p=>readFileSync(path+p,'utf8');
const origin='https://vkach-original-270102.firebaseapp.com',boot=read('boot.js');
function run(origin,framed=false){
 const self={},top=framed?{}:self,window={},writes=[];
 vm.runInNewContext(boot,{window,self,top,location:{origin},document:{readyState:'complete',open(){},close(){},write(v){writes.push(v);}}});
 return {window,writes};
}
assert.equal(run('https://gomes-java.github.io').writes.length,0);
assert.equal(run('https://vkach-original-270102.web.app').writes.length,0);
assert.equal(run(origin,true).writes.length,0);
const {writes}=run(origin);assert.equal(writes.length,1);
assert(writes[0].includes('cloud-sync.js')&&writes[0].includes('cloud-firebase.js'));
assert(!writes[0].includes('startWeight:170'));
const cfg={window:{}};vm.runInNewContext(read('config.js'),cfg);
const c=cfg.window.PLAN_CONFIG;
assert.equal(c.cloud.firebase.projectId,'vkach-original-270102');
assert.equal(c.cloud.origin,origin);assert.equal(c.cloudEnabled,false);assert.equal(c.clientId,'');
assert.equal(c.originalCloud,true);
assert(read('localdb.js').includes("var PREFIX = 'plan.awakening-original-v2.'"));
assert(read('localdb.js').includes("envelope.generation !== '2027-01-02'"));
assert(read('cloud-firebase.js').includes("'originalAwakeningV2/' + uid"));
assert(read('new-awakening-lab.js').includes("epoch:'original-2027-01-02'"));
assert(!read('new-awakening-lab.js').includes('startWeight:170'));
assert(!read('config.js').includes('@gmail.com'));
assert(read('sw.js').includes('vkach-awakening-original-v2-')&&!read('sw.js').includes('ownerSetup'));
console.log('PASS dedicated original release: distinct origin, scope, DB path, generation and backup edition; owner setup private; legacy Drive disabled.');
