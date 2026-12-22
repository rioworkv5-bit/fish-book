// اختبار تسجيل الرحلة بـGPS وهمي:  node tools/test-sea-track.mjs [مجلد-الصور]
// رحلة 10 ساعات، ضياع إشارة، شاشة مقفولة، إعادة تحميل وسط الرحلة، تغيّر اليوم، موبايل مليان، ونقل التراكات القديمة.
import assert from 'node:assert/strict';import {serve,open,suite,wait} from './sea-lib.mjs';
const out=process.argv[2],s=await serve(),b=await open(),{t,end}=suite(),ev=b.ev;
const idb=(st)=>ev(`seaTx(['${st}'],'readonly',x=>x.objectStore('${st}').getAll())`);
const st=()=>ev("({on:recOn(),n:track.length,nm:rec&&rec.nm,g:recSum(track),w:meWatch!==null,ws:__gps.watchers,bar:document.getElementById('recBar').textContent,cls:document.getElementById('recBar').className,hid:document.getElementById('recBar').hidden})");
const clean=async()=>{await ev("(async()=>{recStop();recClear();localStorage.clear();await seaTx(['live','tracks','tpts'],'readwrite',x=>{['live','tracks','tpts'].forEach(k=>x.objectStore(k).clear())});trks=[];return 1})()");await b.reload();await ev("recReady.then(()=>trkReady).then(()=>1)")};
await b.go(s.url);await ev("recReady.then(()=>1)");
await t('الخطأ العابر في الـGPS مابيوقفش التسجيل، وبيرجع يكمّل لوحده',async()=>{
  await ev("go('map');trackToggle().then(()=>1)");await b.until("!!map");await ev("__gps.sail({lat:27.3,lon:33.85,secs:120}).then(()=>1)");let x=await st();assert.ok(x.on&&x.n>20,JSON.stringify(x));const n0=x.n;
  await ev("__gps.err(3);__gps.err(2);1");x=await st();assert.ok(x.on&&x.w&&x.ws===1,'وقف بعد الخطأ');
  const r0=await ev("__gps.restarts");await ev("__clk.add(60);1");x=await st();assert.match(x.bar,/ضاعت/);assert.equal(x.cls,'warn');assert.ok(await ev("__gps.restarts")>r0,'ماشغّلش الـGPS من جديد');assert.equal(x.ws,1);
  if(out)await b.shot(out+'/02-gps-lost.png');
  await ev("__clk.add(300);__gps.sail({lat:27.33,lon:33.9,secs:60}).then(()=>1)");x=await st();assert.equal(x.g.n,1);assert.ok(x.n>n0);assert.equal(x.cls,'');assert.match(x.bar,/وقف مرة/);
  assert.equal(await ev("track.find(p=>p[3])[3]"),2)});
await t('الجزء اللي التسجيل كان واقف فيه مش محسوب في المسافة، ومرسوم متقطع',async()=>{
  const x=await ev("({nm:rec.nm,calc:routeNm(track),direct:track.reduce((a,p,i)=>i?a+mBetween(track[i-1],p)/1852:0,0),dash:trackLy.getLayers().filter(l=>l.options.dashArray).length})");
  assert.ok(Math.abs(x.nm-x.calc)<.02,JSON.stringify(x));assert.ok(x.direct>x.calc+2);assert.equal(x.dash,1)});
await t('الشاشة اتقفلت 12 دقيقة: بيتقال بوضوح، وقفل الشاشة بيتطلب تاني',async()=>{
  const a=await ev("__wake.asked");await ev("__vis('hidden');__wake.drop();__clk.sleep(720);__vis('visible');1");await ev("__gps.sail({lat:27.36,lon:33.95,secs:30}).then(()=>1)");await wait(50);
  const x=await ev("({p:track.filter(p=>p[3]).pop(),m:document.getElementById('seaMsg').innerText,a:__wake.asked,h:__wake.held})");assert.equal(x.p[3],1);assert.ok(x.p[4]>700&&x.p[4]<760);assert.match(x.m,/الشاشة اتقفلت/);assert.ok(x.a>a&&x.h===1,'wake '+JSON.stringify(x));
  if(out)await b.shot(out+'/03-screen-locked-notice.png')});
await t('إعادة تحميل الصفحة وسط الرحلة: كل النقط موجودة والتسجيل بيكمّل لوحده',async()=>{
  const n=(await st()).n,id=await ev("rec.id");await ev("__clk.add(3);1");await b.reload();await ev("recReady.then(()=>1)");let x=await st();assert.equal(x.n,n);assert.ok(x.on&&x.w);assert.equal(await ev("rec.id"),id);
  await ev("__gps.sail({lat:27.361,lon:33.957,secs:40}).then(()=>1)");x=await st();assert.ok(x.n>n);assert.equal(await ev("track["+n+"][3]"),3)});
await t('اليوم اتغيّر والرحلة شغالة: الصفحة مابتتحملش من جديد',async()=>{
  await ev("window.__same=1;go('home');live='ok';__clk.sleep(86400);1");await ev("refreshLive().then(()=>1)");await wait(600);assert.equal(await ev("window.__same"),1);assert.ok((await st()).on)});
await t('رحلة 10 ساعات (أكتر من 4000 نقطة): كلها بتتحفظ وبترجع بعد إعادة التحميل، وبتتحفظ باسمها',async()=>{
  await clean();await ev("trackToggle().then(()=>1)");await ev("__gps.sail({lat:26.6,lon:34.05,brg:350,kts:9,secs:36000,every:4,wob:60}).then(()=>1)");let x=await st();console.log('   نقط',x.n,'· ميل',x.nm.toFixed(1));assert.ok(x.n>8500);assert.ok(Math.abs(x.nm-90)<1.5);assert.equal(x.g.n,0);
  const ls=await ev("recLs().length");assert.ok(ls<=2,'localStorage فيه '+ls);await b.reload();await ev("recReady.then(()=>1)");x=await st();assert.ok(x.n>8500&&x.on);assert.ok(Math.abs(x.nm-90)<1.5);assert.match(x.bar,/10:0/);
  await ev("go('map')");await b.until("!!(map&&trackLy)");await ev("__gps.sail({lat:track[track.length-1][0],lon:track[track.length-1][1],brg:0,secs:12}).then(()=>1)");await wait(1500);if(out)await b.shot(out+'/01-recording.png');
  const mb=()=>ev("document.getElementById('mbTrk').className");assert.match(await mb(),/rec/);await ev("document.getElementById('mbTrk').click();1");assert.ok((await st()).on,'فتح اللوحة وقّف التسجيل');if(out){await wait(500);await b.shot(out+'/04-stop-save.png')}
  await ev("document.querySelector('#sheet [data-act=trkstop]').click();1");x=await st();assert.ok(!x.on&&!x.w,'دوسة واحدة على «وقّف واحفظ» ماوقفتش التسجيل');assert.ok(await ev("document.getElementById('ovl').hidden"));
  await b.until("trks.length===1&&!rec");assert.doesNotMatch(await mb(),/rec|idle/);await wait(200);if(out)await b.shot(out+'/04b-stopped.png');
  await ev("document.querySelector('#seaMsg [data-act=trkname]').click();document.getElementById('tName').value='رحلة طويلة';document.querySelector('#trkForm [type=submit]').click();1");await b.until("trks[0].name==='رحلة طويلة'&&!!document.getElementById('trkSh')");if(out){await wait(400);await b.shot(out+'/04c-list.png')}
  await ev("document.querySelector('#sheet [data-act=trkshow]').click();1");await b.until("trkOn!==null&&mapSel&&mapSel.t==='trk'");
  await wait(300);assert.equal((await idb('live')).length,0);assert.equal((await idb('tracks'))[0].n>8500,true);assert.equal((await st()).hid,true);assert.ok(await ev("trkLy.getLayers().length")>0);if(out){await wait(1200);await b.shot(out+'/05-saved-track.png')}
  await ev("openTrks();document.querySelector('#sheet [data-act=trkhide]').click();1");assert.equal(await ev("trkOn"),null);assert.equal(await ev("trkLy.getLayers().length"),0);
  await b.reload();await ev("trkReady.then(()=>1)");assert.equal(await ev("trks.length"),1);assert.equal(await ev("trks[0].name"),'رحلة طويلة');assert.ok(await ev("trkPts(trks[0]).then(p=>p.length)")>8500)});
await t('التطبيق اتقفل ساعتين: بيسأل يكمّل ولا يحفظ. وبعد يوم: بيتحفظ لوحده في تراكاتي',async()=>{
  await clean();await ev("trackToggle().then(()=>1)");await ev("__gps.sail({lat:27.2,lon:33.9,secs:900}).then(()=>1)");const n=(await st()).n;await ev("__clk.sleep(7200);1");await b.reload();await ev("recReady.then(()=>1)");let x=await st();assert.ok(!x.on&&!x.w&&x.n===n);assert.match(x.bar,/مش محفوظ/);await ev("document.getElementById('recBar').click();1");assert.match(await ev("document.getElementById('sheet').innerText"),/احفظه[^]*كمّل تسجيل/);
  if(out){await wait(800);await b.shot(out+'/06-resume-ask.png')}
  await ev("closeSheet();1");  await ev("trackToggle().then(()=>1)");await ev("__gps.sail({lat:27.21,lon:33.95,secs:60}).then(()=>1)");x=await st();assert.ok(x.on&&x.n>n&&x.g.n===1);
  await ev("__clk.sleep(30*3600);1");await b.reload();await ev("recReady.then(()=>1)");x=await st();assert.ok(x.hid&&x.n===0);assert.equal(await ev("trks.length"),1);assert.ok(await ev("trkPts(trks[0]).then(p=>p.length)")>n);assert.match(await ev("document.getElementById('seaMsg').innerText"),/تراكاتي/)});
await t('قديم: تراكات وأثر النسخة اللي فاتت بيتنقلوا من غير نقص (حتى الأثر الأقدم من يوم)',async()=>{
  await clean();await ev(`(()=>{const p=k=>Array.from({length:50},(_,i)=>[27+k*.1+i*.001,33.9]);localStorage.setItem('fishbook-tracks',JSON.stringify([{id:11,name:'<b>أ</b>',at:1e12,p:p(1),nm:3},{id:12,name:'مسار',at:2e12,p:p(2),nm:3,kind:'route'}]));
    localStorage.setItem('fishbook-track',JSON.stringify({at:Date.now()-3*864e5,p:p(3)}));localStorage.setItem('fishbook-marks',JSON.stringify([{id:5,name:'شعب',lat:27.1,lon:33.9}]))})()`);
  await b.reload();await ev("Promise.all([recReady,trkReady]).then(()=>1)");assert.equal(await ev("trks.length"),3);assert.equal(await ev("localStorage.getItem('fishbook-track')"),null);assert.ok(await ev("!!localStorage.getItem('fishbook-tracks')"),'النسخة القديمة اتمسحت بدري');
  await b.reload();await ev("trkReady.then(()=>1)");assert.equal(await ev("trks.length"),3);assert.equal(await ev("localStorage.getItem('fishbook-tracks')"),null);assert.equal(await ev("trkPts(trks.find(t=>t.id===11)).then(p=>p.length)"),50);assert.equal(await ev("marks.length"),1);
  await ev("trkReady.then(openTrks)");assert.equal(await ev("document.querySelectorAll('#sheet b').length"),0,'اسم التراك اتقري HTML');
  await ev("document.querySelector('#sheet [data-act=trkdel][data-id=\"11\"]').click();1");assert.equal(await ev("trks.length"),3);await ev("document.querySelector('#sheet [data-act=trkdelok]').click();1");await b.until("trks.length===2");await b.reload();await ev("trkReady.then(()=>1)");assert.equal(await ev("trks.length"),2)});
await t('مخزن IndexedDB مش شغال: التسجيل مكمّل على localStorage ومفيش نقطة بتضيع',async()=>{
  await clean();await ev("window.__tx=seaTx;1");await ev("seaTx=async()=>{throw new Error('dead')};trackToggle().then(()=>1)");await ev("__gps.sail({lat:27.2,lon:33.9,secs:2400}).then(()=>1)");const x=await st();assert.ok(x.n>550&&x.on);assert.notEqual(x.cls,'bad');
  await b.reload();await ev("recReady.then(()=>1)");assert.equal((await st()).n,x.n)});
await t('localStorage مليان: IndexedDB بيشيل. والاتنين مليانين: تحذير أحمر والتسجيل مابيقفش',async()=>{
  await clean();await ev("(()=>{let k=1<<20,i=0;while(k>16){try{localStorage.setItem('zz'+i++,'x'.repeat(k))}catch(e){k>>=1}}})()");
  await ev("trackToggle().then(()=>1)");await ev("__gps.sail({lat:27.2,lon:33.9,secs:300}).then(()=>1)");await wait(300);let x=await st();assert.ok(x.n>60);assert.notEqual(x.cls,'bad');const n=x.n;
  const db=(await idb('live')).filter(r=>r.k>=0).reduce((a,r)=>a+r.p.length,0);assert.equal(db,n);
  await ev("window.__tx=seaTx;1");await ev("seaTx=async()=>{throw new Error('full')};__gps.sail({lat:27.21,lon:33.91,secs:60}).then(()=>1)");await wait(100);x=await st();assert.equal(x.cls,'bad');assert.ok(x.on&&x.n>n);if(out)await b.shot(out+'/07-storage-full.png');
  await ev("openTrks();document.querySelector('#sheet [data-act=trkstop]').click();1");await b.until("/التسجيل وقف[^]*مليانة/.test(document.getElementById('seaMsg').innerText)");assert.equal((await st()).on,false);assert.ok(await ev("!!rec&&track.length>"+n));await ev("seaTx=window.__tx;1")});
await t('زرار «مكاني»: بيوري مكانك من غير تراك ولا تسجيل، ووقت التسجيل بيرجّعك لمكانك بس',async()=>{
  await clean();await ev("go('map')");await b.until("!!(map&&BM&&landIx)");await ev("map.setView([26.5,34.2],9,{animate:false});__gps.at(27.35,33.9,{acc:8});document.getElementById('mbLoc').click();1");await b.until("mapSel&&mapSel.t==='me'");
  let x=await st();assert.ok(!x.on&&!x.w&&x.n===0&&x.hid);assert.equal(await ev("trackLy?trackLy.getLayers().length:0"),0);assert.ok(await ev("!!meMk&&Math.abs(map.getCenter().lat-27.35)<.01&&Math.abs(map.getCenter().lng-33.9)<.01"));if(out){await wait(1500);await b.shot(out+'/12-my-place.png')}
  await ev("mapSel=null;trackToggle().then(()=>1)");await ev("__gps.sail({lat:27.35,lon:33.9,secs:60}).then(()=>1)");const n=(await st()).n;await ev("meFollow=false;map.setView([26.5,34.2],9,{animate:false});document.getElementById('mbLoc').click();1");await wait(500);x=await st();assert.ok(x.on&&x.n===n);assert.ok(await ev("Math.abs(map.getCenter().lat-mePos.lat)<.01"))});
await t('الإذن مرفوض: التسجيل بيقف وبيقول السبب، واللي اتسجل بيفضل',async()=>{
  await clean();await ev("trackToggle().then(()=>1)");await ev("__gps.sail({lat:27.2,lon:33.9,secs:100}).then(()=>1)");const n=(await st()).n;await ev("__gps.err(1);1");const x=await st();assert.ok(!x.on&&!x.w&&x.n===n&&!x.hid);assert.match(await ev("document.getElementById('seaMsg').innerText"),/الموقع مقفول/)});
await t('المركب واقفة ساعتين والـGPS بيترعش: المسافة مابتزيدش بالغلط. ونطة مستحيلة بتترمي',async()=>{
  await clean();await ev("trackToggle().then(()=>1)");await ev("(async()=>{let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647-.5;for(let i=0;i<1800;i++){__clk.add(4);__gps.at(27.2+r()*1.6e-4,33.9+r()*1.6e-4,{acc:12,speed:.1});if(i%100===0)await new Promise(r=>setTimeout(r))}})().then(()=>1)");
  let x=await st();assert.ok(x.nm<.15,'زادت '+x.nm);assert.equal(x.g.n,0);const n=x.n;await ev("__clk.add(4);__gps.at(28.2,34.9,{});__clk.add(4);__gps.at(27.2,33.9,{});1");x=await st();assert.ok(x.n<=n+1&&x.nm<.2)});
await t('نافذتين مفتوحين: التانية مابتلخبطش التسجيل',async()=>{
  await clean();await ev("trackToggle().then(()=>1)");await ev("__gps.sail({lat:27.2,lon:33.9,secs:100}).then(()=>1)");const n=(await st()).n,q=await b.newTab();await q.go(s.url);await q.ev("recReady.then(()=>1)");assert.equal(await q.ev("track.length"),0);
  await q.ev("trackToggle().then(()=>1)");assert.equal(await q.ev("recOn()"),false);assert.match(await q.ev("document.getElementById('seaMsg').innerText"),/نافذة تانية/);assert.equal((await st()).n,n);q.close()});
await t('مفيش أخطاء في الصفحة',async()=>{assert.deepEqual(b.errs,[])});
await end(b.quit,s.stop);
