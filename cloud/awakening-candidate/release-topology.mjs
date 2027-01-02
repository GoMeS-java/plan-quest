// Offline structural check. Never performs a network lookup, deploy, reset or secret read.
// A passing result means declared identifiers do not overlap; it is NOT proof of live isolation.
const projectId=/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
const clientId=/^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/;
function checkedUrl(value){
 if(typeof value!=='string')throw Error('missing URL');
 const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.port||!url.hostname.includes('.')||['localhost','127.0.0.1'].includes(url.hostname))throw Error('HTTPS public hostname expected');return url;
}
function record(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['appUrl','projectId','databaseUrl','oauthClientId'].includes(k)))throw Error('invalid metadata fields');
 const app=checkedUrl(input.appUrl),db=checkedUrl(input.databaseUrl);
 if(db.pathname!=='/'||!/(\.firebaseio\.com|\.firebasedatabase\.app)$/.test(db.hostname))throw Error('canonical Firebase database URL expected');
 if(typeof input.projectId!=='string'||!projectId.test(input.projectId)||input.projectId.startsWith('demo-')||typeof input.oauthClientId!=='string'||!clientId.test(input.oauthClientId))throw Error('explicit project and OAuth identifiers required');
 // Firebase database canonical instance name; recognize regional aliases.
 return {origin:app.origin,projectId:input.projectId,databaseHost:db.hostname,databaseInstance:db.hostname.split('.')[0],oauthClientId:input.oauthClientId};
}
export function inspectReleaseTopology(input){
 // Return only field-level reason codes, never echo configuration or private data.
 const invalid=code=>Object.freeze({status:'blocked',issues:[code],liveIsolationVerified:false,authorizationGranted:false});
 if(!input||Object.keys(input).some(k=>!['legacyOriginal','personal','candidate'].includes(k)))return invalid('unexpected-metadata');
 let old,personal,next;for(const label of ['legacyOriginal','personal','candidate']){try{const r=record(input[label]);if(label==='legacyOriginal')old=r;else if(label==='personal')personal=r;else next=r;}catch{return invalid('invalid-'+label);}}
 const issues=[];
 for(const [label,prev] of [['legacy-original',old],['personal',personal]]){
  if(next.origin===prev.origin)issues.push('shared-origin-'+label);
  if(next.projectId===prev.projectId)issues.push('shared-project-'+label);
  if(next.databaseHost===prev.databaseHost||next.databaseInstance===prev.databaseInstance)issues.push('shared-database-'+label);
  if(next.oauthClientId===prev.oauthClientId)issues.push('shared-oauth-'+label);
 }
 return Object.freeze({status:issues.length?'blocked':'declared-topology-distinct',issues:Object.freeze(issues),liveIsolationVerified:false,authorizationGranted:false});
}
