// Local emulators ONLY. This candidate uses different ports and a demo project.
// No production Firebase config or credentials are loaded.
import assert from 'node:assert/strict';
const namespace='demo-vkach-awakening-candidate-default-rtdb';
const auth='http://127.0.0.1:19199/identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=fake';
const db='http://127.0.0.1:19100';
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
async function session(uid,edition,gatewayWriter=false){
  const now=Math.floor(Date.now()/1000);
  const service='fixture@demo-vkach-awakening-candidate.iam.gserviceaccount.com';
  const token=enc({alg:'none',typ:'JWT'})+'.'+enc({iss:service,sub:service,aud:'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',iat:now,exp:now+3600,uid,claims:{edition,gatewayWriter}})+'.';
  const response=await fetch(auth,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token,returnSecureToken:true})});
  assert.equal(response.status,200,await response.clone().text());return (await response.json()).idToken;
}
async function request(path,token,method='GET',value){
  const url=new URL(path+'.json',db+'/');url.searchParams.set('ns',namespace);
  const headers={'content-type':'application/json'};if(token==='owner')headers.authorization='Bearer owner';else if(token)url.searchParams.set('auth',token);
  return fetch(url,{method,headers,body:value===undefined?undefined:JSON.stringify(value)});
}
const deny=async r=>assert([401,403].includes(r.status),await r.text());
const ok=async r=>assert.equal(r.status,200,await r.clone().text());
const uid='synthetic-owner',path='awakeningOriginal/'+uid;
const head=(epoch,revision,op,payload='fixture')=>({epoch,revision,op,hash:'a'.repeat(64),payload:{epoch,owner:uid,body:payload},savedAt:{'.sv':'timestamp'}});
const owner=await session(uid,'original-awakening',true),browser=await session(uid,'original-awakening'),otherEdition=await session(uid,'personal'),stranger=await session('synthetic-stranger','original-awakening');
await ok(await request(path,'owner','PUT',{control:{epoch:'old'},active:head('old',1,'initial'),archives:{previous:{payload:'archived fixture'}}}));
await deny(await request(path,null));
await deny(await request(path,stranger));
await deny(await request(path,otherEdition));
await deny(await request('vaults/'+uid,owner));
await deny(await request('awakeningOriginal',owner));
await ok(await request(path,owner));
await ok(await request(path,browser));
await deny(await request(path+'/active',browser,'PUT',head('old',2,'browser-bypass')));
await deny(await request(path+'/active',otherEdition,'PUT',head('old',2,'cross-edition')));
await deny(await request(path+'/active',stranger,'PUT',head('old',2,'foreign')));
await deny(await request(path+'/control',owner,'PUT',{epoch:'new'}));
await deny(await request(path+'/archives/previous',owner,'DELETE'));
await deny(await request(path+'/archives/injected',owner,'PUT',{payload:'x'}));
await deny(await request(path+'/active',owner,'DELETE'));
await deny(await request(path+'/active',owner,'PUT',head('old',3,'skip')));
await ok(await request(path+'/active',owner,'PUT',head('old',2,'second')));
await deny(await request(path+'/active',owner,'PUT',head('old',2,'raced')));
const old=(await (await request(path+'/active',owner)).json());
await ok(await request(path,'owner','PATCH',{control:{epoch:'new'},active:head('new',3,'reset'),archives:{previous:{payload:'archived fixture'},old}}));
await deny(await request(path+'/active',owner,'PUT',head('old',4,'obsolete')));
await deny(await request(path+'/active',owner,'PUT',{...head('new',4,'relabeled'),payload:old.payload}));
await deny(await request(path+'/active',owner,'PUT',{...head('new',4,'foreign-payload'),payload:{...head('new',4,'x').payload,owner:'stranger'}}));
await deny(await request(path+'/active',otherEdition,'PUT',head('new',4,'cross-edition')));
await ok(await request(path+'/active',owner,'PUT',head('new',4,'fresh')));
assert.deepEqual(await (await request(path+'/archives/old',owner)).json(),old);
await deny(await request(path+'/archives/old',otherEdition));
console.log('PASS candidate emulator: claim + UID isolation, immutable client archives/control, generation and revision rejection');
