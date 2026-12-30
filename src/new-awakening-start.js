/* Explicit synthetic reset rehearsal. No production transport, PlanDB or profile access. */
(function(root){
  'use strict';
  const START='2027-01-02',GYM='2027-02-01',PHRASE='НОВОЕ ПРОБУЖДЕНИЕ';
  const clone=v=>structuredClone(v);
  const A=root.VkachNewAwakening,R=root.VkachAwakeningReset;
  function initialDocs(epoch,settings,at){
    if(!Number.isSafeInteger(at)||at<0)throw Error('invalid time');
    // Runtime settings only; never bundle any owner's body measurements or dietary targets.
    const p=A.profile({epoch,startDay:START,gymEarliest:GYM,...{
      stepGoal:settings.stepGoal,stepCeiling:settings.stepCeiling,startWeight:settings.startWeight??null,targetWeight:settings.targetWeight??null,calorieBands:settings.calorieBands??null}});
    return {'cfg/new-awakening':{d:p,u:at}};
  }
  function controller({owner,storage,newId=()=>crypto.randomUUID(),now=()=>Date.now()}){
    if(!/^synthetic-[a-z0-9-]+$/.test(owner)||!storage?.exclusive)throw Error('synthetic store required');
    const serial=fn=>storage.exclusive(fn);
    async function read(){const s=await storage.read();if(s&&(s.owner!==owner||s.v!==1||s.vault?.active?.owner!==owner))throw Error('foreign or damaged rehearsal');return s;}
    async function write(s){await storage.write(s);const saved=await read();if(JSON.stringify(saved)!==JSON.stringify(s))throw Error('rehearsal write verification failed');return saved;}
    function seed(){
      const epoch='old-'+newId(),d='2026-01-01';
      let p=A.profile({epoch,startDay:d,gymEarliest:'2026-02-01',stepGoal:1000});
      p=A.apply(p,{epoch,day:d,type:'ritual',key:'wash',done:true});
      const docs={'cfg/new-awakening':{d:p,u:1},'journal/fixture':{d:{body:'Artificial entry'},u:2},'tx/fixture':{d:{amt:100},u:3},'buys/fixture':{d:{cost:5},u:4},'weights/fixture':{d:{kg:80},u:5},'food-meals/fixture':{d:{fixture:true},u:6}};
      return {v:1,owner,vault:{active:{edition:'original',owner,epoch,revision:1,docs},archives:{}},prepared:null,completed:null};
    }
    function summary(s){const p=s?.vault.active.docs['cfg/new-awakening']?.d;return {stage:s?.completed?'complete':s?.prepared?'prepared':'ready',epoch:s?.vault.active.epoch??null,archiveCount:Object.keys(s?.vault.archives||{}).length,checksum:s?.prepared? s.prepared.archive.sha256+':'+s.prepared.proposal.sha256 : s?.completed?.sha256??null,startDay:p?.startDay??null,earned:p?A.economy(p).earned:null};}
    return Object.freeze({
      status:()=>serial(async()=>summary(await read())),
      prepare:settings=>serial(async()=>{
        const s=(await read())||seed();if(s.completed)throw Error('rehearsal already completed');
        if(s.prepared)throw Error('confirmation already pending');
        const epoch='new-'+newId(),docs=initialDocs(epoch,settings,now()),archive=await R.archive(s.vault.active);
        // Verify a restored copy before presenting the confirmation. The active pointer is unchanged.
        const restored=await R.restoreToSandbox({archives:{[s.vault.active.epoch]:archive}},s.vault.active.epoch,owner);
        if(!restored.readOnly)throw Error('inspection failed');
        const checked=await R.verify(archive);
        if(checked.epoch!==s.vault.active.epoch)throw Error('archive mismatch');
        const proposal=await R.archive({edition:'original',owner,epoch,revision:s.vault.active.revision+1,docs});
        return summary(await write({...s,prepared:{epoch,proposal,archive}}));
      }),
      confirm:({phrase,checksum}={})=>serial(async()=>{
        const s=await read();if(!s?.prepared||s.completed||phrase!==PHRASE||checksum!==summary(s).checksum)throw Error('explicit matching confirmation required');
        const {epoch,proposal,archive}=s.prepared,expected=await R.verify(proposal);
        if(expected.owner!==owner||expected.epoch!==epoch||expected.revision!==s.vault.active.revision+1||expected.docs['cfg/new-awakening']?.d?.startDay!==START)throw Error('proposal mismatch');
        const next=await R.rotate(s.vault,archive,{newEpoch:epoch,initialDocs:expected.docs,confirmed:true});
        const restored=await R.restoreToSandbox(next,s.vault.active.epoch,owner);
        if(!restored.readOnly||R.accepts(next.active,restored)||A.economy(next.active.docs['cfg/new-awakening'].d).earned!==0)throw Error('reset rehearsal failed');
        return summary(await write({...s,vault:next,prepared:null,completed:{oldEpoch:s.vault.active.epoch,sha256:archive.sha256}}));
      }),
      inspect:()=>serial(async()=>{
        const s=await read();if(!s)throw Error('no archive');const epoch=s.completed?.oldEpoch||s.vault.active.epoch;
        const inspection=await R.restoreToSandbox(s.completed?s.vault:{archives:{[epoch]:s.prepared?.archive}},epoch,owner);
        return {readOnly:inspection.readOnly,epoch,documents:Object.keys(inspection.docs).length};
      })
    });
  }
  root.VkachAwakeningStart=Object.freeze({START,GYM,PHRASE,initialDocs,controller});
})(typeof window==='undefined'?globalThis:window);
