/* ---------- خريطة الأعماق الملونة (الجزء 14، وضع التجربة بس) ----------
   كل حاجة هنا من بياناتنا أو من مصادر مفتوحة. مفيش أي حاجة منقولة من نافيونكس أو أي تطبيق تاني.
   1) ألوان العمق: من شبكة GMRT اللي عندنا أصلاً (data/depth.png، خلية حوالي 480 متر). رملي = ضحل (أقل من 3 متر)،
      أصفر وأخضر = ضحل لمتوسط، أزرق فاتح لغامق = أعمق. الأحمر الغامق للشعاب الحقيقية من OpenStreetMap بس. ظل خفيف من النور (من الشمال الغربي) عشان الحافة والمنحدر يبانوا.
      الشبكة تقريبية، فمكتوب ده في «عن الألوان»، وجنب الشعاب والساحل بتغلط.
   2) اليابس: من خط الساحل بتاع OpenStreetMap (data/land.json، بيتبني بـ tools/build-land.mjs). مفيش لون مية بيترسم
      على البر، والبر بيترسم فوق المية من تكبير 12 (على خريطة الأعماق) عشان الساحل يفضل حاد مهما كبّرت.
   3) أعماق المراكب: مربعات 50 متر من الجزء 13 (mergeDepths)، بنفس الألوان، وفوق كل مربع الثقة بالكلام بس.
      مفيش اسم مركب ولا وقت. لحد ما السيرفر يتعمل، دي بتيجي من رحلات الموبايل ده (أو الرحلة التجريبية) بس.
   4) «علّم مكان تعرفه»: الريس أو صاحب المركب يعلّم مكان يعرفه من خبرته (بير، حافة، شعب، طرحة) وعمقه لو عارفه.
      على الموبايل ده بس.
   مكان لطبقة أطلس الشعاب (Allen Coral Atlas) بعدين: reefZones تحت، فاضية لحد ما أحمد ينزّل الملف من حسابه. */
(function(root){
'use strict';
/* ---------- الألوان ---------- */
/* الشبكة خليتها نص كيلو، والخلايا اللي فيها ساحل بتطلع أضحل من الحقيقة. عشان كده الأحمر للشعاب الحقيقية بس
   (من OpenStreetMap، بتترسم لوحدها)، وأي حاجة في الشبكة أقل من 3 متر بتاخد لون رملي «ضحل وتقريبي» مش أحمر. */
/* ألوان على طريقة خرايط السونار: زيتوني في الضحل، شريط أزرق فاتح عند حافة الشعب (10–20 متر)، وبعدين تركواز بيغمق مع العمق */
const STOPS=[[0,[150,144,70]],[3,[150,144,70]],[6,[128,146,86]],[9,[96,152,128]],[13,[64,164,200]],[18,[58,160,214]],[28,[54,136,168]],
  [50,[48,118,142]],[100,[43,105,128]],[200,[39,95,117]],[500,[34,85,107]],[1000,[29,75,97]]];
function depthRGB(d){
  if(!(d>0))d=0;if(d>=STOPS[STOPS.length-1][0])return STOPS[STOPS.length-1][1].slice();
  for(let i=1;i<STOPS.length;i++)if(d<STOPS[i][0]){const [a,ca]=STOPS[i-1],[b,cb]=STOPS[i],
    /* المسافة بين الألوان باللوغاريتم تحت 20 متر مش مهمة، الخطي كفاية */t=(d-a)/(b-a);return ca.map((v,k)=>Math.round(v+(cb[k]-v)*t))}
  return STOPS[0][1].slice()}
const depthCss=d=>'rgb('+depthRGB(d).join(',')+')';
/* العلامات اللي بتظهر جنب شريط الألوان */
const LEGEND=[0,5,10,20,50,100,200,500];
/* ---------- شبكة الأعماق ---------- */
/* ظل لكل خلية من الشبكة: 1 = مسطح، أكتر = ناحية النور، أقل = ناحية الضل. القاع = -العمق. */
function shadeGrid(g){
  const {w,h,d,cell}=g,lat=g.y1-cell*h/2,mx=cell*111320*Math.cos(lat*Math.PI/180),my=cell*111320,out=new Float32Array(w*h);
  const Z=6,az=315*Math.PI/180,alt=45*Math.PI/180,flat=Math.sin(alt);
  const at=(x,y)=>{x=x<0?0:x>=w?w-1:x;y=y<0?0:y>=h?h-1:y;return d[y*w+x]};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(!d[y*w+x]){out[y*w+x]=1;continue}
    /* اتجاه الميل: x للشرق، y للشمال (صف الشبكة بيزيد للجنوب) */
    const dzx=Z*(-(at(x+1,y)||at(x,y))+(at(x-1,y)||at(x,y)))/(2*mx),dzy=Z*(-(at(x,y-1)||at(x,y))+(at(x,y+1)||at(x,y)))/(2*my);
    const slope=Math.atan(Math.hypot(dzx,dzy)),aspect=Math.atan2(-dzx,-dzy);
    const s=Math.cos(Math.PI/2-alt)*Math.cos(slope)+Math.sin(Math.PI/2-alt)*Math.sin(slope)*Math.cos(az-aspect);
    out[y*w+x]=Math.max(.72,Math.min(1.18,1+(s-flat)*.9))}
  return out}
/* عمق وظل عند نقطة (استكمال بين 4 خلايا). null = بره الشبكة. العمق 0 = بر في الشبكة. */
function sample(g,sh,lat,lon){
  const fx=(lon-g.x0)/g.cell,fy=(g.y1-lat)/g.cell;if(fx<0||fy<0||fx>g.w-1||fy>g.h-1)return null;
  const i=Math.floor(fx),j=Math.floor(fy),u=fx-i,v=fy-j,i2=Math.min(i+1,g.w-1),j2=Math.min(j+1,g.h-1),w=g.w,d=g.d;
  const a=j*w+i,b=j*w+i2,c=j2*w+i,e=j2*w+i2;
  const dep=(d[a]*(1-u)+d[b]*u)*(1-v)+(d[c]*(1-u)+d[e]*u)*v;
  const s=sh?(sh[a]*(1-u)+sh[b]*u)*(1-v)+(sh[c]*(1-u)+sh[e]*u)*v:1;
  return [dep,s]}
/* ---------- إسقاط ميركاتور (زي Leaflet) ---------- */
const tileLon=(px,z)=>px/(256*Math.pow(2,z))*360-180;
const tileLat=(py,z)=>{const n=Math.PI*(1-2*py/(256*Math.pow(2,z)));return Math.atan(Math.sinh(n))*180/Math.PI};
const lonPx=(lon,z)=>(lon+180)/360*256*Math.pow(2,z);
const latPx=(lat,z)=>{const s=Math.sin(lat*Math.PI/180);return (.5-Math.log((1+s)/(1-s))/(4*Math.PI))*256*Math.pow(2,z)};
/* بيلوّن بلاطة size×size (بكسل) من الشبكة. alpha للطبقة كلها. بيرجع عدد البكسلات اللي اتلونت. */
function paintTile(img,size,tx,ty,z,g,sh,alpha){
  const scale=256/size,lons=new Float64Array(size),lats=new Float64Array(size),px=img.data;let n=0;
  for(let i=0;i<size;i++){lons[i]=tileLon(tx*256+(i+.5)*scale,z);lats[i]=tileLat(ty*256+(i+.5)*scale,z)}
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){const s=sample(g,sh,lats[y],lons[x]),k=(y*size+x)*4;
    /* بره الشبكة: شفاف. صفر في الشبكة: يمكن بر ويمكن مية ضحلة جنب الساحل، فبيتلوّن رملي والبر بيتشال بعدين بخط الساحل */
    if(!s){px[k+3]=0;continue}
    const c=depthRGB(s[0]),f=s[1];px[k]=Math.min(255,c[0]*f);px[k+1]=Math.min(255,c[1]*f);px[k+2]=Math.min(255,c[2]*f);px[k+3]=alpha;n++}
  return n}
/* ---------- اليابس ---------- */
function landIndex(j){
  const Q=j.q,cells=new Map(),water=new Map(),unit=v=>Math.round(v*Q);
  const rings=v=>v.map(a=>{const r=new Int32Array(a.length);let x=0,y=0;for(let i=0;i<a.length;i+=2){x+=a[i];y+=a[i+1];r[i]=x;r[i+1]=y}return r});
  for(const k in j.cells){const v=j.cells[k];cells.set(k,v===1?1:rings(v))}
  /* المية اللي جوه البر (البحيرات والمراسي): بتتشال من البر */
  for(const k in (j.water||{}))water.set(k,rings(j.water[k]));
  const pip=(rs,x,y)=>{let ins=false;for(const r of rs)for(let a=0,b=r.length-2;a<r.length;b=a,a+=2){const xa=r[a],ya=r[a+1],xb=r[b],yb=r[b+1];
      if((ya>y)!==(yb>y)&&x<(xb-xa)*(y-ya)/(yb-ya)+xa)ins=!ins}return ins};
  const cellOf=(lat,lon)=>[Math.floor((lon-j.x0)/j.cell),Math.floor((lat-j.y0)/j.cell)];
  function onLand(lat,lon){const [i,k]=cellOf(lat,lon),key=i+':'+k,c=cells.get(key);if(!c)return false;const x=lon*Q,y=lat*Q;
    if(c!==1&&!pip(c,x,y))return false;const w=water.get(key);return !(w&&pip(w,x,y))}
  /* المربعات اللي بتلمس مستطيل (بالدرجات): [{i,k,full,rings,x0,y0,x1,y1}] و x0.. بوحدات Q */
  function cellsIn(w,s,e,n){const out=[],[i0,k0]=cellOf(s,w),[i1,k1]=cellOf(n,e);
    for(let k=Math.max(0,k0);k<=Math.min(j.ny-1,k1);k++)for(let i=Math.max(0,i0);i<=Math.min(j.nx-1,i1);i++){const c=cells.get(i+':'+k);if(!c)continue;
      out.push({full:c===1,rings:c===1?null:c,water:water.get(i+':'+k)||null,x0:unit(j.x0+i*j.cell),y0:unit(j.y0+k*j.cell),x1:unit(j.x0+(i+1)*j.cell),y1:unit(j.y0+(k+1)*j.cell)})}
    return out}
  return {onLand,cellsIn,q:Q,src:j.src}}
/* بيرسم اليابس على ctx. proj(lonQ,latQ) => [x,y]. fill: لون أو null. stroke: لون الساحل أو null.
   حدود المربعات نفسها مش ساحل، فالخط بيتخطاها. */
function drawLand(ctx,list,proj,fill,stroke,lw){
  ctx.save();
  if(fill){ctx.fillStyle=fill;ctx.beginPath();
    for(const c of list){if(c.full){const a=proj(c.x0,c.y0),b=proj(c.x1,c.y1);ctx.rect(a[0],b[1],b[0]-a[0],a[1]-b[1]);continue}
      for(const r of c.rings){for(let i=0;i<r.length;i+=2){const p=proj(r[i],r[i+1]);if(i)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1])}ctx.closePath()}}
    /* المربعات اللي جنب بعض بتتلمس على الحد بالظبط، فخط رفيع بنفس اللون بيقفل أي فراغ بينها */
    ctx.fill('evenodd');if(!stroke){ctx.strokeStyle=fill;ctx.lineWidth=1;ctx.stroke()}
    /* البحيرات والمراسي: بتتشال من البر */
    const ws=list.filter(c=>c.water);if(ws.length){ctx.globalCompositeOperation='destination-out';ctx.beginPath();
      for(const c of ws)for(const r of c.water){for(let i=0;i<r.length;i+=2){const p=proj(r[i],r[i+1]);if(i)ctx.lineTo(p[0],p[1]);else ctx.moveTo(p[0],p[1])}ctx.closePath()}
      ctx.fillStyle='#000';ctx.fill('nonzero');ctx.globalCompositeOperation='source-over'}}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw||1;ctx.lineJoin='round';ctx.beginPath();
    for(const c of list){const all=(c.full?[]:c.rings).concat(c.water||[]);
      for(const r of all){const L=r.length;for(let i=0;i<L;i+=2){const j=(i+2)%L,xa=r[i],ya=r[i+1],xb=r[j],yb=r[j+1];
        if((xa===xb&&(xa===c.x0||xa===c.x1))||(ya===yb&&(ya===c.y0||ya===c.y1)))continue;
        const p=proj(xa,ya),q=proj(xb,yb);ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1])}}}
    ctx.stroke()}
  ctx.restore()}
/* ---------- الملاحة: المسافة والسرعة ووقت الوصول ---------- */
function distNm(a,b){const R=Math.PI/180,p1=a.lat*R,p2=b.lat*R,dl=(b.lon-a.lon)*R,h=Math.sin((p2-p1)/2)**2+Math.cos(p1)*Math.cos(p2)*Math.sin(dl/2)**2;return 2*3440.065*Math.asin(Math.sqrt(h))}
function bearing(a,b){const R=Math.PI/180,p1=a.lat*R,p2=b.lat*R,dl=(b.lon-a.lon)*R;return Math.round((Math.atan2(Math.sin(dl)*Math.cos(p2),Math.cos(p1)*Math.sin(p2)-Math.sin(p1)*Math.cos(p2)*Math.cos(dl))/R+360)%360)%360}
/* me: موقعي أو null. target: الهدف أو null. kts: السرعة بالعقدة أو null. now: الوقت دلوقتي (ms).
   وقت الوصول بيظهر بس لو المركب ماشي أسرع من نص عقدة، ومش أكتر من 24 ساعة. */
function navInfo(me,target,kts,now){
  const o={nm:null,br:null,kts:typeof kts==='number'&&isFinite(kts)&&kts>=0?kts:null,eta:null};
  if(me&&target){o.nm=distNm(me,target);o.br=bearing(me,target);
    if(o.kts!==null&&o.kts>=.5){const hrs=o.nm/o.kts;if(hrs<=24)o.eta=(now||Date.now())+hrs*3600e3}}
  return o}
const fmtNm=n=>n==null?'--':n<10?n.toFixed(1):String(Math.round(n));
const fmtClock=t=>{if(t==null)return '--:--';const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
/* أقرب مكان معروف من قايمة [{n,lat,lon,t}] (اللي ليه اسم بس) */
function nearest(list,lat,lon,maxNm){let best=null;
  for(const p of list){if(!p||!p.n)continue;const nm=distNm({lat,lon},p);if(nm<=(maxNm||20)&&(!best||nm<best.nm))best={p,nm,br:bearing({lat,lon},p)}}
  return best}
/* ---------- «علّم مكان تعرفه» ---------- */
const KNOWN_TYPES={well:{n:'بير',c:'#2F7FC4'},edge:{n:'حافة',c:'#E07A1F'},reef:{n:'شعب',c:'#B8322A'},spot:{n:'طرحة',c:'#2E9E5B'}};
const KNOWN_KEY='fishbook-known';
function validKnown(o){o=o||{};const name=String(o.name||'').trim().slice(0,30);
  if(!name)return{ok:false,err:'اكتب اسم المكان.'};
  if(!KNOWN_TYPES[o.type])return{ok:false,err:'اختار نوع المكان.'};
  if(!o.own)return{ok:false,err:'علّم إن المكان ده من خبرتك إنت. مانحطش أماكن منقولة من خرايط أو تطبيقات تانية.'};
  let depth=null;if(o.depth!==''&&o.depth!=null){depth=Number(o.depth);if(!isFinite(depth)||depth<.5||depth>600)return{ok:false,err:'العمق لازم يبقى رقم من نص متر لـ600 متر، أو سيبه فاضي.'};depth=Math.round(depth*10)/10}
  if(typeof o.lat!=='number'||typeof o.lon!=='number'||!isFinite(o.lat)||!isFinite(o.lon))return{ok:false,err:'مفيش مكان على الخريطة.'};
  return{ok:true,v:{id:o.id||Date.now(),name,type:o.type,depth,lat:Math.round(o.lat*1e5)/1e5,lon:Math.round(o.lon*1e5)/1e5}}}
function loadKnown(ls){try{const a=JSON.parse((ls||root.localStorage).getItem(KNOWN_KEY)||'[]');return Array.isArray(a)?a.filter(x=>x&&KNOWN_TYPES[x.type]&&typeof x.lat==='number'&&typeof x.lon==='number'):[]}catch(e){return[]}}
function saveKnown(a,ls){try{(ls||root.localStorage).setItem(KNOWN_KEY,JSON.stringify(a))}catch(e){}}
const KNOWN_FISH='<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="#fff"><path d="M2 12c4-6 11-6 15 0-4 6-11 6-15 0zm15 0l5-4v8z"/><circle cx="7" cy="11" r="1.3" fill="currentColor"/></svg>';
const knownPinHtml=t=>`<span class="kn" style="--kc:${(KNOWN_TYPES[t]||KNOWN_TYPES.spot).c}">${KNOWN_FISH}</span>`;
/* ---------- أعماق المراكب ---------- */
const BOAT_KEY='fishbook-boatdepth',CONF_WORD={high:'عالية',mid:'متوسطة',low:'ضعيفة'};
/* بيشيل أي حاجة غير العمق والثقة وعدد المراكب، عشان مفيش اسم مركب ولا وقت يتحفظ أو يترسم */
function cleanCells(cells,onLand){return (cells||[]).filter(c=>c&&isFinite(c.lat)&&isFinite(c.lon)&&isFinite(c.d)&&c.d>0&&CONF_WORD[c.conf]&&!(onLand&&onLand(c.lat,c.lon)))
  .map(c=>({lat:+c.lat,lon:+c.lon,d:+c.d,conf:c.conf,boats:Math.max(1,Math.round(+c.boats||1)),tide:!!c.tide}))}
function saveBoatCells(cells,src,ls){const v={at:Date.now(),src:src==='demo'?'demo':'phone',cells:cleanCells(cells).slice(0,20000)};
  try{(ls||root.localStorage).setItem(BOAT_KEY,JSON.stringify(v))}catch(e){return null}return v}
function loadBoatCells(ls){try{const v=JSON.parse((ls||root.localStorage).getItem(BOAT_KEY)||'null');return v&&Array.isArray(v.cells)?Object.assign(v,{cells:cleanCells(v.cells)}):null}catch(e){return null}}
const cellBox=(c,cellM)=>{const ky=(cellM||50)/111320/2,kx=(cellM||50)/(111320*Math.cos(c.lat*Math.PI/180))/2;return[[c.lat-ky,c.lon-kx],[c.lat+ky,c.lon+kx]]};
const confText=c=>'الثقة '+CONF_WORD[c.conf]+(c.boats>1?' (من '+c.boats+' مراكب)':' (من مركب واحد)');
/* مكان طبقة أطلس الشعاب: لما الملف ييجي، tools/build-map-data.mjs يكتب data/reefzones.json وده يقراه */
const reefZones=null;
root.BoatMap={STOPS,depthRGB,depthCss,LEGEND,shadeGrid,sample,tileLon,tileLat,lonPx,latPx,paintTile,landIndex,drawLand,
  distNm,bearing,navInfo,fmtNm,fmtClock,nearest,KNOWN_TYPES,validKnown,loadKnown,saveKnown,knownPinHtml,
  BOAT_KEY,CONF_WORD,cleanCells,saveBoatCells,loadBoatCells,cellBox,confText,reefZones};
})(typeof window!=='undefined'?window:globalThis);
