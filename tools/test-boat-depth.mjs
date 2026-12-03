// اختبار جودة العمق ودمج المراكب (الجزء 13) من غير متصفح:  node tools/test-boat-depth.mjs
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
vm.runInThisContext(fs.readFileSync(new URL('../boat-data.js',import.meta.url),'utf8'));
const B=globalThis.BoatData;let ok=0;const t=async(name,fn)=>{await fn();ok++;console.log('ok  '+name)};
const T0=1.8e12,near=(a,b,e)=>assert.ok(Math.abs(a-b)<=(e||1e-9),a+' مش قريب من '+b);
/* مركب ماشي شرق بسرعة ثابتة: كل ثانيتين 8 متر */
const line=(n,f)=>Array.from({length:n},(_,i)=>Object.assign({t:T0+i*2000,lat:27.3,lon:33.95+i*8/(111320*Math.cos(27.3*Math.PI/180)),depth:20,temp:24,sog:8,cog:90},f?f(i):{}));
const kept=r=>r.pts.filter(p=>p.depth!=null).length;

await t('التركيب: الـoffset بتاع الجهاز مابيتحسبش مرتين',()=>{
  near(B.surfaceDepth(20,B.installCfg({tdM:.6,offM:0})),20.6);
  near(B.surfaceDepth(20,B.installCfg({tdM:.6,offM:.6})),20);       /* الجهاز متظبط من السطح: زي ما هي */
  near(B.surfaceDepth(20,B.installCfg({tdM:.6,offM:-1.2})),21.8);   /* offset للقاع تحت المركب */
  assert.equal(B.installCfg({}).ok,false);assert.equal(B.installCfg({tdM:'',offM:0}).ok,false);assert.equal(B.installCfg({tdM:.5,offM:''}).ok,false);
  assert.equal(B.installCfg({tdM:'0',offM:'0'}).ok,true,'الصفر رقم مكتوب');assert.equal(B.installCfg({tdM:9,offM:0}).ok,false,'عدسة 9 متر غلط');
  assert.equal(B.surfaceDepth(20,B.installCfg({})),null,'من غير تركيب مايخمنش');assert.equal(B.surfaceDepth(null,B.installCfg({tdM:0,offM:0})),null)});

await t('القفزات: كل قفزات العمق والموقع في الرحلات التجريبية بتترمي، والسليم مابيترميش',()=>{
  for(const n of [1,2,3,4,5]){const tr=B.demoTrip(n),r=B.despike(tr.points),dep=new Set(r.pts.filter(p=>p.depth!=null).map(p=>p.t)),pos=new Set(r.pts.map(p=>p.t));
    const g=k=>tr.points.filter(p=>p.g===k),good=g(0).filter(p=>p.depth!=null);
    assert.ok(g(1).length>0&&g(2).length>0,'الرحلة '+n+' مفيهاش غلط متعمد');
    assert.equal(g(1).filter(p=>dep.has(p.t)).length,0,'رحلة '+n+': قفزة عمق فضلت');
    assert.equal(g(2).filter(p=>pos.has(p.t)).length,0,'رحلة '+n+': قفزة موقع فضلت');
    assert.ok(good.filter(p=>!dep.has(p.t)).length<=good.length*.002,'رحلة '+n+': اترمى سليم كتير')}});

await t('القفزات: الحافة والمنحدر الحقيقي مابيترموش',()=>{
  const wall=B.despike(line(200,i=>({depth:i<100?8:45})));assert.equal(wall.stats.depth,0,'الحافة اترمت');
  const ramp=B.despike(line(200,i=>({depth:5+i*1.5})));assert.equal(ramp.stats.depth,0,'المنحدر اترمى');
  const shallow=B.despike(line(100,i=>({depth:1.8+(i%5)*.1})));assert.equal(shallow.stats.depth,0)});

await t('القفزات: لحد 4 قرايات غلط ورا بعض بتترمي، والمية الضحلة مابتتلخبطش',()=>{
  const p=line(100);for(const i of [40,41,42,43])p[i].depth=88;p[70].depth=.4;
  const r=B.despike(p);assert.equal(r.stats.depth,5);assert.equal(kept(r),95)});

await t('القفزات: موقع غلط في الأول ماببوظش الرحلة كلها',()=>{
  const p=line(100);p[0]=Object.assign({},p[0],{lat:27.4});const r=B.despike(p);
  assert.equal(r.pts.length,96,'اتشال '+(100-r.pts.length));assert.ok(r.pts.every(x=>x.lat<27.35),'النقطة الغلط فضلت')});

await t('المد: العمق بيتصحح لمتوسط سطح البحر، ومن غير مد بيتعلّم',()=>{
  const p=line(60,()=>({depth:20})),inst={tdM:.5,offM:0};
  const a=B.cleanTrip(p,{install:inst,tide:()=>.3});assert.equal(a.stats.tide,60);assert.ok(a.pts.every(x=>x.tc&&Math.abs(x.d-20.2)<1e-9));
  const b=B.cleanTrip(p,{install:inst,tide:()=>null});assert.equal(b.stats.tide,0);assert.ok(b.pts.every(x=>!x.tc&&Math.abs(x.d-20.5)<1e-9));
  const c=B.cleanTrip(p,{install:inst,tide:()=>{throw new Error('x')}});assert.equal(c.stats.tide,0);
  const d=B.cleanTrip(p,{install:inst,tide:()=>40});assert.equal(d.stats.tide,0,'مد 40 متر مش منطقي');
  const e=B.cleanTrip(p,{tide:()=>.3});assert.equal(e.pts.length,0,'من غير تركيب مفيش قرايات للدمج');assert.equal(e.stats.inst,false)});

/* رحلة صناعية لمركب فوق نفس المكان: عمق القاع ثابت + فرق ثابت للمركب (غلط التركيب) */
const pass=(bias,n,f)=>B.cleanTrip(line(n||40,i=>({depth:20+bias+(f?f(i):0)})),{install:{tdM:0,offM:0},tide:()=>0}).pts;

await t('الدمج: كل رحلة ليها صوت واحد في المربع، حتى لو قعدت فيه ساعة',()=>{
  const still=B.cleanTrip(Array.from({length:1800},(_,i)=>({t:T0+i*2000,lat:27.3,lon:33.95,depth:30})),{install:{tdM:0,offM:0},tide:()=>0}).pts;
  const other=B.cleanTrip([{t:T0,lat:27.3,lon:33.95,depth:20}],{install:{tdM:0,offM:0},tide:()=>0}).pts;
  const c=B.mergeDepths([{boat:'a',pts:still},{boat:'b',pts:other}]).find(x=>x.trips===2);assert.ok(c);near(c.d,25,.05)});

await t('الدمج: الثقة بالكلام من عدد المراكب واتفاقها والمد',()=>{
  const one=B.mergeDepths([{boat:'a',pts:pass(0)}]);assert.ok(one.length>1&&one.every(x=>x.conf==='low'&&x.word==='ضعيفة'));
  const twoSame=B.mergeDepths([{boat:'a',pts:pass(0)},{boat:'a',pts:pass(.3)}]);assert.ok(twoSame.some(x=>x.trips===2&&x.boats===1&&x.conf==='mid'),'رحلتين لنفس المركب');
  const three=B.mergeDepths([{boat:'a',pts:pass(0)},{boat:'b',pts:pass(.4)},{boat:'c',pts:pass(-.4)}]).filter(x=>x.trips===3);
  assert.ok(three.length&&three.every(x=>x.conf==='high'&&x.word==='عالية'&&x.boats===3&&Math.abs(x.d-20)<.05));
  const far=B.mergeDepths([{boat:'a',pts:pass(0)},{boat:'b',pts:pass(3)}]).filter(x=>x.trips===2);assert.ok(far.length&&far.every(x=>x.conf==='low'),'مركبين مختلفين 3 متر');
  const noTide=B.cleanTrip(line(40),{install:{tdM:0,offM:0},tide:()=>null}).pts;
  const nt=B.mergeDepths([{boat:'a',pts:pass(0)},{boat:'b',pts:pass(.2)},{boat:'c',pts:noTide}]).filter(x=>x.trips===3);
  assert.ok(nt.length&&nt.every(x=>x.conf==='mid'&&x.tide===false),'من غير مد مايوصلش عالية')});

await t('الدمج: المركب اللي بعيد عن الباقي بيترمي من المتوسط',()=>{
  const c=B.mergeDepths([{boat:'a',pts:pass(0)},{boat:'b',pts:pass(.2)},{boat:'c',pts:pass(-.2)},{boat:'d',pts:pass(9)}]).filter(x=>x.trips===3);
  assert.ok(c.length&&c.every(x=>x.odd===1&&Math.abs(x.d-20)<.05&&x.conf==='high'),JSON.stringify(c[0]))});

await t('الدمج: الناتج مافيهوش اسم مركب ولا وقت',()=>{
  const out=B.mergeDepths([{boat:'Mahmoud boat 7',pts:pass(0)},{boat:'secret-2',pts:pass(.1)}]),s=JSON.stringify(out);
  assert.ok(!/Mahmoud|secret/.test(s));assert.ok(out.every(x=>Object.keys(x).sort().join()==='boats,conf,d,lat,lon,odd,spread,tide,trips,word'),Object.keys(out[0]).join());
  assert.ok(!s.includes(String(T0).slice(0,6)),'فيه وقت')});

await t('الرحلة التجريبية من أولها لآخرها: القاع بعد التنضيف والدمج قريب من القاع الوهمي',()=>{
  const tr=B.demoTrip(2),c=B.cleanTrip(tr.points,{install:{tdM:0,offM:0},tide:()=>0});
  const cells=B.mergeDepths([{boat:'x',pts:c.pts}]);assert.ok(cells.length>100);
  let bad=0;for(const x of cells){const truth=B.demoDepth(x.lat,x.lon);if(Math.abs(x.d-truth)>Math.max(3,.2*truth))bad++}
  assert.ok(bad<=cells.length*.05,bad+' من '+cells.length+' بعيدين عن القاع')});

console.log(ok+' اختبارات عدّت');
