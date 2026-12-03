// اختبار تنبيهات المركب (أوفلاين) من غير متصفح:  node tools/test-boat-alerts.mjs
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
vm.runInThisContext(fs.readFileSync(new URL('../boat-data.js',import.meta.url),'utf8'));
const B=globalThis.BoatData;let ok=0;const t=async(name,fn)=>{await fn();ok++;console.log('ok  '+name)};
/* قرايات صناعية: كل ثانيتين، في مكان ثابت إلا لو اتحدد غير كده */
const T0=1.8e12;
const mk=(n,f)=>Array.from({length:n},(_,i)=>Object.assign({t:T0+i*2000,lat:27.3,lon:33.95,depth:20,temp:24,sog:.5,cog:0},f?f(i):{}));
const run=(al,pts)=>pts.flatMap(p=>al.step(p));
const only=(a,k)=>a.filter(x=>x.type===k);

await t('الجزء 9: العمق الثابت مع قرايات غلط بتقفز مابيعملش تنبيه',()=>{
  const pts=mk(200,i=>({depth:20+(i%7)*.1,temp:24+(i%3)*.02}));
  pts[50].depth=95;pts[51].depth=.4;pts[120].depth=null;pts[121].lat=27.5;pts[150].temp=31;
  assert.deepEqual(run(B.makeAlerts({},{}),pts),[])});
await t('الجزء 9: العمق اتغير بيعمل تنبيه واحد لكل تغيير',()=>{
  const a=only(run(B.makeAlerts({depthDelta:5},{}),mk(300,i=>({depth:i<100?20:i<200?27:13}))),'depth_change');
  assert.equal(a.length,2,JSON.stringify(a));
  assert.match(a[0].text,/زاد: بقى 27 متر بعد ما كان 20/);assert.match(a[1].text,/قل: بقى 13 متر/);assert.equal(a[0].pkg,'angler')});
await t('الجزء 9: الحرارة اتغيرت',()=>{
  const a=only(run(B.makeAlerts({tempDelta:.5},{}),mk(200,i=>({temp:i<100?24:24.8}))),'temp_change');
  assert.equal(a.length,1);assert.match(a[0].text,/علت: بقت 24\.8 درجة/)});
await t('الجزء 9: قرب من طرحة قديمة، ومش من طرحة الرحلة نفسها',()=>{
  const old={id:'x:c1',trip:'old',t:T0-86400000,lat:27.3,lon:33.95,depth:18},mine={id:'y:c1',trip:'now',t:T0,lat:27.3,lon:33.95,depth:18};
  /* المركب جاي من بعيد، بيعدي على الطرحة، بيبعد، وبيرجع لها تاني: تنبيهين */
  const walk=[];let lat=27.31;for(let i=0;i<400;i++){lat+=(i<100?-1:i<200?1:-1)*.0001;walk.push({t:T0+i*2000,lat,lon:33.95,depth:20,temp:24,sog:2,cog:0})}
  const a=only(run(B.makeAlerts({},{trip:'now',casts:[old,mine]}),walk),'near_cast');
  assert.equal(a.length,2,JSON.stringify(a));assert.ok(a.every(x=>x.cast==='x:c1'&&x.pkg==='boat'));assert.match(a[0].text,/كان عمقها 18 متر/);
  assert.equal(only(run(B.makeAlerts({},{trip:'now',casts:[mine]}),walk),'near_cast').length,0)});
await t('الجزء 9: رحلة تجريبية كاملة: تنبيهات معقولة ومن غير كلام بايظ',()=>{
  for(const n of [1,2,3]){const tr=B.demoTrip(n),a=run(B.makeAlerts({},{trip:tr.id}),tr.points),c=k=>only(a,k).length;
    assert.ok(c('depth_change')>=3&&c('depth_change')<150,'العمق '+c('depth_change'));assert.ok(c('temp_change')<40,'الحرارة '+c('temp_change'));
    assert.ok(a.every(x=>x.text&&!/undefined|NaN|Infinity|null/.test(x.text)&&B.ALERT_TYPES[x.type]))}});

console.log(ok+' اختبارات عدّت');
