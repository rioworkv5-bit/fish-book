// اختبار شاشة boat-data.js بصفحة وهمية (من غير متصفح):  node tools/test-boat-data-screen.mjs
// بيتأكد إن الشاشة بتترسم، والاتصال التجريبي بيحدّث القرايات، والحفظ والطابور بيشتغلوا من الأزرار.
// مابيختبرش IndexedDB الحقيقي ولا شكل الشاشة: دول محتاجين متصفح.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const els={},ev={};const el=id=>els[id]||(els[id]={innerHTML:''});
globalThis.window=globalThis;window.addEventListener=(k,f)=>{(ev['w:'+k]=ev['w:'+k]||[]).push(f)};
globalThis.document={hidden:false,querySelector:s=>s[0]==='#'&&els[s.slice(1)]||null,addEventListener:(k,f)=>{(ev[k]=ev[k]||[]).push(f)}};
let net=true;Object.defineProperty(globalThis,'navigator',{value:{get onLine(){return net}},configurable:true});
globalThis.confirm=()=>true;globalThis.location={origin:'https://example.test',pathname:'/app/index.html'};
const ls={};globalThis.localStorage={getItem:k=>k in ls?ls[k]:null,setItem:(k,v)=>{ls[k]=String(v)}};
vm.runInThisContext(fs.readFileSync(new URL('../boat-data.js',import.meta.url),'utf8'));
const B=globalThis.BoatData,wait=ms=>new Promise(r=>setTimeout(r,ms));
const click=(act,v)=>ev.click.forEach(f=>f({target:{closest:()=>({dataset:{bd:act,v}})}}));
const show=()=>{el('bdRoot').innerHTML=B.view();el('bdTiles');el('bdStore')};
let ok=0;const t=async(n,f)=>{await f();ok++;console.log('ok  '+n)};

await t('الشاشة بتترسم وهي مش متصلة',()=>{show();const h=els.bdRoot.innerHTML;
  for(const w of ['بيانات المركب','ربط الجهاز','مش متصل','جهاز تجريبي','جهاز المركب (لسه)','اتصل','القراية اللايف','التخزين والرفع','تجريبية ومش جاية من جهاز حقيقي'])assert.ok(h.includes(w),'ناقص: '+w);
  assert.ok(!/undefined|NaN|\[object/.test(h))});
await t('الجهاز الحقيقي مابيتصلش وبيقول السبب',()=>{click('src','device');click('on');
  assert.equal(B.state.status,'off');assert.ok(els.bdRoot.innerHTML.includes('الجهاز الحقيقي لسه مجاش'));click('src','demo')});
await t('الاتصال التجريبي بيجيب قرايات لايف وبيحفظها',async()=>{B.rate=400;click('on');
  assert.equal(B.state.status,'connecting');await wait(2600);
  assert.equal(B.state.status,'on');assert.ok(B.state.n>40,'قرايات '+B.state.n);
  const h=els.bdTiles.innerHTML;for(const w of ['العمق','حرارة المية','السرعة','الاتجاه','آخر قراية'])assert.ok(h.includes(w),'ناقص: '+w);
  assert.ok(!/undefined|NaN/.test(h));assert.ok(els.bdRoot.innerHTML.includes('متصل (تجريبي)'));
  net=false;await wait(300);click('off');await wait(400);
  assert.equal(B.state.status,'off');const s=await B.store.stats();
  assert.equal(s.trips,1);assert.equal(s.points,B.state.n);assert.equal(s.pending,s.chunks);assert.ok(s.chunks>=2);
  assert.ok(els.bdStore.innerHTML.includes('مقطوع'))});
await t('الطابور: من غير نت الحزم تستنى، ولما النت ييجي تترفع (وهمي)',async()=>{
  const before=(await B.store.stats()).pending;click('trysync');await wait(200);
  assert.equal((await B.store.stats()).pending,before);assert.ok(B.state.syncMsg.includes('مفيش نت'));
  net=true;click('trysync');await wait(100+before*60);
  assert.equal((await B.store.stats()).pending,0);assert.ok(B.state.syncMsg.includes('اتعلّمت'),B.state.syncMsg);
  assert.equal(B.sync.hasSender(),false,'السيرفر الوهمي فضل متركب')});
await t('الجزء 5: شاشة الريس بأرقام كبيرة وزرار الطرحة',async()=>{
  click('tab','cap');let h=els.bdRoot.innerHTML;
  for(const w of ['شاشة الريس','باقة أصحاب المراكب','العمق','حرارة المية','سجّل طرحة هنا','لسه مفيش طرحات'])assert.ok(h.includes(w),'ناقص: '+w);
  assert.ok(/data-bd="cast" disabled/.test(h),'الزرار شغال وهو مش متصل');
  click('cast');assert.equal(B.state.casts.length,0);
  click('on');await wait(800);assert.equal(B.state.status,'on');el('bdCap');
  click('cast');assert.equal(B.state.casts.length,1);h=els.bdRoot.innerHTML;
  assert.ok(B.state.castMsg.startsWith('طرحة 1 اتسجلت'),B.state.castMsg);assert.ok(h.includes('طرحات الرحلة دي (1)'));
  await wait(300);click('cast');await wait(100);
  const n=B.state.casts.length;assert.ok(n>=1&&n<=2);
  const c=B.state.casts[0];assert.ok(c.depth===null||c.depth>0);assert.ok(c.lat>27&&c.lon>33.8);
  assert.equal((await B.store.casts(B.state.trip.id)).length,n,'الطرحات ماتحفظتش');
  click('uncast');await wait(50);assert.equal(B.state.casts.length,n-1);assert.equal((await B.store.casts(B.state.trip.id)).length,n-1);
  assert.ok(!/undefined|NaN|\[object/.test(els.bdRoot.innerHTML));
  click('off');await wait(300);click('tab','dev')});
await t('الجزء 6: الرحلات القديمة: قايمة، ورحلة تجريبية كاملة، ومسارها ووقفاتها',async()=>{
  click('tab','trips');await wait(50);let h=els.bdRoot.innerHTML;assert.ok(h.includes('رحلاتي القديمة'));
  const before=(await B.store.trips()).length;click('demofull');for(let i=0;i<100&&B.state.busy!==0;i++)await wait(100);
  const trips=await B.store.trips();assert.equal(trips.length,before+1);const tr=trips.find(x=>x.demo&&x.n>4000);assert.ok(tr,'الرحلة الكاملة');
  h=els.bdRoot.innerHTML;assert.ok(h.includes('data-bd="trip"'));
  await B.openTrip(tr.id);h=els.bdRoot.innerHTML;
  for(const w of ['رجوع للرحلات','المدة','المسافة','أعمق نقطة','<svg','<polyline','كان صايد فين (2)','الطرحات (4)'])assert.ok(h.includes(w),'ناقص: '+w);
  assert.ok(!/undefined|NaN|\[object/.test(h));click('tripback');assert.ok(els.bdRoot.innerHTML.includes('رحلاتي القديمة'));click('tab','dev')});
await t('الجزء 7: صاحب المركب: المكان مقفول لحد ما يوافق، والمجموع والأماكن',async()=>{
  click('tab','owner');for(let i=0;i<50&&!B.state.own;i++)await wait(50);let h=els.bdRoot.innerHTML;
  for(const w of ['مكان المركب دلوقتي','باقة أصحاب المراكب','المكان مقفول','وقت الاستغاثة','شغل المركب','الرحلات','في البحر','وهو ماشي','الأماكن اللي المركب بيقف فيها','مش حدود مناطق رسمية'])assert.ok(h.includes(w),'ناقص: '+w);
  assert.ok(!h.includes('آخر مكان'));
  click('on');await wait(800);assert.ok(!els.bdRoot.innerHTML.includes('آخر مكان'),'المكان ظهر من غير موافقة');
  ev.change.forEach(fn=>fn({target:{id:'bdShare',checked:true}}));assert.equal(ls['fishbook-boat-share'],'1');
  el('bdOwnLoc');await wait(100);assert.ok(els.bdOwnLoc.innerHTML.includes('آخر مكان'),'المكان ماظهرش بعد الموافقة');
  ev.change.forEach(fn=>fn({target:{id:'bdShare',checked:false}}));h=els.bdRoot.innerHTML;assert.ok(h.includes('المكان مقفول')&&!h.includes('آخر مكان'));
  assert.ok(!/undefined|NaN|\[object/.test(h));click('off');await wait(300);click('tab','dev')});
await t('الجزء 8: المنظم: ملخص الرحلة للصيادين ولينك الأهل',async()=>{
  click('tab','org');for(let i=0;i<60&&!B.state.orgSum;i++)await wait(50);let h=els.bdRoot.innerHTML;
  for(const w of ['ملخص الرحلة للصيادين','باقة أصحاب المراكب','id="bdOrgTrip"','ملخص رحلة','ابعت الملخص','انسخ','مافيهوش أماكن الوقفات','لينك الأهل','مابيبينش مكان المركب','اعمل لينك للأهل','لسه مش شغال'])assert.ok(h.includes(w),'ناقص: '+w);
  assert.ok(!/2[67]\.\d{4}/.test(els.bdRoot.innerHTML.replace(/<option[^]*?<\/option>/g,'')),'فيه إحداثيات في شاشة المنظم');
  click('famnew');h=els.bdRoot.innerHTML;assert.match(h,/https:\/\/example\.test\/app\/\?family=[a-z2-9]{18}/);assert.ok(h.includes('صالح لحد')&&h.includes('الغي اللينك'));
  click('famoff');assert.ok(els.bdRoot.innerHTML.includes('اعمل لينك للأهل'));
  click('sumcopy');await wait(20);assert.ok(B.state.sumMsg.length>0);
  assert.ok(!/undefined|NaN|\[object/.test(els.bdRoot.innerHTML));click('tab','dev')});
await t('المسح بيفضّي المحفوظ',async()=>{click('clear');await wait(300);const s=await B.store.stats();assert.equal(s.points,0);assert.equal(s.trips,0)});
console.log(ok+' اختبارات عدّت');process.exit(0);
