// اختبار خريطة الأعماق الملونة (الجزء 14) من غير متصفح:  node tools/test-boat-map.mjs
// الألوان، تلوين البلاطة، اليابس والبحيرات، خطوط الأعماق مابتترسمش على البر، الشريط اللي فوق، «علّم مكان تعرفه»، ومربعات المراكب.
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
vm.runInThisContext(fs.readFileSync(new URL('../boat-map.js',import.meta.url),'utf8'));
const M=globalThis.BoatMap,J=f=>JSON.parse(fs.readFileSync(new URL('../data/'+f,import.meta.url),'utf8'));
let n=0;const ok=(name,f)=>{f();n++;console.log('✓',name)};

ok('الألوان: أخضر في الضحل، أزرق لحد الأسود في العميق، ومتدرجة',()=>{
  assert.deepEqual(M.depthRGB(0),M.depthRGB(2));
  const sh=M.depthRGB(1),deep=M.depthRGB(800),mid=M.depthRGB(25);
  assert.ok(sh[0]>sh[2],'الضحل مش أزرق');assert.ok(deep[2]>deep[0]&&deep[2]<140,'العميق أزرق غامق');assert.ok(mid[1]>mid[0],'المتوسط أخضر/تركواز');
  assert.deepEqual(M.depthRGB(5000),M.depthRGB(1000));assert.deepEqual(M.depthRGB(-3),M.depthRGB(0));
  for(let d=0;d<1000;d+=1){const a=M.depthRGB(d),b=M.depthRGB(d+1);assert.ok(a.every((v,i)=>Math.abs(v-b[i])<=(d<5?55:25)),'نط في اللون عند '+d)}
  assert.match(M.depthCss(50),/^rgb\(\d+,\d+,\d+\)$/);assert.equal(M.LEGEND[0],0);
});

ok('الإسقاط زي Leaflet: البكسل للدرجة ورجوع',()=>{
  for(const z of [5,12,17]){const lat=27.2291,lon=33.8418;
    assert.ok(Math.abs(M.tileLon(M.lonPx(lon,z),z)-lon)<1e-9);assert.ok(Math.abs(M.tileLat(M.latPx(lat,z),z)-lat)<1e-9)}
});

ok('تلوين البلاطة من الشبكة: بره الشبكة شفاف، وجواها ملون بالعمق',()=>{
  /* شبكة صغيرة 3×3 حوالين الغردقة: عمق بيزيد ناحية الشرق */
  const g={w:3,h:3,cell:.05,x0:33.8,y1:27.3,d:Uint16Array.from([0,10,100,0,10,100,0,10,100])},sh=M.shadeGrid(g);
  assert.equal(sh.length,9);assert.ok([...sh].every(v=>v>=.72&&v<=1.18));
  const z=12,tx=Math.floor(M.lonPx(33.85,z)/256),ty=Math.floor(M.latPx(27.25,z)/256),img={data:new Uint8ClampedArray(64*64*4)};
  const painted=M.paintTile(img,64,tx,ty,z,g,sh,255);assert.ok(painted>0);
  const far={data:new Uint8ClampedArray(16*16*4)};assert.equal(M.paintTile(far,16,0,0,3,g,sh,255),0,'بره الشبكة اتلون');
  const s=M.sample(g,null,27.25,33.85);assert.ok(Math.abs(s[0]-10)<1e-9);assert.equal(M.sample(g,null,26,33),null);
});

const land=J('land.json'),ix=M.landIndex(land);
ok('اليابس من خط الساحل: أماكن معروفة',()=>{
  const L=[[27.2575,33.8116,'وسط الغردقة'],[27.0,33.0,'الصحرا'],[28.0,34.2,'سينا'],[27.0,35.95,'السعودية'],[27.195,33.95,'الجفتون الكبير']];
  const S=[[27.22,33.90,'بين الغردقة والجفتون'],[27.5,34.2,'البحر المفتوح'],[28.0,33.6,'خليج السويس'],[26.5,35.0,'نص البحر الأحمر']];
  for(const [a,b,nm] of L)assert.equal(ix.onLand(a,b),true,nm+' لازم يبقى بر');
  for(const [a,b,nm] of S)assert.equal(ix.onLand(a,b),false,nm+' لازم يبقى مية');
  assert.equal(ix.onLand(10,10),false,'بره المنطقة مش بر');
});

ok('البحيرات والمراسي جوه البر (زي الجونة) بتفضل مية',()=>{
  const unpk=a=>{const o=[];let x=0,y=0;for(let i=0;i<a.length;i+=2){x+=a[i];y+=a[i+1];o.push([x/land.q,y/land.q])}return o};
  const pip=(rs,x,y)=>{let s=false;for(const r of rs)for(let a=0,b=r.length-1;a<r.length;b=a++){const [xa,ya]=r[a],[xb,yb]=r[b];if((ya>y)!==(yb>y)&&x<(xb-xa)*(y-ya)/(yb-ya)+xa)s=!s}return s};
  assert.ok(Object.keys(land.water||{}).length>0,'مفيش مية جوه البر في الملف');
  let tried=0;
  for(const k in land.water){const W=land.water[k].map(unpk),C=land.cells[k]===1?null:land.cells[k].map(unpk);
    for(const r of W){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const [x,y] of r){a=Math.min(a,x);b=Math.min(b,y);c=Math.max(c,x);d=Math.max(d,y)}
      for(let i=1;i<6;i++)for(let j=1;j<6;j++){const x=a+(c-a)*i/6,y=b+(d-b)*j/6;
        if(pip(W,x,y)&&(!C||pip(C,x,y))){assert.equal(ix.onLand(y,x),false,'بحيرة اتحسبت بر عند '+y+','+x);tried++}}
      if(tried>40)break}if(tried>40)break}
  assert.ok(tried>0);
});

ok('خطوط الأعماق مابتعديش على البر',()=>{
  const c=J('contours.json');let pts=0,bad=0;
  for(const k in c.levels)for(const a of c.levels[k]){let x=0,y=0;for(let i=0;i<a.length;i+=2){x+=a[i];y+=a[i+1];if(i===0||i===a.length-2)continue;pts++;if(ix.onLand(y/c.q,x/c.q))bad++}}
  /* أطراف الخط اللي اتقصت على الساحل بالظبط ممكن تقع على البر بالتقريب (الأرقام متخزنة لأقرب 11 متر)، فبنختبر اللي بينهم بس */
  assert.ok(bad/pts<.001,bad+' نقطة من '+pts+' على البر');
});

ok('رسم اليابس: الساحل بيترسم وحدود المربعات لأ',()=>{
  const calls=[],ctx={save(){},restore(){},beginPath(){},closePath(){},rect(){},fill(){},stroke(){calls.push('stroke')},moveTo(x,y){calls.push(['m',x,y])},lineTo(x,y){calls.push(['l',x,y])},set fillStyle(v){},set strokeStyle(v){},set lineWidth(v){},set lineJoin(v){},set globalCompositeOperation(v){}};
  const list=ix.cellsIn(33.75,27.15,33.85,27.30).filter(c=>!c.full);assert.ok(list.length>0);
  M.drawLand(ctx,list,(x,y)=>[x,y],null,'#000',1);
  const segs=[];for(let i=0;i<calls.length;i++)if(calls[i][0]==='m'&&calls[i+1]&&calls[i+1][0]==='l')segs.push([calls[i],calls[i+1]]);
  assert.ok(segs.length>10);
  for(const c of list)for(const [p,q] of segs){const edgeX=p[1]===q[1]&&(p[1]===c.x0||p[1]===c.x1),edgeY=p[2]===q[2]&&(p[2]===c.y0||p[2]===c.y1);
    assert.ok(!(edgeX&&p[2]>=c.y0&&p[2]<=c.y1&&q[2]>=c.y0&&q[2]<=c.y1)&&!(edgeY&&p[1]>=c.x0&&p[1]<=c.x1&&q[1]>=c.x0&&q[1]<=c.x1),'خط على حد مربع')}
});

ok('الشريط اللي فوق: المسافة والسرعة ووقت الوصول',()=>{
  const me={lat:27.2262,lon:33.8440},tg={lat:27.2262+1/60,lon:33.8440};
  let v=M.navInfo(me,tg,6,Date.UTC(2026,11,3,8,0));assert.ok(Math.abs(v.nm-1)<.01);assert.equal(v.br,0);assert.ok(Math.abs(v.eta-Date.UTC(2026,11,3,8,10))<5000);
  assert.equal(M.navInfo(me,tg,.3,0).eta,null,'واقف: مفيش وقت وصول');
  assert.equal(M.navInfo(me,{lat:20,lon:40},1,0).eta,null,'أكتر من 24 ساعة');
  v=M.navInfo(null,tg,5,0);assert.equal(v.nm,null);assert.equal(v.kts,5);
  assert.equal(M.navInfo(me,null,null,0).kts,null);
  assert.equal(M.fmtNm(null),'--');assert.equal(M.fmtNm(3.456),'3.5');assert.equal(M.fmtNm(12.6),'13');assert.equal(M.fmtClock(null),'--:--');
  const r=M.nearest([{n:'بعيد',lat:27.5,lon:33.9},{n:'قريب',lat:27.23,lon:33.85},{lat:27.2262,lon:33.8441}],27.2262,33.8440);
  assert.equal(r.p.n,'قريب','اللي من غير اسم بيتساب');assert.equal(M.nearest([{n:'x',lat:28.3,lon:35}],27,33,5),null);
});

ok('«علّم مكان تعرفه»: لازم من خبرته، والعمق اختياري ومعقول',()=>{
  const base={name:'بير أبو حشيش',type:'well',depth:'',own:true,lat:27.31234567,lon:33.91234567};
  let r=M.validKnown(base);assert.ok(r.ok);assert.equal(r.v.depth,null);assert.equal(r.v.lat,27.31235);
  assert.equal(M.validKnown({...base,own:false}).ok,false);assert.match(M.validKnown({...base,own:false}).err,/خبرتك/);
  assert.equal(M.validKnown({...base,name:'  '}).ok,false);assert.equal(M.validKnown({...base,type:'x'}).ok,false);
  assert.equal(M.validKnown({...base,depth:'0.2'}).ok,false);assert.equal(M.validKnown({...base,depth:'900'}).ok,false);
  assert.equal(M.validKnown({...base,depth:'36.47'}).v.depth,36.5);assert.equal(M.validKnown({...base,lat:NaN}).ok,false);
  assert.equal(M.validKnown({...base,name:'x'.repeat(50)}).v.name.length,30);
  const mem={},ls={getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=v}};
  M.saveKnown([r.v,{bad:1}],ls);assert.equal(M.loadKnown(ls).length,1);
  for(const t of Object.keys(M.KNOWN_TYPES))assert.match(M.knownPinHtml(t),/class="kn"/);
});

ok('مربعات المراكب: مفيش اسم مركب ولا وقت، ومفيش مربع على البر',()=>{
  const cells=[{lat:27.22,lon:33.90,d:12.3,conf:'high',boats:3,tide:true,boat:'المركب س',t:123,trips:4},
    {lat:27.2575,lon:33.8116,d:5,conf:'mid',boats:2},{lat:27.23,lon:33.91,d:-1,conf:'low'},{lat:27.23,lon:33.91,d:8,conf:'??'},{lat:27.24,lon:33.99,d:30,conf:'low',boats:0}];
  const c=M.cleanCells(cells,ix.onLand);
  assert.equal(c.length,2);for(const x of c)assert.deepEqual(Object.keys(x).sort(),['boats','conf','d','lat','lon','tide']);
  assert.equal(c[1].boats,1);
  const mem={},ls={getItem:k=>mem[k]??null,setItem:(k,v)=>{mem[k]=v}};
  M.saveBoatCells(cells,'demo',ls);assert.doesNotMatch(mem[M.BOAT_KEY],/المركب س|"t":|trips/);
  const b=M.loadBoatCells(ls);assert.equal(b.src,'demo');assert.equal(b.cells.length,3,'من غير فلتر البر');
  assert.match(M.confText(c[0]),/عالية \(من 3 مراكب\)/);assert.match(M.confText({conf:'low',boats:1}),/ضعيفة \(من مركب واحد\)/);
  const [[s,w],[nn,e]]=M.cellBox({lat:27,lon:34});assert.ok(Math.abs((nn-s)*111320-50)<.5&&Math.abs((e-w)*111320*Math.cos(27*Math.PI/180)-50)<.5);
});

console.log('\nPASS',n,'اختبارات');
