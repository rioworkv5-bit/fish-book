// اختبار boat-data.js من غير متصفح:  node tools/test-boat-data.mjs
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
vm.runInThisContext(fs.readFileSync(new URL('../boat-data.js',import.meta.url),'utf8'));
const B=globalThis.BoatData;let ok=0;const t=async(name,fn)=>{await fn();ok++;console.log('ok  '+name)};

await t('الجزء 1: نفس الرحلة بنفس الأرقام كل مرة',()=>{
  const a=B.demoTrip(1),b=B.demoTrip(1),c=B.demoTrip(2);
  assert.deepEqual(a.points,b.points);assert.notDeepEqual(a.points.slice(0,50),c.points.slice(0,50));
  assert.equal(B.demoTrip(1,{t0:5000}).points[3].t,5000+3*2000)});
await t('الجزء 1: نقطة كل ثانيتين وفيها كل الحقول',()=>{
  for(const seed of [1,2,3]){const tr=B.demoTrip(seed),p=tr.points;
    assert.ok(p.length>4000&&p.length<20000,'طول الرحلة '+p.length);
    for(let i=0;i<p.length;i++){const q=p[i];
      if(i)assert.equal(q.t-p[i-1].t,2000);
      assert.ok(q.lat>27&&q.lat<27.5&&q.lon>33.8&&q.lon<34.2,'برّه الغردقة');
      assert.ok(q.depth===null||q.depth>=0);assert.ok(q.temp>20&&q.temp<28);assert.ok(q.sog>=0&&q.sog<12);assert.ok(q.cog>=0&&q.cog<360)}
    const end=B._geo.dist(p[p.length-1],B.HOME);assert.ok(end<400,'الرحلة مارجعتش: '+end);
    const far=Math.max(...p.filter(q=>!q.g).map(q=>B._geo.dist(q,B.HOME)));assert.ok(far>5000,'ماخرجتش: '+far)}});
await t('الجزء 1: القفزات الغلط موجودة ومتعلّمة',()=>{
  const p=B.demoTrip(1).points,cnt=g=>p.filter(q=>q.g===g).length;
  assert.ok(cnt(1)>=5,'عمق بيقفز '+cnt(1));assert.ok(cnt(2)>=1,'موقع بيقفز '+cnt(2));assert.ok(cnt(3)>=2,'مفيش عمق '+cnt(3));
  assert.ok(cnt(0)/p.length>.98);
  // القراية السليمة ماتبعدش عن اللي قبلها أكتر من حركة ثانيتين، والقفزة بتبعد
  let maxGood=0,minJump=1e9;for(let i=1;i<p.length;i++){const d=B._geo.dist(p[i-1],p[i]);
    if(p[i].g===2)minJump=Math.min(minJump,d);else if(p[i-1].g!==2)maxGood=Math.max(maxGood,d)}
  assert.ok(maxGood<20,'حركة سليمة كبيرة '+maxGood);assert.ok(minJump>250,'قفزة صغيرة '+minJump);
  assert.ok(p.filter(q=>q.g===3).every(q=>q.depth===null))});

await t('الجزء 3: المصدر التجريبي بيبعت قرايات بالشكل المتفق عليه',async()=>{
  B.rate=400;const got=[],st=[];
  const c=B.sources.demo.open({onPoint:p=>got.push(p),onStatus:s=>st.push(s)});
  await new Promise(r=>setTimeout(r,200));c.close();const n=got.length;await new Promise(r=>setTimeout(r,60));
  assert.equal(got.length,n,'القفل مابيوقفش');assert.ok(n>5);assert.deepEqual(st,['connecting','on']);
  assert.deepEqual(Object.keys(got[0]),['t','lat','lon','depth','temp','sog','cog']);
  assert.ok(Math.abs(got[0].t-Date.now())<5000);assert.ok(c.trip.demo&&c.trip.id.startsWith('demo-'));
  assert.equal(B.sources.device.ready().ok,false)});

await t('الجزء 4: الحفظ في حزم والرفع لما النت ييجي',async()=>{
  const store=B.memStore(),rec=B.makeRecorder(store,{chunk:30}),pts=B.demoTrip(1).points.slice(0,100);
  await rec.start({id:'t1',t0:pts[0].t,demo:true});for(const p of pts)await rec.add(p);
  let s=await store.stats();assert.deepEqual(s,{trips:1,chunks:3,pending:3,points:90});
  await rec.stop();s=await store.stats();assert.deepEqual(s,{trips:1,chunks:4,pending:4,points:100});
  const ch=await store.chunks('t1');assert.deepEqual(ch.map(c=>c.seq),[0,1,2,3]);assert.equal(ch[3].n,10);
  assert.deepEqual(ch[0].pts[0],[pts[0].t,pts[0].lat,pts[0].lon,pts[0].depth,pts[0].temp,pts[0].sog,pts[0].cog]);
  assert.equal((await store.trips())[0].n,100);
  let net=false;const sent=[];const sync=B.makeSync(store,{online:()=>net});
  assert.equal((await sync.run()).res,'no-server');
  const real=async c=>{sent.push(c.id)};sync.setSender(real);
  assert.equal((await sync.run()).res,'offline');assert.equal(sent.length,0);
  net=true;let r=await sync.run();assert.deepEqual(r,{res:'ok',n:0});assert.equal(sent.length,0,'رحلة تجريبية اتبعتت لسيرفر حقيقي');
  let fail=2;const demo=async c=>{if(c.seq===fail)throw new Error('boom');sent.push(c.id)};demo.demo=true;sync.setSender(demo);
  r=await sync.run();assert.equal(r.res,'error');assert.equal(r.n,2);assert.equal((await store.stats()).pending,2);
  fail=-1;r=await sync.run();assert.deepEqual(r,{res:'ok',n:2});assert.deepEqual(sent,['t1:0','t1:1','t1:2','t1:3']);
  assert.equal((await store.stats()).pending,0);assert.equal((await sync.run()).n,0)});
await t('الجزء 5: الطرحة بتاخد عمق آخر قراية، أو آخر عمق في 10 ثواني',()=>{
  const p=(t,depth)=>({t,lat:27.2,lon:33.9,depth,temp:24,sog:.4,cog:10});
  assert.equal(B.castFrom([]),null);
  assert.equal(B.castFrom([p(0,12),p(2000,13.5)]).depth,13.5);
  const c=B.castFrom([p(0,12),p(2000,14),p(4000,null),p(6000,null)]);assert.equal(c.depth,14);assert.equal(c.depthAge,4000);assert.equal(c.t,6000);
  assert.equal(B.castFrom([p(0,14),p(12000,null)]).depth,null,'عمق قديم أكتر من 10 ثواني')});
await t('الجزء 5: الطرحات بتتحفظ وتتمسح لوحدها',async()=>{const st=B.memStore();
  await st.putCast({id:'a:c1',trip:'a',t:1});await st.putCast({id:'b:c2',trip:'b',t:2});await st.putCast({id:'a:c3',trip:'a',t:3});
  assert.deepEqual((await st.casts('a')).map(c=>c.id),['a:c1','a:c3']);assert.equal((await st.casts()).length,3);
  await st.delCast('a:c1');assert.equal((await st.casts('a')).length,1);assert.equal((await st.pending()).length,0,'الطرحة دخلت الطابور');
  await st.clear();assert.equal((await st.casts()).length,0)});
await t('الجزء 6: ملخص الرحلة القديمة: وقفتين، ومسافة، وأعمق نقطة',()=>{
  for(const n of [1,2,3]){const tr=B.demoTrip(n),pts=tr.points.map(p=>[p.t,p.lat,p.lon,p.depth,p.temp,p.sog,p.cog]),sm=B.tripSummary(pts);
    assert.equal(sm.stops.length,2,'عدد الوقفات');assert.ok(sm.km>10&&sm.km<60,'المسافة '+sm.km);
    assert.ok(sm.track.length<=401&&sm.track.length>50);assert.ok(sm.maxDepth>0&&sm.maxDepth<=180);
    for(const x of sm.stops){assert.ok(x.t1-x.t0>=300000);assert.ok(x.dLo<=x.dHi);assert.ok(B._geo.dist(x,tr.spots[0])<4000||B._geo.dist(x,tr.spots[1])<4000,'الوقفة بعيدة عن مكان الصيد')}}
  assert.equal(B.tripSummary([]),null)});
await t('الجزء 6: قفزة غلط في الموقع مابتزودش المسافة',()=>{
  const p=(i,lat)=>[i*2000,lat,33.9,10,24,.5,0],a=[p(0,27.2),p(1,27.20001),p(2,27.20002)],b=[p(0,27.2),p(1,27.25),p(2,27.20002)];
  const ka=B.tripSummary(a).km,kb=B.tripSummary(b).km;assert.ok(Math.abs(ka-kb)<.01,ka+' '+kb)});
await t('الجزء 7: صاحب المركب: المجموع والأماكن المتكررة',()=>{
  const sums=[1,2,3,1].map(n=>B.tripSummary(B.demoTrip(n).points.map(p=>[p.t,p.lat,p.lon,p.depth,p.temp,p.sog,p.cog])));
  const o=B.ownerStats(sums.concat([null]));assert.equal(o.trips,4);
  assert.ok(Math.abs(o.km-sums.reduce((a,x)=>a+x.km,0))<1e-9);assert.ok(o.moving>0&&o.moving<o.sea);
  assert.equal(o.zones.reduce((a,z)=>a+z.visits,0),8,'كل الوقفات');assert.ok(o.zones[0].visits>=2,'الرحلة المتكررة ماتجمعتش');
  for(let i=1;i<o.zones.length;i++)assert.ok(o.zones[i-1].mins>=o.zones[i].mins);
  assert.deepEqual(B.ownerStats([]),{trips:0,km:0,sea:0,moving:0,zones:[]})});
await t('الجزء 8: ملخص الصيادين من غير أماكن',()=>{
  for(const n of [1,2,3]){const tr=B.demoTrip(n),sm=B.tripSummary(tr.points.map(p=>[p.t,p.lat,p.lon,p.depth,p.temp,p.sog,p.cog])),x=B.anglerText(tr,sm);
    for(const w of ['ملخص رحلة','(تجريبية)','في البحر','كيلو','وقفنا نصطاد مرتين','على عمق من','حرارة المية'])assert.ok(x.includes(w),'ناقص: '+w+'\n'+x);
    assert.ok(!/2[67]\.\d{3}|3[34]\.\d{3}/.test(x),'فيه إحداثيات:\n'+x);assert.ok(!x.includes('طرحة'));assert.ok(!/undefined|NaN|Infinity/.test(x))}
  assert.equal(B.anglerText(null,null),'')});
await t('الجزء 8: رمز لينك الأهل طويل وعشوائي، والحالة من غير مكان',()=>{
  const seen=new Set();for(let i=0;i<500;i++){const k=B.makeFamilyToken();assert.match(k,/^[a-z2-9]{18}$/);assert.ok(!/[lo01]/.test(k));seen.add(k)}assert.equal(seen.size,500);
  assert.equal(B.familyStatus(null,false,0).state,'none');assert.equal(B.familyStatus(0,true,0).state,'back');
  assert.equal(B.familyStatus(0,false,10*60000).state,'sea');assert.equal(B.familyStatus(0,false,20*60000).state,'sea-old')});
console.log(ok+' اختبارات عدّت');
