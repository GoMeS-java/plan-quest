// HTTP gateway handler. No default project, credentials, listener or deploy command.
import {decodeProfile,encodeProfile,writeProfile} from './gateway.mjs';
import {validateAwakening,validatePrivateRows,validatePurchases} from './profile-schema.mjs';
const MAX=3*1024*1024;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const fail=message=>{throw new Error(message);};
function validateValue(v,depth=0){
  if(depth>35)fail('document nesting');
  if(v===null||typeof v==='string'||typeof v==='boolean')return;
  if(typeof v==='number'&&Number.isFinite(v))return;
  if(!v||typeof v!=='object')fail('invalid document value');
  for(const [k,x] of Object.entries(v)){if(['__proto__','constructor','prototype'].includes(k))fail('unsafe object key');validateValue(x,depth+1);}
}
export function validateDocuments(profile){
  const paths=Object.keys(profile.docs);
  if(paths.length>12000)fail('document limit');
  for(const key of paths){
    const parts=key.split('/');
    if(parts.length!==2||parts.some(x=>!x||x.length>180||!/^[-a-zA-Z0-9_]+$/.test(x)||['__proto__','constructor','prototype'].includes(x)))fail('invalid document path');
    const r=profile.docs[key];if(!r||Array.isArray(r)||typeof r!=='object'||!own(r,'d')||!own(r,'u')||Object.keys(r).some(k=>k!=='d'&&k!=='u')||!Number.isSafeInteger(r.u)||r.u<0||r.d!==null&&(typeof r.d!=='object'||Array.isArray(r.d)))fail('invalid document record');
    validateValue(r.d);
  }
  const p=profile.docs['cfg/new-awakening']?.d;
  if(!p||p.schema!==1||p.epoch!==profile.epoch||typeof p.startDay!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(p.startDay))fail('profile generation mismatch');
  for(const key of ['days','weeks','journal','books','goals','seals','earnedDays','journalDays','phases','growthEvidence','reminders'])if(!p[key]||typeof p[key]!=='object'||Array.isArray(p[key]))fail('invalid awakening profile');
  if(!Array.isArray(p.history)||p.history[0]?.kind!=='start'||p.history[0]?.day!==p.startDay||!['normal','light','recovery','return'].includes(p.mode))fail('invalid history');
  validateAwakening(p,profile.epoch);validatePrivateRows(profile.docs);validatePurchases(profile.docs,p);
  return profile;
}
function json(res,status,body){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});res.end(JSON.stringify(body));}
async function requestJson(req){
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))fail('invalid content type');
  let length=0;const chunks=[];for await(const chunk of req){length+=chunk.length;if(length>MAX)fail('body limit');chunks.push(chunk);}return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function createGatewayHandler({verifyToken,store,allowedOrigin,testMode=false}){
  if(typeof verifyToken!=='function'||!store||typeof allowedOrigin!=='string')fail('gateway configuration missing');
  const origin=new URL(allowedOrigin);
  if(origin.origin!==allowedOrigin||!(origin.protocol==='https:'||testMode&&origin.protocol==='http:'&&['127.0.0.1','localhost'].includes(origin.hostname)))fail('exact allowed origin required');
  return async(req,res)=>{
    const from=req.headers.origin;
    if(from&&from!==allowedOrigin)return json(res,403,{error:'origin_denied'});
    if(from===allowedOrigin){res.setHeader('access-control-allow-origin',allowedOrigin);res.setHeader('vary','Origin');}
    if(req.url!=='/profile')return json(res,404,{error:'not_found'});
    if(req.method==='OPTIONS'){res.writeHead(204,{'access-control-allow-methods':'GET, PUT, OPTIONS','access-control-allow-headers':'authorization, content-type','cache-control':'no-store'});return res.end();}
    if(!['GET','PUT'].includes(req.method))return json(res,405,{error:'method_denied'});
    // Only the verifier can establish identity. Never consume a principal from request JSON.
    let principal;
    try{const bearer=/^Bearer ([^\s]+)$/.exec(req.headers.authorization||'');if(!bearer||bearer[1].length>16000)fail('missing bearer');principal=await verifyToken(bearer[1]);}catch{return json(res,401,{error:'authentication_required'});}
    if(!principal||principal.edition!=='original-awakening'||typeof principal.uid!=='string')return json(res,403,{error:'edition_denied'});
    if(req.method==='GET'){
      try{const vault=await store.read(principal.uid);const packet=encodeProfile(vault.active);validateDocuments(decodeProfile(principal,packet));return json(res,200,{packet,revision:vault.active.revision});}
      catch{return json(res,409,{error:'profile_unavailable'});}
    }
    let body;
    try{body=await requestJson(req);if(!body||Object.keys(body).sort().join(',')!=='expectedRevision,packet')fail('invalid request');validateDocuments(decodeProfile(principal,body.packet));if(!Number.isSafeInteger(body.expectedRevision))fail('invalid revision');}
    catch{return json(res,400,{error:'invalid_profile'});}
    try{const vault=await writeProfile(principal,body.packet,body.expectedRevision,store);return json(res,200,{packet:encodeProfile(vault.active),revision:vault.active.revision});}
    catch{return json(res,409,{error:'state_conflict'});}
  };
}
