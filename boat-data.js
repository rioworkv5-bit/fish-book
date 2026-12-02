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
    return{trip:{id:trip.id,t0,demo:true},close(){clearTimeout(st);if(tm)clearInterval(tm);tm=null}}}});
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
    start(t){trip={id:t.id,t0:t.t0,src:t.src||'',demo:!!t.demo};buf=[];seq=0;n=0;return store.putTrip(Object.assign({},trip,{t1:t.t0,n:0}))},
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

const api={demoTrip,demoDepth,addSource,sources,memStore,makeRecorder,makeSync,castFrom,DT,HOME,_geo:{dist,bearing,move}};
Object.defineProperty(api,'rate',{get:()=>rate,set:v=>{rate=Math.max(.1,Number(v)||1)}});
root.BoatData=api;
if(!hasDom)return;

/* ---------- 4) الشاشة ---------- */
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const online=()=>navigator.onLine!==false;
let store;try{store=root.indexedDB?idbStore():memStore()}catch(e){store=memStore()}
const S={src:'demo',status:'off',conn:null,last:null,n:0,msg:'',stats:null,syncMsg:'',storeErr:'',tab:'dev',ring:[],trip:null,casts:[],castMsg:''};
const rec=makeRecorder(store,{onChunk:()=>{statsSoon();sync.run().then(statsSoon)}});
const sync=makeSync(store,{online});      /* السيرفر الحقيقي لسه مش متوصل: مفيش sender */
let staleT=null,statsT=null;
api.store=store;api.state=S;api.sync=sync;

function connect(){if(S.conn)return;const def=sources[S.src],ok=def&&def.ready();if(!ok||!ok.ok){S.msg=(ok&&ok.why)||'المصدر مش جاهز';paint();return}
  S.msg='';S.n=0;S.last=null;S.ring=[];S.casts=[];S.castMsg='';
  S.conn=def.open({
    onStatus:s=>{S.status=s;paint()},
    onPoint:p=>{S.last=p;S.lastAt=Date.now();S.n++;S.ring.push(p);if(S.ring.length>8)S.ring.shift();
      if(S.status!=='on'){S.status='on';paint()}else live();rec.add(p).catch(storeFail)},
    onEnd:()=>{disconnect('الرحلة التجريبية خلصت.')}});
  S.trip=S.conn.trip;rec.start(Object.assign({src:S.src},S.conn.trip)).catch(storeFail);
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
function live(){tiles();const el=$('#bdCap');if(el)el.innerHTML=capLiveHtml()}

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
const TABS=[['dev','الجهاز'],['cap','الريس']];
function html(){const st=ST[S.status],on=!!S.conn;
  return `<style>.bd-tabs{display:flex;gap:6px;overflow-x:auto;margin:0 0 12px}.bd-tabs button{flex:1 0 auto;min-height:44px;padding:0 14px;border-radius:22px;border:1px solid var(--line);background:var(--card);font-weight:700}.bd-tabs button[aria-pressed=true]{border-color:var(--accent);background:var(--soft)}
  .bd-bigs{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:6px 0 12px}.bd-big{background:var(--soft);border-radius:16px;padding:12px 14px;text-align:center}.bd-big span,.bd-big i{display:block;font-size:15px;font-style:normal;color:var(--muted);font-weight:700}.bd-big b{display:block;font-size:54px;line-height:1.15;direction:ltr}
  .bd-cast{width:100%;min-height:76px;font-size:24px;border-radius:18px}.bd-cast[disabled]{opacity:.45}.bd-mini{min-height:36px;padding:0 14px;margin-inline-start:auto}.bd-ok{color:#1f9d55;font-weight:800;font-size:17px}.bd-casts{margin:6px 0 10px;padding-inline-start:22px;line-height:1.9}
`+`.bd-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}.bd-t{background:var(--soft);border-radius:14px;padding:12px 14px}.bd-t span,.bd-t i{display:block;font-size:13px;font-style:normal;color:var(--muted)}.bd-t b{display:block;font-size:28px;line-height:1.3;direction:ltr;text-align:right}
  .bd-st{display:flex;align-items:center;gap:8px;font-weight:800;margin:8px 0}.bd-st u{width:12px;height:12px;border-radius:50%;display:inline-block}.bd-src{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}.bd-src button{min-height:46px;border-radius:14px;border:1px solid var(--line);background:var(--card);font-weight:700}.bd-src button[aria-pressed=true]{border-color:var(--accent);background:var(--soft)}
  .bd-2{background:var(--soft);color:inherit}.bd-err{color:#c0392b;font-weight:700}.bd-pos{margin-top:10px}.bd-sel{width:100%;min-height:46px;border-radius:14px;border:1px solid var(--line);background:var(--card);padding:0 12px;margin-bottom:10px;font:inherit}</style>
  <div class="card"><h2>بيانات المركب <span class="chip">تجربة</span></h2><p class="muted">الشاشة دي لسه بتتبني. كل الأرقام هنا تجريبية ومش جاية من جهاز حقيقي.</p></div>
  <div class="bd-tabs" role="group" aria-label="أقسام بيانات المركب">${TABS.map(x=>`<button data-bd="tab" data-v="${x[0]}" aria-pressed="${S.tab===x[0]}">${x[1]}</button>`).join('')}</div>
  ${S.tab==='cap'?capHtml():devHtml()}`}
function devHtml(){const st=ST[S.status],on=!!S.conn;
  return `<div class="card"><h2>ربط الجهاز</h2>
    <div class="bd-st"><u style="background:${st[1]}"></u><span>${st[0]}${on&&S.src==='demo'?' (تجريبي)':''}</span></div>
    ${S.msg?`<p class="muted">${esc(S.msg)}</p>`:''}
    <div class="bd-src" role="group" aria-label="مصدر القرايات">${Object.keys(sources).map(k=>`<button data-bd="src" data-v="${k}" aria-pressed="${S.src===k}"${on?' disabled':''}>${esc(sources[k].label)}${sources[k].ready().ok?'':' (لسه)'}</button>`).join('')}</div>
    ${S.src==='demo'?`<select class="bd-sel" id="bdSeed" aria-label="الرحلة التجريبية"${on?' disabled':''}>${[1,2,3].map(n=>`<option value="${n}"${demoSeed===n?' selected':''}>رحلة تجريبية ${n}</option>`).join('')}</select>`:''}
    <div class="rowbtns">${on?'<button class="btn bd-2" data-bd="off">افصل</button>':'<button class="btn" data-bd="on">اتصل</button>'}</div></div>
  <div class="card"><h2>القراية اللايف</h2><div id="bdTiles">${tilesHtml()}</div></div>
  <div class="card" id="bdStore">${storeHtml()}</div>`}
function paint(){const el=$('#bdRoot');if(el)el.innerHTML=html()}
api.view=()=>{if(!S.stats)statsSoon();return '<div id="bdRoot">'+html()+'</div>'};
api.connect=connect;api.disconnect=disconnect;

document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('[data-bd]');if(!a||!$('#bdRoot'))return;const act=a.dataset.bd;
  if(act==='on')connect();
  else if(act==='off')disconnect();
  else if(act==='tab'){S.tab=a.dataset.v;paint()}
  else if(act==='cast')addCast();
  else if(act==='uncast')undoCast();
  else if(act==='src'){if(!S.conn){S.src=a.dataset.v;const k=sources[S.src].ready();S.msg=k.ok?'':k.why;paint()}}
  else if(act==='trysync'){const fake=c=>new Promise((res,rej)=>setTimeout(()=>online()?res():rej(new Error('offline')),30));fake.demo=true;
    sync.setSender(fake);S.syncMsg='بيجرب…';storeCard();
    sync.run().then(r=>{sync.setSender(null);S.syncMsg=r.res==='ok'?(r.n?'الطابور اشتغل: '+r.n+' حزمة اتعلّمت إنها اترفعت (وهمي).':'مفيش حاجة مستنية.'):r.res==='offline'?'مفيش نت. الحزم فضلت مستنية.':r.res==='busy'?'الطابور شغال دلوقتي.':'حصل خطأ والحزم فضلت مستنية.';statsSoon()})}
  else if(act==='clear'){if(S.conn){S.syncMsg='افصل الأول وبعدين امسح.';storeCard();return}
    if(confirm('تمسح كل القرايات التجريبية المحفوظة على الموبايل ده؟'))store.clear().then(()=>{S.syncMsg='اتمسحت.';S.last=null;S.n=0;S.casts=[];S.castMsg='';statsSoon();paint()}).catch(storeFail)}
});
document.addEventListener('change',e=>{if(e.target&&e.target.id==='bdSeed'&&!S.conn)demoSeed=Number(e.target.value)||1});
window.addEventListener('online',()=>{sync.run().then(statsSoon);storeCard()});
window.addEventListener('offline',storeCard);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&rec.active())rec.flush().catch(()=>{})});
})(typeof window!=='undefined'?window:globalThis);
