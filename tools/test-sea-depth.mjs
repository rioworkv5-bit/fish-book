// اختبار الأعماق الجديدة جوه الخريطة (شبكة 25 متر والخطوط الجاهزة) والحدود مع الطريقة القديمة:  node tools/test-sea-depth.mjs [مجلد-الصور]
import assert from 'node:assert/strict';import {serve,open,suite,wait} from './sea-lib.mjs';
const out=process.argv[2],s=await serve(),b=await open(),{t,end}=suite(),ev=b.ev;
const at=async(la,lo,z,ms=2500)=>{await ev(`map.setView([${la},${lo}],${z},{animate:false});1`);await wait(ms)};
await b.go(s.url);await ev("go('map')");await b.until("!!(map&&BM&&landIx&&dg&&shadeLy&&ctLy&&atIdx&&isIdx&&dgI&&ctI)",40000);
await ev("window.__n={ready:0,phone:0};(()=>{const a=BM.fbcDraw,c=BM.drawContours;BM.fbcDraw=(...x)=>{__n.ready++;return a(...x)};BM.drawContours=(...x)=>{__n.phone++;return c(...x)}})();1");
await t('كل مستويات الخطوط اللي الخريطة بتطلبها موجودة في الملفات الجاهزة',async()=>{
  assert.deepEqual(await ev("[12,13,14,15,17].flatMap(z=>ctLevels(z,0,2000).filter(d=>!ctI.sets.hi.levels.includes(d)).map(d=>z+':'+d))"),[])});
await t('جوه المنطقة: الخطوط الجاهزة بس. وبره: الحساب على الموبايل',async()=>{
  await at(27.60,33.80,14);await ev("__n.ready=__n.phone=0;ctRedraw();1");await wait(2500);let n=await ev("__n");assert.ok(n.ready>=4&&n.phone===0,JSON.stringify(n));if(out)await b.shot(out+'/17-new-depths-tawila.png');
  await at(25.5,34.75,14);await ev("__n.ready=__n.phone=0;ctRedraw();1");await wait(2500);n=await ev("__n");assert.ok(n.phone>=4&&n.ready===0,JSON.stringify(n))});
await t('الرقم: دقيق في الضحل المقاس، و«≈» في الغويط وبره المنطقة',async()=>{
  const r=await ev(`(async()=>{const q=[];for(const [a,b] of [[27.6,33.84],[27.62,33.78],[25.5,34.75]]){for(let i=0;i<40;i++){const x=bestDepth(a,b);if(x&&!x.wait)break;await new Promise(r=>setTimeout(r,100))}q.push(bestDepth(a,b))}return q})()`);
  console.log('   ',JSON.stringify(r));for(const x of r)if(x.d>20)assert.equal(x.ap,true);
  const n=await ev(`(async()=>{const o={sure:0,ap:0,deepSure:0};for(let i=0;i<60;i++)for(let j=0;j<60;j++){const x=bestDepth(27.45+i*.004,33.65+j*.004);if(!x||x.d===null||x.src!=='new')continue;x.ap?o.ap++:o.sure++;if(x.d>20&&!x.ap)o.deepSure++}return o})()`);console.log('   ',JSON.stringify(n));assert.ok(n.sure>50);assert.equal(n.deepSure,0);
  await at(27.6,33.84,13,1200);assert.match(await ev("document.getElementById('mapXd').innerText"),/≈ \d+ م/)});
await t('الأمان: عند كل نقطة ليزر أقل من 5 متر، الرقم مش أغوط منها بأكتر من متر، والألوان نادرًا',async()=>{
  const r=await ev(`(async()=>{const ks=isKeys(27.3,33.5,27.8,34.09);const o={n:0,num:0,fld:0,old:0};for(const k of ks){const T=await isLoad(k);if(!T)continue;isT[k].T=T;isT[k].done=1}
    const need=BM.dgKeys(dgI,27.3,33.5,27.8,34.09);await Promise.all(need.map(dgLoad));await Promise.all(need.map(dgqLoad));await Promise.all(atKeys(27.3,33.5,27.8,34.09).map(atLoad));
    for(const k of ks){const T=isT[k]&&isT[k].T;if(!T)continue;for(let i=0;i<T.n;i+=3){if(T.d[i]>=5||T.lat[i]<27.3||T.lat[i]>27.8||T.lon[i]<33.5||T.lon[i]>34.09)continue;o.n++;const b=bestDepth(T.lat[i],T.lon[i]);if(b&&b.d>T.d[i]+1.01)o.num++;
      const g=BM.dgWindow(dgSrc(),T.lon[i],T.lat[i],T.lon[i],T.lat[i],dgI.cellLon),v=g?BM.dgPick(g,T.lat[i],T.lon[i]):0;if(v>T.d[i]+2)o.fld++;
        const P=BM.lonPx(T.lon[i],13),Q=BM.latPx(T.lat[i],13),c={x:Math.floor(P/256),y:Math.floor(Q/256),z:13},kk=c.x+'/'+c.y,H=o.H=o.H||{};if(!H[kk])H[kk]=[BM.depthField(c,2,3,dg,atSrc(),null,null),BM.depthField(c,2,3,dg,atSrc(),null,dgSrc())];const pick=f=>f.v[(Math.round((Q-c.y*256)/2)+3)*f.N+Math.round((P-c.x*256)/2)+3];if(pick(H[kk][0])>T.d[i]+2)o.was=(o.was||0)+1;if(pick(H[kk][1])>T.d[i]+2)o.now=(o.now||0)+1}}delete o.H;return o})()`);
  console.log('   ',r.n,'نقطة ليزر. الرقم أغوط بمتر:',r.num,'· الألوان أغوط بمترين: قبل',r.was,'ودلوقتي',r.now,'(الشبكة لوحدها '+r.fld+')');assert.ok(r.n>5000);assert.equal(r.num,0);assert.ok(r.now/r.n<.06)});
await t('الحد: نفس العمق على الناحيتين، وكل خط واصل للحد بيكمّل بعده (تكبير 12 لـ 15)',async()=>{
  for(const z of [12,13,14,15]){const r=await ev(`(async()=>{const z=${z},[S,W,N,E]=ctI.box,o={edge:0,gap:0,max:0,miss:0,n:0},lv=ctLevels(z,0,3000),px=lo=>Math.round(BM.lonPx(lo,z)/256),py=la=>Math.round(BM.latPx(la,z)/256);
    const X0=px(W),X1=px(E),Y0=py(N),Y1=py(S),pairs=[];for(let y=Y0;y<Y1;y+=Math.ceil((Y1-Y0)/14)){pairs.push([{x:X0,y,z},{x:X0-1,y,z},'x'],[{x:X1-1,y,z},{x:X1,y,z},'X'])}for(let x=X0;x<X1;x+=Math.ceil((X1-X0)/14)){pairs.push([{x,y:Y0,z},{x,y:Y0-1,z},'y'],[{x,y:Y1-1,z},{x,y:Y1,z},'Y'])}
    for(const [a,b,k] of pairs){await Promise.all([...srcWait(a),...srcWait(b)]);const A=field(a),B=field(b),n=256/A.S,p=A.pad,V=(f,i,j)=>f.v[(j+p)*f.N+i+p],ed=[];
      for(let i=0;i<=n;i++){const q=k==='x'?[V(A,0,i),V(B,n,i)]:k==='X'?[V(A,n,i),V(B,0,i)]:k==='y'?[V(A,i,0),V(B,i,n)]:[V(A,i,n),V(B,i,0)];o.edge++;if(isNaN(q[0])!==isNaN(q[1]))o.gap++;else if(!isNaN(q[0])){const d=Math.abs(q[0]-q[1])/Math.max(2,Math.min(...q));if(d>o.max)o.max=d}ed.push(q[1])}
      /* الخطوط الجاهزة عند الحد، مقابل تقاطع حقل البلاطة اللي بره مع نفس المستوى */
      const rk=ctReady(a);if(!ctI.sets.hi.tiles[rk])continue;const T=await ctLoad(rk),m=Math.pow(2,z-12),u=ctI.ext/m/256,ox=(a.x-Math.floor(a.x/m)*m)*256,oy=(a.y-Math.floor(a.y/m)*m)*256;
      for(const d of lv){const cr=[];for(let i=0;i<n;i++)if((ed[i]-d)*(ed[i+1]-d)<0)cr.push((i+(d-ed[i])/(ed[i+1]-ed[i]))*A.S);if(!cr.length)continue;const pts=[];for(const L of T.lines)if(L.d===d)for(const q of L.parts)for(let i=2;i<q.a.length;i+=2){const p0=[q.a[i-2]/u-ox,q.a[i-1]/u-oy],p1=[q.a[i]/u-ox,q.a[i+1]/u-oy],h=k==='x'||k==='X'?0:1,e=k==='x'||k==='y'?0:256;if((p0[h]-e)*(p1[h]-e)<=0&&p0[h]!==p1[h])pts.push(p0[1-h]+(p1[1-h]-p0[1-h])*(e-p0[h])/(p1[h]-p0[h]))}
        for(const c of cr){if(c<4||c>252)continue;o.n++;if(!pts.some(q=>Math.abs(q-c)<10))o.miss++}}}
    return o})()`);console.log('   z'+z,JSON.stringify(r));assert.equal(r.gap,0);assert.ok(r.max<.25,'فرق '+r.max);assert.ok(r.miss<=r.n*.3,'خطوط مقطوعة '+r.miss+' من '+r.n)}});
if(out)for(const [i,la,lo,z] of [['a',26.9025,34.05,11],['b',27.9944,33.62,12],['c',26.9025,34.0,13],['d',27.75,34.1895,12],['e',26.9025,33.985,15]]){await at(la,lo,z,3500);await b.shot(out+'/18'+i+'-border-z'+z+'.png')}
await t('ملف خطوط وملف عمق ماجوش: المكان بيترسم بالطريقة القديمة، ولما ييجوا الخريطة بتتحدّث لوحدها',async()=>{
  const k=await ev("(()=>{const f=Math.pow(2,2),p=map.project([27.33,33.72],14).divideBy(256).floor();return Math.floor(p.x/f)+'_'+Math.floor(p.y/f)})()"),dk=await ev("BM.dgKeys(dgI,27.33,33.72,27.331,33.721)[0]");
  await ev(`delete ctT['${k}'];delete dgT['${dk}'];fldMem.clear();1`);s.bad.add('data/contour-tiles/hi/'+k+'.bin');s.bad.add('data/depth-grid/depth/'+dk+'.png');await ev("fetch('data/contour-tiles/hi/"+k+".bin',{cache:'reload'}).then(()=>fetch('data/depth-grid/depth/"+dk+".png',{cache:'reload'})).then(()=>1)");
  await b.call('Network.setCacheDisabled',{cacheDisabled:true});await ev("__n.ready=__n.phone=0;1");await at(27.33,33.72,14,3000);let n=await ev("__n");assert.ok(n.phone>0,JSON.stringify(n));assert.equal(await ev(`!!(dgT['${dk}']&&dgT['${dk}'].T)`),false);assert.match(await ev("document.getElementById('mapXd').innerText"),/\d|بر/);
  s.bad.clear();await b.until(`dgT['${dk}']&&dgT['${dk}'].T&&ctT['${k}']&&ctT['${k}'].T`,45000);await ev("__n.phone=0;1");await wait(2500);n=await ev("__n");assert.equal(n.phone,0,JSON.stringify(n));await b.call('Network.setCacheDisabled',{cacheDisabled:false})});
await t('طرحة قبل ما ملف العمق يوصل: العمق بيتكمّل لوحده',async()=>{
  await ev("for(const k in dgT)delete dgT[k];for(const k in dgQ)delete dgQ[k];__gps.at(27.6,33.84);castNow().then(()=>1)");await b.until("marks.length===1&&!marks[0].nd",15000);const m=await ev("marks[0]"),x=await ev("bestDepth(27.6,33.84)");assert.ok(Math.abs(m.d-x.d)<.06);assert.equal(!!m.da,x.ap)});
await t('مفيش أخطاء في الصفحة',async()=>{assert.deepEqual(b.errs,[])});
await end(b.quit,s.stop);
