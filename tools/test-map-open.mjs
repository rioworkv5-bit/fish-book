// أول ثواني فتح الخريطة على نت بطيء: هل الشكل القديم بيظهر؟ وبيقيس وقت رسم البلاطات كمان.
//   node tools/test-map-open.mjs open  <اسم-البداية> [كيلوبايت/ث=60] [تعطيل=اسم-ملف] [ثواني=30]   صور متتابعة + فحص كل فريم
//   node tools/test-map-open.mjs bench <تكبير,تكبير..=11,12,13,14> [إبطاء المعالج=4]              وقت الرسم بالملي ثانية لكل بلاطة
// ROOT=فولدر نسخة تانية من التطبيق للمقارنة. DPR=دقة الشاشة (2).
import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
const [mode='open',a1,a2,a3,a4]=process.argv.slice(2),root=path.resolve(process.env.ROOT||path.join(path.dirname(fileURLToPath(import.meta.url)),'..')),dpr=+(process.env.DPR||2);
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const block=mode==='open'?a3||'':'';
const srv=http.createServer((q,r)=>{const p=decodeURIComponent(new URL(q.url,'http://x').pathname).replace(/^\/+/,'')||'index.html',f=path.resolve(root,p);
  if(p==='sw.js'||(block&&p.includes(block))||!f.startsWith(root)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return}
  r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});fs.createReadStream(f).pipe(r)});
await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));
const exe=[process.env.BROWSER,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&fs.existsSync(p));
const prof=fs.mkdtempSync(path.join(os.tmpdir(),'map-open-')),port=9300+Math.floor(Math.random()*500);
const pr=spawn(exe,['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port='+port,'--user-data-dir='+prof,'--window-size=390,844','about:blank'],{stdio:'ignore'});
const wait=ms=>new Promise(r=>setTimeout(r,ms));let code=1;const errs=[];
/* بيتسجل من أول الصفحة: أي فريم الخريطة ظاهرة فيه والشكل قديم، أو بلاطة من خريطة Esri القديمة ظاهرة */
const SPY=`(()=>{const R=window.__spy={frames:0,old:0,esri:0,first:{}};const t0=()=>Math.round(performance.now());const mark=k=>{if(!(k in R.first))R.first[k]=t0()};
  const f=()=>{const w=document.getElementById('mapWrap'),a=document.getElementById('app');if(w&&!w.hidden){R.frames++;mark('mapVisible');const h=a.querySelector('header');
    if(!w.classList.contains('l2')||!a.classList.contains('m2')||(h&&getComputedStyle(h).display!=='none')||getComputedStyle(document.getElementById('mbSea')).display!=='none'){R.old++;mark('oldLook')}
    if(document.querySelector('.dk'))mark('dock');if(document.querySelector('.leaflet-control-zoom'))mark('leaflet');
    if([...document.querySelectorAll('img.leaflet-tile-loaded')].some(i=>/World_Ocean/.test(i.src))){R.esri++;mark('esriTile')}
    if(document.querySelector('.leaflet-tile-pane canvas.leaflet-tile-loaded'))mark('depthColours');if(document.querySelector('.leaflet-ct-pane canvas.leaflet-tile-loaded'))mark('contours')}
    requestAnimationFrame(f)};requestAnimationFrame(f)})()`;
try{let pg;for(let i=0;i<60&&!pg;i++){try{pg=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page')}catch{}if(!pg)await wait(250)}
  const ws=new WebSocket(pg.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const cb=new Map();
  ws.addEventListener('message',e=>{const d=JSON.parse(e.data);if(d.id){cb.get(d.id)?.(d.result);cb.delete(d.id)}else if(d.method==='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text)});
  const call=(m,params)=>new Promise(r=>{cb.set(++id,r);ws.send(JSON.stringify({id,method:m,params}))});
  const ev=async x=>{const r=await call('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r?.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r?.result?.value};
  await call('Runtime.enable');await call('Page.enable');await call('Network.enable');
  await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:dpr,mobile:true});
  const url=`http://127.0.0.1:${srv.address().port}/index.html#map`;
  if(mode==='open'){
    const out=a1||'map-open',kb=+(a2||60),secs=+(a4||30);await call('Page.addScriptToEvaluateOnNewDocument',{source:SPY});
    if(kb)await call('Network.emulateNetworkConditions',{offline:false,latency:300,downloadThroughput:kb*1024,uploadThroughput:kb*512});
    call('Page.navigate',{url});const t0=Date.now();let n=0;
    for(const at of [1,2,4,6,9,12,15,20,25,30,40,60].filter(s=>s<=secs)){await wait(Math.max(0,at*1000-(Date.now()-t0)));const r=await call('Page.captureScreenshot',{format:'jpeg',quality:70});if(r?.data){fs.writeFileSync(`${out}-${String(at).padStart(2,'0')}s.jpg`,Buffer.from(r.data,'base64'));n++}}
    const s=await ev('window.__spy');console.log(JSON.stringify({kb,block,shots:n,...s}));code=s.old||errs.length||(!block&&s.esri)?1:0;
  }else{
    await call('Page.navigate',{url});for(let i=0;i<120;i++){if(await ev("(()=>{try{return !!(BM&&landIx&&shadeLy&&ctLy&&atIdx)}catch(e){return false}})()"))break;await wait(250)}
    await wait(1500);await call('Emulation.setCPUThrottlingRate',{rate:+(a2||4)});
    for(const z of (a1||'11,12,13,14').split(',').map(Number)){
      const r=await ev(`(async()=>{const z=${z},cx=Math.floor(BM.lonPx(33.78,z)/256),cy=Math.floor(BM.latPx(27.55,z)/256),T=[];for(let y=-2;y<=2;y++)for(let x=-1;x<=1;x++)T.push({x:cx+x,y:cy+y,z});
        const kk=new Set();for(const c of T)atKeys(BM.tileLat(c.y*256+290,z),BM.tileLon(c.x*256-30,z),BM.tileLat(c.y*256-30,z),BM.tileLon(c.x*256+290,z)).forEach(k=>kk.add(k));if(z>=11)await Promise.all([...kk].map(atLoad));if(typeof srcWait==='function')for(const c of T)await Promise.all(srcWait(c));
        const one=(ly,c)=>new Promise(ok=>{let sync=true;const t=ly.createTile(Object.assign(L.point(c.x,c.y),{z:c.z}),()=>ok());if(ly.createTile.length<2)ok()});
        const q={};const lys={shade:shadeLy,contours:ctLy,land:landLy};try{if(atLy)lys.atlas=atLy}catch(e){}
        if(z>=12||typeof fldMem!=='undefined'){}else delete lys.land;
        if(typeof fldMem!=='undefined')fldMem.clear();
        let all=0;for(const k in lys){if(z<(lys[k].options.minZoom||0))continue;const t=performance.now();for(const c of T)await one(lys[k],c);const d=(performance.now()-t)/T.length;q[k]=+d.toFixed(1);all+=d}q.total=+all.toFixed(1);return q})()`);
      console.log('z'+z,JSON.stringify(r))}
    code=0}
  if(errs.length)console.log('أخطاء:',errs.join(' | '));ws.close()}
catch(e){console.log('خطأ: '+e.message)}
finally{pr.kill();srv.close();await wait(400);try{fs.rmSync(prof,{recursive:true,force:true})}catch{}console.log(code?'FAIL':'PASS');process.exit(code)}
