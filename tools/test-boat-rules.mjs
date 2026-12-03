// مراجعة ملف القواعد boat-rules.js:  node tools/test-boat-rules.mjs
// بيتأكد إن الملف مكتوب صح، وإن الأسماء هي نفس أسماء مواسم السمك في التطبيق، وبيقول إيه اللي اتملا لحد دلوقتي.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const rd=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
vm.runInThisContext(rd('boat-rules.js'));vm.runInThisContext(rd('boat-data.js'));
const B=globalThis.BoatData,R=globalThis.BoatRules;let ok=0;const t=(name,fn)=>{fn();ok++;console.log('ok  '+name)};
/* أسماء جدول المواسم من النسخة اللي جوه index.html */
const idx=rd('index.html'),block=idx.slice(idx.indexOf('const SPECIES=['),idx.indexOf('let BREED='));
const names=[...block.matchAll(/\{name:'([^']+)'/g)].map(m=>m[1]);

t('الجزء 11: ملف القواعد مكتوب صح',()=>{const bad=B.checkRules(R,names);assert.deepEqual(bad,[],'\n'+bad.join('\n'))});
t('الجزء 11: كل سمكة في جدول المواسم ليها مكان في الملف',()=>{assert.ok(names.length>=10);
  for(const n of names)assert.ok(R.species[n],'ناقصة: '+n)});
t('الجزء 11: المراجعة بتمسك الغلطات',()=>{
  const bad=B.checkRules({species:{'مرجان':{depth:[40,20]},'كشر':{depth:'20'},'سمكة غريبة':{depth:null},'بياض':{methods:'قاع',baits:[3]}}},names);
  for(const w of ['مرجان: أول رقم','كشر: العمق لازم','سمكة غريبة: الاسم','بياض: طرق الصيد','بياض: الطُعم'])assert.ok(bad.some(x=>x.startsWith(w)),'مامسكش: '+w+'\n'+bad.join('\n'));
  assert.deepEqual(B.checkRules(null),['الملف مافيهوش species'])});
t('الجزء 11: الخانة الفاضية مابتطلعش قواعد',()=>{
  assert.equal(B.rulesOf({species:{'مرجان':{depth:null,methods:[],baits:[],note:''}}},'مرجان'),null);
  assert.deepEqual(B.rulesOf({species:{'مرجان':{depth:[20,40],methods:[],baits:['سبيط'],note:''}}},'مرجان'),{depth:[20,40],methods:[],baits:['سبيط'],note:''})});

const filled=names.filter(n=>B.rulesOf(R,n));
console.log(ok+' اختبارات عدّت. السمك اللي ليه قواعد مكتوبة: '+(filled.length?filled.join('، '):'ولا واحدة لسه (كله فاضي ومستني أحمد)'));
