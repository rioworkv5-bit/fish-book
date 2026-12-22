// اختبار خليج السويس والبريمات:  node tools/test-map-north.mjs [مجلد-الصور]
import assert from 'node:assert/strict';import fs from 'node:fs';import {serve,open,suite,wait,root} from './sea-lib.mjs';
const out=process.argv[2],s=await serve(),b=await open(),{t,end}=suite(),ev=b.ev,at=async(la,lo,z,ms=1800)=>{await ev(`map.setView([${la},${lo}],${z},{animate:false});1`);await wait(ms)};
await b.go(s.url);await ev("go('map')");await b.until("!!(map&&BM&&landIx&&det&&shadeLy)");
const shot=async n=>{if(out)await b.shot(out+'/'+n+'.png')},nm=()=>ev("document.getElementById('mapXn').textContent");
await t('البحر والبر مظبوطين من السويس لراس غارب، والعمق بيتقري من غير نت',async()=>{
  for(const [n,la,lo] of [['السويس',29.80,32.53],['السخنة',29.55,32.45],['الزعفرانة',29.11,32.78],['راس غارب',28.42,33.2],['رمضان',28.7,33.0],['نويبع',28.95,34.8]]){assert.equal(await ev(`landIx.onLand(${la},${lo})`),false,n+' بحر');const d=await ev(`gridDepth(${la},${lo})`);assert.ok(d>5,n+' '+d)}
  for(const [n,la,lo] of [['جبل عتاقة',29.9,32.38],['غرب الزعفرانة',29.1,32.5],['مدينة راس غارب',28.36,33.05],['وسط سينا',29.2,33.8],['صحرا',27.5,32.5]])assert.equal(await ev(`landIx.onLand(${la},${lo})`),true,n+' بر')});
await t('مفيش فاصل ولا فراغ عند خط 28.3 القديم',async()=>{const D=[];for(let x=33.15;x<33.5;x+=.02)D.push(Math.abs(await ev(`gridDepth(28.29,${x})-gridDepth(28.31,${x})`)));D.sort((a,c)=>a-c);assert.ok(D[D.length>>1]<15,'الفرق النص '+D[D.length>>1])});
for(const [n,la,lo,z] of [['suez',29.85,32.52,11],['gulf',29.0,32.9,8],['sokhna',29.58,32.42,11],['zaaf',29.1,32.7,11],['gharib',28.4,33.12,11],['aqaba',28.98,34.68,10]]){await at(la,lo,z,3500);await shot('g-'+n)}
await t('البريمات: علامة، والاسم بيطلع لما تقف عليها، والكارت فيه التنبيه',async()=>{
  await at(27.87672,33.68636,13);assert.equal(await nm(),'بريمة: شرق الزيت A');await shot('g-rig');
  await at(28.2489,33.2554,12);assert.equal(await nm(),'بريمة بترول');assert.ok(await ev("document.querySelectorAll('.wrk.rig').length")>=2);
  await ev("document.querySelector('.wrk.rig').click();1");await wait(1000);const x=await ev("document.getElementById('mapBar').innerText");assert.match(x,/بريمة بترول/);assert.match(x,/ممنوع الصيد/);assert.match(x,/احفظ النقطة/);await shot('g-rigcard');await ev("mapSel=null;mapBar();1");
  await ev("layerToggle('rg');1");assert.equal(await ev("document.querySelectorAll('.wrk.rig').length"),0);assert.equal(await nm(),'');await ev("layerToggle('rg');openLayers();1");await wait(400);await shot('g-layers');await ev("closeSheet();1")});
await t('البريمة صغيرة من بعيد وبتكبر لما تقرّب',async()=>{const W=[];for(const z of [8,9,11,13]){await at(27.87672,33.68636,z);W.push(await ev("document.querySelector('.wrk.rig svg').getBoundingClientRect().width"));await shot('r-z'+z)}assert.deepEqual(W.map(Math.round),[5,8,14,23])});
await t('كل البريمات في المية، ومفيش اتنين فوق بعض',async()=>{const R=await ev("det.pts.filter(p=>p.t==='rig').map(p=>[p.lat,p.lon,landIx.onLand(p.lat,p.lon)])");assert.equal(R.length,122);assert.ok(R.every(r=>!r[2]));
  for(let i=0;i<R.length;i++)for(let j=0;j<i;j++)assert.ok(Math.hypot((R[i][0]-R[j][0])*111e3,(R[i][1]-R[j][1])*98e3)>100)});
await t('مفيش أخطاء في الصفحة',async()=>{assert.deepEqual(b.errs,[])});
s.bad.add('data/depth-2.png');const c2=await open();
await t('لو ملف الأعماق الجديد ماوصلش، القديم بيشتغل مكانه بنفس الشكل',async()=>{const e2=c2.ev;await c2.go(s.url);await e2("go('map')");await c2.until("!!(map&&BM&&landIx&&det&&shadeLy)");assert.equal(await e2("dg.w"),705);assert.ok(await e2("gridDepth(27.3,34.2)")>20);assert.equal(await e2("bmFail"),false)});
await end(b.quit,c2.quit,s.stop);
