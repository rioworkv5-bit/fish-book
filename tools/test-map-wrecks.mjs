// اختبار طبقة المراكب الغرقانة:  node tools/test-map-wrecks.mjs [مجلد-الصور]
import assert from 'node:assert/strict';import {serve,open,suite,wait} from './sea-lib.mjs';
const out=process.argv[2],s=await serve(),b=await open(),{t,end}=suite(),ev=b.ev,n=()=>ev("document.querySelectorAll('.wrk').length"),at=async(la,lo,z)=>{await ev(`map.setView([${la},${lo}],${z},{animate:false});1`);await wait(1500)};
await b.go(s.url);await ev("go('map')");await b.until("!!(map&&BM&&landIx&&det)");
await t('بتبان من بعيد من غير أسماء، ومن قريب بالاسم العربي',async()=>{await at(27.3,34,8);assert.ok(await n()>=5);assert.equal(await ev("document.querySelectorAll('.wrk span').length"),0);if(out)await b.shot(out+'/w1-far.png');
  await at(27.72,33.86,11);assert.match(await ev("[...document.querySelectorAll('.wrk span')].map(e=>e.textContent).join()"),/ثيسلجورم/);if(out)await b.shot(out+'/w2-near.png')});
await t('الدوسة بتفتح كارت فيه الاسم والمكان والعمق والتنبيه، وينفع تتحفظ نقطة',async()=>{await ev("[...document.querySelectorAll('.wrk')].find(e=>/ثيسلجورم/.test(e.textContent)).click();1");await wait(1200);const x=await ev("document.getElementById('mapBar').innerText");assert.match(x,/مركب غرقانة: ثيسلجورم/);assert.match(x,/SS Thistlegorm/);assert.match(x,/السونار/);assert.match(x,/احفظ النقطة/);if(out)await b.shot(out+'/w3-card.png');await ev("mapSel=null;mapBar();1")});
await t('المراكب المتجمعة عند أبو نحاس كلها بتبان لما تقرّب',async()=>{await at(27.579,33.927,15);assert.ok(await n()>=4,'بان '+await n());if(out)await b.shot(out+'/w4-nuhas.png')});
await t('زرار الطبقات بيخفي ويظهر، والاختيار بيتحفظ، والطبقة شغالة والأسامي مقفولة',async()=>{await ev("openLayers();1");if(out){await wait(400);await b.shot(out+'/w5-layers.png')}
  await ev("document.querySelector('[data-k=wr]').click();1");assert.equal(await n(),0);assert.equal(await ev("localStorage.getItem('fishbook-wrecks')"),'0');await ev("document.querySelector('[data-k=wr]').click();document.querySelector('[data-k=det]').click();1");assert.ok(await n()>=4);await ev("layerToggle('det');closeSheet();1")});
await t('مفيش أخطاء في الصفحة',async()=>{assert.deepEqual(b.errs,[])});
await end(b.quit,s.stop);
