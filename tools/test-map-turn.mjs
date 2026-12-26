// اختبار: الصليبة بتختفي لوحدها، والخريطة تفضل بالطول لما الموبايل يتقلب، وإذن البوصلة على الآيفون:  node tools/test-map-turn.mjs [مجلد-الصور]
import assert from 'node:assert/strict';import {serve,open,suite,wait} from './sea-lib.mjs';
const out=process.argv[2],s=await serve(),b=await open(),{t,end}=suite(),ev=b.ev;
const shot=async n=>{if(out){await wait(1200);await b.shot(out+'/'+n+'.png')}};
const dev=(w,h,type,angle)=>b.call('Emulation.setDeviceMetricsOverride',{width:w,height:h,screenWidth:w,screenHeight:h,deviceScaleFactor:2,mobile:true,screenOrientation:{type,angle}});
const touch=(type,p)=>b.call('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p[0],y:p[1]}]:[]});
await b.go(s.url);
/* آيفون وهمي: البوصلة بإذن، ومن دوسة، وبتيجي في webkitCompassHeading */
await ev("window.__asks=[];window.__perm='throw';window.DeviceOrientationEvent=class{static async requestPermission(){__asks.push(__perm);if(__perm==='throw')throw new Error('NotAllowedError');return __perm}};1");
await ev("Promise.all([recReady,trkReady]).then(()=>1)");
const ios=(h,acc=10)=>ev("(async()=>{for(let i=0;i<18;i++){const e=new Event('deviceorientation');e.webkitCompassHeading="+h+";e.webkitCompassAccuracy="+acc+";window.dispatchEvent(e);await new Promise(r=>setTimeout(r,95))}return 1})()");
const op=q=>ev("+getComputedStyle(document.querySelector('"+q+"')).opacity");
await t('آيفون: دوسة تبويب الخريطة بتطلب الإذن، ولو ماتحسبتش دوسة بنسأل تاني مع أول لمسة',async()=>{
  await ev("document.querySelector('nav [data-view=map]').click();1");await b.until("!!(map&&BM&&landIx)");assert.deepEqual(await ev("__asks"),['throw']);assert.equal(await ev("cmpOn"),false);
  await ev("__perm='granted';1");await touch('touchStart',[200,420]);await touch('touchEnd');await b.until("cmpOn");assert.equal(await ev("__asks.length"),2);
  await ios(85);const x=await ev("({b:document.querySelector('#mCmp b').textContent,n:document.querySelectorAll('#mCmp text').length})");assert.ok(Math.abs(parseInt(x.b)-90)<=2,JSON.stringify(x));assert.equal(x.n,4);
  /* الحروف معدولة وجوه القرص */
  const m=await ev("(()=>{const f=document.querySelector('#mCmp svg.dl').getBoundingClientRect(),cx=f.left+f.width/2,cy=f.top+f.height/2;return[...document.querySelectorAll('#mCmp text')].map(e=>{const r=e.getBoundingClientRect();return[r.left+r.width/2-cx,r.top+r.height/2-cy]})})()");
  assert.ok(m[0][0]<-12&&Math.abs(m[0][1])<6,'شمال على الشمال '+JSON.stringify(m));assert.ok(m[1][1]<-12,'الشرق فوق '+JSON.stringify(m))});
await t('بوصلة محتاجة ظبط: بيتقال',async()=>{await ev("cmpH=null;1");await ios(100,-1);assert.equal(await ev("document.querySelector('#mCmp small').textContent"),'لفّه زي 8');await ios(100)});
await t('الصليبة بتختفي بعد 4 ثواني، واللمس بيرجّعها، ومابتختفيش وصباعك على الخريطة',async()=>{
  await ev("mapSel=null;mapPin(null);mapBar();__gps.at(27.30,33.90,{});1");await ev("__gps.sail({lat:27.30,lon:33.90,brg:180,kts:6,secs:20}).then(()=>1)");await ev("map.fire('dragstart');map.panBy([90,60],{animate:false});1");
  await touch('touchStart',[200,420]);await touch('touchMove',[215,425]);await wait(4800);assert.equal(await op('.mx i'),1);await shot('60-cross-on');
  await touch('touchEnd');await wait(4700);for(const q of ['.mx i','.mx b','.mx span','.mxb'])assert.equal(await op(q),0,q);await shot('61-cross-off');
  await touch('touchStart',[200,420]);await wait(500);assert.equal(await op('.mx i'),1);await touch('touchEnd');
  await ev("meFollow=true;steerUi();1");await wait(4800);assert.equal(await op('.mx span'),1,'العمق يفضل والخريطة ماشية معاك');assert.equal(await op('.mx b'),0);await ev("meFollow=false;steerUi();1")});
for(const [type,ang,name,sc] of [['landscapePrimary',90,'شمال',(x,y,w,h)=>[y,h-x]],['landscapeSecondary',270,'يمين',(x,y,w,h)=>[w-y,x]]])
await t('الموبايل اتقلب '+name+': الخريطة تفضل بالطول، والسحب والدوس والأزرار مظبوطين',async()=>{
  const W=844,H=390;await dev(W,H,type,ang);await wait(700);
  const z=await ev("({t:turn,w:map.getSize().x,h:map.getSize().y,land:innerWidth>innerHeight})");assert.ok(z.land&&z.t===(ang===90?-90:90)&&z.w===390&&z.h>700,JSON.stringify(z));await shot('62-turn-'+ang);
  /* الزرار مكانه الحقيقي على الشاشة */
  const q=await ev("(()=>{const r=document.getElementById('mbLay').getBoundingClientRect(),l=document.getElementById('mbLay');return[r.left+r.width/2,r.top+r.height/2]})()");assert.equal(await ev(`!!document.elementFromPoint(${q[0]},${q[1]}).closest('#mbLay')`),true);
  /* دوسة على نقطة معروفة في الصفحة الملفوفة */
  await ev("mapSel=null;mapPin(null);mapBar();window.__c=null;map.once('click',e=>{__c=[e.containerPoint.x,e.containerPoint.y]});1");
  const p=sc(150,520,W,H);await touch('touchStart',p);await wait(40);await touch('touchEnd');await b.until("__c",4000);const c=await ev("__c");assert.ok(Math.abs(c[0]-150)<=2&&Math.abs(c[1]-520)<=2,JSON.stringify(c));
  /* سحب 60 لتحت: الخريطة تنزل 60 */
  await ev("mapSel=null;mapPin(null);mapBar();map.options.inertia=false;window.__o=map.getCenter();1");await touch('touchStart',sc(150,300,W,H));for(let i=1;i<=6;i++){await touch('touchMove',sc(150,300+i*10,W,H));await wait(30)}await touch('touchEnd');await wait(300);
  const d=await ev("(()=>{const q=map.latLngToContainerPoint(__o),s=map.getSize();return[q.x-s.x/2,q.y-s.y/2]})()");assert.ok(Math.abs(d[0])<=4&&d[1]>50&&d[1]<=62,JSON.stringify(d));
  await ios(85);assert.ok(Math.abs(parseInt(await ev("document.querySelector('#mCmp b').textContent"))-90)<=2);
  /* بره الخريطة: مفيش لفّ */
  await ev("go('home');1");assert.equal(await ev("turn"),0);await ev("go('map');1");assert.notEqual(await ev("turn"),0);
  await dev(390,844,'portraitPrimary',0);await wait(700);assert.equal(await ev("turn"),0);assert.equal(await ev("document.documentElement.classList.contains('turn')"),false)});
await t('مفيش أخطاء',async()=>assert.deepEqual(b.errs,[]));
await end(b.quit,s.stop);
