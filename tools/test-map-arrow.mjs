// اختبار سهم اتجاه المركب و«لف يمين / شمال» بـGPS وهمي:  node tools/test-map-arrow.mjs [مجلد-الصور]
import assert from 'node:assert/strict';import {serve,open,suite,wait} from './sea-lib.mjs';
const out=process.argv[2],s=await serve(),b=await open(),{t,end}=suite(),ev=b.ev;
const shot=async n=>{if(out){await wait(1500);await b.shot(out+'/'+n+'.png')}};
const sail=(lat,lon,brg,kts=8,secs=40)=>ev(`__gps.sail({lat:${lat},lon:${lon},brg:${brg},kts:${kts},secs:${secs}}).then(()=>1)`);
const st=()=>ev("(()=>{const e=document.querySelector('.medot'),q=document.getElementById('mSteer');return{h:e.classList.contains('h'),st:e.classList.contains('st'),rot:((meRot%360)+360)%360,line:getComputedStyle(e.querySelector('.bm')).display==='block',t:q.hidden?'':q.innerText.trim(),c:q.className}})()");
await b.go(s.url);await ev("Promise.all([recReady,trkReady]).then(()=>1)");await ev("go('map')");await b.until("!!(map&&BM&&landIx)");
const live=()=>ev("({rec:recOn(),mw:meWatch!==null,lw:liveW!==null,ws:__gps.watchers,wake:__wake.held,n:track.length,fol:meFollow})");
const near=()=>ev("Math.hypot(map.getCenter().lat-mePos.lat,map.getCenter().lng-mePos.lon)<.002");
await t('زرار مكاني: لايف من غير تسجيل. سهم مفرّغ وإنت لسه ماتحركتش، ومليان لما تمشي، ويفضل ظاهر لما تقف',async()=>{
  await ev("__gps.at(27.30,33.90,{});document.getElementById('mbLoc').click();1");await b.until("mapSel&&mapSel.t==='me'&&!!document.querySelector('.medot')");let x=await st(),l=await live();assert.ok(x.h&&!x.t&&!x.line);assert.ok(await ev("document.querySelector('.medot').classList.contains('cp')"),'واقف: السهم مفرّغ');assert.ok(l.lw&&!l.rec&&!l.mw&&l.ws===1&&l.wake===1,JSON.stringify(l));await shot('53-live-card');
  await ev("mapSel=null;mapBar();1");await sail(27.30,33.90,45);x=await st();l=await live();assert.ok(x.h&&x.line&&!x.st&&!x.t,JSON.stringify(x));assert.ok(!l.rec&&l.n===0);assert.equal(Math.round(x.rot),45);await wait(600);assert.ok(await near());await shot('54-live-moving');
  await ev("for(let i=0;i<30;i++){__clk.add(4);__gps.at(mePos.lat,mePos.lon,{speed:0})}1");x=await st();assert.ok(x.h&&!x.st&&!x.line,'واقف '+JSON.stringify(x))});
await t('حرّكت الخريطة: مايشدكش، والزرار يرجّعك. وخرجت من الخريطة: الـGPS يقف، ورجعت: يشتغل لوحده',async()=>{
  await ev("map.fire('dragstart');map.setView([26.9,34.1],12,{animate:false});1");await sail(27.31,33.91,45,8,8);assert.ok(!await near());await ev("document.getElementById('mbLoc').click();1");await wait(600);assert.ok(await near());assert.equal(await ev("mapSel"),null);
  await ev("go('home');1");let l=await live();assert.ok(!l.lw&&l.ws===0&&l.wake===0,JSON.stringify(l));await ev("go('map');1");l=await live();assert.ok(l.lw&&l.ws===1&&l.fol,JSON.stringify(l));
  await ev("__vis('hidden');1");assert.equal((await live()).ws,0);await ev("__vis('visible');1");assert.equal((await live()).ws,1);await wait(100)});
await t('وقّف اللايف: بيقف ومابيرجعش لوحده. والإذن مرفوض: بيتقال',async()=>{
  await sail(27.31,33.91,45,8,8);await ev("document.getElementById('mbLoc').click();1");await b.until("!!document.querySelector('[data-act=liveoff]')");await ev("document.querySelector('[data-act=liveoff]').click();go('home');go('map');1");await wait(100);let l=await live();assert.ok(!l.lw&&l.ws===0&&l.wake===0,JSON.stringify(l));
  await ev("__gps.deny=true;document.getElementById('mbLoc').click();1");await wait(150);assert.match(await ev("document.getElementById('mapBar').innerText"),/إذن الموقع/);assert.ok(!(await live()).lw);await ev("__gps.deny=false;mapNote='';mapBar();1")});
await t('وإنت ماشي: سهم بيلف مع المركب وخط قدامها، والسهم مابيلفش لفة كاملة عند الشمال',async()=>{
  await ev("trackToggle().then(()=>1)");await sail(27.30,33.90,90);let x=await st();assert.ok(x.h&&!x.st&&x.line);assert.equal(Math.round(x.rot),90);assert.equal(x.t,'');
  await ev("document.querySelector('.medot').style.transition='none';1");const l=await ev("(()=>{const e=document.querySelector('.medot'),a=e.querySelector('.bm').getBoundingClientRect(),m=map.getContainer().getBoundingClientRect(),q=map.latLngToContainerPoint([mePos.lat,mePos.lon]);return[a.left+a.width/2-m.left-q.x,a.top+a.height/2-m.top-q.y]})()");assert.ok(l[0]>25&&Math.abs(l[1])<3,'الشعاع ناحية الشرق '+l);
  await sail(27.30,33.905,350);const a=await ev("meRot");await sail(27.305,33.905,10);assert.ok(Math.abs(await ev("meRot")-a-20)<1)});
await ev("window.ahead=(p,br,m)=>{const k=Math.PI/180;return[p.lat+m*Math.cos(br*k)/111320,p.lon+m*Math.sin(br*k)/(111320*Math.cos(p.lat*k))]};1");
await t('نقطة متعلّمة: يمين وشمال وصح وعكس، من كل اتجاه للمركب',async()=>{
  for(const h of [0,90,180,270])for(const [off,re,c] of [[0,/^ماشي صح$/,'ok'],[40,/يمينك 40°/,''],[-40,/شمالك 40°/,''],[90,/يمينك 90°/,'bad'],[180,/عكس/,'bad']]){
    await sail(27.30,33.90,h,8,8);await ev(`(()=>{const q=ahead(mePos,${h+off},9000);mapSel={t:'pin',lat:q[0],lon:q[1]};mapBar();return 1})()`);const x=await st();assert.match(x.t,re,h+'/'+off+' '+x.t);assert.equal(x.c,c)}
  await ev("(()=>{const q=ahead(mePos,310,4000);mapSel={t:'pin',lat:q[0],lon:q[1]};mapPin(mapSel);mapBar();return 1})()");await shot('51-target')});
const route=(p=[[27.30,33.90],[27.30,33.95],[27.34,33.95]])=>ev("(async()=>{const t={id:77,name:'مسار لـ طرحة 3',at:Date.now(),p:"+JSON.stringify(p)+",nm:5,kind:'route'};trks=trks.filter(x=>x.id!==77);await trkDel(77);await trkPut(t);await trkShow(77);mapSel=null;meFollow=true;mapBar();return 1})()");
await t('مسار مفتوح: بيتبعه، ومابيقصّش اللفة، والبعد عن الخط نفسه مش عن نقطه، وليه أولوية على النقطة',async()=>{
  await route();await sail(27.30,33.92,90,8,16);let x=await st();assert.equal(x.t,'ماشي صح');assert.match(await ev("trkOffLine()"),/ماشي على/);await shot('50-route-ok');
  await sail(27.302,33.92,90,8,8);x=await st();assert.match(x.t,/يمينك/);assert.match(await ev("trkOffLine()"),/2\d0 متر/);await shot('52-route-right');
  await sail(27.30,33.946,90,8,8);assert.equal((await st()).t,'ماشي صح');
  await sail(27.30,33.94965,90,8,4);assert.match((await st()).t,/شمالك/);
  await ev("mapSel={t:'pin',lat:27.2,lon:33.95};mapBar();1");assert.match((await st()).t,/شمالك/);await ev("mapSel=null;mapBar();1");
  await sail(27.32,33.95,0,8,8);assert.equal((await st()).t,'ماشي صح');await sail(27.3398,33.95,0,8,8);assert.equal((await st()).t,'وصلت')});
await t('المركب وقفت: السهم يفضل ومفيش كلام اتجاه. والإشارة ضاعت: السهم يبقى رمادي',async()=>{
  await route();await sail(27.30,33.92,90,8,8);await ev("__clk.add(4);__gps.at(mePos.lat,mePos.lon,{speed:.1});1");let x=await st();assert.ok(x.h&&!x.st&&!x.line&&!x.t,JSON.stringify(x));
  await sail(27.30,33.92,90,8,16);assert.ok((await st()).t);await ev("__clk.add(20);1");x=await st();assert.ok(!x.line&&!x.t,JSON.stringify(x));await ev("__clk.add(20);1");x=await st();assert.ok(x.st,JSON.stringify(x))});
await t('وقف التسجيل: لو اللايف شغال السهم يكمّل من غير تسجيل، ولو مقفول يرجع نقطة',async()=>{
  await sail(27.30,33.92,90,8,8);await ev("lsSet('fishbook-gpslive','1');recStop();1");let l=await live();assert.ok(l.lw&&!l.mw&&l.ws===1&&!l.rec,JSON.stringify(l));const n=l.n;await sail(27.31,33.93,90,8,20);assert.ok((await st()).h);assert.equal((await live()).n,n);
  await ev("trackToggle().then(()=>1)");l=await live();assert.ok(l.mw&&!l.lw&&l.ws===1,JSON.stringify(l));await ev("lsSet('fishbook-gpslive','0');recStop();1");const x=await st();assert.ok(!x.h&&!x.line&&!x.t);assert.equal((await live()).ws,0)});
await t('الموبايل مابيبعتش سرعة ولا اتجاه: بنحسبهم من الحركة',async()=>{
  await ev("lsSet('fishbook-gpslive','1');liveSync();__clk.add(4);__gps.at(27.30,33.9001,{});1");await route();await ev("(()=>{for(let i=0;i<10;i++){__clk.add(5);__gps.at(27.30,33.92+i*.0002,{})}return 1})()");const x=await st();assert.ok(x.h&&!x.st,JSON.stringify(x));assert.equal(x.t,'ماشي صح')});
const ori=h=>ev("(async()=>{for(let i=0;i<18;i++){const e=new Event('deviceorientationabsolute');e.absolute=true;e.alpha=(360-("+h+"-5)+360)%360;window.dispatchEvent(e);await new Promise(r=>setTimeout(r,100))}return 1})()");
const cmp=()=>ev("(()=>{const e=document.getElementById('mCmp');return{hid:e.hidden,c:e.className,b:e.children[1].textContent,s:e.children[2].textContent,rot:((cmpRot%360)+360)%360,arrow:((meRot%360)+360)%360}})()");
await t('البوصلة: وإنت واقف بتلف مع الموبايل، وإنت ماشي مع المركب من الـGPS، وبرّه الخريطة مش شغالة',async()=>{
  await ev("recStop();lsSet('fishbook-gpslive','1');liveSync();__clk.add(4);__gps.at(27.30,33.92,{speed:0});1");let x=await cmp();assert.ok(!x.hid&&x.c==='off'&&x.b==='--'&&x.s==='من غير بوصلة',JSON.stringify(x));
  await ev("document.getElementById('mCmp').click();1");await b.until("cmpOn");await ori(120);await wait(200);x=await cmp();assert.equal(x.c,'ph');assert.ok(Math.abs(parseInt(x.b)-120)<=2,JSON.stringify(x));assert.match(x.s,/ج\.ق · الموبايل/);assert.ok(Math.abs(x.rot-240)<=2&&Math.abs(x.arrow-120)<=2,JSON.stringify(x));
  await ori(350);await wait(100);await ori(10);await wait(200);x=await cmp();assert.ok(Math.abs(x.rot-350)<=2,JSON.stringify(x));await shot('55-compass-phone');
  await sail(27.30,33.92,225,8,12);await ori(10);await wait(200);x=await cmp();assert.equal(x.c,'ph');assert.ok(Math.abs(parseInt(x.b)-10)<=2,JSON.stringify(x));assert.equal(await ev("document.querySelector('#mCmp em').textContent"),'المركب 225°');assert.equal(await ev("document.querySelector('#mCmp .bh').getAttribute('transform')"),'rotate(225 32 32)');assert.ok(Math.abs(x.arrow-225)<=1,JSON.stringify(x));await shot('56-compass-gps');
  await ev("go('home');1");assert.equal(await ev("cmpLs"),false);await ev("go('map');1");assert.equal(await ev("cmpLs"),true)});
const top=()=>ev("(()=>{const e=document.getElementById('mTop');return e.hidden?'':e.innerText.replace(/\\s+/g,' ')})()");
await t('مسار الرجوع بيتعكس لوحده وليه مسافة ووقت وصول. وزرار «اعكس الاتجاه». ومسار أوله زي آخره مابيقولش وصلت في الأول',async()=>{
  await ev("__clk.add(4);__gps.at(27.34,33.9501,{speed:0});1");await route();await sail(27.335,33.95,180,8,16);let x=await st();assert.equal(x.t,'ماشي صح');const tp=await top();assert.match(tp,/لآخر المسار 4\.\d ?ميل/);assert.match(tp,/\d\d:\d\d/);await shot('57-return');
  await ev("trkShow(77).then(()=>1)");await b.until("!!document.querySelector('[data-act=trkrev]')");await ev("mePos&&navRoute();document.querySelector('[data-act=trkrev]').click();1");await sail(27.33,33.95,180,8,8);assert.match((await st()).t,/عكس/);
  await ev("mapSel=null;__clk.add(4);__gps.at(27.30,33.9001,{speed:0});1");await route([[27.30,33.90],[27.30,33.92],[27.32,33.92],[27.30,33.9003]]);await sail(27.30,33.902,90,8,16);x=await st();assert.equal(x.t,'ماشي صح');
  await sail(27.31,33.911,225,8,16);assert.equal((await st()).t,'ماشي صح');await sail(27.3003,33.9006,225,8,8);assert.equal((await st()).t,'وصلت')});
await t('متابعة المركب مابتعيدش بناء علامات الخريطة مع كل قراية، والكارت مابيتبدّلش والصباع عليه',async()=>{
  await ev("trkOn=null;drawTrk();mapSel=null;meFollow=true;mapBar();map.setView([27.30,33.92],13,{animate:false});1");await wait(300);
  await ev("window.__n=0;window.__md=mapDetail;mapDetail=function(){window.__n++;return window.__md.apply(this,arguments)};1");
  await sail(27.30,33.92,90,8,60);await wait(700);const n=await ev("window.__n");await ev("mapDetail=window.__md;1");assert.ok(n<=1,'اتبنت '+n+' مرة');assert.ok(await ev("Math.hypot(map.getCenter().lat-mePos.lat,map.getCenter().lng-mePos.lon)<.001"),'الخريطة مش ماشية مع المركب');
  await ev("mapSel={t:'me',lat:mePos.lat,lon:mePos.lon,acc:6};mapBar();window.__k=document.querySelector('#mapBar strong');document.getElementById('mapBar').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));1");
  await sail(27.31,33.93,90,8,8);assert.ok(await ev("window.__k===document.querySelector('#mapBar strong')"),'الكارت اتبدّل والصباع عليه');
  const p0=await ev("document.querySelector('#mapBar .pos').textContent");await ev("document.getElementById('mapBar').dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));1");await wait(250);assert.notEqual(await ev("document.querySelector('#mapBar .pos').textContent"),p0);await ev("mapSel=null;mapBar();1")});
await t('مفيش أخطاء في الصفحة',async()=>assert.deepEqual(b.errs,[]));
await end(b.quit,s.stop);
