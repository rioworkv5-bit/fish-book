/* فيش بوك: بيانات المركب (وضع التجربة بس).
   الملف ده بيتحمل لما شاشة «بيانات المركب» تتفتح من وضع التجربة، ومالوش أي أثر برّه وضع التجربة.
   كل البيانات هنا تجريبية لحد ما الجهاز الحقيقي ييجي.
   الأقسام:
     1) مولد رحلات تجريبية (نفس الأرقام كل مرة لنفس رقم الرحلة)
     2) طبقة المصدر: مصدر تجريبي دلوقتي، والجهاز الحقيقي يتركب مكانه من غير تغيير باقي الكود
     3) التخزين على الموبايل وطابور الرفع
     4) الشاشة
   بيشتغل كمان في node عشان الاختبارات (tools/test-boat-data.mjs). */
(function(root){
'use strict';
const hasDom=typeof document!=='undefined';
const SELF=hasDom&&document.currentScript?document.currentScript.src:'';

/* ---------- 1) مولد رحلات تجريبية ---------- */
const DT=2;                                   /* ثانيتين بين كل قراية */
const HOME={lat:27.2262,lon:33.8440};         /* نقطة بداية تجريبية قدام الغردقة */
const KN=0.514444,M_LAT=111320;
const mLon=lat=>M_LAT*Math.cos(lat*Math.PI/180);
function rng(seed){let a=(seed>>>0)||1;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function move(p,brg,m){const r=brg*Math.PI/180;return{lat:p.lat+m*Math.cos(r)/M_LAT,lon:p.lon+m*Math.sin(r)/mLon(p.lat)}}
function dist(a,b){return Math.hypot((b.lon-a.lon)*mLon(a.lat),(b.lat-a.lat)*M_LAT)}
function bearing(a,b){return(Math.atan2((b.lon-a.lon)*mLon(a.lat),(b.lat-a.lat)*M_LAT)*180/Math.PI+360)%360}
function turn(h,want,step){const d=((want-h+540)%360)-180;return h+Math.max(-step,Math.min(step,d))}
/* قاع وحرارة وهميين: نفس المكان بيدي نفس الرقم دايمًا. مش أعماق حقيقية ومايتبنيش عليها قرار. */
function demoDepth(lat,lon){const km=Math.max(0,(lon-HOME.lon)*mLon(lat)/1000);
  const bump=6*Math.sin(lat*900)*Math.cos(lon*700)+2.5*Math.sin(lat*5200+lon*4100);
  return Math.max(1.5,Math.min(180,3+km*9+km*km*.35+bump*Math.min(1,km/2)))}
function demoTemp(lat,lon,sec){return 23.6+.5*Math.sin(lat*300+lon*200)+.15*Math.sin(sec/3600)}

/* رحلة كاملة: خروج، وقفتين صيد بانجراف، ورجوع. g = نوع الغلط المتعمد في القراية (للاختبار بس):
   0 سليمة، 1 عمق بيقفز، 2 موقع بيقفز، 3 مفيش عمق. الجهاز الحقيقي مش هيبعت g. */
function demoTrip(seed,opts){
  seed=Math.max(1,seed|0);opts=opts||{};const r=rng(seed*7919+13),bt=(a,b)=>a+(b-a)*r();
  const t0=opts.t0!=null?opts.t0:Date.UTC(2026,11,1,4,0,0)+(seed%7)*86400000,max=opts.max||20000;
  const A=move(HOME,bt(55,115),bt(5500,9000)),B=move(A,bt(0,360),bt(1800,3500));
  const legs=[{to:A,kn:bt(7,9)},{drift:bt(50,80)*60,dir:bt(0,360),kn:bt(.3,.8)},{to:B,kn:bt(6,8)},{drift:bt(40,70)*60,dir:bt(0,360),kn:bt(.3,.8)},{to:HOME,kn:bt(7,9)}];
  const pts=[];let p={lat:HOME.lat,lon:HOME.lon},hd=bearing(HOME,A),holes=0;
  const push=(sp,cog)=>{const i=pts.length;
    let lat=p.lat+(r()-.5)*4/M_LAT,lon=p.lon+(r()-.5)*4/mLon(p.lat),dep=demoDepth(p.lat,p.lon)+(r()-.5)*.4,g=0;
    const tmp=demoTemp(p.lat,p.lon,i*DT)+(r()-.5)*.06,x=r();
    if(holes>0){holes--;dep=null;g=3}
    else if(x<1/400){g=1;const k=r();dep=k<.4?dep*(2+r()):k<.7?.4+r()*.5:dep+30+r()*60}
    else if(x<1/400+1/1500){g=2;const j=move(p,r()*360,300+r()*1700);lat=j.lat;lon=j.lon}
    else if(x<1/400+1/1500+1/2500){holes=2+Math.floor(r()*5);dep=null;g=3}
    pts.push({t:t0+i*DT*1000,lat:+lat.toFixed(6),lon:+lon.toFixed(6),depth:dep==null?null:+dep.toFixed(1),temp:+tmp.toFixed(2),sog:+sp.toFixed(2),cog:Math.round(((cog%360)+360)%360)%360,g})};
  for(const L of legs){
    if(L.to){while(dist(p,L.to)>25&&pts.length<max){hd=turn(hd,bearing(p,L.to),6)+(r()-.5)*2;
      const sp=L.kn*Math.min(1,dist(p,L.to)/150+.15)*(1+(r()-.5)*.06);p=move(p,hd,sp*KN*DT);push(sp,hd)}}
    else{let d=L.dir;for(let k=0,n=Math.round(L.drift/DT);k<n&&pts.length<max;k++){d+=(r()-.5)*3;
      const sp=Math.max(.05,L.kn+(r()-.5)*.2);p=move(p,d,sp*KN*DT);push(sp,d)}}
  }
  return{id:'demo-'+seed+(opts.t0!=null?'-'+t0:''),seed,t0,dt:DT,demo:true,home:HOME,spots:[A,B],points:pts};
}

/* ---------- 2) طبقة المصدر ----------
   أي مصدر: {label, ready():{ok,why}, open({onPoint,onStatus,onEnd}) -> {trip:{id,t0,demo}, close()}}
   onPoint بياخد {t,lat,lon,depth,temp,sog,cog}. الجهاز الحقيقي يتسجل بنفس الشكل بـ BoatData.addSource. */
const sources={};
function addSource(id,def){sources[id]=def}
let demoSeed=1,rate=1;
addSource('demo',{label:'جهاز تجريبي',ready:()=>({ok:true}),
  open(h){const t0=Math.floor(Date.now()/2000)*2000,trip=demoTrip(demoSeed,{t0});let i=0,tm=null;
    const tick=()=>{if(i>=trip.points.length){clearInterval(tm);tm=null;h.onEnd&&h.onEnd();return}
      const q=trip.points[i++];h.onPoint({t:q.t,lat:q.lat,lon:q.lon,depth:q.depth,temp:q.temp,sog:q.sog,cog:q.cog})};
    h.onStatus('connecting');
    const st=setTimeout(()=>{h.onStatus('on');tick();tm=setInterval(tick,Math.max(5,DT*1000/rate))},hasDom?600:0);
    return{trip:{id:trip.id,t0,demo:true,install:DEMO_INSTALL},close(){clearTimeout(st);if(tm)clearInterval(tm);tm=null}}}});
/* الرحلات التجريبية: القاع الوهمي متحسب من سطح المية، فالجهاز التجريبي كأنه متظبط من السطح */
const DEMO_INSTALL={tdM:0,offM:0};
addSource('device',{label:'جهاز المركب',ready:()=>({ok:false,why:'الجهاز الحقيقي لسه مجاش. طريقة الربط هتتحدد بعد ما نجرب عليه.'})});

/* ---------- 3) التخزين على الموبايل وطابور الرفع ----------
   القرايات بتتجمع في حزم (30 قراية = دقيقة) وكل حزمة بتتحفظ على الموبايل وتستنى الرفع.
   الحزمة: {id:'رحلة:رقم', trip, seq, t0, t1, n, pts:[[t,lat,lon,depth,temp,sog,cog]...], sent:0|1, demo:0|1} */
function memStore(){const ch=new Map(),tr=new Map(),cs=new Map();return{
  putChunk:async c=>{ch.set(c.id,JSON.parse(JSON.stringify(c)))},putTrip:async t=>{tr.set(t.id,Object.assign({},t))},
  pending:async lim=>[...ch.values()].filter(c=>!c.sent).sort(bySeq).slice(0,lim||1000),
  markSent:async id=>{const c=ch.get(id);if(c)c.sent=1},
  trips:async()=>[...tr.values()].sort((a,b)=>b.t0-a.t0),
  chunks:async trip=>[...ch.values()].filter(c=>c.trip===trip).sort(bySeq),
  stats:async()=>({trips:tr.size,chunks:ch.size,pending:[...ch.values()].filter(c=>!c.sent).length,points:[...ch.values()].reduce((s,c)=>s+c.n,0)}),
  putCast:async c=>{cs.set(c.id,Object.assign({},c))},delCast:async id=>{cs.delete(id)},
  casts:async trip=>[...cs.values()].filter(c=>!trip||c.trip===trip).sort((a,b)=>a.t-b.t),
  clear:async()=>{ch.clear();tr.clear();cs.clear()}}}
const bySeq=(a,b)=>a.trip<b.trip?-1:a.trip>b.trip?1:a.seq-b.seq;
function idbStore(){let dbp=null;
  const open=()=>dbp||(dbp=new Promise((res,rej)=>{const q=indexedDB.open('fishbook-boat',2);
    q.onupgradeneeded=e=>{const d=q.result;
      if(e.oldVersion<1){const c=d.createObjectStore('chunks',{keyPath:'id'});c.createIndex('sent','sent');c.createIndex('trip','trip');d.createObjectStore('trips',{keyPath:'id'})}
      if(e.oldVersion<2)d.createObjectStore('casts',{keyPath:'id'}).createIndex('trip','trip')};
    q.onsuccess=()=>res(q.result);q.onerror=()=>{dbp=null;rej(q.error)}}));
  const tx=(mode,fn)=>open().then(d=>new Promise((res,rej)=>{const t=d.transaction(['chunks','trips','casts'],mode);let out;
    t.oncomplete=()=>res(out);t.onerror=t.onabort=()=>rej(t.error);fn(t.objectStore('chunks'),t.objectStore('trips'),v=>{out=v},t.objectStore('casts'))}));
  return{
    putChunk:c=>tx('readwrite',ch=>{ch.put(c)}),putTrip:t=>tx('readwrite',(ch,tr)=>{tr.put(t)}),
    pending:lim=>tx('readonly',(ch,tr,set)=>{const q=ch.index('sent').getAll(0,lim||1000);q.onsuccess=()=>set(q.result.sort(bySeq))}),
    markSent:id=>tx('readwrite',ch=>{const q=ch.get(id);q.onsuccess=()=>{if(q.result){q.result.sent=1;ch.put(q.result)}}}),
    trips:()=>tx('readonly',(ch,tr,set)=>{const q=tr.getAll();q.onsuccess=()=>set(q.result.sort((a,b)=>b.t0-a.t0))}),
    chunks:trip=>tx('readonly',(ch,tr,set)=>{const q=ch.index('trip').getAll(trip);q.onsuccess=()=>set(q.result.sort(bySeq))}),
    stats:()=>tx('readonly',(ch,tr,set)=>{const o={trips:0,chunks:0,pending:0,points:0};set(o);
      tr.getAll().onsuccess=e=>{o.trips=e.target.result.length;o.points=e.target.result.reduce((s,t)=>s+(t.n||0),0)};
      ch.count().onsuccess=e=>{o.chunks=e.target.result};ch.index('sent').count(0).onsuccess=e=>{o.pending=e.target.result}}),
    putCast:c=>tx('readwrite',(ch,tr,set,cs)=>{cs.put(c)}),delCast:id=>tx('readwrite',(ch,tr,set,cs)=>{cs.delete(id)}),
    casts:trip=>tx('readonly',(ch,tr,set,cs)=>{const q=trip?cs.index('trip').getAll(trip):cs.getAll();q.onsuccess=()=>set(q.result.sort((a,b)=>a.t-b.t))}),
    clear:()=>tx('readwrite',(ch,tr,set,cs)=>{ch.clear();tr.clear();cs.clear()})}}

function makeRecorder(store,o){o=o||{};const size=o.chunk||30;let trip=null,buf=[],seq=0,n=0;
  function cut(){if(!trip||!buf.length)return Promise.resolve();const pts=buf;buf=[];
    const c={id:trip.id+':'+seq,trip:trip.id,seq:seq++,t0:pts[0][0],t1:pts[pts.length-1][0],n:pts.length,pts,sent:0,demo:trip.demo?1:0};n+=c.n;
    const rec=Object.assign({},trip,{t1:c.t1,n});
    return store.putChunk(c).then(()=>store.putTrip(rec)).then(()=>{o.onChunk&&o.onChunk(c)})}
  return{
    start(t){trip={id:t.id,t0:t.t0,src:t.src||'',demo:!!t.demo,install:t.install?{tdM:t.install.tdM,offM:t.install.offM}:null};buf=[];seq=0;n=0;return store.putTrip(Object.assign({},trip,{t1:t.t0,n:0}))},
    add(p){if(!trip)return Promise.resolve();buf.push([p.t,p.lat,p.lon,p.depth,p.temp,p.sog,p.cog]);return buf.length>=size?cut():Promise.resolve()},
    flush:cut,stop(){return cut().then(()=>{trip=null})},active:()=>!!trip}}

/* الطابور: يرفع الحزم المستنية بالترتيب لما النت يكون شغال. لو حزمة فشلت بيقف ويكمل المرة الجاية من عندها.
   sender(chunk) بيرجع Promise. الرحلات التجريبية ماتتبعتش أبدًا لسيرفر حقيقي (sender.demo لازم يكون true). */
function makeSync(store,o){let busy=false,sender=o.sender||null,err='';
  async function run(){if(busy)return{res:'busy',n:0};if(!sender)return{res:'no-server',n:0};if(!o.online())return{res:'offline',n:0};
    busy=true;let n=0;
    try{const list=await store.pending(1000);
      for(const c of list){if(c.demo&&!sender.demo)continue;if(!o.online())return{res:'offline',n};await sender(c);await store.markSent(c.id);n++}
      err='';return{res:'ok',n}}
    catch(e){err=String((e&&e.message)||e);return{res:'error',n,err}}
    finally{busy=false}}
  return{run,setSender(s){sender=s},hasSender:()=>!!sender,lastError:()=>err,busy:()=>busy}}

/* الطرحة: مكان ووقت وعمق آخر قراية. لو آخر قراية من غير عمق بياخد آخر عمق في آخر 10 ثواني، ولو مفيش بتتسجل من غير عمق.
   الطرحات بتتحفظ على الموبايل بس (مابتدخلش طابور الرفع). */
function castFrom(ring){const p=ring[ring.length-1];if(!p)return null;let d=p.depth,age=0;
  if(d==null)for(let i=ring.length-2;i>=0;i--){if(p.t-ring[i].t>10000)break;if(ring[i].depth!=null){d=ring[i].depth;age=p.t-ring[i].t;break}}
  return{t:p.t,lat:p.lat,lon:p.lon,depth:d,temp:p.temp,depthAge:age}}

/* ملخص رحلة قديمة من القرايات المحفوظة (pts بنفس شكل الحزم). القفزات في الموقع بتترمي (أسرع من 25 متر في الثانية)،
   وأقصى عمق بياخد 98% من القرايات عشان قفزات العمق الغلط ماتبوظوش (التنضيف الحقيقي في الجزء 13).
   الوقفة: سرعة أقل من 1.2 عقدة لمدة 5 دقايق أو أكتر، ومداها من 10% لـ90% من أعماقها. */
const pct=(a,q)=>{if(!a.length)return null;const b=a.slice().sort((x,y)=>x-y);return b[Math.min(b.length-1,Math.max(0,Math.round(q*(b.length-1))))]};
function tripSummary(pts){const k=[];let tot=0,mv=0;
  for(const p of pts){const q={t:p[0],lat:p[1],lon:p[2],depth:p[3],temp:p[4],sog:p[5]};if(q.lat==null||q.lon==null)continue;
    const l=k[k.length-1];if(l){const d=dist(l,q),s=(q.t-l.t)/1000;if(s<=0||d/s>25)continue;tot+=d;if(q.sog!=null&&q.sog>=1.2)mv+=q.t-l.t}k.push(q)}
  if(!k.length)return null;
  const deps=k.map(q=>q.depth).filter(d=>d!=null),temps=k.map(q=>q.temp).filter(d=>d!=null),stops=[];let run=[];
  const close=()=>{if(run.length&&run[run.length-1].t-run[0].t>=300000){const d=run.map(q=>q.depth).filter(x=>x!=null);
      stops.push({t0:run[0].t,t1:run[run.length-1].t,lat:run.reduce((s,q)=>s+q.lat,0)/run.length,lon:run.reduce((s,q)=>s+q.lon,0)/run.length,dLo:pct(d,.1),dHi:pct(d,.9)})}run=[]};
  for(const q of k){if(q.sog!=null&&q.sog<1.2)run.push(q);else close()}close();
  const step=Math.max(1,Math.ceil(k.length/400)),track=k.filter((q,i)=>i%step===0||i===k.length-1).map(q=>[q.lat,q.lon]);
  return{t0:k[0].t,t1:k[k.length-1].t,dur:k[k.length-1].t-k[0].t,km:tot/1000,moveMs:mv,maxDepth:pct(deps,.98),tLo:pct(temps,.05),tHi:pct(temps,.95),stops,track}}

/* صاحب المركب: مجموع الرحلات (العدد، المسافة، ساعات البحر، ساعات الحركة) والأماكن اللي المركب بيقف فيها كتير.
   المكان هنا مجرد تجميع للوقفات اللي قريبة من بعض (1.5 كم)، مش حدود مناطق رسمية ولا أسماء. */
function ownerStats(sums){const o={trips:0,km:0,sea:0,moving:0,zones:[]};
  for(const sm of sums){if(!sm)continue;o.trips++;o.km+=sm.km;o.sea+=sm.dur;o.moving+=sm.moveMs||0;
    for(const x of sm.stops){const mins=(x.t1-x.t0)/60000;let z=o.zones.find(z=>dist(z,x)<1500);
      if(!z){z={lat:x.lat,lon:x.lon,visits:0,mins:0,dLo:x.dLo,dHi:x.dHi};o.zones.push(z)}
      const w=z.mins/(z.mins+mins);z.lat=z.lat*w+x.lat*(1-w);z.lon=z.lon*w+x.lon*(1-w);z.visits++;z.mins+=mins;
      if(x.dLo!=null)z.dLo=z.dLo==null?x.dLo:Math.min(z.dLo,x.dLo);if(x.dHi!=null)z.dHi=z.dHi==null?x.dHi:Math.max(z.dHi,x.dHi)}}
  o.zones.sort((a,b)=>b.mins-a.mins);return o}

/* ملخص الرحلة للصيادين (المنظم): كلام بس، من غير أماكن الوقفات ولا الطرحات ولا مسار، عشان دول لصاحب المركب والريس بس. */
function anglerText(trip,sm){if(!sm)return '';const d=new Date(sm.t0);
  const lo=Math.min(...sm.stops.map(x=>x.dLo).filter(v=>v!=null)),hi=Math.max(...sm.stops.map(x=>x.dHi).filter(v=>v!=null));
  const r=v=>Math.round(v),dep=isFinite(lo)&&isFinite(hi)?(r(lo)===r(hi)?'على عمق حوالي '+r(lo)+' متر':'على عمق من '+r(lo)+' لـ'+r(hi)+' متر'):'';
  const tmp=sm.tLo!=null?(sm.tLo.toFixed(1)===sm.tHi.toFixed(1)?'حرارة المية حوالي '+sm.tLo.toFixed(1)+' درجة':'حرارة المية من '+sm.tLo.toFixed(1)+' لـ'+sm.tHi.toFixed(1)+' درجة'):'';
  const stops=sm.stops.length?(sm.stops.length===1?'وقفنا نصطاد مرة واحدة':'وقفنا نصطاد '+(sm.stops.length===2?'مرتين':sm.stops.length+' مرات'))+(dep?' '+dep:''):'';
  return ['ملخص رحلة '+d.getDate()+'/'+(d.getMonth()+1)+(trip&&trip.demo?' (تجريبية)':''),
    'طلعنا '+clockHM(sm.t0)+' ورجعنا '+clockHM(sm.t1)+'، يعني '+fmtDurPlain(sm.dur)+' في البحر، ومشينا حوالي '+Math.round(sm.km)+' كيلو.',
    stops?stops+'.':'',tmp?tmp+'.':''].filter(Boolean).join('\n')}
const clockHM=t=>{const d=new Date(t),z=n=>String(n).padStart(2,'0');return z(d.getHours())+':'+z(d.getMinutes())};
let fmtDurPlain=ms=>Math.round(ms/60000)+' دقيقة';   /* بتتبدل بنسخة الشاشة لما الشاشة تتحمل */

/* لينك الأهل: رمز عشوائي طويل، صالح لحد آخر اليوم اللي بعد الرحلة. الأهل يشوفوا الحالة بس (في البحر / رجع وآخر تحديث)، من غير مكان. */
function makeFamilyToken(rand){const b=new Uint8Array(18);(rand||(a=>{for(let i=0;i<a.length;i++)a[i]=Math.floor(Math.random()*256)}))(b);
  return Array.from(b,x=>'abcdefghijkmnpqrstuvwxyz23456789'[x%32]).join('')}
function familyStatus(lastT,ended,now){if(lastT==null)return{state:'none',word:'لسه مفيش أخبار من المركب'};
  if(ended)return{state:'back',word:'المركب رجع'};
  return now-lastT<=15*60000?{state:'sea',word:'المركب في البحر، وآخر خبر من شوية'}:{state:'sea-old',word:'المركب في البحر، وآخر خبر من بدري (غالبًا مفيش شبكة)'}}

/* ---------- محرك التنبيهات (أوفلاين، على الموبايل) ----------
   بياخد كل قراية ويرجع التنبيهات الجديدة. مابيحتاجش نت ولا سيرفر.
   العمق والحرارة بيتاخدوا بالوسيط (median) لآخر كام قراية، عشان قراية غلط واحدة ماتعملش تنبيه.
   كل نوع بيتقفل لوحده من cfg.on. pkg = الباقة اللي النوع تبعها (القفل الحقيقي في الجزء 20).
   الأرقام الافتراضية إعدادات للريس يغيرها، مش قواعد صيد. */
const ALERT_TYPES={
  shallow:{label:'المية ضحلة (أمان)',pkg:'boat'},
  near_cast:{label:'قربت من طرحة قديمة',pkg:'boat'},
  depth_change:{label:'العمق اتغير',pkg:'angler'},
  temp_change:{label:'حرارة المية اتغيرت',pkg:'angler'},
  fish_depth:{label:'العمق مناسب للسمكة',pkg:'angler'},
  slack_soon:{label:'التوقيفة قربت',pkg:'angler'}};
const ALERT_DEFAULTS={on:{shallow:true,near_cast:true,depth_change:true,temp_change:true,fish_depth:true,slack_soon:true},
  shallowM:5,nearM:150,depthDelta:5,tempDelta:.5,slackMin:15,species:''};
function alertCfg(c){c=c||{};const d=ALERT_DEFAULTS,n=(v,lo,hi,def)=>{v=Number(v);return isFinite(v)&&v>=lo&&v<=hi?v:def};
  return{on:Object.assign({},d.on,c.on||{}),shallowM:n(c.shallowM,.5,50,d.shallowM),nearM:n(c.nearM,20,2000,d.nearM),
    depthDelta:n(c.depthDelta,1,100,d.depthDelta),tempDelta:n(c.tempDelta,.1,5,d.tempDelta),slackMin:n(c.slackMin,5,60,d.slackMin),species:String(c.species||'')}}
const median=a=>{if(!a.length)return null;const b=a.slice().sort((x,y)=>x-y),m=b.length>>1;return b.length%2?b[m]:(b[m-1]+b[m])/2};
const hhmm=t=>{const d=new Date(t),z=n=>String(n).padStart(2,'0');return z(d.getHours())+':'+z(d.getMinutes())};
const r1=v=>v<10?v.toFixed(1):String(Math.round(v));
/* ctx: {trip: رقم الرحلة الحالية، casts: طرحات محفوظة (القديمة بس هي اللي بتنبه)، slacks(t): أوقات التوقيفة، range(species): [أقل، أكتر] عمق من ملف القواعد} */
function makeAlerts(cfg,ctx){cfg=alertCfg(cfg);ctx=ctx||{};
  let dep=[],tmp=[],last=null,dAnchor=null,tAnchor=null,lastAt={},shallowIn=false,inRange=false;
  const near=new Set(),slackDone=new Set();
  const can=(k,t,gap)=>cfg.on[k]&&!(lastAt[k]!=null&&t-lastAt[k]<gap);
  return{cfg,step(p){const out=[],t=p.t,add=(type,text,x)=>{lastAt[type]=t;out.push(Object.assign({type,t,text,pkg:ALERT_TYPES[type].pkg},x||{}))};
    /* الموقع: القفزة (أسرع من 25 متر في الثانية) بتترمي */
    let pos=null;if(p.lat!=null&&p.lon!=null){const q={lat:p.lat,lon:p.lon,t};
      if(!last||(t>last.t&&dist(last,q)/((t-last.t)/1000)<=25)){pos=q;last=q}}
    if(p.depth!=null&&p.depth>0){dep.push(p.depth);if(dep.length>15)dep.shift()}
    if(p.temp!=null){tmp.push(p.temp);if(tmp.length>15)tmp.shift()}
    const dNow=dep.length>=3?median(dep.slice(-5)):null,dSlow=dep.length>=8?median(dep):null,tNow=tmp.length>=8?median(tmp):null;
    /* المركب رايح أو جاي (3 عقدة أو أسرع): تغير العمق والحرارة مابينبهش، والمرجع بيمشي معاه لحد ما يهدي */
    const cruise=p.sog!=null&&p.sog>=3;
    /* 1) المية ضحلة: أمان، بيتعاد بس لما المركب يرجع لمية أعمق بمتر */
    if(dNow!=null){if(!shallowIn&&dNow<cfg.shallowM){shallowIn=true;if(cfg.on.shallow)add('shallow','خلي بالك، المية ضحلة: العمق '+r1(dNow)+' متر بس.',{level:'high'})}
      else if(shallowIn&&dNow>cfg.shallowM+1)shallowIn=false}
    /* 2) العمق اتغير عن آخر مرة نبهنا (أو من أول الرحلة) */
    if(dSlow!=null){if(dAnchor==null)dAnchor=dSlow;
      else if(cruise)dAnchor=dSlow;
      else if(Math.abs(dSlow-dAnchor)>=cfg.depthDelta&&can('depth_change',t,60000)){add('depth_change','العمق '+(dSlow>dAnchor?'زاد':'قل')+': بقى '+r1(dSlow)+' متر بعد ما كان '+r1(dAnchor)+'.');dAnchor=dSlow}
      else if(!cfg.on.depth_change)dAnchor=dSlow}
    /* 3) الحرارة اتغيرت */
    if(tNow!=null){if(tAnchor==null)tAnchor=tNow;
      else if(cruise)tAnchor=tNow;
      else if(Math.abs(tNow-tAnchor)>=cfg.tempDelta&&can('temp_change',t,300000)){add('temp_change','حرارة المية '+(tNow>tAnchor?'علت':'نزلت')+': بقت '+tNow.toFixed(1)+' درجة بعد ما كانت '+tAnchor.toFixed(1)+'.');tAnchor=tNow}
      else if(!cfg.on.temp_change)tAnchor=tNow}
    /* 4) قرب من طرحة قديمة (من رحلة قبل كده). بيتعاد بس لما تبعد عنها الضعف */
    if(pos&&ctx.casts)for(const c of ctx.casts){if(c.lat==null||c.trip===ctx.trip)continue;const d=dist(pos,c);
      if(d<cfg.nearM&&!near.has(c.id)){near.add(c.id);if(can('near_cast',t,120000))add('near_cast','قربت من طرحة قديمة ('+Math.round(d)+' متر)'+(c.depth!=null?'، كان عمقها '+r1(c.depth)+' متر':'')+'، يوم '+new Date(c.t).getDate()+'/'+(new Date(c.t).getMonth()+1)+'.',{cast:c.id})}
      else if(d>2*cfg.nearM)near.delete(c.id)}
    /* 5) العمق دخل مدى السمكة اللي الريس مختارها (من ملف القواعد بس، ولو فاضي مفيش تنبيه) */
    const rg=cfg.species&&ctx.range?ctx.range(cfg.species):null;
    if(rg&&dSlow!=null){const inside=dSlow>=rg[0]&&dSlow<=rg[1];
      if(inside&&!inRange&&can('fish_depth',t,300000))add('fish_depth','العمق دلوقتي '+r1(dSlow)+' متر، وده في المدى اللي في القواعد لـ'+cfg.species+' ('+rg[0]+' لـ'+rg[1]+' متر).',{note:true});
      inRange=inside}
    /* 6) التوقيفة كمان slackMin دقيقة. مرة واحدة لكل توقيفة */
    if(cfg.on.slack_soon&&ctx.slacks)for(const s of ctx.slacks(t)||[]){if(slackDone.has(s))continue;
      if(t>=s-cfg.slackMin*60000&&t<s){slackDone.add(s);add('slack_soon','التوقيفة كمان '+Math.max(1,Math.round((s-t)/60000))+' دقيقة تقريبًا، الساعة '+hhmm(s)+'.')}}
    return out}}}

/* مراجعة ملف القواعد (boat-rules.js): بيرجع قايمة بالغلطات بالكلام. names = أسماء جدول المواسم لو موجودة. */
function checkRules(R,names){const bad=[];if(!R||typeof R!=='object'||!R.species||typeof R.species!=='object')return ['الملف مافيهوش species'];
  const strs=(v,k,n)=>{if(!Array.isArray(v)||v.some(x=>typeof x!=='string'||!x.trim()))bad.push(n+': '+k+' لازم تكون كلام بين علامتين " ومفصول بفاصلة')};
  for(const n of Object.keys(R.species)){const f=R.species[n];if(!f||typeof f!=='object'){bad.push(n+': مكتوبة غلط');continue}
    if(names&&names.length&&!names.includes(n))bad.push(n+': الاسم ده مش في جدول المواسم');
    if(f.depth!=null){const d=f.depth;if(!Array.isArray(d)||d.length!==2||!d.every(x=>typeof x==='number'&&isFinite(x)&&x>=0&&x<=500))bad.push(n+': العمق لازم يكون رقمين زي [20, 40]');
      else if(d[0]>=d[1])bad.push(n+': أول رقم في العمق لازم يكون أصغر من التاني')}
    strs(f.methods||[],'طرق الصيد',n);strs(f.baits||[],'الطُعم',n);if(f.note!=null&&typeof f.note!=='string')bad.push(n+': الملاحظة لازم تكون كلام')}
  return bad}
/* القواعد المكتوبة لسمكة: اللي مليان بس. لو مفيش حاجة مكتوبة بيرجع null */
function rulesOf(R,n){const f=R&&R.species&&R.species[n];if(!f)return null;
  const o={depth:Array.isArray(f.depth)&&f.depth.length===2&&f.depth[0]<f.depth[1]?f.depth:null,methods:(f.methods||[]).filter(Boolean),baits:(f.baits||[]).filter(Boolean),note:f.note||''};
  return o.depth||o.methods.length||o.baits.length||o.note?o:null}

/* الفرصة بالكلام بس (عالية، متوسطة، ضعيفة)، من غير نسبة بالأرقام.
   مبنية على حاجات التطبيق عارفها أصلًا: جدول المواسم، والتوقيفة من كارت المد، والعمق لو أحمد كتبه في ملف القواعد.
   من غير رحلات متسجلة تثبتها (أقل من 3) الفرصة مابتوصلش «عالية». ده ترتيب مؤقت لحد ما أحمد يراجعه.
   x: {name, inSeason, peak, slackMin: دقايق لأقرب توقيفة أو null, depth, range: [أقل، أكتر] أو null, trips} */
const CH={high:'عالية',mid:'متوسطة',low:'ضعيفة'};
function chanceOf(x){const why=[];let pts=0;
  if(x.inSeason==null)why.push('مواسم السمك مش متحملة، فمش عارفين الموسم');
  else if(!x.inSeason)why.push(x.name+' مش في موسمه دلوقتي');
  else{pts++;why.push(x.name+' في موسمه');if(x.peak){pts++;why.push('والشهر ده من أحسن شهوره')}}
  if(x.slackMin!=null&&x.slackMin<=45){pts++;why.push('التوقيفة '+(x.slackMin<1?'دلوقتي':'قريبة (حوالي '+Math.round(x.slackMin)+' دقيقة)'))}
  if(x.range&&x.depth!=null){if(x.depth>=x.range[0]&&x.depth<=x.range[1]){pts++;why.push('العمق '+r1(x.depth)+' متر في المدى اللي في القواعد')}else why.push('العمق '+r1(x.depth)+' متر برّه المدى اللي في القواعد')}
  else if(!x.range)why.push('العمق المناسب لـ'+x.name+' لسه مش مكتوب في القواعد');
  let lv=x.inSeason&&pts>=3?'high':x.inSeason&&pts>=2?'mid':'low';
  const capped=lv==='high'&&!(x.trips>=3);if(capped)lv='mid';
  return{level:lv,word:CH[lv],why,trips:x.trips||0,capped}}
/* الكلام اللي ياسر بيقوله بصوته لما الفرصة تتغير. قصير وبلغة الصيادين. */
function chanceSay(name,c){return 'يا ريس، الفرصة لـ'+name+' بقت '+c.word+'. '+(c.why[0]||'')+'.'}

/* ---------- جودة العمق ودمج المراكب (الجزء 13) ----------
   القراية بتمر بـ4 خطوات قبل ما تدخل خريطة الأعماق المشتركة:
   1) ترمي القفزات: الموقع اللي بيقفز (أسرع من 25 متر في الثانية من آخر نقطة سليمة)، والعمق اللي بعيد عن
      وسيط القرايات اللي حواليه (4 قبله و4 بعده) بأكتر من 3 متر و30% مع بعض. الوسيط بيمشي مع الحافة والمنحدر، فالقاع
      الحقيقي اللي بيتغير بسرعة مابيترميش، والقراية الغلط الواحدة (أو لحد 4 ورا بعض) بتترمي.
   2) التركيب: الجهاز بيقيس من العدسة، وممكن يكون متظبط فيه offset بيزوده هو. العمق من سطح المية =
      القراية − الـoffset المتسجل في الجهاز + عمق العدسة تحت المية. كده الـoffset مابيتحسبش مرتين:
      لو الجهاز متظبط إنه يقيس من السطح (الـoffset = عمق العدسة) القراية بتفضل زي ما هي.
      الرقمين بيتكتبوا مرة واحدة عند التركيب، وبيتحفظوا مع كل رحلة وقتها. لو مش مكتوبين الرحلة مابتدخلش الدمج.
   3) المد: العمق من السطح − ارتفاع المية فوق متوسط سطح البحر وقتها = العمق عند متوسط سطح البحر.
      ارتفاع المية من كارت المد بتاع التطبيق. لو مش معروف، القراية بتتعلّم «من غير تصحيح مد» ومابتوصلش لثقة عالية.
   4) الدمج: البحر متقسم مربعات (50 متر في الأول). كل رحلة ليها رقم واحد في المربع (متوسط قراياتها فيه)، عشان
      مركب واقف ساعة في مكان واحد مايغطيش على الباقي. بعدها متوسط الرحلات، والرحلة اللي بعيدة عن الباقي بتترمي.
      الثقة بالكلام بس: «عالية» من 3 مراكب أو أكتر متفقين ومتصححين بالمد، «متوسطة» من رحلتين أو أكتر متفقين، وغير كده «ضعيفة».
      الناتج مافيهوش اسم مركب ولا رقمه ولا وقت، عدد المراكب بس.
   كل الأرقام دي بدايات تتغير من DEPTH_DEFAULTS، مش قياسات. */
const DEPTH_DEFAULTS={win:4,jumpM:3,jumpRel:.3,gapS:30,posMs:25,cellM:50,refLat:27,highBoats:3,spreadM:2,oddM:2,oddRel:.25};
const numOr=(v,lo,hi)=>{if(v===''||v==null)return null;v=Number(v);return isFinite(v)&&v>=lo&&v<=hi?v:null};
/* tdM: عمق العدسة تحت سطح المية. offM: الـoffset المكتوب في إعدادات الجهاز (صفر لو مش متظبط، وممكن يكون بالسالب). */
function installCfg(c){c=c||{};const tdM=numOr(c.tdM,0,5),offM=numOr(c.offM,-5,5);return{tdM,offM,ok:tdM!=null&&offM!=null}}
function surfaceDepth(raw,inst){if(raw==null||!inst||!inst.ok)return null;const d=raw-inst.offM+inst.tdM;return d>0?d:null}
/* pts: [{t,lat,lon,depth,...}]. بيرجع نسخة: الموقع اللي بيقفز بيتشال كله، والعمق الغلط بيبقى null. */
function despike(pts,cfg){cfg=Object.assign({},DEPTH_DEFAULTS,cfg);const out=[],st={pos:0,depth:0,noDepth:0,n:pts.length};
  let last=null,miss=0,seg=0;
  for(const p of pts){if(p.lat==null||p.lon==null){st.pos++;continue}
    if(last){const s=(p.t-last.t)/1000;if(s<=0||(dist(last,p)/s>cfg.posMs&&miss<3)){st.pos++;miss++;continue}}
    /* لو 3 ورا بعض اترموا، يبقى اللي اتغلط هو النقطة القديمة: نبدأ من الجديدة، ولو القديمة كانت أقل من 3 نقط لوحدها بتتشال */
    if(miss>=3&&seg<3){out.splice(out.length-seg,seg);st.pos+=seg;seg=0}else if(miss>=3)seg=0;
    miss=0;last=p;seg++;out.push(Object.assign({},p))}
  const raw=out.map(p=>p.depth),k=cfg.win;
  for(let i=0;i<out.length;i++){const d=raw[i];if(d==null){st.noDepth++;continue}const w=[];
    for(let j=Math.max(0,i-k);j<=Math.min(out.length-1,i+k);j++)if(raw[j]!=null&&Math.abs(out[j].t-out[i].t)<=cfg.gapS*1000)w.push(raw[j]);
    if(w.length<3)continue;const m=median(w);
    if(Math.abs(d-m)>Math.max(cfg.jumpM,cfg.jumpRel*m)){out[i].depth=null;st.depth++}}
  return{pts:out,stats:st}}
/* رحلة كاملة بالخطوات التلاتة الأولى. tide(t) بترجع ارتفاع المية بالمتر فوق متوسط سطح البحر أو null.
   بيرجع القرايات النضيفة {t,lat,lon,d,tc} (tc = اتصححت بالمد) وأرقام اللي حصل. */
function cleanTrip(pts,o){o=o||{};const inst=installCfg(o.install),c=despike(pts,o.cfg),q=[];let tc=0;
  for(const p of c.pts){if(p.depth==null)continue;const s=surfaceDepth(p.depth,inst);if(s==null)continue;
    let h=null;try{h=o.tide?o.tide(p.t):null}catch(e){h=null}const ok=typeof h==='number'&&isFinite(h)&&Math.abs(h)<3;
    if(ok)tc++;q.push({t:p.t,lat:p.lat,lon:p.lon,d:ok?s-h:s,tc:ok})}
  return{pts:q,install:inst,stats:Object.assign(c.stats,{kept:q.length,tide:tc,inst:inst.ok})}}
/* trips: [{boat, pts}] (pts من cleanTrip). boat مفتاح بيتعد بيه المراكب وبس، ومابيطلعش في الناتج. */
function mergeDepths(trips,cfg){cfg=Object.assign({},DEPTH_DEFAULTS,cfg);
  const ky=cfg.cellM/M_LAT,kx=cfg.cellM/mLon(cfg.refLat),cells=new Map();
  for(const tr of trips){if(!tr||!tr.pts||!tr.pts.length)continue;const mine=new Map();
    for(const p of tr.pts){const key=Math.floor(p.lat/ky)+':'+Math.floor(p.lon/kx);let a=mine.get(key);
      if(!a){a={s:0,n:0,tc:true};mine.set(key,a)}a.s+=p.d;a.n++;if(!p.tc)a.tc=false}
    for(const [key,a] of mine){let c=cells.get(key);if(!c){c=[];cells.set(key,c)}c.push({d:a.s/a.n,tc:a.tc,boat:String(tr.boat)})}}
  const out=[];
  for(const [key,L] of cells){const m=median(L.map(x=>x.d)),keep=L.length>=3?L.filter(x=>Math.abs(x.d-m)<=Math.max(cfg.oddM,cfg.oddRel*m)):L;
    const ds=keep.map(x=>x.d),d=ds.reduce((s,x)=>s+x,0)/ds.length,spread=Math.max(...ds)-Math.min(...ds),boats=new Set(keep.map(x=>x.boat)).size,tc=keep.every(x=>x.tc);
    const agree=spread<=cfg.spreadM,conf=agree&&boats>=cfg.highBoats&&tc?'high':agree&&keep.length>=2?'mid':'low';
    const [i,j]=key.split(':').map(Number);
    out.push({lat:+((i+.5)*ky).toFixed(6),lon:+((j+.5)*kx).toFixed(6),d:+d.toFixed(1),trips:keep.length,boats,odd:L.length-keep.length,spread:+spread.toFixed(1),tide:tc,conf,word:CH[conf]})}
  return out.sort((a,b)=>a.lat-b.lat||a.lon-b.lon)}

const api={DEPTH_DEFAULTS,installCfg,surfaceDepth,despike,cleanTrip,mergeDepths,chanceOf,chanceSay,checkRules,rulesOf,demoTrip,demoDepth,addSource,sources,memStore,makeRecorder,makeSync,castFrom,tripSummary,ownerStats,anglerText,makeFamilyToken,familyStatus,ALERT_TYPES,ALERT_DEFAULTS,alertCfg,makeAlerts,DT,HOME,_geo:{dist,bearing,move}};
Object.defineProperty(api,'rate',{get:()=>rate,set:v=>{rate=Math.max(.1,Number(v)||1)}});
root.BoatData=api;
if(!hasDom)return;

/* ---------- 4) الشاشة ---------- */
const FIXED='الأرقام تقريبية، وبتدق كل ما الصيادين يسجلوا أكتر.';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const online=()=>navigator.onLine!==false;
let store;try{store=root.indexedDB?idbStore():memStore()}catch(e){store=memStore()}
const S={src:'demo',status:'off',conn:null,last:null,n:0,msg:'',stats:null,syncMsg:'',storeErr:'',tab:'dev',ring:[],trip:null,casts:[],castMsg:'',alerts:[],alertTop:null,eng:null};
const rec=makeRecorder(store,{onChunk:()=>{statsSoon();sync.run().then(statsSoon)}});
const sync=makeSync(store,{online});      /* السيرفر الحقيقي لسه مش متوصل: مفيش sender */
let staleT=null,statsT=null;
api.store=store;api.state=S;api.sync=sync;

function connect(){if(S.conn)return;const def=sources[S.src],ok=def&&def.ready();if(!ok||!ok.ok){S.msg=(ok&&ok.why)||'المصدر مش جاهز';paint();return}
  S.msg='';S.n=0;S.last=null;S.ring=[];S.casts=[];S.castMsg='';S.alerts=[];S.alertTop=null;
  alertCtx.trip=null;alertCtx.casts=[];S.eng=makeAlerts(alertCfgLoad(),alertCtx);
  S.conn=def.open({
    onStatus:s=>{S.status=s;paint()},
    onPoint:p=>{S.last=p;S.lastAt=Date.now();S.n++;S.ring.push(p);if(S.ring.length>8)S.ring.shift();
      const al=S.eng.step(p);if(al.length)onAlerts(al);helpTick();
      if(S.status!=='on'){S.status='on';paint()}else live();rec.add(p).catch(storeFail)},
    onEnd:()=>{disconnect('الرحلة التجريبية خلصت.')}});
  S.trip=S.conn.trip;alertCtx.trip=S.trip.id;
  store.casts().then(cs=>{alertCtx.casts=cs}).catch(()=>{});
  rec.start(Object.assign({src:S.src,install:installLoad()},S.conn.trip)).catch(storeFail);
  staleT=setInterval(()=>{if(S.status==='on'&&S.last&&Date.now()-S.lastAt>10000){S.status='lost';paint()}},3000);
  paint()}
function disconnect(msg){if(S.conn){try{S.conn.close()}catch(e){}S.conn=null}clearInterval(staleT);S.status='off';S.msg=msg||'';
  rec.stop().catch(storeFail).then(()=>{statsSoon();sync.run().then(statsSoon)});paint()}
function storeFail(e){S.storeErr='الحفظ على الموبايل فشل: '+((e&&e.message)||e);paint()}
function statsSoon(){clearTimeout(statsT);statsT=setTimeout(()=>{store.stats().then(s=>{S.stats=s;storeCard()}).catch(storeFail)},150)}

const DIRS=['شمال','شمال شرق','شرق','جنوب شرق','جنوب','جنوب غرب','غرب','شمال غرب'];
const dirWord=d=>DIRS[Math.round(d/45)%8];
const clock=t=>{const d=new Date(t),z=n=>String(n).padStart(2,'0');return z(d.getHours())+':'+z(d.getMinutes())+':'+z(d.getSeconds())};
const ST={off:['مش متصل','#8a97a3'],connecting:['بيتصل…','#d99a1c'],on:['متصل','#1f9d55'],lost:['الاتصال اتقطع','#c0392b']};
function tilesHtml(){const p=S.last,t=(k,v,u)=>`<div class="bd-t"><span>${k}</span><b>${v}</b><i>${u}</i></div>`;
  if(!p)return '<p class="muted">مفيش قرايات لسه. اضغط «اتصل» عشان القرايات التجريبية تبدأ.</p>';
  return `<div class="bd-grid">${t('العمق',p.depth==null?'—':p.depth.toFixed(1),p.depth==null?'مفيش قراية':'متر')}${t('حرارة المية',p.temp.toFixed(1),'درجة')}${t('السرعة',p.sog.toFixed(1),'عقدة')}${t('الاتجاه',p.cog+'°',dirWord(p.cog))}</div>
  <p class="muted bd-pos" dir="ltr">${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}</p><p class="muted">آخر قراية ${clock(p.t)} · عدد القرايات ${S.n}</p>`}
function tiles(){const el=$('#bdTiles');if(el)el.innerHTML=tilesHtml()}
function live(){tiles();const ol=$('#bdOwnLoc');if(ol)ol.innerHTML=ownLocHtml();const el=$('#bdCap');if(el)el.innerHTML=capLiveHtml()}

/* شاشة الريس (باقة أصحاب المراكب): أرقام كبيرة تتقري في الشمس، وزرار واحد يسجل الطرحة بعمقها */
function capLiveHtml(){const p=S.last,on=S.status==='on';
  const big=(k,v,u)=>`<div class="bd-big"><span>${k}</span><b>${v}</b><i>${u}</i></div>`;
  return `<div class="bd-bigs">${big('العمق',p&&p.depth!=null?p.depth.toFixed(1):'—',p&&p.depth==null?'مفيش قراية دلوقتي':'متر')}${big('حرارة المية',p?p.temp.toFixed(1):'—','درجة')}</div>
  <button class="btn bd-cast" data-bd="cast"${on&&p?'':' disabled'}>سجّل طرحة هنا</button>
  ${on?'':'<p class="muted">الزرار بيشتغل لما الجهاز يكون متصل.</p>'}`}
function capHtml(){const st=ST[S.status],n=S.casts.length,last=S.casts[n-1];
  return `<div class="card"><h2>شاشة الريس <span class="chip">باقة أصحاب المراكب</span></h2>
    <div class="bd-st"><u style="background:${st[1]}"></u><span>${st[0]}</span>${S.conn?'':' <button class="btn bd-mini" data-bd="on">اتصل</button>'}</div>
    <div id="bdCap">${capLiveHtml()}</div>
    ${S.castMsg?`<p class="bd-ok" role="status">${esc(S.castMsg)}</p>`:''}</div>
  <div class="card"><h2>طرحات الرحلة دي (${n})</h2>
    ${n?`<ol class="bd-casts">${S.casts.map((c,i)=>`<li><b>طرحة ${i+1}</b> · ${clock(c.t)} · ${c.depth==null?'من غير عمق':c.depth.toFixed(1)+' متر'}</li>`).join('')}</ol>
      <div class="rowbtns"><button class="btn bd-2" data-bd="uncast">امسح آخر طرحة</button></div>`:'<p class="muted">لسه مفيش طرحات. لما ترمي، اضغط «سجّل طرحة هنا».</p>'}
    <p class="muted">الطرحات بتتحفظ على الموبايل ده بس، ومحدش بيشوفها غيرك وغير صاحب المركب.</p></div>`}
function addCast(){const c=castFrom(S.ring);if(!c||!S.trip||S.status!=='on')return;
  const cast=Object.assign({id:S.trip.id+':c'+c.t,trip:S.trip.id,demo:S.trip.demo?1:0},c);
  if(S.casts.some(x=>x.id===cast.id))return;S.casts.push(cast);
  S.castMsg='طرحة '+S.casts.length+' اتسجلت'+(cast.depth==null?' من غير عمق (الجهاز مابعتش عمق).':' على عمق '+cast.depth.toFixed(1)+' متر.');
  if(navigator.vibrate)try{navigator.vibrate(60)}catch(e){}
  store.putCast(cast).catch(storeFail);paint()}
function undoCast(){const c=S.casts.pop();if(!c)return;S.castMsg='طرحة '+(S.casts.length+1)+' اتمسحت.';store.delCast(c.id).catch(storeFail);paint()}
function storeHtml(){const s=S.stats;
  return `<h2>التخزين والرفع</h2>
  ${S.storeErr?`<p class="bd-err">${esc(S.storeErr)}</p>`:''}
  <p>${s?`محفوظ على الموبايل: <b>${s.points}</b> قراية في <b>${s.trips}</b> رحلة.<br>مستني الرفع: <b>${s.pending}</b> حزمة من ${s.chunks}.`:'بيحسب…'}</p>
  <p class="muted">النت دلوقتي: ${online()?'شغال':'مقطوع، والقرايات بتتحفظ على الموبايل لحد ما يرجع'}.</p>
  <p class="muted">الرفع للسيرفر لسه مش متوصل. الزرار اللي تحت بيجرب الطابور بس ومش بيبعت حاجة لأي مكان.</p>
  ${S.syncMsg?`<p><b>${esc(S.syncMsg)}</b></p>`:''}
  <div class="rowbtns"><button class="btn" data-bd="trysync">جرّب الرفع (وهمي)</button><button class="btn bd-2" data-bd="clear">امسح البيانات التجريبية</button></div>`}
function storeCard(){const el=$('#bdStore');if(el)el.innerHTML=storeHtml()}
/* الرحلات القديمة: مسار كل رحلة، ووقف يصطاد فين وعلى عمق قد إيه، وطرحاتها. من الموبايل ده بس، ومن غير خريطة تحت المسار لسه. */
const fmtDate=t=>{const d=new Date(t);return d.getDate()+'/'+(d.getMonth()+1)+' '+clock(t).slice(0,5)};
const cnt=(n,one,two,few,many)=>n===1?one:n===2?two:n<=10?n+' '+few:n+' '+many;
const fmtDur=ms=>{const m=Math.round(ms/60000),h=Math.floor(m/60),r=m%60,mm=x=>cnt(x,'دقيقة','دقيقتين','دقايق','دقيقة');
  return m<1?'أقل من دقيقة':m<60?mm(m):cnt(h,'ساعة','ساعتين','ساعات','ساعة')+(r?' و'+mm(r):'')};
const fmtM=d=>d==null?'—':d.toFixed(d<10?1:0);
function trackSvg(sm,casts){const P=sm.track.concat(sm.stops.map(x=>[x.lat,x.lon]),casts.map(c=>[c.lat,c.lon]));
  const la=P.map(p=>p[0]),lo=P.map(p=>p[1]),c0=Math.cos((Math.min(...la)+Math.max(...la))/2*Math.PI/180);
  const x0=Math.min(...lo)*c0,x1=Math.max(...lo)*c0,y0=Math.min(...la),y1=Math.max(...la),W=340,H=230,pad=18;
  const sc=Math.min((W-2*pad)/Math.max(x1-x0,1e-6),(H-2*pad)/Math.max(y1-y0,1e-6)),ox=(W-(x1-x0)*sc)/2,oy=(H-(y1-y0)*sc)/2;
  const xy=p=>[+(ox+(p[1]*c0-x0)*sc).toFixed(1),+(H-oy-(p[0]-y0)*sc).toFixed(1)];
  const line=sm.track.map(p=>xy(p).join(',')).join(' '),st=xy(sm.track[0]);
  return `<svg class="bd-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="مسار الرحلة"><polyline points="${line}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="${st[0]}" cy="${st[1]}" r="6" fill="#1f9d55" stroke="#fff" stroke-width="2"/>
  ${casts.map(c=>{const q=xy([c.lat,c.lon]);return `<rect x="${q[0]-4.5}" y="${q[1]-4.5}" width="9" height="9" transform="rotate(45 ${q[0]} ${q[1]})" fill="#e67e22" stroke="#fff" stroke-width="1.5"/>`}).join('')}
  ${sm.stops.map((x,i)=>{const q=xy([x.lat,x.lon]);return `<g><circle cx="${q[0]}" cy="${q[1]}" r="11" fill="#0b4f6c" stroke="#fff" stroke-width="2"/><text x="${q[0]}" y="${q[1]+4.5}" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">${i+1}</text></g>`}).join('')}</svg>
  <p class="muted bd-key"><span style="color:#1f9d55">●</span> البداية · <span style="color:#0b4f6c">●</span> وقفة صيد · <span style="color:#e67e22">◆</span> طرحة</p>`}
function tripsHtml(){const T=S.trips;
  if(S.open){const o=S.open,sm=o.sum;
    return `<div class="card"><button class="btn bd-2 bd-mini" data-bd="tripback">رجوع للرحلات</button>
      <h2 style="margin-top:10px">رحلة ${fmtDate(o.trip.t0)}${o.trip.demo?' <span class="chip">تجريبية</span>':''}</h2>
      ${sm?`<p>المدة <b>${fmtDur(sm.dur)}</b> · المسافة <b>${sm.km.toFixed(1)} كم</b> · أعمق نقطة تقريبًا <b>${fmtM(sm.maxDepth)} متر</b></p>${trackSvg(sm,o.casts)}`:'<p class="muted">الرحلة دي مفيهاش قرايات محفوظة.</p>'}</div>
    ${sm?`<div class="card"><h2>كان صايد فين (${sm.stops.length})</h2>
      ${sm.stops.length?`<ol class="bd-casts">${sm.stops.map(x=>`<li>من ${clock(x.t0).slice(0,5)} لـ${clock(x.t1).slice(0,5)} (${fmtDur(x.t1-x.t0)}) · عمق ${x.dLo==null?'مش معروف':fmtM(x.dLo)+' لـ'+fmtM(x.dHi)+' متر'}</li>`).join('')}</ol>`:'<p class="muted">المركب ماوقفش 5 دقايق في أي حتة.</p>'}
      <p class="muted">الوقفة هي أي مكان المركب مشي فيه أبطأ من عقدة وشوية لمدة 5 دقايق أو أكتر.</p></div>
    ${qualityHtml(o)}<div class="card"><h2>الطرحات (${o.casts.length})</h2>${o.casts.length?`<ol class="bd-casts">${o.casts.map(c=>`<li>${clock(c.t).slice(0,5)} · ${c.depth==null?'من غير عمق':fmtM(c.depth)+' متر'}</li>`).join('')}</ol>`:'<p class="muted">مفيش طرحات متسجلة في الرحلة دي.</p>'}</div>`:''}`}
  return `<div class="card"><h2>رحلاتي القديمة</h2>
    ${T==null?'<p class="muted">بيحمّل…</p>':T.length?`<div class="bd-list">${T.map(t=>`<button data-bd="trip" data-v="${esc(t.id)}"><b>${fmtDate(t.t0)}</b><span>${fmtDur((t.t1||t.t0)-t.t0)} · ${t.n||0} قراية${t.demo?' · تجريبية':''}</span></button>`).join('')}</div>`:'<p class="muted">لسه مفيش رحلات محفوظة على الموبايل ده.</p>'}
    <p class="muted">الرحلات محفوظة على الموبايل ده بس. لو عايز تشوف شكلها من غير ما تستنى رحلة كاملة، ضيف رحلة تجريبية.</p>
    <div class="rowbtns"><button class="btn bd-2" data-bd="demofull"${S.conn||S.busy?' disabled':''}>${S.busy===1?'بيضيف…':'ضيف رحلة تجريبية كاملة'}</button></div></div>
  ${mergeHtml()}`}
function mergeHtml(){const m=S.merge,c=k=>m.cells.filter(x=>x.conf===k).length;
  return `<div class="card"><h2>خريطة الأعماق المشتركة <span class="chip">تحضير</span></h2>
    <p class="muted">الأعماق من كل الرحلات بتتنضف وتتصحح وتتجمع في مربعات ${DEPTH_DEFAULTS.cellM} متر، ولكل مربع عمق واحد وثقة بالكلام، وبتترسم على الخريطة بنفس ألوان العمق.</p>
    ${m?m.err?`<p class="bd-err">${esc(m.err)}</p>`:`<p>${m.cells.length.toLocaleString('en-US')} مربع من ${m.used} رحلة${m.skip?` (${m.skip} رحلة اتسابت لأن عمق العدسة ماكانش متسجل)`:''}.</p>
      <ul class="bd-why"><li>ثقة عالية: ${c('high')}</li><li>ثقة متوسطة: ${c('mid')}</li><li>ثقة ضعيفة: ${c('low')}</li></ul>
      <p class="muted">الرحلات اللي على الموبايل ده كلها من مركب واحد، فالثقة هنا مابتوصلش «عالية». العالية محتاجة 3 مراكب أو أكتر متفقين، والدمج بين المراكب هيبقى على السيرفر لما الرفع يتوصل.</p>`:''}
    <div class="rowbtns"><button class="btn bd-2" data-bd="merge"${S.busy?' disabled':''}>ادمج رحلات الموبايل ده</button>${m&&!m.err&&m.cells.length&&typeof root.bmShowBoat==='function'?'<button class="btn" data-bd="mapshow">اعرضها على الخريطة</button>':''}</div>
    <p class="bd-fix">${FIXED}</p></div>`}
async function runMerge(){if(S.busy)return;S.busy=2;paint();
  try{const T=await store.trips(),tr=[];let skip=0;
    for(const t of T){const i=installCfg(t.install);if(!i.ok){skip++;continue}
      const ch=await store.chunks(t.id),objs=[].concat(...ch.map(c=>c.pts)).map(p=>({t:p[0],lat:p[1],lon:p[2],depth:p[3]}));
      tr.push({boat:'this-phone',pts:cleanTrip(objs,{install:t.install,tide:tideFor(objs).fn}).pts})}
    S.merge={cells:mergeDepths(tr),used:tr.length,skip,demo:T.length>0&&T.every(t=>t.demo)}}
  catch(e){S.merge={err:'الدمج فشل: '+((e&&e.message)||e)}}S.busy=0;paint()}
api.runMerge=runMerge;api.tideFor=tideFor;
function qualityHtml(o){const q=o.q,i=o.qInst;if(!q)return '';const n=x=>x.toLocaleString('en-US');
  return `<div class="card"><h2>جودة العمق</h2><ul class="bd-why">
    <li>اترمى <b>${n(q.depth)}</b> قراية عمق بتقفز و<b>${n(q.pos)}</b> نقطة موقع بتقفز، من <b>${n(q.n)}</b> قراية.</li>
    ${q.noDepth?`<li>${n(q.noDepth)} قراية جت من غير عمق.</li>`:''}
    <li>${i.ok?`عمق العدسة <b>${fmtM(i.tdM)} متر</b> والـoffset بتاع الجهاز <b>${fmtM(i.offM)} متر</b>، متسجلين وقت الرحلة${o.trip.demo?' (الجهاز التجريبي بيقيس من السطح)':''}.`:'عمق العدسة والـoffset ماكانوش متسجلين وقت الرحلة دي، فأعماقها مابتدخلش خريطة الأعماق المشتركة.'}</li>
    ${i.ok?`<li>${q.tide?`اتصحح بالمد <b>${n(q.tide)}</b> من <b>${n(q.kept)}</b> قراية.`:'المد متصححش: '+esc(o.qTide||'مفيش بيانات مد للوقت ده')+'.'}</li>`:''}</ul>
    <p class="muted">القراية اللي بتقفز هي اللي بعيدة عن اللي قبلها واللي بعدها أكتر من 3 متر وتلت العمق. الحافة الحقيقية مابتترميش لأن القرايات اللي بعدها بتأكدها.</p></div>`}
function loadTrips(){return store.trips().then(t=>{S.trips=t;if(S.tab==='trips')paint()}).catch(storeFail)}
function openTrip(id){const trip=(S.trips||[]).find(t=>t.id===id);if(!trip)return Promise.resolve();
  return Promise.all([store.chunks(id),store.casts(id)]).then(([ch,casts])=>{const pts=[].concat(...ch.map(c=>c.pts));
    const objs=pts.map(p=>({t:p[0],lat:p[1],lon:p[2],depth:p[3],temp:p[4],sog:p[5],cog:p[6]})),tide=tideFor(objs),
      cl=cleanTrip(objs,{install:trip.install,tide:tide.fn}),dz=despike(objs).pts.map(p=>[p.t,p.lat,p.lon,p.depth,p.temp,p.sog,p.cog]);
    S.open={trip,casts,sum:tripSummary(dz),q:cl.stats,qInst:cl.install,qTide:tide.why};paint()}).catch(storeFail)}
/* المد للرحلة: من كارت المد بتاع التطبيق، بس لو المنطقة المختارة فيه هي أقرب منطقة لمكان الرحلة (في حدود 40 كم).
   الأيام اللي فيها مستوى بحر حقيقي بتاخد منه، وغير كده من نمط المد المحسوب. لو مفيش، مفيش تصحيح ومكتوب السبب. */
function tideFor(pts){try{
  if(typeof AREAS==='undefined'||typeof area==='undefined')return{fn:null,why:'كارت المد بتاع التطبيق مش متحمّل في الشاشة دي'};
  const ps=pts.filter(p=>p.lat!=null);if(!ps.length)return{fn:null,why:'مفيش مكان للرحلة'};
  const c={lat:ps.reduce((s,p)=>s+p.lat,0)/ps.length,lon:ps.reduce((s,p)=>s+p.lon,0)/ps.length};let best=null,bd=1e12;
  for(const a of AREAS){const d=dist(c,{lat:a.lat,lon:a.slon||a.lon});if(d<bd){bd=d;best=a}}
  if(bd>40000)return{fn:null,why:'الرحلة بعيدة عن كل مناطق المد اللي في التطبيق'};
  if(best!==area)return{fn:null,why:'المد المتحمّل في التطبيق لـ'+area.name+'، والرحلة قريبة من '+best.name+'. اختار '+best.name+' في الصفحة الرئيسية وافتح الرحلة تاني'};
  const fn=t=>{if(sea.length&&t>=seaFrom&&t<=seaTo)return seaAt(t);if(tideFit)return tideAt(tideFit,t/3600e3);return null};
  return{fn,why:''}}catch(e){return{fn:null,why:'المد مش متاح'}}}
/* رحلة تجريبية كاملة بتتكتب مرة واحدة، ومعاها طرحتين تجريبيتين في نص كل وقفة */
async function addDemoFull(){if(S.conn||S.busy)return;S.busy=1;paint();
  try{const n=((S.trips||[]).filter(t=>t.demo).length%3)+1,tr=demoTrip(n,{t0:Date.now()-6*3600000-n*86400000}),r=makeRecorder(store,{chunk:30});
    await r.start({id:tr.id,t0:tr.t0,src:'demo',demo:true,install:DEMO_INSTALL});for(const p of tr.points)await r.add(p);await r.stop();
    const sm=tripSummary(tr.points.map(p=>[p.t,p.lat,p.lon,p.depth,p.temp,p.sog,p.cog]));
    for(const x of (sm?sm.stops:[]))for(const f of [.3,.7]){const at=x.t0+(x.t1-x.t0)*f,i=tr.points.findIndex(p=>p.t>=at);
      const c=castFrom(tr.points.slice(Math.max(0,i-5),i+1));if(c)await store.putCast(Object.assign({id:tr.id+':c'+c.t,trip:tr.id,demo:1},c))}}
  catch(e){storeFail(e)}S.busy=0;statsSoon();await loadTrips();paint()}
api.addDemoFull=addDemoFull;api.openTrip=openTrip;

/* قسم صاحب المركب (باقة أصحاب المراكب). مشاركة المكان اللايف مقفولة من الأول، ومابتتفتحش غير بموافقته.
   الموافقة محفوظة على الموبايل ده بس لحد ما السيرفر يتوصل. */
const lsG=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:v}catch(e){return d}};
const lsS=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
const sumCache=new Map();

/* التنبيهات على الشاشة: شريط فوق بآخر تنبيه، واهتزاز، وقايمة في قسم «التنبيهات». الإعدادات على الموبايل ده. */
/* أوقات التوقيفة من كارت المد والجزر بتاع التطبيق (للمنطقة المختارة فيه). لو الشاشة مفتوحة لوحدها مفيش توقيفة. */
const appSlacks=t=>{try{if(typeof tideEvents!=='function'||typeof SLACK_LAG==='undefined')return [];
  return tideEvents(t-2*3600000,t+3*3600000).ev.map(e=>e.t+SLACK_LAG)}catch(e){return []}};
/* مدى العمق لكل سمكة من ملف القواعد (boat-rules.js). لو فاضي بيرجع null ومفيش تنبيه. */
function rulesRange(name){const R=root.BoatRules;if(!R||checkRules({species:{[name]:R.species&&R.species[name]}}).length)return null;
  const f=rulesOf(R,name);return f&&f.depth?[f.depth[0],f.depth[1]]:null}
/* ملف القواعد بيتحمل مع الشاشة من نفس مكان boat-data.js */
if(!root.BoatRules&&typeof document.createElement==='function'&&document.head){const sc=document.createElement('script');sc.src=new URL('boat-rules.js?v=1',SELF||location.href).href;sc.onload=()=>{if(S.tab==='alerts'||S.tab==='help')paint()};document.head.appendChild(sc)}
const speciesNames=()=>{try{if(typeof SPECIES!=='undefined'&&SPECIES.length)return SPECIES.map(f=>f.name)}catch(e){}
  return root.BoatRules&&root.BoatRules.species?Object.keys(root.BoatRules.species):[]};
const alertCtx={trip:null,casts:[],slacks:appSlacks,range:rulesRange};
function alertCfgLoad(){try{return alertCfg(JSON.parse(lsG('fishbook-boat-alerts','{}')))}catch(e){return alertCfg({})}}
function alertCfgSave(c){lsS('fishbook-boat-alerts',JSON.stringify(c));if(S.eng)S.eng.cfg=Object.assign(S.eng.cfg,alertCfg(c))}
function onAlerts(list){for(const a of list){S.alerts.unshift(a)}S.alerts.length=Math.min(S.alerts.length,40);
  S.alertTop=list.find(a=>a.level==='high')||list[list.length-1];
  if(navigator.vibrate)try{navigator.vibrate(S.alertTop.level==='high'?[200,100,200]:120)}catch(e){}
  yasserSay((S.alertTop.level==='high'?'خلي بالك يا ريس. ':'يا ريس، ')+S.alertTop.text);
  alertBar();if(S.tab==='alerts')paint()}
function alertBarHtml(){const a=S.alertTop;if(!a)return '';
  return `<div class="bd-al${a.level==='high'?' bd-al-hi':''}" role="alert"><div><b>${esc(ALERT_TYPES[a.type].label)}</b> · ${hhmm(a.t)}<br>${esc(a.text)}${a.note?'<br><span class="bd-fix">'+FIXED+'</span>':''}</div><button class="bd-x" data-bd="alx" aria-label="اقفل التنبيه">×</button></div>`}
function alertBar(){const el=$('#bdAlert');if(el)el.innerHTML=alertBarHtml()}
/* كارت المساعد (ماكس الصياد): الفرصة بالكلام، وأسبابها، وقواعد أحمد للسمكة لو مكتوبة، وصوت ياسر. */
function seasonOf(name,d){try{if(typeof SPECIES==='undefined')return{in:null,peak:false};const f=SPECIES.find(x=>x.name===name);if(!f)return{in:null,peak:false};
  const inn=typeof inSeasonOn==='function'?inSeasonOn(d).some(x=>x.name===name):f.m.includes(d.getMonth()+1);return{in:inn,peak:inn&&f.pk.includes(d.getMonth()+1)}}catch(e){return{in:null,peak:false}}}
const helpG=()=>{try{return Object.assign({species:'',voice:true},JSON.parse(lsG('fishbook-boat-helper','{}')))}catch(e){return{species:'',voice:true}}};
const helpS=o=>lsS('fishbook-boat-helper',JSON.stringify(o));
function nowDepth(){const d=S.ring.map(p=>p.depth).filter(x=>x!=null&&x>0);return d.length?median(d):null}
function helpChance(){const h=helpG();if(!h.species)return null;const t=S.last?S.last.t:Date.now(),se=seasonOf(h.species,new Date(t)),sl=appSlacks(t);
  const near=sl.length?Math.min(...sl.map(x=>Math.abs(x-t)))/60000:null;
  return chanceOf({name:h.species,inSeason:se.in,peak:se.peak,slackMin:near,depth:S.conn?nowDepth():null,range:rulesRange(h.species),trips:0})}
function yasserSay(text){if(!helpG().voice||!text)return;try{if(typeof say==='function'){say(text);return}
  if(root.speechSynthesis&&typeof SpeechSynthesisUtterance==='function'){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='ar-EG';u.rate=.9;speechSynthesis.speak(u)}}catch(e){}}
let lastWord=null,lastCh=0;
function helpTick(force){const now=Date.now();if(!force&&now-lastCh<60000)return;lastCh=now;const c=helpChance(),h=helpG();
  if(c&&lastWord&&c.word!==lastWord&&S.conn)yasserSay(chanceSay(h.species,c));lastWord=c?c.word:null;if(S.tab==='help')paint()}
const CHC={high:'#1f9d55',mid:'#d99a1c',low:'#8a97a3'};
function helpHtml(){const h=helpG(),c=helpChance(),R=h.species?rulesOf(root.BoatRules,h.species):null,intro=lsG('fishbook-boat-helper-intro','0')!=='1';
  return `${intro?`<div class="card bd-intro"><h2>أنا ياسر، مساعدك في البحر <span class="chip">ماكس الصياد</span></h2>
    <p>هقولك الفرصة للسمكة اللي بتدور عليها بالكلام: عالية، متوسطة، أو ضعيفة، وليه. ولما حاجة مهمة تتغير هقولهالك بصوتي.</p>
    <p>أنا مابشوفش سمك ولا صورة السونار. أنا بقرا العمق والحرارة من جهاز المركب، والموسم والتوقيفة من التطبيق.</p>
    <p><b>${FIXED}</b></p><div class="rowbtns"><button class="btn" data-bd="introok">فهمت</button></div></div>`:''}
  <div class="card"><h2>المساعد <span class="chip">ماكس الصياد</span></h2>
    <label class="bd-num"><span>بتدور على</span><select id="bdHelpSp"><option value="">اختار سمكة</option>${speciesNames().map(n=>`<option${n===h.species?' selected':''}>${esc(n)}</option>`).join('')}</select></label>
    ${c?`<div class="bd-chance" style="border-color:${CHC[c.level]}"><span>الفرصة</span><b style="color:${CHC[c.level]}">${c.word}</b></div>
      <ul class="bd-why">${c.why.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>
      <p class="muted">${c.trips?'مبنية على '+c.trips+' رحلة متسجلة.':'لسه مفيش رحلات متسجلة تثبتها، فدي من الموسم والتوقيفة والقواعد بس'+(c.capped?'، وعشان كده مش هتوصل «عالية» دلوقتي':'')+'.'}</p>
      <p class="bd-fix">${FIXED}</p>`:'<p class="muted">اختار السمكة اللي بتدور عليها، وأنا أقولك الفرصة.</p>'}</div>
  ${h.species?`<div class="card"><h2>قواعد ${esc(h.species)}</h2>${R?`<ul class="bd-why">${R.depth?`<li>العمق: من ${R.depth[0]} لـ${R.depth[1]} متر</li>`:''}${R.methods.length?`<li>طرق الصيد: ${esc(R.methods.join('، '))}</li>`:''}${R.baits.length?`<li>الطُعم: ${esc(R.baits.join('، '))}</li>`:''}${R.note?`<li>${esc(R.note)}</li>`:''}</ul><p class="bd-fix">${FIXED}</p>`
    :'<p class="muted">طرق الصيد والطُعم والعمق للسمكة دي لسه مش مكتوبين. أحمد هو اللي بيكتبهم في ملف القواعد، ومش هنخمنهم.</p>'}</div>`:''}
  <div class="card"><h2>صوت ياسر</h2><label class="bd-sw"><input type="checkbox" id="bdVoice"${h.voice?' checked':''}> <span>ياسر يقول التنبيهات وتغيير الفرصة بصوته</span></label>
    <p class="muted">بيتكلم لما حاجة مهمة تتغير بس، مش كل شوية.</p><div class="rowbtns"><button class="btn bd-2" data-bd="voicetry">جرّب الصوت</button></div></div>`}
const PKG={boat:'باقة أصحاب المراكب',angler:'ماكس الصياد'};
function alertSetHtml(){const c=alertCfgLoad(),num=(k,lab,u,step)=>`<label class="bd-num"><span>${lab}</span><input type="number" inputmode="decimal" step="${step}" data-al="${k}" value="${c[k]}"><i>${u}</i></label>`;
  const extra={shallow:num('shallowM','نبهني لو العمق أقل من','متر',.5),near_cast:num('nearM','لو قربت من طرحة قديمة أقل من','متر',10),
    depth_change:num('depthDelta','لو العمق اتغير','متر أو أكتر',1),temp_change:num('tempDelta','لو الحرارة اتغيرت','درجة أو أكتر',.1),
    slack_soon:num('slackMin','قبل التوقيفة بـ','دقيقة',5),
    fish_depth:`<label class="bd-num"><span>السمكة</span><select data-al="species"><option value="">اختار سمكة</option>${speciesNames().map(n=>`<option${n===c.species?' selected':''}>${esc(n)}</option>`).join('')}</select></label>
      ${c.species&&!rulesRange(c.species)?'<p class="muted">مفيش عمق مكتوب للسمكة دي في ملف القواعد لسه، فالتنبيه ده مش هيشتغل لحد ما أحمد يكتبه.</p>':''}`};
  return `<div class="card"><h2>إعدادات التنبيهات</h2><p class="muted">كل نوع بيتقفل لوحده. الأرقام دي إعداداتك انت، تغيرها زي ما تحب.</p>
    ${Object.keys(ALERT_TYPES).map(k=>`<div class="bd-alset"><label class="bd-sw"><input type="checkbox" data-al="on" data-v="${k}"${c.on[k]?' checked':''}> <span>${esc(ALERT_TYPES[k].label)} <span class="chip">${PKG[ALERT_TYPES[k].pkg]}</span></span></label>${c.on[k]?extra[k]:''}</div>`).join('')}
    <p class="muted">التوقيفة بتتحسب من كارت المد والجزر للمنطقة المختارة في التطبيق، وهي تقريبية.</p></div>`}
function alertsHtml(){const L=S.alerts;
  return alertSetHtml()+`<div class="card"><h2>آخر التنبيهات</h2>
    <p class="muted">التنبيهات بتشتغل على الموبايل من غير نت. بتبدأ لما الجهاز يتصل، وبتسكت وقت ما المركب رايح أو جاي بسرعة.</p>
    ${L.length?`<ol class="bd-casts">${L.map(a=>`<li><b>${esc(ALERT_TYPES[a.type].label)}</b> · ${hhmm(a.t)}<br>${esc(a.text)}</li>`).join('')}</ol>`:'<p class="muted">لسه مفيش تنبيهات في الرحلة دي.</p>'}</div>`}
function tripSum(t){const key=t.id+':'+t.n;if(sumCache.has(key))return Promise.resolve(sumCache.get(key));
  return store.chunks(t.id).then(ch=>{const sm=tripSummary([].concat(...ch.map(c=>c.pts)));sumCache.set(key,sm);return sm})}
function loadOwner(){S.own=null;return store.trips().then(T=>{S.trips=T;return Promise.all(T.map(tripSum))}).then(sums=>{S.own=ownerStats(sums);if(S.tab==='owner')paint()}).catch(storeFail)}
const hrs=ms=>{const h=ms/3600000;return h<1?fmtDur(ms):(Math.round(h*10)/10)+' ساعة'};
const shareOn=()=>lsG('fishbook-boat-share','0')==='1';
function ownLocHtml(){const p=S.last;
  return shareOn()?(p&&S.conn?`<p>آخر مكان: <b dir="ltr">${p.lat.toFixed(5)}, ${p.lon.toFixed(5)}</b><br><span class="muted">${clock(p.t)} · ${p.sog<1.2?'واقف أو بينجرف':'ماشي '+p.sog.toFixed(1)+' عقدة'}</span></p>`:'<p class="muted">المركب مش متصل دلوقتي، فمفيش مكان لايف.</p>')
      :'<p class="muted">المكان مقفول. محدش بيشوف مكان المركب وهو في البحر لحد ما توافق.</p>'}
function ownerHtml(){const o=S.own;
  return `<div class="card"><h2>مكان المركب دلوقتي <span class="chip">باقة أصحاب المراكب</span></h2>
    <label class="bd-sw"><input type="checkbox" id="bdShare"${shareOn()?' checked':''}> <span>أوافق إن مكان المركب اللايف يظهر لي في التطبيق</span></label>
    <div id="bdOwnLoc">${ownLocHtml()}</div>
    <p class="muted">وقت الاستغاثة بس المكان بيتبعت للإنقاذ حتى لو مقفول. الموافقة دي محفوظة على الموبايل ده بس لحد دلوقتي.</p></div>
  <div class="card"><h2>شغل المركب</h2>
    ${o==null?'<p class="muted">بيحسب…</p>':o.trips?`<div class="bd-grid">
      <div class="bd-t"><span>الرحلات</span><b>${o.trips}</b><i>رحلة</i></div><div class="bd-t"><span>المسافة</span><b>${o.km.toFixed(1)}</b><i>كيلو</i></div>
      <div class="bd-t"><span>في البحر</span><b>${(o.sea/3600000).toFixed(1)}</b><i>ساعة</i></div><div class="bd-t"><span>وهو ماشي</span><b>${(o.moving/3600000).toFixed(1)}</b><i>ساعة</i></div></div>
      <p class="muted">«وهو ماشي» يعني أسرع من عقدة وشوية. ده تقريب لساعات تشغيل الموتور، مش عداد الموتور نفسه.</p>`:'<p class="muted">لسه مفيش رحلات محفوظة على الموبايل ده.</p>'}</div>
  ${o&&o.trips?`<div class="card"><h2>الأماكن اللي المركب بيقف فيها</h2>
    ${o.zones.length?`<ol class="bd-casts">${o.zones.slice(0,8).map(z=>`<li><b>${z.visits===1?'مرة واحدة':cnt(z.visits,'مرة','مرتين','مرات','مرة')}</b> · ${hrs(z.mins*60000)} · عمق ${z.dLo==null?'مش معروف':fmtM(z.dLo)+' لـ'+fmtM(z.dHi)+' متر'}<br><span class="muted" dir="ltr">${z.lat.toFixed(4)}, ${z.lon.toFixed(4)}</span></li>`).join('')}</ol>`:'<p class="muted">مفيش وقفات لسه.</p>'}
    <p class="muted">دي وقفات قريبة من بعض متجمعة مع بعض، مش حدود مناطق رسمية. الأماكن دي لصاحب المركب والريس بس.</p></div>`:''}`}

/* قسم المنظم (باقة أصحاب المراكب): ملخص لأي رحلة يتبعت للصيادين، ولينك للأهل. */
fmtDurPlain=fmtDur;
function loadOrg(){return store.trips().then(T=>{S.trips=T;const t=T.find(x=>x.id===S.orgTrip)||T[0];S.orgTrip=t?t.id:null;
  return t?tripSum(t).then(sm=>{S.orgSum=sm}):(S.orgSum=null)}).then(()=>{if(S.tab==='org')paint()}).catch(storeFail)}
function orgHtml(){const T=S.trips,t=T&&T.find(x=>x.id===S.orgTrip),txt=t?anglerText(t,S.orgSum):'',fl=S.family;
  return `<div class="card"><h2>ملخص الرحلة للصيادين <span class="chip">باقة أصحاب المراكب</span></h2>
    ${T==null?'<p class="muted">بيحمّل…</p>':!T.length?'<p class="muted">لسه مفيش رحلات محفوظة. ضيف رحلة تجريبية من قسم «الرحلات».</p>':`
    <select class="bd-sel" id="bdOrgTrip" aria-label="الرحلة">${T.map(x=>`<option value="${esc(x.id)}"${x.id===S.orgTrip?' selected':''}>${fmtDate(x.t0)} · ${fmtDur((x.t1||x.t0)-x.t0)}${x.demo?' · تجريبية':''}</option>`).join('')}</select>
    ${txt?`<div class="bd-sum" id="bdSumTxt">${esc(txt).replace(/\n/g,'<br>')}</div>
    <div class="rowbtns"><button class="btn" data-bd="sumshare">ابعت الملخص</button><button class="btn bd-2" data-bd="sumcopy">انسخ</button></div>
    ${S.sumMsg?`<p class="bd-ok" role="status">${esc(S.sumMsg)}</p>`:''}`:'<p class="muted">الرحلة دي مفيهاش قرايات كفاية لملخص.</p>'}
    <p class="muted">الملخص مافيهوش أماكن الوقفات ولا الطرحات ولا المسار. دول لصاحب المركب والريس بس.</p>`}</div>
  <div class="card"><h2>لينك الأهل</h2>
    <p>لينك تبعته لأهل الصيادين عشان يطمنوا: بيقول المركب في البحر ولا رجع، وآخر خبر جه منه إمتى. <b>مابيبينش مكان المركب.</b></p>
    ${fl?`<div class="bd-sum" dir="ltr">${esc(fl.url)}</div><p class="muted">صالح لحد ${fl.untilTxt}.</p>
      <div class="rowbtns"><button class="btn bd-2" data-bd="famcopy">انسخ اللينك</button><button class="btn bd-2" data-bd="famoff">الغي اللينك</button></div>
      <p class="muted">اللي هيشوفه الأهل دلوقتي: «${esc(familyStatus(S.last&&S.conn?S.last.t:null,false,Date.now()).word)}».</p>`
    :`<div class="rowbtns"><button class="btn" data-bd="famnew">اعمل لينك للأهل</button></div>`}
    <p class="muted"><b>لسه مش شغال:</b> اللينك محتاج السيرفر يتوصل (مسودة SQL جاهزة وأحمد هو اللي يشغلها). دلوقتي ده شكل الشاشة بس.</p></div>`}
function copyTxt(t,ok){const done=()=>{S.sumMsg=ok;paint()};
  try{navigator.clipboard.writeText(t).then(done,()=>{S.sumMsg='النسخ ماشتغلش. علّم على الكلام وانسخه بإيدك.';paint()})}catch(e){S.sumMsg='النسخ ماشتغلش. علّم على الكلام وانسخه بإيدك.';paint()}}
function newFamily(){const tok=makeFamilyToken(a=>crypto.getRandomValues(a)),until=new Date();until.setDate(until.getDate()+1);until.setHours(23,59,0,0);
  S.family={token:tok,url:location.origin+location.pathname.replace(/[^/]*$/,'')+'?family='+tok,until:+until,untilTxt:'آخر يوم '+until.getDate()+'/'+(until.getMonth()+1)};S.sumMsg='';paint()}

const TABS=[['dev','الجهاز'],['cap','الريس'],['alerts','التنبيهات'],['help','المساعد'],['trips','الرحلات'],['owner','صاحب المركب'],['org','المنظم']];
function html(){const st=ST[S.status],on=!!S.conn;
  return `<style>.bd-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}.bd-tabs button{flex:1 0 auto;min-height:44px;padding:0 14px;border-radius:22px;border:1px solid var(--line);background:var(--card);font-weight:700}.bd-tabs button[aria-pressed=true]{border-color:var(--accent);background:var(--soft)}
  .bd-bigs{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:6px 0 12px}.bd-big{background:var(--soft);border-radius:16px;padding:12px 14px;text-align:center}.bd-big span,.bd-big i{display:block;font-size:15px;font-style:normal;color:var(--muted);font-weight:700}.bd-big b{display:block;font-size:54px;line-height:1.15;direction:ltr}
  .bd-cast{width:100%;min-height:76px;font-size:24px;border-radius:18px}.bd-cast[disabled]{opacity:.45}.bd-mini{min-height:36px;padding:0 14px;margin-inline-start:auto}.bd-ok{color:#1f9d55;font-weight:800;font-size:17px}.bd-casts{margin:6px 0 10px;padding-inline-start:22px;line-height:1.9}
  .bd-list{display:grid;gap:8px;margin:8px 0}.bd-list button{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:52px;padding:8px 14px;border-radius:14px;border:1px solid var(--line);background:var(--card);text-align:start;font:inherit}.bd-list span{color:var(--muted);font-size:14px}
  .bd-map{width:100%;height:auto;background:var(--soft);border-radius:14px;margin-top:8px}.bd-key{font-size:13px;margin-top:6px}
  .bd-sum{background:var(--soft);border-radius:14px;padding:12px 14px;line-height:1.8;margin:8px 0 10px}.bd-sum[dir=ltr]{word-break:break-all;text-align:left}
  .bd-sw{display:flex;flex-direction:row;gap:10px;align-items:flex-start;font-size:16px;font-weight:700;margin:10px 0;line-height:1.5}.bd-sw input{width:22px;height:22px;min-height:0;padding:0;flex:none;margin:3px 0 0}
`+`.bd-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}.bd-t{background:var(--soft);border-radius:14px;padding:12px 14px}.bd-t span,.bd-t i{display:block;font-size:13px;font-style:normal;color:var(--muted)}.bd-t b{display:block;font-size:28px;line-height:1.3;direction:ltr;text-align:right}
  .bd-st{display:flex;align-items:center;gap:8px;font-weight:800;margin:8px 0}.bd-st u{width:12px;height:12px;border-radius:50%;display:inline-block}.bd-src{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}.bd-src button{min-height:46px;border-radius:14px;border:1px solid var(--line);background:var(--card);font-weight:700}.bd-src button[aria-pressed=true]{border-color:var(--accent);background:var(--soft)}
  .bd-2{background:var(--soft);color:inherit}.bd-err{color:#c0392b;font-weight:700}.bd-pos{margin-top:10px}.bd-al{display:flex;gap:10px;align-items:flex-start;background:#fff4e0;border:2px solid #d99a1c;border-radius:16px;padding:12px 14px;margin:0 0 12px;line-height:1.7;font-size:17px}.bd-al-hi{background:#fdecea;border-color:#c0392b}.bd-al>div{flex:1}.bd-x{min-height:40px;min-width:40px;border-radius:20px;border:0;background:rgba(0,0,0,.07);font-size:22px;line-height:1}.bd-fix{font-size:13px;color:var(--muted)}
  .bd-alset{border-top:1px solid var(--line);padding-top:4px}.bd-num{display:flex;flex-direction:row;align-items:center;gap:8px;margin:0 0 10px;font-size:15px;font-weight:600;white-space:normal}.bd-num span{flex:1 1 auto;min-width:0}.bd-num input{flex:none;width:84px;min-height:42px;text-align:center;direction:ltr}.bd-num select{flex:1 1 140px;width:auto;min-height:42px}.bd-num i{font-style:normal;color:var(--muted);font-size:14px}
  .bd-chance{display:flex;justify-content:space-between;align-items:center;border:2px solid;border-radius:16px;padding:10px 16px;margin:10px 0}.bd-chance span{font-weight:700;color:var(--muted)}.bd-chance b{font-size:34px}.bd-why{margin:6px 0;padding-inline-start:22px;line-height:1.9}
  .bd-sel{width:100%;min-height:46px;border-radius:14px;border:1px solid var(--line);background:var(--card);padding:0 12px;margin-bottom:10px;font:inherit}</style>
  <div class="card"><h2>بيانات المركب <span class="chip">تجربة</span></h2><p class="muted">الشاشة دي لسه بتتبني. كل الأرقام هنا تجريبية ومش جاية من جهاز حقيقي.</p></div>
  <div id="bdAlert">${alertBarHtml()}</div>
  <div class="bd-tabs" role="group" aria-label="أقسام بيانات المركب">${TABS.map(x=>`<button data-bd="tab" data-v="${x[0]}" aria-pressed="${S.tab===x[0]}">${x[1]}</button>`).join('')}</div>
  ${S.tab==='cap'?capHtml():S.tab==='alerts'?alertsHtml():S.tab==='help'?helpHtml():S.tab==='trips'?tripsHtml():S.tab==='owner'?ownerHtml():S.tab==='org'?orgHtml():devHtml()}`}
function devHtml(){const st=ST[S.status],on=!!S.conn;
  return `<div class="card"><h2>ربط الجهاز</h2>
    <div class="bd-st"><u style="background:${st[1]}"></u><span>${st[0]}${on&&S.src==='demo'?' (تجريبي)':''}</span></div>
    ${S.msg?`<p class="muted">${esc(S.msg)}</p>`:''}
    <div class="bd-src" role="group" aria-label="مصدر القرايات">${Object.keys(sources).map(k=>`<button data-bd="src" data-v="${k}" aria-pressed="${S.src===k}"${on?' disabled':''}>${esc(sources[k].label)}${sources[k].ready().ok?'':' (لسه)'}</button>`).join('')}</div>
    ${S.src==='demo'?`<select class="bd-sel" id="bdSeed" aria-label="الرحلة التجريبية"${on?' disabled':''}>${[1,2,3].map(n=>`<option value="${n}"${demoSeed===n?' selected':''}>رحلة تجريبية ${n}</option>`).join('')}</select>`:''}
    <div class="rowbtns">${on?'<button class="btn bd-2" data-bd="off">افصل</button>':'<button class="btn" data-bd="on">اتصل</button>'}</div></div>
  <div class="card"><h2>القراية اللايف</h2><div id="bdTiles">${tilesHtml()}</div></div>
  ${installHtml()}
  <div class="card" id="bdStore">${storeHtml()}</div>`}
/* التركيب: رقمين بيتكتبوا مرة واحدة لما الجهاز يتركب على المركب. فاضيين لحد ما حد يكتبهم، ومفيش رقم متخمن. */
function installLoad(){try{const c=installCfg(JSON.parse(lsG('fishbook-boat-install','{}')));return c.ok?{tdM:c.tdM,offM:c.offM}:null}catch(e){return null}}
function installHtml(){let raw={};try{raw=JSON.parse(lsG('fishbook-boat-install','{}'))||{}}catch(e){}const c=installCfg(raw),v=x=>x==null?'':x;
  return `<div class="card"><h2>تركيب الجهاز (مرة واحدة)</h2>
    <p class="muted">الجهاز بيقيس العمق من العدسة اللي تحت المركب. عشان العمق يبقى من سطح المية، اكتب الرقمين دول مرة واحدة لما الجهاز يتركب.</p>
    <label class="bd-num"><span>العدسة تحت سطح المية بكام؟</span><input type="number" inputmode="decimal" step="0.1" min="0" max="5" id="bdTd" value="${v(raw.tdM)}" placeholder="—"><i>متر</i></label>
    <label class="bd-num"><span>الـoffset المكتوب في إعدادات الجهاز (صفر لو مش متظبط)</span><input type="number" inputmode="decimal" step="0.1" min="-5" max="5" id="bdOff" value="${v(raw.offM)}" placeholder="—"><i>متر</i></label>
    <p class="muted">لو الجهاز نفسه متظبط إنه يقيس من سطح المية، اكتب نفس الرقم في الخانتين. التطبيق بيشيل الـoffset بتاع الجهاز ويحط عمق العدسة مرة واحدة، فالعمق مابيتحسبش مرتين.</p>
    <p class="${c.ok?'bd-ok':'muted'}">${c.ok?'متسجل. بيتحفظ مع كل رحلة من أولها، والتغيير بيتطبق من الرحلة الجاية.':'لسه مش متسجل. الرحلات من غيره بتتحفظ عادي، بس أعماقها مابتدخلش خريطة الأعماق المشتركة.'}</p></div>`}
function paint(){const el=$('#bdRoot');if(el)el.innerHTML=html()}
api.view=()=>{if(!S.stats)statsSoon();return '<div id="bdRoot">'+html()+'</div>'};
api.connect=connect;api.disconnect=disconnect;

document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('[data-bd]');if(!a||!$('#bdRoot'))return;const act=a.dataset.bd;
  if(act==='on')connect();
  else if(act==='off')disconnect();
  else if(act==='tab'){S.tab=a.dataset.v;S.open=null;if(S.tab==='trips')loadTrips();if(S.tab==='owner')loadOwner();if(S.tab==='org'){S.sumMsg='';loadOrg()}paint()}
  else if(act==='trip')openTrip(a.dataset.v);
  else if(act==='tripback'){S.open=null;paint()}
  else if(act==='demofull')addDemoFull();
  else if(act==='merge')runMerge();
  else if(act==='mapshow'){if(S.merge&&S.merge.cells&&typeof root.bmShowBoat==='function')root.bmShowBoat(S.merge.cells,S.merge.demo?'demo':'phone')}
  else if(act==='sumcopy'){const t=$('#bdSumTxt');if(t)copyTxt(t.innerText||t.textContent,'الملخص اتنسخ. الزقه في جروب الرحلة.')}
  else if(act==='sumshare'){const t=$('#bdSumTxt'),x=t&&(t.innerText||t.textContent);if(!x)return;
    if(navigator.share)navigator.share({text:x}).catch(()=>{});else copyTxt(x,'الملخص اتنسخ. الزقه في جروب الرحلة.')}
  else if(act==='famnew')newFamily();
  else if(act==='famcopy'&&S.family)copyTxt(S.family.url,'اللينك اتنسخ.');
  else if(act==='famoff'){S.family=null;S.sumMsg='اللينك اتلغى.';paint()}
  else if(act==='introok'){lsS('fishbook-boat-helper-intro','1');paint()}
  else if(act==='voicetry'){const h=helpG();if(!h.voice){h.voice=true;helpS(h)}yasserSay('أنا ياسر. لما حاجة مهمة تتغير في البحر هقولهالك.');paint()}
  else if(act==='alx'){S.alertTop=null;alertBar()}
  else if(act==='cast')addCast();
  else if(act==='uncast')undoCast();
  else if(act==='src'){if(!S.conn){S.src=a.dataset.v;const k=sources[S.src].ready();S.msg=k.ok?'':k.why;paint()}}
  else if(act==='trysync'){const fake=c=>new Promise((res,rej)=>setTimeout(()=>online()?res():rej(new Error('offline')),30));fake.demo=true;
    sync.setSender(fake);S.syncMsg='بيجرب…';storeCard();
    sync.run().then(r=>{sync.setSender(null);S.syncMsg=r.res==='ok'?(r.n?'الطابور اشتغل: '+r.n+' حزمة اتعلّمت إنها اترفعت (وهمي).':'مفيش حاجة مستنية.'):r.res==='offline'?'مفيش نت. الحزم فضلت مستنية.':r.res==='busy'?'الطابور شغال دلوقتي.':'حصل خطأ والحزم فضلت مستنية.';statsSoon()})}
  else if(act==='clear'){if(S.conn){S.syncMsg='افصل الأول وبعدين امسح.';storeCard();return}
    if(confirm('تمسح كل القرايات التجريبية المحفوظة على الموبايل ده؟'))store.clear().then(()=>{S.syncMsg='اتمسحت.';S.last=null;S.n=0;S.casts=[];S.castMsg='';S.trips=null;S.open=null;S.own=null;sumCache.clear();statsSoon();paint()}).catch(storeFail)}
});
document.addEventListener('change',e=>{if(e.target&&e.target.id==='bdSeed'&&!S.conn)demoSeed=Number(e.target.value)||1;
  if(e.target&&e.target.id==='bdOrgTrip'){S.orgTrip=e.target.value;S.sumMsg='';S.orgSum=null;loadOrg()}
  const al=e.target&&e.target.dataset&&e.target.dataset.al;
  if(al){const c=alertCfgLoad();if(al==='on')c.on[e.target.dataset.v]=e.target.checked;else if(al==='species')c.species=e.target.value;else c[al]=e.target.value;
    const k=alertCfg(c);alertCfgSave(k);if(al==='on'||al==='species')paint();else e.target.value=k[al]}
  if(e.target&&e.target.id==='bdHelpSp'){const h=helpG();h.species=e.target.value;helpS(h);lastWord=null;helpTick(true)}
  if(e.target&&e.target.id==='bdVoice'){const h=helpG();h.voice=e.target.checked;helpS(h);if(!h.voice)try{speechSynthesis.cancel()}catch(x){}}
  if(e.target&&(e.target.id==='bdTd'||e.target.id==='bdOff')){let raw={};try{raw=JSON.parse(lsG('fishbook-boat-install','{}'))||{}}catch(x){}
    const k=e.target.id==='bdTd'?'tdM':'offM',val=String(e.target.value).trim(),c=installCfg(Object.assign({},raw,{[k]:val}));
    if(val===''||c[k]!=null){raw[k]=val===''?'':c[k];lsS('fishbook-boat-install',JSON.stringify(raw))}else e.target.value=raw[k]==null?'':raw[k];paint()}
  if(e.target&&e.target.id==='bdShare'){lsS('fishbook-boat-share',e.target.checked?'1':'0');paint()}});
window.addEventListener('online',()=>{sync.run().then(statsSoon);storeCard()});
window.addEventListener('offline',storeCard);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&rec.active())rec.flush().catch(()=>{})});
})(typeof window!=='undefined'?window:globalThis);
