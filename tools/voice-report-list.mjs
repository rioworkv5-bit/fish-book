// قايمة الجمل اللي ياسر بيقولها في "تقرير البحر" و"اسمع حالة الجو".
// كل جملة بتتسجّل مرة واحدة بالصوت المصري (VoiceTut، المتكلم Youssef) في audio/rep/<id>.mp3
// والتطبيق بيركّب الجمل ورا بعض على حسب جو اليوم (repClips في index.html).
// تشغيل: node tools/voice-report-list.mjs  → بيطبع القايمة JSON
const ONES=['صفر','واحد','اتنين','تلاتة','أربعة','خمسة','ستة','سبعة','تمانية','تسعة','عشرة','حداشر','اتناشر','تلتاشر','أربعتاشر','خمستاشر','ستاشر','سبعتاشر','تمنتاشر','تسعتاشر'];
const TENS={20:'عشرين',30:'تلاتين',40:'أربعين',50:'خمسين',60:'ستين',70:'سبعين',80:'تمانين',90:'تسعين'};
export const num=n=>n===100?'مية':n<20?ONES[n]:n%10?ONES[n%10]+' و'+TENS[n-n%10]:TENS[n];
const AREAS={hurghada:'الغردقة',giftun:'الجفتون',gouna:'الجونة',tawila:'طويلة',gubal:'جوبال',gemsa:'الجمشة',rasgharib:'راس غارب',zaafarana:'الزعفرانة',shadwan:'شدوان',safaga:'سفاجا',quseir:'القصير',marsaalam:'مرسى علم'};
const MOONS={mahaq:'محاق',hilal1:'هلال أول الشهر',tarbi1:'تربيع أول',ahdab1:'أحدب متزايد',badr:'بدر',ahdab2:'أحدب متناقص',tarbi2:'تربيع أخير',hilal2:'هلال آخر الشهر'};
export const MOON_IDS=Object.fromEntries(Object.entries(MOONS).map(([k,v])=>[v,k]));
const BEST={dawn:'الفجر',morning:'الصبح',noon:'الضهر',asr:'العصر',dusk:'المغرب',night:'بالليل'};
export function list(){
  const L=[];const add=(id,text)=>L.push({id,text});
  for(const [k,v] of Object.entries(AREAS))add('area-'+k,'تقرير البحر في '+(k==='gubal'?'جُوبَل':v)+'.');
  add('v-go','اطلع، البحر كويس النهارده.');add('v-warn','خلي بالك النهارده.');add('v-no','بلاش النهارده.');
  add('why-wind','عشان الرياح عالية.');add('why-wave','عشان الموج عالي.');add('why-windwave','عشان الرياح والموج عاليين.');add('why-score','عشان مؤشر الصيد وَاطِي.');
  for(let n=0;n<=45;n++)add('wind-'+n,n===0?'الرياح في النهار هادية خالص.':n===1?'الرياح في النهار حوالي عقدة واحدة.':n===2?'الرياح في النهار حوالي عقدتين.':'الرياح في النهار حوالي '+num(n)+(n<=10?' عُقد.':' عقدة.'));
  add('wave-0','والموج هادي، أقل من نص متر.');add('wave-1','والموج حوالي نص متر.');add('wave-2','والموج حوالي متر.');add('wave-3','والموج حوالي متر ونص.');add('wave-4','والموج عالي، أكتر من متر ونص.');
  for(let n=0;n<=100;n++)add('score-'+n,'مؤشر الصيد '+num(n)+' في المية.');
  add('fasad','والنهارده فساد.');add('hamal','والنهارده حمل.');
  for(const [k,v] of Object.entries(BEST)){add('best1-'+k,'أحسن وقت للصيد '+v+'.');add('best2-'+k,'وكمان '+v+'.')}
  add('best-none','مفيش ساعات ننصح بيها النهارده عشان الرياح.');
  for(const [k,v] of Object.entries(MOONS))add('moon-'+k,'القمر النهارده '+v+'.');
  add('kind-dark','والليلة ضلمة، من غير قمر.');add('kind-lit','والليلة مقمرة.');add('kind-part','والقمر طالع جزء من الليل.');
  add('end','ده من توقعات الجو، والريّس هو اللي يقرر في البحر.');
  return L;
}
if(process.argv[1]&&process.argv[1].endsWith('voice-report-list.mjs'))console.log(JSON.stringify(list(),null,1));
