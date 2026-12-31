/* Private offline notebook. No separate storage or changes to journal reward rules. */
(function(){
'use strict';
const A=()=>window.VkachNewAwakening,L=()=>window.VkachAwakeningLab;
let dialog=null,previous=null,edit=null,chain=Promise.resolve(),saving=false,stamp=null,mode='write',unsaved=()=>false;
const el=(tag,parent,label,cls)=>{const n=document.createElement(tag);if(label!=null)n.textContent=label;if(cls)n.className=cls;parent.append(n);return n};
function button(p,label,fn,cls){const b=el('button',p,label,cls);b.type='button';b.onclick=fn;return b;}
function ordered(p){return Object.values(p.journal).sort((a,b)=>a.created.at.localeCompare(b.created.at)||a.id.localeCompare(b.id));}
function label(s){return new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(s.localDay+'T12:00Z'))+' · '+s.localTime;}
function now(){const d=new Date();return {at:d.toISOString(),localDay:A().localDay(d),localTime:d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})};}
function close(){if(saving||unsaved()&&!confirm('Закрыть без сохранения изменений?'))return;dialog.close();dialog.remove();dialog=null;previous?.focus({preventScroll:true});}
function open(){if(dialog)return true;if(!L()?.state())return false;previous=document.activeElement;edit=null;mode='write';stamp=now();dialog=el('dialog',document.body,null,'offline-journal');dialog.setAttribute('aria-label','Дневник Спящего');dialog.addEventListener('cancel',e=>{e.preventDefault();close();});render();dialog.showModal();return true;}
function render(){
 const p=L().state(),j=edit?p.journal[edit]:null,all=ordered(p);
 unsaved=()=>false;dialog.replaceChildren();const head=el('header',dialog,null,'oj-head');el('h2',head,'Дневник Спящего');button(head,'×',close,'oj-close').setAttribute('aria-label','Закрыть дневник');
 const tabs=el('nav',dialog,null,'oj-tabs');for(const [k,n] of [['write','Запись'],['history','История']]){const b=button(tabs,n,async()=>{if(saving||unsaved()&&!confirm('Закрыть без сохранения изменений?'))return;try{await chain;edit=null;mode=k;stamp=now();render();}catch(e){dialog.querySelector('.oj-status').textContent='Черновик не сохранён.';}});b.setAttribute('aria-pressed',String(mode===k));}
 const page=el('main',dialog,null,'oj-page'),status=el('p',page,'','oj-status');status.setAttribute('role','status');
 if(mode==='write'){
  const meta=el('div',page,null,'oj-meta');el('strong',meta,'День '+(j?all.findIndex(e=>e.id===j.id)+1:all.length+1));el('time',meta,label(j?.created||stamp));
  const body=el('textarea',page,null,'oj-body');body.placeholder='Что сегодня было важным?';body.setAttribute('aria-label','Запись');body.maxLength=30000;body.value=j?.body??p.draft?.body??'';
  const extra=el('details',page,null,'oj-extra');el('summary',extra,'Заголовок и настроение');const title=el('input',extra);title.placeholder='Заголовок (необязательно)';title.setAttribute('aria-label','Заголовок');title.maxLength=200;title.value=j?.title??p.draft?.title??'';
  const mood=el('select',extra);mood.setAttribute('aria-label','Настроение');for(const [v,n] of [['','Без оценки'],['1','Очень тяжело'],['2','Тяжело'],['3','Нормально'],['4','Хорошо'],['5','Отлично']]){const o=el('option',mood,n);o.value=v;}mood.value=String(j?.mood??p.draft?.mood??'');
  const data=()=>({body:body.value,title:title.value,mood:mood.value?Number(mood.value):null});
  unsaved=()=>!!j&&(body.value!==j.body||title.value!==j.title||(mood.value?Number(mood.value):null)!==j.mood);
  function draft(){if(j)return;const value=data();chain=chain.catch(()=>{}).then(()=>L().event('journal-draft',value));chain.catch(()=>{if(status.isConnected)status.textContent='Не удалось сохранить черновик.';});}
  body.oninput=title.oninput=mood.onchange=draft;
  const save=button(page,j?'Сохранить изменения':'Сохранить запись',async()=>{if(saving)return;saving=true;save.disabled=true;try{await chain;const at=j?new Date():new Date(stamp.at);const v={...data(),at:at.toISOString(),id:j?.id??crypto.randomUUID()};if(j)v.expected=j.updatedAt;await L().event(j?'journal-edit':'journal-create',v,A().localDay(at));edit=null;mode='history';render();}catch(e){status.textContent='Не сохранено: '+e.message;}finally{saving=false;save.disabled=false;}},'oj-save');
  if(j)button(page,'Удалить запись',async()=>{if(saving||!confirm('Переместить запись в корзину?'))return;saving=true;try{await L().event('journal-delete',{id:j.id,expected:j.updatedAt,at:new Date().toISOString()});edit=null;mode='history';render();}catch(e){status.textContent=e.message;}finally{saving=false;}},'oj-subtle');
 }else{
  const filters=el('details',page,null,'oj-extra');el('summary',filters,'Поиск, календарь и экспорт');const q=el('input',filters);q.placeholder='Поиск по записям';q.setAttribute('aria-label','Поиск');const day=el('input',filters);day.type='date';day.setAttribute('aria-label','Дата');const month=el('input',filters);month.type='month';month.setAttribute('aria-label','Месяц');
  button(filters,'Экспорт записей',()=>{if(!window.AwakeningFiles.save('journal-awakening-'+A().localDay()+'.json',JSON.stringify(A().journalList(L().state()),null,2)))status.textContent='Не удалось подготовить файл.';});
  const list=el('div',page,null,'oj-list');function refresh(){list.replaceChildren();const entries=A().journalList(p,{query:q.value,day:day.value||undefined,month:month.value||undefined});if(!entries.length)el('p',list,'Нет записей.','oj-empty');let previousMonth='';for(const e of entries){const m=e.created.localDay.slice(0,7);if(m!==previousMonth){previousMonth=m;el('h3',list,new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(m+'-01T12:00Z')));}const b=button(list,'',()=>{edit=e.id;mode='write';render();},'oj-entry');el('strong',b,'День '+(all.findIndex(x=>x.id===e.id)+1)+(e.title?' · '+e.title:''));el('small',b,label(e.created));el('span',b,e.body.slice(0,150));}}q.oninput=day.onchange=month.onchange=refresh;refresh();
  const deleted=A().journalList(p,{deleted:true});if(deleted.length){const trash=el('details',page,null,'oj-extra');el('summary',trash,'Корзина · '+deleted.length);for(const e of deleted)button(trash,'Восстановить · День '+(all.findIndex(x=>x.id===e.id)+1),async()=>{try{await L().event('journal-restore',{id:e.id,expected:e.updatedAt,at:new Date().toISOString()});render();}catch(err){status.textContent=err.message;}});}
 }
}
window.VkachOfflineJournal=Object.freeze({open,isOpen:()=>!!dialog,ordered});
})();
