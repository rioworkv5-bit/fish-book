// اختبار تسجيل الطرحة:  node tools/test-sea-cast.mjs [مجلد-الصور]
import assert from 'node:assert/strict';import {serve,open,suite,wait} from './sea-lib.mjs';
const out=process.argv[2],s=await serve(),b=await open(),{t,end}=suite(),ev=b.ev;
const msg=()=>ev("document.getElementById('seaMsg').hidden?'':document.getElementById('seaMsg').innerText"),tap=q=>ev(`document.querySelector(${JSON.stringify(q)}).click();1`);
await b.go(s.url);await ev("localStorage.setItem('fishbook-marks',JSON.stringify([{id:5,name:'شعب قديم',lat:27.55,lon:33.75}]));1");await b.reload();await ev("Promise.all([recReady,marksReady]).then(()=>1)");
await ev("go('map')");await b.until("!!(map&&BM&&landIx&&dg)");
await t('زرار الطرحة بيفتح لوحة، والحفظ في مكاني: المكان والوقت والعمق',async()=>{
  await ev("trackToggle().then(()=>1)");await ev("__gps.sail({lat:27.60,lon:33.84,secs:60}).then(()=>1)");await tap('#mbCast');assert.equal(await ev("marks.length"),1);if(out){await wait(400);await b.shot(out+'/07-cast-sheet.png')}await tap('#castForm [type=submit]');await b.until("marks.length===2");
  const m=await ev("marks[1]"),p=await ev("({a:mePos.lat,b:mePos.lon,n:Date.now()})");assert.equal(m.kind,'cast');assert.equal(m.name,'طرحة 1');assert.ok(Math.abs(m.lat-p.a)<2e-6&&Math.abs(m.lon-p.b)<2e-6);assert.ok(p.n-m.t<3000);assert.ok(m.d>0,'مفيش عمق');assert.equal(m.acc,6);
  await wait(200);assert.match(await msg(),/طرحة 1 اتحفظت/);assert.ok(await ev("document.getElementById('ovl').hidden"));if(out){await ev("map.setZoom(13,{animate:false});1");await wait(2000);await ev("__gps.at(mePos.lat,mePos.lon,{speed:0});1");await b.shot(out+'/08-cast-saved.png')}});
await t('دوستين ورا بعض مابيعملوش طرحتين، والحفظ عند العلامة بالاسم والسمك',async()=>{
  await ev("castNow();1");await wait(100);assert.equal(await ev("marks.length"),2);
  await ev("map.setView([27.58,33.86],13,{animate:false});1");await tap('#mbCast');await ev("cName.value='<b>تجربة</b>';cFish.value='شعور';1");await tap('#sheet [data-act=castmid]');assert.equal(await ev("marks.length"),3);
  const m=await ev("marks[2]");assert.ok(Math.abs(m.lat-27.58)<1e-3&&Math.abs(m.lon-33.86)<1e-3);assert.equal(m.fish,'شعور');assert.match(await msg(),/<b>تجربة<\/b>/);await tap('#seaMsg [data-act=castundo]');assert.equal(await ev("marks.length"),2);await ev(`openMarkEdit(marks[1].id);1`)});
await t('تعديل الاسم والسمك والعمق والملاحظة، وكلام فيه أكواد بيتعرض زي ما هو',async()=>{
  await ev("eName.value='<img src=x onerror=window.__x=1>';eFish.value='ناجل';eDep.value='31';eNote.value='<b>كويس</b>';1");if(out){await wait(400);await b.shot(out+'/09-cast-edit.png')}await tap('#editForm [type=submit]');await b.until("document.getElementById('ovl').hidden");
  const m=await ev("marks[1]");assert.equal(m.fish,'ناجل');assert.equal(m.d,31);assert.ok(!m.da);await ev(`castShow(${m.id});1`);await wait(200);assert.equal(await ev("window.__x"),null??undefined);assert.equal(await ev("document.querySelectorAll('#mapBar img').length"),0);assert.match(await ev("mapBar&&document.getElementById('mapBar').innerText"),/31 متر/)});
await t('من غير تسجيل: بيجيب المكان مرة واحدة. ومن غير إشارة: بيقول، وبيعرض آخر مكان',async()=>{
  await ev("mapSel=null;recStop();recClear();mapBar();__clk.add(60);__gps.at(27.61,33.86,{acc:9});castNow().then(()=>1)");assert.equal(await ev("marks.length"),3);
  await ev("__clk.add(120);__gps.none();castNow().then(()=>1)");assert.equal(await ev("marks.length"),3);assert.match(await msg(),/ماتحفظتش/);await tap('#seaMsg [data-act=castold]');await wait(100);assert.equal(await ev("marks.length"),4);assert.equal(await ev("marks[3].old"),1);
  await tap('#seaMsg [data-act=castundo]');assert.equal(await ev("marks.length"),3)});
await t('الإدارة على الباقة الفري: الطرحة والتسجيل مابيتقفلوش، وفوق حد البرو',async()=>{
  await ev("me={is_admin:true,role:'owner'};labsFlag=true;testPlan='free';marks=marks.concat(Array.from({length:25},(_,i)=>({id:100+i,name:'ن'+i,lat:27+i*.01,lon:34})));1");assert.equal(await ev("can('marks')"),false);await ev("__clk.add(10);__gps.at(27.62,33.87);castNow().then(()=>1)");assert.equal(await ev("marks.length"),29);
  await ev("trackToggle().then(()=>1)");await ev("__gps.sail({lat:27.6,lon:33.84,secs:40}).then(()=>1)");assert.ok(await ev("track.length")>5);await ev("recStop();recClear();me=null;1")});
await t('الطرحات بترجع بعد إعادة التحميل، والنقطة القديمة زي ما هي',async()=>{const a=await ev("JSON.stringify(marks)");await b.reload();await ev("marksReady.then(()=>1)");assert.equal(await ev("JSON.stringify(marks)"),a);assert.equal(await ev("marks[0].name"),'شعب قديم')});
await t('localStorage مليان: الطرحة بتتحفظ في المخزن التاني وبترجع. والاتنين مليانين: تحذير',async()=>{
  await ev("(()=>{let k=1<<20,i=0;while(k>8){try{localStorage.setItem('zz'+i++,'x'.repeat(k))}catch(e){k>>=1}}})()");await ev("__clk.add(10);__gps.at(27.63,33.88);castNow().then(()=>1)");await wait(300);const n=await ev("marks.length");assert.match(await msg(),/اتحفظت/);await b.reload();await ev("marksReady.then(()=>1)");assert.equal(await ev("marks.length"),n);
  await ev("seaTx=async()=>{throw new Error('x')};__clk.add(10);__gps.at(27.64,33.88);castNow().then(()=>1)");await wait(200);assert.match(await msg(),/مليانة/);assert.ok(await ev("document.getElementById('seaMsg').className==='bad'"));await ev("Object.keys(localStorage).filter(k=>/^zz/.test(k)).forEach(k=>localStorage.removeItem(k));1");await b.reload();await ev("marksReady.then(()=>1)")});
await t('قايمة طرحاتي، والمسح بيسأل الأول، والشاشات الضيقة',async()=>{
  await ev("go('map')");await b.until("!!(map&&BM&&landIx)");await ev("openCasts();1");const n=await ev("marks.length");assert.equal(await ev("document.querySelectorAll('.cstl li').length"),n);if(out){await wait(400);await b.shot(out+'/10-casts-list.png')}
  await ev("castShow(5);1");await tap('#mapBar [data-act=markdel]');assert.equal(await ev("marks.length"),n);await tap('#sheet [data-act=markdelok]');assert.equal(await ev("marks.length"),n-1);
  await b.call('Emulation.setDeviceMetricsOverride',{width:320,height:568,deviceScaleFactor:2,mobile:true});await ev("map.invalidateSize();mapBar();1");await wait(800);
  const o=await ev("(()=>{const r=q=>document.querySelector(q).getBoundingClientRect(),d=r('#mapBar'),t=r('.mtools');return{l:d.left,r:d.right,ov:!(d.right<=t.left||d.top>=t.bottom)}})()");if(out)await b.shot(out+'/11-small-phone.png');assert.ok(o.l>=0&&o.r<=320,JSON.stringify(o));assert.ok(!o.ov,'الزراير راكبة على بعض')});
await t('مفيش أخطاء في الصفحة',async()=>{assert.deepEqual(b.errs,[])});
await end(b.quit,s.stop);
