// اختبار حقل العمق وخطوطه من غير متصفح:  node tools/test-map-depth.mjs
// أهم حاجة: الضحل المعروف مايظهرش أعمق من مصدره، ومفيش نطة عند حد الأطلس، والبلاطات اللي جنب بعض متفقة.
import fs from 'node:fs';import vm from 'node:vm';import zlib from 'node:zlib';import assert from 'node:assert/strict';
vm.runInThisContext(fs.readFileSync(new URL('../boat-map.js',import.meta.url),'utf8'));
const M=globalThis.BoatMap;let n=0;const ok=(name,f)=>{f();n++;console.log('✓',name)};
/* قارئ PNG صغير (8 بت، من غير تداخل) لملفات data/ */
function png(f){const b=fs.readFileSync(new URL('../data/'+f,import.meta.url));let o=8,W,H,ct,id=[];while(o<b.length){const L=b.readUInt32BE(o),t=b.toString('latin1',o+4,o+8),d=b.subarray(o+8,o+8+L);if(t==='IHDR'){W=d.readUInt32BE(0);H=d.readUInt32BE(4);assert.equal(d[8],8);ct=d[9];assert.equal(d[12],0)}else if(t==='IDAT')id.push(d);o+=12+L}
  const c={0:1,2:3,4:2,6:4}[ct],r=zlib.inflateSync(Buffer.concat(id)),w=W*c,out=new Uint8Array(w*H);
  for(let y=0;y<H;y++){const ft=r[y*(w+1)];for(let x=0;x<w;x++){const v=r[y*(w+1)+1+x],a=x>=c?out[y*w+x-c]:0,u=y?out[(y-1)*w+x]:0,q=x>=c&&y?out[(y-1)*w+x-c]:0;let p=0;
    if(ft===1)p=a;else if(ft===2)p=u;else if(ft===3)p=(a+u)>>1;else if(ft===4){const e=a+u-q,pa=Math.abs(e-a),pb=Math.abs(e-u),pc=Math.abs(e-q);p=pa<=pb&&pa<=pc?a:pb<=pc?u:q}out[y*w+x]=(v+p)&255}}
  return {W,H,c,d:out}}
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),meta=JSON.parse(fs.readFileSync(new URL('../data/contours.json',import.meta.url),'utf8')).grid;
const dp=png('depth-2.png'),g={...meta,d:new Uint16Array(meta.w*meta.h)};for(let i=0;i<g.d.length;i++)g.d[i]=dp.d[i*dp.c]<<8|dp.d[i*dp.c+1];
const I=JSON.parse(fs.readFileSync(new URL('../data/atlas/index.json',import.meta.url),'utf8')),T={};
const at={I,max:8,get:k=>{if(!I.tiles[k])return null;if(!T[k]){const p=png('atlas/'+k+'.png');const d=new Uint16Array(p.W*p.H);for(let i=0;i<d.length;i++)d[i]=p.d[i*p.c];T[k]={w:p.W,h:p.H,d}}return T[k]}};
const at1=(y,x)=>{const P=at.get(Math.floor(y/I.tile)+'_'+Math.floor(x/I.tile));if(!P)return 0;const v=P.d[(y%I.tile)*P.w+x%I.tile];return v<80?v/10:0};
const tile=(lat,lon,z)=>({x:Math.floor(M.lonPx(lon,z)/256),y:Math.floor(M.latPx(lat,z)/256),z});

ok('بيانات الشبكة المكتوبة في index.html نفس اللي في contours.json',()=>{const m=/const DG_META=(\{[^}]+\})/.exec(html);assert.deepEqual({...meta,f:'depth-2.png'},vm.runInThisContext('('+m[1]+')'),meta)});
ok('الشبكة العالمية: القيمة عند كل نقطة زي ما هي، وبين النقط مابتطلعش بره المدى',()=>{
  let k=0;for(let j=2;j<g.h-3;j+=7)for(let i=2;i<g.w-3;i+=7){const la=g.y1-j*g.cell,lo=g.x0+i*g.cell,v=g.d[j*g.w+i];assert.ok(Math.abs(M.gridSmooth(g,la,lo)-v)<.02*Math.max(1,v*.01)+.01,'نقطة');
    const q=[v,g.d[j*g.w+i+1],g.d[(j+1)*g.w+i],g.d[(j+1)*g.w+i+1]];const s=M.gridSmooth(g,la-.37*g.cell,lo+.61*g.cell);assert.ok(s>=Math.min(...q)-.01&&s<=Math.max(...q)+.01,'بره المدى');k++}assert.ok(k>5000)});
ok('الشبكة العالمية: من غير ميل ناحية الضحل أو العميق (المتوسط قدام الاستكمال الخطي)',()=>{let s=0,k=0;
  for(let j=3;j<g.h-4;j+=3)for(let i=3;i<g.w-4;i+=3){const la=g.y1-(j+.5)*g.cell,lo=g.x0+(i+.5)*g.cell,b=M.sample(g,null,la,lo)[0];if(b<5)continue;s+=(M.gridSmooth(g,la,lo)-b)/b;k++}
  console.log('   متوسط الفرق النسبي',(100*s/k).toFixed(2)+'%');assert.ok(Math.abs(s/k)<.005)});
ok('الدمج: متصل عند الحد، ومابيزيدش عن المصدر في ناحيته',()=>{
  for(const [a,q] of [[7.9,40],[2,30],[7,3],[5,5],[1,.5]]){assert.ok(Math.abs(M.blend(a,q,-1e-6,4)-M.blend(a,q,1e-6,4))<1e-3);for(let t=-5;t<=5;t+=.1){const d=M.blend(a,q,t,4);assert.ok(d<=(t<=0?a:q)+1e-6)}assert.equal(M.blend(a,q,-4,4),a);assert.equal(M.blend(a,q,4,4),q)}});
const spots=[[27.55,33.78,'طويلة'],[27.50,33.75,'أبو ملح'],[27.22,33.93,'الجفتون'],[26.75,34.02,'سفاجا'],[25.05,34.95,'مرسى علم'],[27.79,34.0,'جوبال']];
ok('الضحل المقيس في الأطلس مابيظهرش أعمق من قيمته (تكبير 14، بيانات حقيقية)',()=>{let k=0,worst=-9,sum=0;
  for(const [la,lo] of spots){const c0=tile(la,lo,14);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const c={x:c0.x+a,y:c0.y+b,z:14},f=M.depthField(c,4,3,g,at,null);
    const N=f.N,ox=c.x*256,oy=c.y*256;for(let j=0;j<N;j++)for(let i=0;i<N;i++){const LA=M.tileLat(oy+(j-3)*4,14),LO=M.tileLon(ox+(i-3)*4,14),fy=(I.y1-LA)/I.cell-.5,fx=(LO-I.x0)/I.cell-.5,y=Math.floor(fy),x=Math.floor(fx),u=fx-x,v=fy-y,q=[at1(y,x),at1(y,x+1),at1(y+1,x),at1(y+1,x+1)];
      if(q.some(w=>!w))continue;const src=(q[0]*(1-u)+q[1]*u)*(1-v)+(q[2]*(1-u)+q[3]*u)*v,e=f.v[j*N+i]-src;k++;sum+=e;if(e>worst)worst=e}}}
  console.log('   نقط',k,'· أكبر زيادة',worst.toFixed(3),'م · متوسط الفرق',(sum/k).toFixed(2),'م');assert.ok(k>20000);assert.ok(worst<.02)});
ok('البلاطات اللي جنب بعض: نفس العمق على الحد المشترك',()=>{for(const z of [11,12,13,14,15])for(const [la,lo] of spots.slice(0,3)){const S=z<=13?2:4,c=tile(la,lo,z),a=M.depthField(c,S,3,g,at,null),b=M.depthField({...c,x:c.x+1},S,3,g,at,null);
  for(let j=3;j<a.N-3;j++){const p=a.v[j*a.N+a.N-4],q=b.v[j*b.N+3];if(p===p||q===q)assert.ok(Math.abs(p-q)<.05,'z'+z+' '+p+' '+q)}}});
ok('الخطوط: متصلة، وكل نقطة على عمقها بالظبط، وراس الشعب الصغيرة بتفضل والحفرة الصغيرة بتتشال',()=>{
  const N=71,S=4,v=new Float32Array(N*N).fill(30);v[20*N+20]=3;v[50*N+50]=33;const f={v,N,S,pad:3,lo:3,hi:33},[r10,r31]=M.contours(f,[10,31]);
  assert.equal(r10.length,1,'راس الشعب اختفت');assert.ok(r10[0].closed);assert.equal(r31.length,0,'شوشرة');
  const c=tile(27.5,33.75,14),F=M.depthField(c,4,3,g,at,null),lv=[2,4,6,8,10,20,50],L=M.contours(F,lv);let pts=0,lines=0;
  L.forEach((ls,l)=>ls.forEach(o=>{lines++;for(let i=0;i<o.p.length;i+=2){const x=o.p[i]/4+3,y=o.p[i+1]/4+3,i0=Math.min(F.N-2,Math.floor(x+1e-6)),j0=Math.min(F.N-2,Math.floor(y+1e-6)),a=x-i0,b=y-j0,q=j0*F.N+i0,d=(F.v[q]*(1-a)+F.v[q+1]*a)*(1-b)+(F.v[q+F.N]*(1-a)+F.v[q+F.N+1]*a)*b;assert.ok(Math.abs(d-lv[l])<.05);pts++}
    if(!o.closed){const n=o.p.length;for(const [x,y] of [[o.p[0],o.p[1]],[o.p[n-2],o.p[n-1]]])assert.ok(x<=-11.9||y<=-11.9||x>=267.9||y>=267.9,'خط مقطوع جوه البلاطة '+x+','+y)}}));
  console.log('   خطوط',lines,'· نقط',pts);assert.ok(pts/lines>8)});
console.log('\nPASS',n,'اختبارات');
