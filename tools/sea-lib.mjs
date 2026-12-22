// أدوات اختبارات البحر (test-sea-*.mjs): سيرفر محلي، ومتصفح مخفي بمقاس الموبايل، وGPS وساعة وهميين.
// الـGPS الوهمي: __gps.at(lat,lon,{acc,speed,heading}) قراية، __gps.err(code) غلط، __gps.deny=true الإذن مرفوض.
// الساعة الوهمية: __clk.add(ثواني) بتقدّم الوقت، وبتشغّل عداد الخمس ثواني بتاع التسجيل زي ما هيشتغل في الحقيقة.
import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import zlib from 'node:zlib';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
export const root=process.env.ROOT?path.resolve(process.env.ROOT):path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export const wait=ms=>new Promise(r=>setTimeout(r,ms));
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.mp3':'audio/mpeg'};
/* sw: true يسيب الـservice worker يشتغل. srv.hits عدد مرات طلب كل ملف. srv.slow تأخير كل رد بالملي ثانية. srv.mode: 'ok' | 'hang' (الشبكة موجودة وميتة) | 'fail' */
export async function serve({sw=false,edit=null}={}){
  const o={hits:{},mode:'ok',slow:0,bad:new Set()};
  const srv=http.createServer(async (q,r)=>{if(o.slow)await wait(o.slow);const p=decodeURIComponent(new URL(q.url,'http://x').pathname).replace(/^\/+/,'')||'index.html',f=path.resolve(root,p);o.hits[p]=(o.hits[p]||0)+1;
    if(o.mode==='hang')return;if(o.mode==='fail'||o.bad.has(p)){r.writeHead(503);r.end();return}
    if(!f.startsWith(root)||!fs.existsSync(f)||!fs.statSync(f).isFile()||(p==='sw.js'&&!sw)){r.writeHead(404);r.end();return}
    let b=fs.readFileSync(f);if(edit)b=edit(p,b)||b;const h={'Content-Type':TYPES[path.extname(f)]||'application/octet-stream','Cache-Control':'max-age=600'};
    if(/\.(js|html|json|css)$/.test(f)&&/gzip/.test(q.headers['accept-encoding']||'')){b=zlib.gzipSync(b);h['Content-Encoding']='gzip'}
    r.writeHead(200,h);r.end(b)});
  await new Promise(ok=>srv.listen(0,'127.0.0.1',ok));o.port=srv.address().port;o.url=`http://127.0.0.1:${o.port}/index.html`;
  o.stop=()=>new Promise(ok=>{srv.closeAllConnections();srv.close(ok)});o.start=()=>new Promise(ok=>srv.listen(o.port,'127.0.0.1',ok));return o}
const FAKE=()=>{
  /* الساعة */
  const RD=Date,off=()=>+(sessionStorage.getItem('__off')||0);let O=off();
  class FD extends RD{constructor(...a){if(a.length)super(...a);else super(RD.now()+O)}static now(){return RD.now()+O}}
  window.Date=FD;const ticks=[],SI=window.setInterval;window.setInterval=(f,ms,...a)=>{if(ms===5000){ticks.push(f);return -1}return SI(f,ms,...a)};
  let acc=0;window.__clk={add(s){while(s>0){const d=Math.min(s,5-acc);O+=d*1000;s-=d;acc+=d;if(acc>=5){acc=0;ticks.forEach(f=>f())}}sessionStorage.setItem('__off',O)},
    /* الموبايل نايم: الوقت بيعدي والعداد واقف */
    sleep(s){O+=s*1000;sessionStorage.setItem('__off',O);ticks.forEach(f=>f())},tick(){ticks.forEach(f=>f())}};
  /* الـGPS */
  const W=new Map();let n=1,last=null;
  const mk=(lat,lon,o={})=>({coords:{latitude:lat,longitude:lon,accuracy:o.acc??6,speed:o.speed??null,heading:o.heading??null,altitude:null,altitudeAccuracy:null},timestamp:o.t??Date.now()});
  const E=c=>({code:c,message:'fake',PERMISSION_DENIED:1,POSITION_UNAVAILABLE:2,TIMEOUT:3});
  const G=window.__gps={deny:false,restarts:0,get watchers(){return W.size},at(a,b,o){last=mk(a,b,o);[...W.values()].forEach(w=>w.ok(last))},err(c){[...W.values()].forEach(w=>w.no&&w.no(E(c)))},none(){last=null},
    /* الإبحار: من نقطة باتجاه وسرعة، قراية كل every ثانية */
    async sail({lat,lon,brg=90,kts=10,secs,every=4,acc=6,wob=0}){const ms=kts/1.94384,R=Math.PI/180;let a=lat,b=lon,k=0;
      for(let t=0;t<secs;t+=every){const h=brg+wob*Math.sin(t/300);a+=ms*every*Math.cos(h*R)/111320;b+=ms*every*Math.sin(h*R)/(111320*Math.cos(a*R));__clk.add(every);G.at(a,b,{acc,speed:ms,heading:(h+360)%360});if(++k%40===0)await new Promise(r=>setTimeout(r,0))}
      return [a,b]}};
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
    watchPosition(ok,no){const id=n++;G.restarts++;if(G.deny)setTimeout(()=>no&&no(E(1)),5);else W.set(id,{ok,no});return id},clearWatch(id){W.delete(id)},
    getCurrentPosition(ok,no){setTimeout(()=>{if(G.deny)no&&no(E(1));else if(last)ok(Object.assign({},last,{timestamp:Date.now()}));else no&&no(E(3))},20)}}});
  /* الخروج من الشاشة */
  let vis='visible';Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>vis});Object.defineProperty(document,'hidden',{configurable:true,get:()=>vis!=='visible'});
  window.__vis=v=>{vis=v;document.dispatchEvent(new Event('visibilitychange'))};
  /* قفل الشاشة والمشاركة */
  window.__wake={held:0,asked:0,fail:false,drop(){(this.all||[]).forEach(f=>f())}};
  try{Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:async()=>{__wake.asked++;if(__wake.fail)throw new Error('no');__wake.held++;const L=[];const w={released:false,addEventListener:(k,f)=>L.push(f),release:async()=>{if(w.released)return;w.released=true;__wake.held--;L.forEach(f=>f())}};(__wake.all=__wake.all||[]).push(()=>w.release());return w}}})}catch(e){}
  window.__shared=[];
  Object.defineProperty(navigator,'share',{configurable:true,writable:true,value:async d=>{__shared.push(d)}});
  Object.defineProperty(navigator,'canShare',{configurable:true,writable:true,value:d=>!d.files||d.files.every(f=>/\.(txt|gpx)$/.test(f.name))});
};
export async function open({w=390,h=844,scale=2,fake=true}={}){
  const exe=[process.env.BROWSER,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&fs.existsSync(p));
  if(!exe){console.log('مفيش متصفح');process.exit(2)}
  const prof=fs.mkdtempSync(path.join(os.tmpdir(),'sea-test-')),port=9300+Math.floor(Math.random()*600);
  const pr=spawn(exe,['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port='+port,'--user-data-dir='+prof,`--window-size=${w},${h}`,'about:blank'],{stdio:'ignore'});
  process.on('exit',()=>{try{pr.kill()}catch{}});
  let pg;for(let i=0;i<80&&!pg;i++){try{pg=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page')}catch{}if(!pg)await wait(250)}
  const B={errs:[],port};
  const attach=async pg=>{const ws=new WebSocket(pg.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const P=new Map();
    ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){const r=P.get(d.id);P.delete(d.id);r&&r(d.error?{error:d.error}:d.result)}else if(d.method==='Runtime.exceptionThrown')B.errs.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text)};
    const t={call:(m,params)=>new Promise(r=>{const k=++id;P.set(k,r);ws.send(JSON.stringify({id:k,method:m,params}))}),close:()=>ws.close()};
    t.ev=async x=>{const r=await t.call('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true,userGesture:true});if(r?.exceptionDetails)throw new Error((r.exceptionDetails.exception?.description||r.exceptionDetails.text)+'\n   في: '+x.slice(0,160));return r?.result?.value};
    t.until=async(x,ms=20000)=>{const T=Date.now();for(;;){let v=null;try{v=await t.ev(x)}catch(e){}if(v)return v;if(Date.now()-T>ms)throw new Error('مجاش: '+x.slice(0,200));await wait(120)}};
    t.shot=async f=>{const r=await t.call('Page.captureScreenshot',{format:'png'});fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,Buffer.from(r.data,'base64'))};
    t.go=async u=>{await t.call('Page.navigate',{url:u});await wait(150);await t.until("document.readyState!=='loading'&&typeof go==='function'")};
    t.reload=async()=>{await t.ev("window.__old=1");await t.call('Page.reload',{});await t.until("!window.__old&&document.readyState!=='loading'&&typeof go==='function'")};
    await t.call('Runtime.enable');await t.call('Page.enable');await t.call('Network.enable');
    await t.call('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:scale,mobile:true});await t.call('Emulation.setTouchEmulationEnabled',{enabled:true});
    if(fake)await t.call('Page.addScriptToEvaluateOnNewDocument',{source:'('+FAKE+')();try{localStorage.setItem("fishbook-tour","1");localStorage.setItem("fishbook-areaok","1")}catch(e){}'});
    return t};
  Object.assign(B,await attach(pg));
  B.newTab=async()=>{const r=await(await fetch(`http://127.0.0.1:${port}/json/new?about:blank`,{method:'PUT'})).json();return attach(r)};
  B.quit=async()=>{try{B.close()}catch{}pr.kill();await wait(500);try{fs.rmSync(prof,{recursive:true,force:true})}catch{}};
  return B}
/* مجموعة اختبارات: t('الاسم', async()=>{...}) */
export function suite(){const o={n:0,bad:0};o.t=async(name,f)=>{const T=Date.now();try{await f();o.n++;console.log('✓',name,'('+((Date.now()-T)/1000).toFixed(1)+' ث)')}catch(e){o.bad++;console.log('✗',name,'\n   ',e.message)}};
  o.end=async(...stop)=>{for(const f of stop)try{await f()}catch{}console.log(o.bad?`FAIL: ${o.bad} من ${o.n+o.bad}`:`PASS: ${o.n} اختبار`);process.exit(o.bad?1:0)};return o}
