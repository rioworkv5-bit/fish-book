// اختبار سوبر كاست (الجو كل ساعة):  node tools/test-super.mjs [مجلد-الصور]     بيانات الجو هنا وهمية، من غير نت
import assert from 'node:assert/strict';import {serve,open,suite,wait} from './sea-lib.mjs';
const out=process.argv[2],s=await serve(),b=await open(),{t,end}=suite(),ev=b.ev;
await b.go(s.url);await wait(1500);
/* جو وهمي: 5 أيام، كل ساعة رقم معروف */
await ev(`window.__wx=()=>{const T=[],q=n=>String(n).padStart(2,'0'),z=new Date();for(let d=0;d<5;d++)for(let h=0;h<24;h++){const x=new Date(z.getFullYear(),z.getMonth(),z.getDate()+d);T.push(iso(x)+'T'+q(h)+':00')}
 const f=g=>T.map((_,i)=>g(i%24,Math.floor(i/24)));const H={time:T};WX_MODELS.forEach((m,k)=>{H['wind_speed_10m_'+m]=f((h,d)=>8+h/2+d*3+(k-2));H['wind_gusts_10m_'+m]=f((h,d)=>12+h/2+d*3);H['wind_direction_10m_'+m]=f(h=>(330+h*2)%360);H['temperature_2m_'+m]=f(h=>18+h/4);H['pressure_msl_'+m]=f(()=>1016)});
 loadLive=async()=>{};applyLive({hourly:H},{hourly:{time:T,wave_height:f((h,d)=>h===6?null:.4+h/20+d/10)},utc_offset_seconds:7200});applyLive=()=>{};live='ok';liveAt=Date.now();lsSet('fishbook-tour','1');sel=iso(new Date());go('home')};__wx();1`);
const n=()=>ev("document.querySelectorAll('.tbl .row.wx').length"),txt=i=>ev("document.querySelectorAll('.tbl .row.wx')["+i+"].innerText.replace(/\\s+/g,' ')"),html=i=>ev("document.querySelectorAll('.tbl .row.wx')["+i+"].outerHTML"),pick=v=>ev("document.querySelector('[data-act=super][data-v=\""+v+"\"]').click();1");
await t('مش ظاهر لأي حد غير حساب المالك، حتى لو الاختيار محفوظ على الموبايل',async()=>{await ev("supOn=true;render();1");assert.equal(await ev("document.querySelectorAll('[data-act=super]').length"),0);assert.equal(await ev("document.querySelectorAll('.tbl .row.wx').length"),8);
  await ev("me={is_admin:false};supWho();render();1");assert.equal(await ev("document.querySelectorAll('[data-act=super]').length"),0);
  await ev("supOn=false;me={is_admin:true};supWho();render();1");assert.equal(await ev("lsGet('fishbook-superok','0')"),'1');await ev("me=null;render();1");assert.equal(await ev("document.querySelectorAll('[data-act=super]').length"),2)});
await t('الجدول العادي زي ما هو، والاختيار ظاهر فوقه',async()=>{assert.equal(await ev("document.querySelectorAll('.tbl .row.wx').length"),8);assert.equal(await ev("document.querySelectorAll('[data-act=super]').length"),2);1});
const old=[];for(let i=0;i<8;i++)old.push(await html(i));
if(out){await ev("document.querySelector('.supseg').scrollIntoView({block:'start'});1");await wait(500);await b.shot(out+'/26-weather-normal.png')}
await t('سوبر كاست: 24 صف، وصف الساعة هو نفس صف الجدول القديم بالحرف',async()=>{await pick(1);assert.equal(await n(),24);
  const noPr=h=>h.replace(/<small aria-label[^]*?<\/small>/,'');for(let i=0;i<8;i++)assert.equal(noPr(await html(2+i*3)),noPr(old[i]));
  assert.match(await txt(10),/^10 ص 13 .*0\.9 م/);assert.match(await txt(6),/—/);assert.ok(await ev("document.documentElement.scrollWidth<=390"));assert.equal(await ev("lsGet('fishbook-super','0')"),'1')});
if(out){await ev("document.querySelector('.supseg').scrollIntoView({block:'start'});1");await wait(500);await b.shot(out+'/26-superforecast.png')}
await t('يوم بعيد من غير بيانات مابيقعش',async()=>{await ev("(()=>{const x=new Date();x.setDate(x.getDate()+40);sel=iso(x);render()})();1");await ev("sel=iso(new Date());render();1")});
await t('الرجوع للعادي بيرجّع نفس الجدول القديم',async()=>{await pick(0);assert.equal(await n(),8);for(let i=0;i<8;i++)assert.equal(await html(i),old[i])});
await t('الخروج من الحساب بيخفيه',async()=>{await ev("me=null;supWho();render();1");assert.equal(await ev("document.querySelectorAll('[data-act=super]').length+lsGet('fishbook-superok','0')"),'00')});
await t('الإنجليزي: مفيش كلام عربي في الجدول',async()=>{await ev("supOn=true;me={is_admin:true};supWho();lang='en';enSync();1");await b.until("enOn");await wait(500);const x=await ev("document.querySelector('.supseg').innerText+[...document.querySelectorAll('.tbl .row.wx')].map(e=>e.innerText).join(' ')");assert.ok(!/[\u0621-\u064A]/.test(x),x.slice(0,300));});
await t('مفيش أخطاء في الصفحة',async()=>{assert.deepEqual(b.errs,[])});
await end(b.quit,s.stop);
