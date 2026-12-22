// صور للخريطة الحقيقية (index.html) بمقاس الموبايل في متصفح مخفي، بسيرفر محلي صغير ومن غير تسجيل دخول:
//   node tools/test-map-look.mjs <اسم-البداية> <lat> <lon> <zoom> [sat] [labs] [js]
//   مثال: node tools/test-map-look.mjs out/marina 27.2195 33.8395 15 chart labs
// sat = صور القمر الصناعي بدل خريطة الأعماق. labs = يشغّل وضع التجربة كأنه حساب الإدارة (على المتصفح المؤقت ده بس).
// js = سطر جافاسكريبت اختياري يتنفذ بعد ما الخريطة تفتح (مثلاً يدوس زرار).
// الصورة بتتحفظ <اسم-البداية>.png، والسطر الأخير بيقول PASS لو مفيش أخطاء في الصفحة.
import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
const [out='map-look',lat='27.2195',lon='33.8395',zoom='14',base='chart',mode='',js0='']=process.argv.slice(2);
const js=js0.startsWith('@')?fs.readFileSync(js0.slice(1),'utf8'):js0;
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.mp3':'audio/mpeg'};
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname).replace(/^\/+/,'')||'index.html';const f=path.resolve(root,p);
  if(!f.startsWith(root)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return}
  /* من غير service worker عشان الصفحة تتحمل جديدة كل مرة */
  if(p==='sw.js'){r.writeHead(404);r.end();return}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r)});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));const sport=srv.address().port;
const exe=[process.env.BROWSER,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&fs.existsSync(p));
if(!exe){console.log('مفيش متصفح');process.exit(2)}
const prof=fs.mkdtempSync(path.join(os.tmpdir(),'map-look-'));const port=9300+Math.floor(Math.random()*500);
const pr=spawn(exe,['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port='+port,'--user-data-dir='+prof,'--window-size=390,844','about:blank'],{stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));let res='timeout',code=1;const errs=[];
try{let pg;for(let i=0;i<60&&!pg;i++){try{pg=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page')}catch{}if(!pg)await wait(250)}
  const ws=new WebSocket(pg.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;
  ws.addEventListener('message',e=>{const d=JSON.parse(e.data);if(d.method==='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text)});
  const call=(m,params)=>new Promise(r=>{const k=++id;const f=e=>{const d=JSON.parse(e.data);if(d.id===k){ws.removeEventListener('message',f);r(d.result)}};ws.addEventListener('message',f);ws.send(JSON.stringify({id:k,method:m,params}))});
  const ev=async x=>{const r=await call('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});return r?.exceptionDetails?'ERR '+(r.exceptionDetails.exception?.description||r.exceptionDetails.text):r?.result?.value};
  await call('Runtime.enable');
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await call('Page.navigate',{url:`http://127.0.0.1:${sport}/index.html`});
  for(let i=0;i<80;i++){if(await ev("typeof go==='function'&&!!document.getElementById('mapWrap')"))break;await wait(250)}
  /* وضع التجربة: حساب إدارة وهمي على المتصفح ده بس، ومفيش اتصال بالسيرفر */
  if(mode==='labs')await ev("me=Object.assign({},me||{},{is_admin:true,role:'owner'});role='owner';labsFlag=true;true");
  await ev(`mapBase=${JSON.stringify(base==='sat'?'sat':'chart')};go('map');true`);
  for(let i=0;i<80;i++){if(await ev("(()=>{try{return !!(map&&map._loaded&&det)}catch(e){return false}})()")===true)break;await wait(250)}
  /* التطبيق ممكن يرجّع me=null بعد ما يشيك على الحساب، فبنعيدها هنا تاني */
  if(mode==='labs'){await wait(1500);await ev("me=Object.assign({},me||{},{is_admin:true,role:'owner'});role='owner';labsFlag=true;bmStart();true")}
  if(mode==='labs')for(let i=0;i<80;i++){if(await ev("(()=>{try{return !!(BM&&landIx&&shadeLy)}catch(e){return false}})()")===true)break;await wait(250)}
  if(mode==='labs')await ev("bmSync();drawMarks();mapDetail();mapCross();mapBar();true");
  {const r=await ev(`map.setView([${+lat},${+lon}],${+zoom},{animate:false});true`);if(r!==true)errs.push('setView '+r)}
  if(js){const r=await ev(js);if(typeof r==='string'&&r.startsWith('ERR'))errs.push(r);else if(r!==undefined&&r!==true)console.log('js:',typeof r==='string'?r:JSON.stringify(r))}
  /* نستنى البلاطات تخلص تحميل */
  await wait(1500);for(let i=0;i<60;i++){if(await ev("![...document.querySelectorAll('.leaflet-tile')].some(t=>t.tagName==='IMG'&&!t.complete)"))break;await wait(250)}
  await wait(1200);
  const r=await call('Page.captureScreenshot',{format:'png'});fs.writeFileSync(out+'.png',Buffer.from(r.data,'base64'));
  res=errs.length?'FAIL '+errs.join(' | '):'PASS';code=errs.length?1:0;ws.close()}
catch(e){res='خطأ: '+e.message}
finally{pr.kill();srv.close();await wait(400);try{fs.rmSync(prof,{recursive:true,force:true})}catch{}console.log(res);process.exit(code)}
