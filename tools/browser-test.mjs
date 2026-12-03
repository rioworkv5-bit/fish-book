// تشغيل صفحة اختبار في متصفح حقيقي مخفي (Edge أو Chrome) من غير سيرفر:
//   node tools/browser-test.mjs tools/test-boat-data-idb.html [صورة.png]
// الصفحة بتكتب النتيجة في <div id="out"> (PASS أو FAIL). لو اديته اسم صورة بياخد لقطة بمقاس الموبايل (390×844).
// المتصفح بيتقفل في الآخر دايمًا، وبروفايله مؤقت ومالوش علاقة بحسابات أحمد.
import {spawn} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';
const [page,shot]=process.argv.slice(2);
const exe=[process.env.BROWSER,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&fs.existsSync(p));
if(!exe){console.log('مفيش متصفح Edge أو Chrome على الجهاز');process.exit(2)}
const prof=fs.mkdtempSync(path.join(os.tmpdir(),'bd-browser-'));const port=9300+Math.floor(Math.random()*500);
const pr=spawn(exe,['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port='+port,'--user-data-dir='+prof,'--window-size=390,844','about:blank'],{stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));let out='timeout',code=1;
try{let pg;for(let i=0;i<60&&!pg;i++){try{pg=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page')}catch{}if(!pg)await wait(250)}
  const ws=new WebSocket(pg.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;
  const call=(m,params)=>new Promise(r=>{const k=++id;const f=e=>{const d=JSON.parse(e.data);if(d.id===k){ws.removeEventListener('message',f);r(d.result)}};ws.addEventListener('message',f);ws.send(JSON.stringify({id:k,method:m,params}))});
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await call('Page.navigate',{url:pathToFileURL(path.resolve(page)).href});
  for(let i=0;i<120;i++){const r=await call('Runtime.evaluate',{expression:"(document.getElementById('out')||{}).textContent||''",returnByValue:true});out=r?.result?.value||'';if(/PASS|FAIL|ERR/.test(out))break;await wait(250)}
  if(shot){const r=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:true});fs.writeFileSync(shot,Buffer.from(r.data,'base64'))}
  ws.close();code=/PASS/.test(out)&&!/FAIL|ERR/.test(out)?0:1}
catch(e){out='خطأ: '+e.message}
finally{pr.kill();await wait(400);try{fs.rmSync(prof,{recursive:true,force:true})}catch{}console.log(out);process.exit(code)}
