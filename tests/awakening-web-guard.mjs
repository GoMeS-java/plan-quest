import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,readdirSync} from 'node:fs';
const dir='awakening-web-staging/';
const read=f=>readFileSync(dir+f,'utf8');
const boot=read('boot.js'), origin='http://127.0.0.1:18765';
function run(locationOrigin,framed=false){
 const self={},top=framed?{}:self, writes=[];
 const window={};
 vm.runInNewContext(boot,{location:{origin:locationOrigin},self,top,window,document:{readyState:"complete",open(){},close(){},write(v){writes.push(v);}}});
 return {writes,window};
}
for(const [url,frame] of [['https://gomes-java.github.io',false],[origin,true],['http://127.0.0.1:18766',false]]){
 const result=run(url,frame);assert.equal(result.writes.length,0);assert(!result.window.AwakeningFiles);
}
const correct=run(origin);assert.equal(correct.writes.length,1);assert(correct.window.AwakeningFiles);
assert(correct.writes[0].includes('window.APP_VERSION = "2.0.0"'));
assert([...correct.writes[0].matchAll(/window\.APP_VERSION\s*=\s*"([^"]+)"/g)].every(x=>x[1]==='2.0.0'));
assert(correct.writes[0].includes('plan.awakening-web-staging.'));
assert(read('localdb.js').includes("var PREFIX = 'plan.awakening-web-staging.'"));
assert(read('config.js').includes("cloudEnabled:false,clientId:''"));
const manifest=JSON.parse(read('manifest.json'));assert.equal(manifest.id,'/vkach-awakening-web-staging');
assert.equal(manifest.scope,'/');assert(!readdirSync(dir).includes('cloud-sync.js'));
const events={};const self={location:{origin},registration:{scope:origin+'/'},addEventListener:(name,fn)=>events[name]=fn};
let accessed=[];
const cache={addAll:async requests=>{accessed.push(...requests.map(x=>x.url));},match:async()=>null};
const caches={open:async()=>cache,keys:async()=>['foreign-cache'],delete:async key=>assert.fail('deleted unrelated '+key)};
class Request {constructor(path,options){this.url=path;assert.equal(options.credentials,'omit');}}
vm.runInNewContext(read('sw.js'),{self,URL,Request,caches,fetch:()=>null});
let promise;events.install({waitUntil:p=>promise=p});await promise;assert(accessed.includes('/boot.js'));assert(!accessed.includes('/profile'));
for(const [method,url] of [['GET',origin+'/profile'],['POST',origin+'/index.html'],['GET',origin+'/boot.js?private=1'],['GET','https://gomes-java.github.io/boot.js']]){
 events.fetch({request:{method,url},respondWith:()=>assert.fail('private/foreign response intercepted')});
}
console.log('PASS static web guard: exact origin/top-level, separate namespace, no legacy sync, private/foreign requests never cached.');
