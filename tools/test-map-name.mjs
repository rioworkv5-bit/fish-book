// اسم المكان تحت علامة النص (ريك، طرحة، نقطة):  node tools/test-map-name.mjs [مجلد-الصور]
import assert from 'node:assert/strict';import {serve,open,suite,wait} from './sea-lib.mjs';
const out=process.argv[2],s=await serve(),b=await open(),{t,end}=suite(),ev=b.ev,nm=()=>ev("document.getElementById('mapXn').textContent"),at=async(la,lo,z)=>{await ev(`map.setView([${la},${lo}],${z},{animate:false});1`);await wait(900)};
await b.go(s.url);await ev("go('map')");await b.until("!!(map&&BM&&landIx&&det)");
const P=await ev("(()=>{const p=det.pts.find(p=>/Rosalie/i.test(p.n+p.a)||/روزالي/.test(p.a));return p&&{lat:p.lat,lon:p.lon,n:p.n,a:p.a}})()");
await t('الوقوف على الريك بيكتب اسمه، والبعد عنه بيشيل الاسم',async()=>{assert.ok(P,'روزالي مولر موجودة');await at(P.lat,P.lon,13);assert.equal(await nm(),'ريك: '+(P.a||P.n));assert.equal(await ev("document.querySelectorAll('#mapXn svg').length"),1);if(out)await b.shot(out+'/n1-wreck.png');
  await at(P.lat+.05,P.lon-.05,13);assert.equal(await nm(),'')});
await t('الطرحة المعروفة والنقطة المحفوظة بيطلع اسمها، والاسم مش بيتنفّذ ككود',async()=>{await at(27.5028,33.7479,13);assert.equal(await nm(),'أبو ملح');
  await ev("marks.push({id:9e5,name:'طرحة <b>الفجر</b>',lat:27.1,lon:34.1,kind:'cast'});1");await at(27.1,34.1,13);assert.equal(await nm(),'طرحة <b>الفجر</b>');assert.equal(await ev("document.querySelectorAll('#mapXn b').length"),0);await ev("marks.pop();1")});
await t('لو طبقة الريك مقفولة الاسم مش بيطلع',async()=>{await at(P.lat,P.lon,13);await ev("layerToggle('wr');1");assert.doesNotMatch(await nm(),/ريك/);await ev("layerToggle('wr');1");assert.match(await nm(),/ريك/)});
await t('مفيش أخطاء في الصفحة',async()=>{assert.deepEqual(b.errs,[])});
await end(b.quit,s.stop);
