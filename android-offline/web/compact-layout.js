/* Offline preview only: group existing DOM nodes without replacing handlers or IDs. */
(function(){
 'use strict';
 function init(){
   if(!window.PLAN_CONFIG?.offlinePreview)return;
   const by=id=>document.getElementById(id);
   function fold(label,nodes){
     const rows=nodes.filter(Boolean);if(!rows.length)return null;
     const parent=rows[0].parentNode;if(!parent||!rows.every(n=>n.parentNode===parent))return null;
     const details=document.createElement('details');details.className='compact-existing';const summary=document.createElement('summary');summary.textContent=label;details.append(summary);parent.insertBefore(details,rows[0]);details.append(...rows);return details;
   }
   const money=by('money');
   if(money){
     const form=by('amt')?.closest('.finance-form'),log=by('log'),report=by('report')?.closest('.goal'),lists=by('lists'),jar=by('l-jar')?.closest('.goal');
     fold('Операции', [log,by('tx-more')]);fold('Отчёт за месяц',[report]);fold('Долги и отложенные средства',[lists?.previousElementSibling,lists,by('payout')]);fold('Крид-копилка',[jar]);
     if(form){
       const extras=fold('Категория и дата',[by('cat'),by('tx-date')?.closest('label')]);if(extras)extras.classList.add('finance-extra');
       // Selecting a recorded transaction must reveal its exact date and category before edit.
       const cancel=by('tx-cancel');if(cancel&&extras)new MutationObserver(()=>{if(!cancel.hidden)extras.open=true;}).observe(cancel,{attributes:true,attributeFilter:['hidden']});
     }
     const free=by('b-free')?.closest('.free');if(free){free.querySelector('.hint').textContent='Свободно сейчас';const extra=by('b-free3');if(extra)fold('Расчёт баланса',[extra]);}
     const accounts=money.querySelector('.accounts');if(accounts)fold('Счета',[accounts]);
     const h=Array.from(money.children).find(n=>n.tagName==='H2'&&n.textContent==='ДЕНЬГИ');if(h)h.hidden=true;
   }
   const profile=by('wardrobe')?.querySelector('.profile-card');
   if(profile){
     const portrait=by('profile-portrait');if(portrait)portrait.open=false;
     const stats=profile.querySelector('.profile-stats');if(stats){for(const id of ['profile-cores','profile-essence']){const el=by(id);if(el?.parentElement)el.parentElement.hidden=true;}}
     const children=[...profile.children],headingFor=node=>{const prev=node?.previousElementSibling;return prev?.classList.contains('profile-section-title')?prev:null;};
     for(const el of [by('profile-showcase'),by('profile-collections'),profile.querySelector('.profile-history')])if(el)fold(el.id==='profile-showcase'?'Избранные достижения':el.id==='profile-collections'?'Оформления':'Статистика пути',[headingFor(el),el]);
     fold('Развитие героя',[profile.querySelector('.profile-development')]);fold('История мира',[...profile.querySelectorAll(':scope > .profile-journey')]);fold('Надетая экипировка',[by('profile-equipment')]);
     const legacy=by('wd-room')?.closest('details');if(legacy)legacy.querySelector('summary').textContent='Коллекция Убежища';
     const wardrobe=by('wardrobe');for(const n of wardrobe.querySelectorAll(':scope > .note'))n.hidden=true;
   }
   const setup=by('setup')?.querySelector('.sbox');const push=by('push-settings');if(push)push.hidden=true;
   if(setup){const look=by('looklist');if(look){const prev=look.previousElementSibling;fold('Оформление',[prev?.tagName==='H2'?prev:null,look]);}const notes=[...setup.children].filter(n=>n.classList.contains('hint')&&/^1\.[0-9]/.test(n.textContent.trim()));if(notes.length)fold('Что нового',notes);}
   const spend=by('spend');if(spend){const extra=by('sp-extra');if(extra)fold('Другие расходы',[extra]);}
   const trophy=by('trophy');if(trophy)trophy.querySelector('.achievement-intro')?.setAttribute('hidden','');
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
