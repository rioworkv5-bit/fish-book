// اختبار الخريطة من غير نت، والـservice worker شغال بجد:  node tools/test-sea-offline.mjs [مجلد-الصور]
import assert from 'node:assert/strict';import fs from 'node:fs';import {serve,open,suite,wait,root} from './sea-lib.mjs';
const out=process.argv[2],LATE='data/'+Object.keys(JSON.parse(fs.readFileSync(root+'/data/map-files.json','utf8')).files).filter(k=>/icesat.*bin/.test(k)).pop();let corrupt=0,ver='';
const s=await serve({sw:true,edit:(p,b)=>{if(p===LATE&&corrupt-->0)return b.subarray(0,b.length-50);if(p==='sw.js'&&ver)return Buffer.from(b.toString().replace(/fishbook-v\d+/,ver));return null}});
const b=await open(),{t,end}=suite(),ev=b.ev,LIST=JSON.parse(fs.readFileSync(root+'/data/map-files.json','utf8')).files,N=Object.keys(LIST).length;
const box=()=>ev("(document.getElementById('offBox')||{}).innerText||''"),tap=q=>ev(`document.querySelector(${JSON.stringify(q)}).click();1`),shot=async n=>{if(out){await wait(500);await b.shot(out+'/'+n)}};
/* offline للصفحة، والسيرفر نفسه واقف عشان الـservice worker كمان مايلاقيش حاجة */
const net=on=>b.call('Network.emulateNetworkConditions',{offline:!on,latency:0,downloadThroughput:-1,uploadThroughput:-1});
const mapUp="!!(map&&BM&&landIx&&dg&&shadeLy&&landLy&&ctLy&&atIdx&&isIdx)";
/* لو الخريطة مافتحتش: نقول إيه الناقص */
const why=()=>ev("JSON.stringify({map:!!map,BM:!!BM,land:!!landIx,dg:!!dg,shade:!!shadeLy,landLy:!!landLy,ct:!!ctLy,at:!!atIdx,is:!!isIdx,bmFail,L:!!window.L,view,on:navigator.onLine,sw:!!navigator.serviceWorker.controller,note:mapNote})"),up=ms=>b.until(mapUp,ms).catch(async e=>{throw new Error(e.message+' '+await why())});
const dlEnd=ms=>b.until("dl&&!dl.on",ms).catch(async e=>{throw new Error(e.message+' '+await ev("JSON.stringify(dl)"))});
await b.go(s.url);
await t('النسخة القديمة كانت حافظة ملفات خريطة: بتتنقل لمخزن الخريطة ومابتضيعش',async()=>{
  await ev("(async()=>{for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister();for(const k of await caches.keys())await caches.delete(k);const c=await caches.open('fishbook-v60');await c.put(offUrl('atlas/3_2.png'),new Response('old'));await c.put(new URL('index.html',location.href).href,new Response('old'))})().then(()=>1)");
  await b.reload();await b.until("caches.keys().then(k=>k.includes('fishbook-map-1')&&!k.includes('fishbook-v60'))",30000);
  assert.equal(await ev("caches.open(MAPC).then(c=>c.match(offUrl('atlas/3_2.png'))).then(r=>r.text())"),'old');assert.equal(await ev("caches.keys().then(k=>k.filter(x=>x.startsWith('fishbook-v')).length)"),1)});
await t('قبل التحميل: بيقول مش متحمّلة، وبيعرض الحجم',async()=>{
  await b.until("!!navigator.serviceWorker.controller",20000);await ev("go('map')");await up(40000);await tap('[data-act=offopen]');await b.until("/ميجا/.test(document.getElementById('offBox').innerText)");assert.match(await box(),/مش متحمّلة/);assert.equal(await ev("offSt.ok"),false);await shot('12-offline-before.png')});
await t('النت وقع في نص التحميل: بيقول، وبيكمّل على اللي نزل',async()=>{
  /* السيرفر المحلي سريع جدًا: من غير تأخير، التحميل ممكن يخلص قبل ما نقطع النت */
  s.slow=60;await tap('[data-act=offgo]');await b.until("dl&&dl.done>60",60000);await shot('13-offline-progress.png');assert.ok(await ev("dl.on"),'التحميل خلص قبل قطع النت');s.mode='fail';try{await dlEnd(120000)}finally{s.mode='ok';s.slow=0}assert.match(await box(),/النت وقع|لسه ناقص/);assert.notEqual(await ev("offSt.ok"),true);
  const had=N-await ev("offMissing(Object.keys(offList)).then(m=>m.length)");assert.ok(had>60);corrupt=1;await tap('[data-act=offgo]');await b.until("dl&&dl.n>0");const n=await ev("dl.n");assert.ok(n<=N-had+1,n+' '+had);
  await dlEnd(180000);assert.match(await box(),/جاهزة من غير نت/);await b.until("offSize.near===0");await shot('14-offline-ready.png')});
await t('كل ملف في المخزن بحجمه وبصمته، والملف اللي وصل ناقص اتجاب تاني',async()=>{
  assert.equal(await ev("offMissing(Object.keys(offList)).then(m=>m.length)"),0);assert.ok(corrupt<=0);
  assert.deepEqual(await ev("(async()=>{const c=await caches.open(MAPC),bad=[];for(const k of Object.keys(offList)){const r=await c.match(offUrl(k)),b=await r.arrayBuffer();if(await offHash(b,k)!==offList[k][1])bad.push(k)}return bad})()"),[])});
await t('ملف اتمسح من المخزن: مابيقولش جاهزة',async()=>{await ev("caches.open(MAPC).then(c=>c.delete(offUrl('land.json'))).then(()=>offCheck()).then(()=>1)");assert.equal(await ev("offSt.ok"),false);assert.equal(await ev("offSt.miss"),1);await ev("openOffline();1");await tap('[data-act=offgo]');await b.until("dl&&!dl.on&&dl.fin",60000);await ev("closeSheet();1")});
await s.stop();await net(false);b.errs.length=0;
await t('من غير نت خالص: الصفحة والخريطة بيفتحوا من الأول، بالأعماق والساحل والخطوط',async()=>{
  const T=Date.now();await b.reload();await ev("go('map')");await up(20000);console.log('   الخريطة فتحت من غير نت في '+((Date.now()-T)/1000).toFixed(1)+' ث');
  for(const [la,lo,z] of [[27.60,33.84,12],[27.25,33.85,13],[25.6,34.65,12],[27.6,33.84,14]]){await ev(`map.setView([${la},${lo}],${z},{animate:false});1`);await wait(1800);
    const r=await ev("(()=>{let n=0;document.querySelectorAll('.leaflet-tile-pane canvas').forEach(c=>{const x=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=3;i<x.length;i+=4001)if(x[i]>0){n++;break}});return {n,ct:document.querySelectorAll('.leaflet-ct-pane canvas').length,x:document.getElementById('mapXd').innerText,at:Object.values(atT).filter(p=>p.T).length}})()");
    assert.ok(r.n>=6,JSON.stringify(r));assert.ok(r.ct>=4);assert.match(r.x,/\d|بر/,'علامة العمق: '+r.x)}
  await shot('15-offline-map.png')});
await t('من غير نت: القمر الصناعي بيقول ويرجع لخريطتنا، حتى لو الألوان مقفولة',async()=>{
  await ev("shadeOn=false;bmSync();setMapBase('sat');1");await b.until("mapBase==='chart'",5000);assert.match(await ev("document.getElementById('seaMsg').innerText"),/القمر الصناعي/);assert.ok(await ev("map.hasLayer(shadeLy)"));await shot('16-offline-satellite.png');await ev("shadeOn=true;bmSync();1")});
await t('من غير نت: تسجيل وطرحة وحفظ، وبيفضلوا بعد إعادة الفتح',async()=>{
  await ev("trackToggle().then(()=>1)");await ev("__gps.sail({lat:27.6,lon:33.84,secs:1200}).then(()=>1)");await tap('#seaActs [data-act=castgo]');await b.until("marks.length===1");await b.reload();await ev("Promise.all([recReady,marksReady]).then(()=>1)");assert.equal(await ev("marks.length"),1);assert.ok(await ev("marks[0].d>0"));assert.ok(await ev("track.length")>200);
  await ev("go('map')");await up(20000);await ev("__gps.sail({lat:27.6,lon:33.89,secs:60}).then(()=>1)");await ev("openTrkSave();1");await wait(200);await ev("document.querySelector('#sheet form [type=submit]').click();1");await b.until("trks.length===1&&!recOn()");await b.reload();await ev("trkReady.then(()=>1)");assert.equal(await ev("trks.length"),1)});
await s.start();s.mode='hang';await net(true);
await t('الشبكة موجودة وميتة (زي وسط البحر): الخريطة بتفتح ومفيش شاشة واقفة',async()=>{
  const T=Date.now();await b.call('Page.reload',{});await wait(300);await b.until("typeof go==='function'&&document.readyState!=='loading'",30000);const a=Date.now()-T;await ev("go('map')");await up(30000);const c=Date.now()-T;console.log('   الصفحة '+(a/1000).toFixed(1)+' ث، والخريطة '+(c/1000).toFixed(1)+' ث');assert.ok(c<15000,c+'')});
s.mode='ok';
await t('تحديث التطبيق: مخزن الخريطة بيفضل، ولسه جاهزة',async()=>{
  ver='fishbook-v999';await b.reload();await ev("navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>1)");await b.until("caches.keys().then(k=>k.includes('fishbook-v999')&&k.filter(x=>x.startsWith('fishbook-v')).length===1)",40000);await ev("offCheck().then(()=>1)");assert.equal(await ev("offSt.ok"),true)});
await t('مفيش أخطاء في الصفحة',async()=>{assert.deepEqual(b.errs,[])});
await end(b.quit,s.stop);
