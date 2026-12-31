// Exercise the exact packaged web assets at the native app's virtual HTTPS origin.
// This mocks only the native file chooser; actual physical Android is a separate gate.
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {chromium} from 'playwright';
const dir=resolve('awakening-offline-preview'),origin='https://vkach-awakening.local.invalid';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.mp3':'audio/mpeg'};
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block',timezoneId:'Europe/Moscow'});
 const outside=[];await ctx.route('**/*',async r=>{const url=new URL(r.request().url());if(url.origin!==origin){outside.push(url.origin);return r.abort();}try{const p=resolve(dir,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!p.startsWith(dir+sep))throw Error();return r.fulfill({body:await readFile(p),contentType:mime[extname(p)]||'application/octet-stream'});}catch{return r.fulfill({status:404,body:''});}});
 await ctx.addInitScript(()=>{window.qaFiles=[];window.AwakeningFiles={save:(name,content)=>{qaFiles.push({name,content});return true;}};localStorage.setItem('plan.awakening-offline-preview.awakening.v1',JSON.stringify({version:1,step:0,status:'skipped'}));localStorage.setItem('plan.awakening-offline-preview.moments-mode.v1','off');if(!localStorage.getItem('qa-init')){localStorage.setItem('plan.store.v1','unrelated-original');localStorage.setItem('vkach.personal.store.v1','unrelated-personal');localStorage.setItem('qa-init','1');}});
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(String(e)));await p.goto(origin+'/');await p.waitForFunction(()=>window.VkachAwakeningLab?.state()&&window.__citadelShell);assert(!await p.evaluate(()=>Boolean(window.VkachAwakeningSyncLab||window.VkachAwakeningStartLab)));
 assert.equal(await p.evaluate(()=>VkachAwakeningLab.state().stepGoal),6000);
 const scene=p.locator('#awakening-prologue');await scene.waitFor({state:'visible'});
 assert.equal(await scene.locator('video').count(),0);
 // Opening cinematic uses the current hero and an exact pixel-identical double.
 assert(await p.evaluate(()=>{const a=document.querySelector('.ap-hero .ap-sprite'),b=document.querySelector('.ap-double .ap-sprite'),live=document.querySelector('#citadel-avatar-canvas');return a.toDataURL()===b.toDataURL()&&a.toDataURL()===live.toDataURL();}));
 await scene.locator('.ap-stage[data-scene="mirror"]').waitFor();assert.equal(await scene.locator('canvas.ap-sprite').count(),2);
 await scene.getByRole('button',{name:'Далее',exact:true}).click();await scene.locator('.ap-stage[data-scene="challenge"]').waitFor();
 await scene.getByRole('button',{name:'Пропустить',exact:true}).click();
 await p.waitForFunction(()=>localStorage.getItem('plan.awakening-offline-preview.prologue-scenes.v3')==='seen');
 assert.equal(await p.locator('#fate-hourglass').isVisible(),false);
 assert.equal(await p.locator('#citadel-home .citadel-sconce').count(),0);
 assert.equal(await p.locator('#citadel-home .citadel-light-source:visible').count(),0);
 // A room-upgrade scene still uses the original room-specific engine.
 await p.evaluate(()=>VkachAwakeningPrologue.open(__awakeningPrologueSprite(),{...{title:'Проверка комнаты',scenes:VkachAwakeningMoments.scenes({kind:'upgrade',room:'rest',level:2,title:'Проверка комнаты'})}}));
 await scene.locator('.ap-stage[data-room="rest"]').waitFor();assert.equal(await scene.locator('video').count(),0);
 const backdrop=()=>scene.locator('.ap-room-art').evaluate(n=>getComputedStyle(n).backgroundImage);
 assert.match(await backdrop(),/rest-interior-1\.svg/);assert.doesNotMatch(await backdrop(),/webp|scene0|abandoned/);
 await scene.getByRole('button',{name:'Далее',exact:true}).click();
 assert.match(await backdrop(),/rest-interior-2\.svg/);
 await scene.getByRole('button',{name:'Пропустить',exact:true}).click();

 // A clock draw must use the shared shelter renderer, never a placeholder chest or gem.
 await p.evaluate(()=>VkachAwakeningPrologue.open(__awakeningPrologueSprite(),{title:'Настенные часы',scenes:VkachAwakeningMoments.scenes({id:'decor:clock',kind:'collection',room:'rest',item:'clock',collectionKind:'decor',title:'Настенные часы'})}));
 const item=scene.locator('.ap-moment-prop[data-item="clock"] .rmi i').first();
 await item.waitFor({state:'visible'});
 const actual=await item.evaluate(n=>n.style.backgroundImage);
 assert.match(actual,/data:image\/svg\+xml/);
 assert.equal(actual,await p.evaluate(()=>__awakeningMomentItem({item:'clock',collectionKind:'decor'}).querySelector('i').style.backgroundImage));
 assert.match(await backdrop(),/rest-interior-1\.svg/);
 await mkdir('test-results',{recursive:true});await p.screenshot({path:'test-results/offline-canonical-clock.png'});
 await scene.getByRole('button',{name:'Далее',exact:true}).click();
 assert.equal(await item.evaluate(n=>n.style.backgroundImage),actual);
 await scene.getByRole('button',{name:'Пропустить',exact:true}).click();
 // The tree is the live game SVG, not an obsolete exported image.
 await p.evaluate(()=>VkachAwakeningPrologue.open(__awakeningPrologueSprite(),{title:'Древо',scenes:VkachAwakeningMoments.scenes({kind:'tree',room:'throne',branch:'body',title:'Древо'})}));
 await scene.locator('.ap-room-art .destiny-heart-tree').waitFor({state:'attached'});
 assert.equal(await scene.locator('.ap-room-art .destiny-heart-tree').getAttribute('data-stage'),await p.locator('#destiny-world .destiny-heart-tree').getAttribute('data-stage'));
 await scene.getByRole('button',{name:'Пропустить',exact:true}).click();
 await p.locator('.citadel-shell-dock [data-section="journal"]').click();
 const journal=p.locator('.offline-journal');await journal.getByText('День 1',{exact:true}).waitFor();await journal.getByLabel('Запись',{exact:true}).fill('Только вымышленная запись');await journal.getByRole('button',{name:'Сохранить запись',exact:true}).click();
 await p.waitForFunction(()=>Object.keys(VkachAwakeningLab.state().journal).length===1);
 await journal.getByRole('button',{name:'Запись',exact:true}).click();
 await journal.getByText('День 2',{exact:true}).waitFor();await journal.getByLabel('Запись',{exact:true}).fill('Вторая запись в тот же календарный день');await journal.getByRole('button',{name:'Сохранить запись',exact:true}).click();
 await p.waitForFunction(()=>Object.keys(VkachAwakeningLab.state().journal).length===2);
 await journal.getByText('Поиск, календарь и экспорт').click();await journal.getByRole('button',{name:'Экспорт записей'}).click();assert.equal(await p.evaluate(()=>qaFiles[0].name.startsWith('journal-awakening-')),true);
 await journal.getByRole('button',{name:'Закрыть дневник'}).click();
 await p.evaluate(()=>window.__citadelShell.openSystem('today','Сегодня'));
 const panel=p.locator('#today .na-panel');await panel.getByText('Другие разделы').click();await panel.getByRole('button',{name:'Равновесие',exact:true}).click();await panel.getByRole('button',{name:'Скачать копию'}).click();await p.waitForFunction(()=>qaFiles.length===2);assert(await p.evaluate(async()=>{const v=JSON.parse(qaFiles[1].content);const docs=await PlanSync.validateBackup(v,true);return Object.keys(docs['cfg/new-awakening-lab'].d.journal).length===2;}));
 await p.reload();await p.waitForFunction(()=>window.VkachAwakeningLab?.state());assert.equal(await p.locator('#awakening-prologue').count(),0);assert.equal(await p.evaluate(()=>Object.keys(VkachAwakeningLab.state().journal).length),2);
 assert.equal(await p.evaluate(()=>localStorage.getItem('plan.store.v1')),'unrelated-original');assert.equal(await p.evaluate(()=>localStorage.getItem('vkach.personal.store.v1')),'unrelated-personal');assert.deepEqual(outside,[]);assert.deepEqual(errors,[]);
 console.log('PASS offline Android bundled web runtime: private local storage, actual journal and full backup, reload, no external traffic or synthetic reset/sync');
}finally{await browser.close();}
