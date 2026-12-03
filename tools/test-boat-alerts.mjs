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

await t('الجزء 10: المية ضحلة: تنبيه واحد، ومايتعادش غير بعد ما المركب يعمق',()=>{
  const pts=mk(400,i=>({depth:i<100?12:i<150?3.5:i<200?4.8:i<250?12:3}));pts[60].depth=.4;pts[61].depth=.5;
  const a=only(run(B.makeAlerts({shallowM:5},{}),pts),'shallow');assert.equal(a.length,2,JSON.stringify(a));
  assert.equal(a[0].level,'high');assert.equal(a[0].pkg,'boat');assert.match(a[0].text,/العمق 3.5 متر/)});
await t('الجزء 10: التوقيفة: تنبيه واحد قبلها بـ15 دقيقة',()=>{
  const s1=T0+20*60000,s2=T0+50*60000,a=only(run(B.makeAlerts({},{slacks:()=>[s1,s2]}),mk(1800)),'slack_soon');
  assert.equal(a.length,2);assert.equal(a[0].t,T0+5*60000);assert.match(a[0].text,/كمان 15 دقيقة/);
  assert.equal(only(run(B.makeAlerts({slackMin:30},{slacks:()=>[s1]}),mk(600)),'slack_soon')[0].t,T0,'لو فاضل أقل من 30 دقيقة من الأول')});
await t('الجزء 10: عمق السمكة من القواعد بس، ولو فاضية مفيش تنبيه',()=>{
  const pts=mk(400,i=>({depth:i<100?10:i<200?25:i<300?40:26}));
  const rg=n=>n==='مرجان'?[20,30]:null;
  const a=only(run(B.makeAlerts({species:'مرجان'},{range:rg}),pts),'fish_depth');assert.equal(a.length,2,'دخل المدى مرتين بينهم أكتر من 5 دقايق');
  assert.ok(a[0].note);assert.match(a[0].text,/مرجان \(20 لـ30 متر\)/);
  const quick=mk(400,i=>({depth:i<100?10:i<130?25:i<160?40:26}));
  assert.equal(only(run(B.makeAlerts({species:'مرجان'},{range:rg}),quick),'fish_depth').length,1,'رجع للمدى بعد دقيقة: مايتعادش');
  assert.equal(only(run(B.makeAlerts({species:'شعور'},{range:rg}),pts),'fish_depth').length,0);
  assert.equal(only(run(B.makeAlerts({},{range:rg}),pts),'fish_depth').length,0)});
await t('الجزء 10: كل نوع بيتقفل لوحده',()=>{
  const pts=mk(600,i=>({depth:i<100?3:i<300?25:40,temp:i<300?24:25,lat:27.3+(i>500?0:.01)}));
  const ctx=()=>({slacks:()=>[T0+10*60000],range:()=>[20,30],casts:[{id:'o',trip:'old',t:T0,lat:27.3,lon:33.95}]});
  const all=run(B.makeAlerts({species:'مرجان'},ctx()),pts),kinds=new Set(all.map(x=>x.type));
  for(const k of Object.keys(B.ALERT_TYPES))if(k!=='near_cast')assert.ok(kinds.has(k),'مفيش '+k);
  for(const k of Object.keys(B.ALERT_TYPES)){const a=run(B.makeAlerts({species:'مرجان',on:{[k]:false}},ctx()),pts);
    assert.equal(only(a,k).length,0,k+' اتقفل وبرضه نبه');assert.ok(a.length>0)}
  const c=B.alertCfg({shallowM:'x',nearM:-3,tempDelta:99,on:{shallow:false}});assert.equal(c.shallowM,5);assert.equal(c.nearM,150);assert.equal(c.tempDelta,.5);assert.equal(c.on.shallow,false);assert.equal(c.on.depth_change,true)});

console.log(ok+' اختبارات عدّت');

/* الجزء 12: الفرصة بالكلام بس */
const ok2=[];const t2=(n,f)=>{f();ok2.push(n);console.log('ok  '+n)};
t2('الجزء 12: الفرصة كلمة من تلاتة، من غير أرقام نسبة',()=>{
  const base={name:'مرجان',inSeason:true,peak:true,slackMin:10,depth:25,range:[20,30],trips:5};
  assert.equal(B.chanceOf(base).word,'عالية');assert.equal(B.chanceOf({...base,inSeason:false}).word,'ضعيفة');
  assert.equal(B.chanceOf({...base,peak:false,slackMin:null,range:null}).word,'ضعيفة');
  assert.equal(B.chanceOf({...base,peak:false,range:null}).word,'متوسطة');
  for(const x of [base,{...base,inSeason:null},{...base,depth:null},{...base,range:null,trips:0}]){const c=B.chanceOf(x);
    assert.ok(['عالية','متوسطة','ضعيفة'].includes(c.word));assert.ok(!/%|٪/.test(c.why.join(' ')+B.chanceSay('مرجان',c)))}});
t2('الجزء 12: من غير رحلات تثبتها الفرصة مابتوصلش «عالية»',()=>{
  const c=B.chanceOf({name:'مرجان',inSeason:true,peak:true,slackMin:10,depth:25,range:[20,30],trips:0});assert.equal(c.word,'متوسطة');assert.ok(c.capped)});
t2('الجزء 12: لو العمق مش مكتوب في القواعد بيقول كده بدل ما يخمن',()=>{
  const c=B.chanceOf({name:'شعور',inSeason:true,peak:false,slackMin:null,depth:12,range:null,trips:0});
  assert.ok(c.why.includes('العمق المناسب لـشعور لسه مش مكتوب في القواعد'));assert.match(B.chanceSay('شعور',c),/^يا ريس، الفرصة لـشعور بقت ضعيفة\. شعور في موسمه\.$/)});
console.log(ok2.length+' اختبارات للمساعد عدّت');
