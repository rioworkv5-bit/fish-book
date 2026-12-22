/* ---------- خريطة الأعماق الملونة (الجزء 14، وضع التجربة بس) ----------
   كل حاجة هنا من بياناتنا أو من مصادر مفتوحة. مفيش أي حاجة منقولة من نافيونكس أو أي تطبيق تاني.
   1) ألوان العمق: من شبكة GMRT اللي عندنا أصلاً (data/depth-2.png، خلية حوالي 480 متر). أخضر = ضحل جدًا (أقل من 3 متر)،
      أزرق فاتح لغامق لحد الأسود = أعمق. الأحمر الغامق للشعاب الحقيقية من OpenStreetMap بس. ظل خفيف من النور (من الشمال الغربي) عشان الحافة والمنحدر يبانوا.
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
/* ألوان طلبها صاحب التطبيق (2026-12-22) زي خرايط الملاحة الغامقة: أخضر = ضحل جدًا، وبعدين أزرق بيغمق لحد الأسود في الغويط، عشان الخطوط تبان */
const STOPS=[[0,[52,89,22]],[2.5,[52,89,22]],[5,[36,87,141]],[10,[27,70,112]],[20,[21,56,88]],[30,[16,46,70]],[50,[5,16,27]],[100,[2,8,15]],[1000,[1,4,9]]];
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
/* ---------- حقل العمق وخطوطه (مرحلة 1 من تحسين الخريطة) ----------
   حقل واحد لكل بلاطة (قيمة كل S بكسل + هامش pad)، وبتترسم منه الألوان والخطوط مع بعض، فاللون والخط مايختلفوش.
   قاعدة الأمان: العمق المرسوم مايزيدش أبدًا عن قيمة الأطلس في مربعه، ولا عن قيمة الشبكة عند نقطها.
   الحقل ده للرسم بس. المسار الأوتوماتيك والتحذيرات بيقروا المصادر نفسها (atDepth وisAt وgridDepth) مش الحقل ده. */
/* منحنى بيعدي على القيم نفسها بالظبط ومايطلعش بره القيمتين اللي حواليه (monotone cubic): ناعم من غير ما يميل لضحل أو لعميق */
function mono(p0,p1,p2,p3,t){const a=p1-p0,b=p2-p1,c=p3-p2,m1=a*b>0?2*a*b/(a+b):0,m2=b*c>0?2*b*c/(b+c):0;
  return p1+t*(m1+t*(3*b-2*m1-m2+t*(m1+m2-2*b)))}
/* عمق الشبكة العالمية بالمنحنى ده. null = بره الشبكة */
function gridSmooth(g,lat,lon){
  const fx=(lon-g.x0)/g.cell,fy=(g.y1-lat)/g.cell,W=g.w,H=g.h,d=g.d;if(!(fx>=0&&fy>=0&&fx<=W-1&&fy<=H-1))return null;
  const i=Math.min(W-2,Math.floor(fx)),j=Math.min(H-2,Math.floor(fy)),u=fx-i,v=fy-j,i0=i?i-1:0,i3=i+2<W?i+2:W-1;
  const row=y=>{const o=(y<0?0:y>=H?H-1:y)*W;return mono(d[o+i0],d[o+i],d[o+i+1],d[o+i3],u)};
  return mono(row(j-1),row(j),row(j+1),row(j+2),v)}
/* شباك من شبكة الأطلس حوالين البلاطة: قيمة كل مربع (أقل من max) ممدودة لبره كام مربع، وt = البعد عن حد الأطلس بالمربعات
   (سالب جوه، موجب بره). f = كام مربع أطلس في مربع الشباك لما الخريطة تكون بعيدة: بناخد أضحل واحد فيهم عشان راس الشعب ماتضيعش. */
function atlasWindow(at,w,s,e,n,stepDeg){
  const I=at.I,f=Math.max(1,Math.round(stepDeg/I.cell)),R=Math.max(2,4/f),mg=(Math.ceil(R)+4)*f;
  const gx0=Math.floor((Math.floor((w-I.x0)/I.cell)-mg)/f)*f,gy0=Math.floor((Math.floor((I.y1-n)/I.cell)-mg)/f)*f;
  const W=Math.ceil((Math.floor((e-I.x0)/I.cell)+mg-gx0)/f)+1,H=Math.ceil((Math.floor((I.y1-s)/I.cell)+mg-gy0)/f)+1,N=W*H,T=I.tile;
  const mn=new Float32Array(N).fill(1e9),lim=at.max*10;let any=false;
  for(let tr=Math.floor(gy0/T);tr<=Math.floor((gy0+H*f-1)/T);tr++)for(let tc=Math.floor(gx0/T);tc<=Math.floor((gx0+W*f-1)/T);tc++){
    const P=at.get(tr+'_'+tc);if(!P)continue;
    const ya=Math.max(gy0,tr*T),yb=Math.min(gy0+H*f,tr*T+P.h),xa=Math.max(gx0,tc*T),xb=Math.min(gx0+W*f,tc*T+P.w);
    for(let y=ya;y<yb;y++){const o=(y-tr*T)*P.w-tc*T,q=Math.floor((y-gy0)/f)*W;
      for(let x=xa;x<xb;x++){const v=P.d[o+x];if(!v||v>=lim)continue;const k=q+(f===1?x-gx0:Math.floor((x-gx0)/f));if(v<mn[k])mn[k]=v;any=true}}}
  if(!any)return null;
  const val=new Float32Array(N),out=new Float32Array(N),inn=new Float32Array(N);
  for(let k=0;k<N;k++){if(mn[k]<1e9){val[k]=mn[k]/10;inn[k]=99}else out[k]=99}
  /* أبعاد بمرتين مرور (chamfer)، والقيمة بتتمد لبره من أقرب مربع أطلس */
  const D=Math.SQRT2,pass=(k,q,c)=>{if(out[q]+c<out[k]){out[k]=out[q]+c;val[k]=val[q]}if(inn[q]+c<inn[k])inn[k]=inn[q]+c};
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=y*W+x;if(x)pass(k,k-1,1);if(y){pass(k,k-W,1);if(x)pass(k,k-W-1,D);if(x<W-1)pass(k,k-W+1,D)}}
  for(let y=H-1;y>=0;y--)for(let x=W-1;x>=0;x--){const k=y*W+x;if(x<W-1)pass(k,k+1,1);if(y<H-1){pass(k,k+W,1);if(x<W-1)pass(k,k+W+1,D);if(x)pass(k,k+W-1,D)}}
  const t=out;for(let k=0;k<N;k++)t[k]=mn[k]<1e9?.5-inn[k]:out[k]-.5;
  return {W,H,R,val,t,x0:I.x0+gx0*I.cell,y1:I.y1-gy0*I.cell,cell:I.cell*f}}
/* الدمج: على حد الأطلس القيمة هي الأضحل من المصدرين، وجوه بتوصل للأطلس وبره بتوصل للشبكة بالتدريج (حوالي 200 متر)،
   فمفيش نطة تعمل خط كداب، والرقم في الناحيتين مابيزيدش عن المصدر بتاعه */
function blend(a,g,t,R){
  if(g===null)return t<=0?a:null;const u=Math.abs(t)/R;if(u>=1)return t<0?a:g;const w=1-u*u*(3-2*u);
  return t<=0?a-w*Math.max(0,a-g):g-w*Math.max(0,g-a)}
/* ---------- شبكة الأعماق الجديدة 25 متر (data/depth-grid) ----------
   dgs: {I: الفهرس، get(k) => {w,h,d} أو null}. d هي قيم الصورة زي ما هي (بايت للخلية)، وDGT بتحوّلها لمتر. 0 = بر.
   من بعيد بناخد أضحل خلية في كل f×f عشان راس الشعب ماتضيعش. */
const DG_EDGE=700; /* متر بره حدود الشبكة الجديدة اللي بتتدرج فيهم للطريقة القديمة، عشان مفيش خط فاصل */
const DGT=new Float32Array(256);for(let v=1;v<256;v++)DGT[v]=v<=200?v/10:20*Math.exp((v-200)*.075);
const dgDecode=v=>DGT[v];
const dgBox=I=>({w:I.x0,n:I.y1,e:I.x0+I.w*I.cellLon,s:I.y1-I.h*I.cellLat});
function dgKeys(I,s,w,n,e){const B=dgBox(I),T=I.tile,out=[];s=Math.max(s,B.s+1e-7);n=Math.min(n,B.n-1e-7);w=Math.max(w,B.w+1e-7);e=Math.min(e,B.e-1e-7);if(s>n||w>e)return out;
  for(let r=Math.floor((B.n-n)/I.cellLat/T);r<=Math.floor((B.n-s)/I.cellLat/T);r++)for(let c=Math.floor((w-B.w)/I.cellLon/T);c<=Math.floor((e-B.w)/I.cellLon/T);c++)if(I.tiles[r+'_'+c])out.push(r+'_'+c);
  return out}
/* نسخة مصغّرة من ملف الشبكة: أضحل خلية في كل f×f (f من قوى 2). بتتحسب مرة واحدة وبتفضل مع الملف */
function dgMip(P,f){
  if(f===1)return P;const M=P.m=P.m||{};if(M[f])return M[f];const w=Math.ceil(P.w/f),h=Math.ceil(P.h/f),d=new Uint8Array(w*h);
  for(let y=0;y<P.h;y++){const o=y*P.w,q=Math.floor(y/f)*w;for(let x=0;x<P.w;x++){const v=P.d[o+x];if(!v)continue;const k=q+Math.floor(x/f);if(!d[k]||v<d[k])d[k]=v}}
  return M[f]={w,h,d}}
function dgWindow(dgs,w,s,e,n,stepDeg){
  const I=dgs.I,B=dgBox(I),f=Math.max(1,Math.min(16,Math.pow(2,Math.floor(Math.log2(stepDeg/I.cellLon+.01))))),T=I.tile/f,cx=I.cellLon*f,cy=I.cellLat*f,IW=Math.ceil(I.w/f),IH=Math.ceil(I.h/f);
  const x0=Math.max(0,Math.floor((w-B.w)/cx)-2),y0=Math.max(0,Math.floor((B.n-n)/cy)-2),x1=Math.min(IW,Math.floor((e-B.w)/cx)+3),y1=Math.min(IH,Math.floor((B.n-s)/cy)+3);if(x1<=x0||y1<=y0)return null;
  const W=x1-x0,H=y1-y0,v=new Float32Array(W*H);let any=false;
  for(let tr=Math.floor(y0/T);tr<=Math.floor((y1-1)/T);tr++)for(let tc=Math.floor(x0/T);tc<=Math.floor((x1-1)/T);tc++){
    let P=dgs.get(tr+'_'+tc);if(!P)continue;any=true;P=dgMip(P,f);const ya=Math.max(y0,tr*T),yb=Math.min(y1,tr*T+P.h),xa=Math.max(x0,tc*T),xb=Math.min(x1,tc*T+P.w);
    for(let y=ya;y<yb;y++){const o=(y-tr*T)*P.w-tc*T,q=(y-y0)*W-x0;for(let x=xa;x<xb;x++)v[q+x]=DGT[P.d[o+x]]}}
  return any?{W,H,v,x0:B.w+x0*cx,y1:B.n-y0*cy,cx,cy,B}:null}
/* قيمة الشباك عند نقطة: استكمال بين الخلايا اللي فيها مية بس. 0 = بر أو مفيش */
function dgPick(G,lat,lon){
  const fx=(lon-G.x0)/G.cx-.5,fy=(G.y1-lat)/G.cy-.5;let x=Math.floor(fx),y=Math.floor(fy);const u=fx-x,v=fy-y,X=Math.round(fx),Y=Math.round(fy);
  const at=(a,b)=>G.v[(b<0?0:b>=G.H?G.H-1:b)*G.W+(a<0?0:a>=G.W?G.W-1:a)];
  if(X<-1||Y<-1||X>G.W||Y>G.H||!at(X,Y))return 0;let S=0,Q=0;
  for(let b=0;b<2;b++)for(let a=0;a<2;a++){const d=at(x+a,y+b),k=(a?u:1-u)*(b?v:1-v);if(d&&k){S+=d*k;Q+=k}}return Q?S/Q:0}
/* الحقل كله لبلاطة c = {x,y,z}. at: {I (فهرس الأطلس), get(k) => {w,h,d} أو null, max} أو null. sh: ظل الشبكة أو null.
   القيمة NaN = مفيش بيانات. النقطة (i,j) مكانها في البلاطة ((i-pad)*S , (j-pad)*S) بكسل. */
function depthField(c,S,pad,g,at,sh,dgs){
  const N=256/S+1+2*pad,v=new Float32Array(N*N),s=sh?new Float32Array(N*N):null,ox=c.x*256,oy=c.y*256;let lo=1e9,hi=-1;
  const lon0=tileLon(ox-pad*S,c.z),dl=tileLon(ox+S,c.z)-tileLon(ox,c.z),lats=new Float64Array(N);for(let j=0;j<N;j++)lats[j]=tileLat(oy+(j-pad)*S,c.z);
  const A=at?atlasWindow(at,lon0,lats[N-1],lon0+dl*(N-1),lats[0],dl):null;
  const kx=111320*Math.cos(lats[N>>1]*Math.PI/180),mx=DG_EDGE/kx,my=DG_EDGE/111320,G=dgs?dgWindow(dgs,lon0-mx,lats[N-1]-my,lon0+dl*(N-1)+mx,lats[0]+my,dl):null;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const la=lats[j],lo_=lon0+dl*i,k=j*N+i;const gs=gridSmooth(g,la,lo_);let d=gs,aV=0,aT=9;
    if(A){const fx=(lo_-A.x0)/A.cell-.5,fy=(A.y1-la)/A.cell-.5,x=Math.floor(fx),y=Math.floor(fy);
      if(x>=0&&y>=0&&x<A.W-1&&y<A.H-1){const u=fx-x,w=fy-y,q=y*A.W+x,b=(m)=>(m[q]*(1-u)+m[q+1]*u)*(1-w)+(m[q+A.W]*(1-u)+m[q+A.W+1]*u)*w,t=b(A.t);
        if(t<A.R){aV=b(A.val);aT=t;d=blend(aV,d,t,A.R)}}}
    if(G){const B=G.B,cl=la<B.s?B.s:la>B.n?B.n:la,co=lo_<B.w?B.w:lo_>B.e?B.e:lo_,ea=(la-cl)*111320,eo=(lo_-co)*kx,out=ea||eo?Math.sqrt(ea*ea+eo*eo):0;
      if(out<DG_EDGE){let n=dgPick(G,cl,co);if(n>20){const q=out?gridSmooth(g,cl,co):gs;if(q!==null)n=Math.min(n*1.04,Math.max(n*.96,q))} /* الغويط متخزن بدرجات 7.5%: جوه الدرجة بناخد القيمة الناعمة، عشان الخط مايطلعش متكسر */
        if(n){if(!out){d=n;
            /* لو الأطلس بيقول أضحل بأكتر من متر: بناخد الأضحل (متر سماح، ده غلط الأطلس نفسه)، وبيتلاشى على حد الأطلس */
            if(aT<0)d=Math.min(n,aV+1+Math.max(0,aT+1)*8)}
          /* بره الحد: من قيمة الحد نفسها لحد الطريقة القديمة. والضحل مابيتغوّطش أبدًا */
          else{const u=out/DG_EDGE,w=1-u*u*(3-2*u);if(d===null)d=n;else{const m=d+(n-d)*w;d=d<8?Math.min(d,m):m}}}}}
    v[k]=d===null?NaN:d;if(d!==null){if(d<lo)lo=d;if(d>hi)hi=d}
    if(s){const q=sample(g,sh,la,lo_);s[k]=q?1+(q[1]-1)*.5:1}}
  return {v,s,N,S,pad,lo,hi}}
/* ألوان البلاطة من الحقل على كانفس size×size. alphaOf(d) اختياري (للقمر الصناعي). الألوان من جدول جاهز بالديسيمتر عشان السرعة. */
let LUT=null;const LUTN=10001;
function lut(){if(LUT)return LUT;LUT=new Uint8Array(LUTN*3);for(let i=0;i<LUTN;i++){const q=depthRGB(i/10);LUT[i*3]=q[0];LUT[i*3+1]=q[1];LUT[i*3+2]=q[2]}return LUT}
function paintField(img,size,f,alphaOf){
  const D=img.data,L=lut(),{v,s,N,S,pad}=f,k=256/size/S;let n=0;
  for(let y=0;y<size;y++){const fy=(y+.5)*k+pad,j=Math.floor(fy),b=fy-j;for(let x=0;x<size;x++){const fx=(x+.5)*k+pad,i=Math.floor(fx),a=fx-i,q=j*N+i;
    const d=(v[q]*(1-a)+v[q+1]*a)*(1-b)+(v[q+N]*(1-a)+v[q+N+1]*a)*b;if(d!==d)continue;
    const m=Math.max(0,Math.min(LUTN-1,Math.round(d*10)))*3,o=(y*size+x)*4,h=s?(s[q]*(1-a)+s[q+1]*a)*(1-b)+(s[q+N]*(1-a)+s[q+N+1]*a)*b:1;
    D[o]=L[m]*h;D[o+1]=L[m+1]*h;D[o+2]=L[m+2]*h;D[o+3]=alphaOf?alphaOf(d):255;n++}}
  return n}
/* خطوط العمق: لكل مستوى قايمة خطوط متصلة [{p:[x,y,...], closed}] ببكسل البلاطة (وشوية بره حدودها عشان الخط يكمل في اللي جنبها) */
function contours(f,levels){
  const {v,N,S,pad}=f,M=N*N,segs=levels.map(()=>[]);
  for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){const q=j*N+i,a=v[q],b=v[q+1],c=v[q+N+1],d=v[q+N];if(a!==a||b!==b||c!==c||d!==d)continue;
    const mn=Math.min(a,b,c,d),mx=Math.max(a,b,c,d);
    for(let l=0;l<levels.length;l++){const L=levels[l];if(L<mn)continue;if(L>=mx)break;
      const k=(a>L?8:0)|(b>L?4:0)|(c>L?2:0)|(d>L?1:0),T=q,B=q+N,Lf=M+q,R=M+q+1,s=segs[l];
      switch(k){case 1:case 14:s.push(Lf,B);break;case 2:case 13:s.push(B,R);break;case 3:case 12:s.push(Lf,R);break;case 4:case 11:s.push(T,R);break;
        case 6:case 9:s.push(T,B);break;case 7:case 8:s.push(Lf,T);break;
        /* ركنين متقابلين: متوسط الأربعة بيقول مين اللي متوصل ببعضه */
        case 5:case 10:{const deep=(a+b+c+d)/4>L;if((k===5)===deep)s.push(Lf,T,B,R);else s.push(T,R,Lf,B)}}}}
  const n1=new Int32Array(2*M).fill(-1),n2=new Int32Array(2*M).fill(-1);
  return levels.map((L,l)=>{const s=segs[l],out=[];
    for(let i=0;i<s.length;i+=2){const a=s[i],b=s[i+1];if(n1[a]<0)n1[a]=b;else n2[a]=b;if(n1[b]<0)n1[b]=a;else n2[b]=a}
    const pt=(id,p)=>{const h=id<M,q=h?id:id-M,i=q%N,j=(q-i)/N,p0=v[q],p1=v[h?q+1:q+N],t=(L-p0)/(p1-p0);p.push(((h?i+t:i)-pad)*S,((h?j:j+t)-pad)*S)};
    /* بنمشي من طرف لطرف، ونفك الوصلة بعد ما نعدي عليها */
    const cut=(a,b)=>{if(n1[a]===b){n1[a]=n2[a];n2[a]=-1}else n2[a]=-1};
    const walk=st=>{const p=[];let a=st;pt(a,p);while(n1[a]>=0){const b=n1[a];cut(a,b);cut(b,a);a=b;pt(a,p)}return {p,closed:a===st&&p.length>6}};
    for(const e of s)if(n1[e]>=0&&n2[e]<0)out.push(walk(e));
    for(const e of s)if(n1[e]>=0)out.push(walk(e));
    /* حلقة صغيرة جدًا حوالين حفرة أعمق: شوشرة بتتشال. لو جواها أضحل (راس شعب) بتفضل دايمًا */
    return out.filter(o=>{if(!o.closed)return true;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let i=0;i<o.p.length;i+=2){const x=o.p[i],y=o.p[i+1];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
      if(Math.max(x1-x0,y1-y0)>=7)return true;
      for(let j=Math.ceil(y0/S+pad);j<=Math.floor(y1/S+pad);j++)for(let i=Math.ceil(x0/S+pad);i<=Math.floor(x1/S+pad);i++)if(v[j*N+i]<=L)return true;return false})})}
/* خط واحد على مسار ctx: منحنى بيعدي في نص كل ضلع (أقصى حركة ربع ضلع، يعني أقل من بكسل)، والأطراف مكانها */
function tracePath(x,o,r){
  const p=o.p,n=p.length/2;if(n<2)return;const X=i=>p[2*i]*r,Y=i=>p[2*i+1]*r;
  if(o.closed){const m=n-1;x.moveTo((X(m-1)+X(0))/2,(Y(m-1)+Y(0))/2);for(let i=0;i<m;i++){const k=(i+1)%m;x.quadraticCurveTo(X(i),Y(i),(X(i)+X(k))/2,(Y(i)+Y(k))/2)}x.closePath();return}
  x.moveTo(X(0),Y(0));for(let i=1;i<n-1;i++)x.quadraticCurveTo(X(i),Y(i),(X(i)+X(i+1))/2,(Y(i)+Y(i+1))/2);x.lineTo(X(n-1),Y(n-1))}
/* أماكن الأرقام: على خط مستقيم كفاية، بعيد عن حرف البلاطة وعن رقم تاني. major الأول. بيرجع [{x,y,a,d}] */
function labelSpots(levels,lines,major,max){
  const out=[],ord=levels.map((d,i)=>i).sort((a,b)=>(major(levels[b])-major(levels[a]))||a-b);
  for(const l of ord){let best=null;
    for(const o of lines[l]){const p=o.p,n=p.length/2;if(n<9)continue;
      for(let i=4;i<n-4;i+=2){const x=p[2*i],y=p[2*i+1];if(x<24||x>232||y<24||y>232||out.some(q=>Math.hypot(q.x-x,q.y-y)<58))continue;
        const ax=p[2*i-8],ay=p[2*i-7],bx=p[2*i+8],by=p[2*i+9],ch=Math.hypot(bx-ax,by-ay);if(ch<8)continue;
        /* ميل النقطة عن الوتر: كل ما أقل الخط أعدل */
        const bend=Math.abs((bx-ax)*(ay-y)-(ax-x)*(by-ay))/ch+Math.hypot(x-128,y-128)*.008;if(!best||bend<best.b)best={b:bend,x,y,a:Math.atan2(by-ay,bx-ax),d:levels[l]}}}
    if(best&&best.b<3.2){if(best.a>Math.PI/2)best.a-=Math.PI;if(best.a<-Math.PI/2)best.a+=Math.PI;out.push(best);if(out.length>=max)break}}
  return out}
/* رسم البلاطة كلها: r = دقة الشاشة، style(d) => {color,width}. مستوى واحد = خط واحد (stroke واحدة) */
function drawContours(ctx,f,levels,r,o){
  const lines=contours(f,levels);ctx.lineJoin='round';ctx.lineCap='round';
  levels.forEach((d,i)=>{if(!lines[i].length)return;const st=o.style(d);ctx.beginPath();for(const q of lines[i])tracePath(ctx,q,r);ctx.strokeStyle=st.color;ctx.lineWidth=st.width*r;ctx.stroke()});
  if(!o.labels)return lines;
  ctx.font='700 '+10.5*r+'px '+o.font;ctx.textAlign='center';ctx.textBaseline='middle';
  for(const q of labelSpots(levels,lines,o.major,o.labels)){const w=ctx.measureText(q.d).width;ctx.save();ctx.translate(q.x*r,q.y*r);ctx.rotate(q.a);
    /* فتحة في الخط ورا الرقم عشان يتقري */
    ctx.globalCompositeOperation='destination-out';ctx.fillRect(-w/2-2.5*r,-5.5*r,w+5*r,11*r);ctx.globalCompositeOperation='source-over';
    ctx.lineWidth=2.4*r;ctx.strokeStyle='rgba(6,26,42,.8)';ctx.strokeText(q.d,0,.5*r);ctx.fillStyle='#fff';ctx.fillText(q.d,0,.5*r);ctx.restore()}
  return lines}
/* ---------- خطوط العمق الجاهزة (data/contour-tiles/hi، الشكل FBC1 في README هناك) ---------- */
function fbcRead(buf){
  const b=new Uint8Array(buf),L=b.length;let p=4;if(L<6||String.fromCharCode(b[0],b[1],b[2],b[3])!=='FBC1')throw new Error('fbc');
  const v=()=>{let r=0,m=1,x;do{if(p>=L)throw new Error('fbc');x=b[p++];r+=(x&127)*m;m*=128}while(x>127);return r%2?-(r+1)/2:r/2};
  const T={lines:[],labels:[]};
  for(let n=v();n>0;n--){const d=v();let k=v(),x=0,y=0;const parts=[];
    for(;k>0;k--){const c=v();if(!(c>=0&&c<=L))throw new Error('fbc');const a=new Int16Array(c*2);let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
      for(let i=0;i<c;i++){x+=v();y+=v();a[i*2]=x;a[i*2+1]=y;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}parts.push({a,x0,x1,y0,y1})}
    T.lines.push({d,parts})}
  let x=0,y=0;for(let n=v();n>0;n--){x+=v();y+=v();T.labels.push({x,y,d:v(),ang:v(),z:v()})}
  return T}
/* بيرسم الجزء بتاع بلاطة الخريطة c من بلاطة الخطوط T (تكبير tz). levels: Set بالمستويات. o زي drawContours */
function fbcDraw(ctx,T,tz,ext,c,levels,r,o){
  const n=Math.pow(2,c.z-tz),S=256*n,k=S/ext*r,ox=(c.x-Math.floor(c.x/n)*n)*256*r,oy=(c.y-Math.floor(c.y/n)*n)*256*r,m=4/n*ext/256,W=256*r;
  const x0=ox/k-m,x1=(ox+W)/k+m,y0=oy/k-m,y1=(oy+W)/k+m,curve=c.z>=15;let cnt=0;ctx.lineJoin='round';ctx.lineCap='round';
  for(const L of T.lines){if(!levels.has(L.d))continue;ctx.beginPath();let any=false;
    for(const q of L.parts){if(q.x1<x0||q.x0>x1||q.y1<y0||q.y0>y1)continue;const a=q.a,N=a.length;if(N<4)continue;any=true;cnt++;ctx.moveTo(a[0]*k-ox,a[1]*k-oy);
      if(!curve||N<6)for(let i=2;i<N;i+=2)ctx.lineTo(a[i]*k-ox,a[i+1]*k-oy);
      else{for(let i=2;i<N-2;i+=2)ctx.quadraticCurveTo(a[i]*k-ox,a[i+1]*k-oy,(a[i]+a[i+2])/2*k-ox,(a[i+1]+a[i+3])/2*k-oy);ctx.lineTo(a[N-2]*k-ox,a[N-1]*k-oy)}}
    if(any){const st=o.style(L.d);ctx.strokeStyle=st.color;ctx.lineWidth=st.width*r;ctx.stroke()}}
  const lb=40/n*ext/256;ctx.font='700 '+10.5*r+'px '+o.font;ctx.textAlign='center';ctx.textBaseline='middle';
  for(const l of T.labels){if(l.z>c.z||!levels.has(l.d)||l.x<x0-lb||l.x>x1+lb||l.y<y0-lb||l.y>y1+lb)continue;const w=ctx.measureText(l.d).width;
    ctx.save();ctx.translate(l.x*k-ox,l.y*k-oy);ctx.rotate(l.ang*Math.PI/180);ctx.globalCompositeOperation='destination-out';ctx.fillRect(-w/2-2.5*r,-5.5*r,w+5*r,11*r);ctx.globalCompositeOperation='source-over';
    ctx.lineWidth=2.4*r;ctx.strokeStyle='rgba(6,26,42,.8)';ctx.strokeText(l.d,0,.5*r);ctx.fillStyle='#fff';ctx.fillText(l.d,0,.5*r);ctx.restore()}
  return cnt}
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
root.BoatMap={V:3,DG_EDGE,dgDecode,dgBox,dgKeys,dgWindow,dgPick,fbcRead,fbcDraw,STOPS,depthRGB,depthCss,LEGEND,shadeGrid,sample,tileLon,tileLat,lonPx,latPx,paintTile,landIndex,drawLand,
  distNm,bearing,navInfo,fmtNm,fmtClock,nearest,KNOWN_TYPES,validKnown,loadKnown,saveKnown,knownPinHtml,
  mono,gridSmooth,atlasWindow,blend,depthField,paintField,contours,labelSpots,drawContours,
  BOAT_KEY,CONF_WORD,cleanCells,saveBoatCells,loadBoatCells,cellBox,confText,reefZones};
})(typeof window!=='undefined'?window:globalThis);
