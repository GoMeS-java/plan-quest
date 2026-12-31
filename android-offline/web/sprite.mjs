import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(process.argv[2],'utf8');
const start=html.indexOf('  var W = 32, H = 52;'),end=html.indexOf('  window.__awakeningPrologueSprite=',start);
if(start<0||end<0)throw Error('sprite anchors changed');
const ctx={};vm.runInNewContext(html.slice(start,end)+`
const outfit={top:{shape:'knit',detail:'rag',c:{base:'#625d58',alt:'#777169',shade:'#393633'}},bottom:{shape:'pants',detail:'rag',c:{base:'#49413c',alt:'#615548',shade:'#322c29'}}};
globalThis.result={width:W,height:H,pixels:buildSprite(outfit)};
`,ctx);
console.log(JSON.stringify(ctx.result));
