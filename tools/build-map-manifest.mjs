// قايمة ملفات الخريطة (data/map-files.json): حجم كل ملف وبصمته، عشان «حمّل الخريطة للبحر» يتأكد إن كل ملف وصل كامل،
// وعشان sw.js يعرف الملف المحفوظ عند المستخدم قديم ولا لأ. لازم تتشغّل بعد أي تغيير في data/:
//   node tools/build-map-manifest.mjs          يكتب القايمة
//   node tools/build-map-manifest.mjs --check  يتأكد إنها مظبوطة (من غير كتابة)
// ملفات json بتتحسب من غير حرف \r، عشان جت على ويندوز بيزوّده ومش موجود على الموقع. نفس الحساب في index.html وsw.js.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT='data/map-files.json';
/* contour-tiles/lo مش مستعملة في التطبيق، فمش بتتحمل */
const skip=p=>p===OUT||/\/\.[^/]*$/.test(p)||/\.md$/.test(p)||p.startsWith('data/contour-tiles/lo/');
const walk=d=>fs.readdirSync(path.join(root,d),{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(d+'/'+e.name):[d+'/'+e.name]);
const files={};
for(const p of walk('data').filter(p=>!skip(p)).sort()){let b=fs.readFileSync(path.join(root,p));if(p.endsWith('.json'))b=Buffer.from(b.filter(x=>x!==13));
  files[p.slice(5)]=[b.length,crypto.createHash('sha256').update(b).digest('hex').slice(0,12)]}
const v=crypto.createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0,8),txt=JSON.stringify({v,files});
const n=Object.keys(files).length,mb=(Object.values(files).reduce((a,f)=>a+f[0],0)/1048576).toFixed(1);
if(process.argv.includes('--check')){const now=fs.existsSync(path.join(root,OUT))?fs.readFileSync(path.join(root,OUT),'utf8').trim():'';const ok=now===txt;console.log((ok?'PASS':'FAIL القايمة قديمة، شغّل node tools/build-map-manifest.mjs')+' '+n+' ملف '+mb+' ميجا');process.exit(ok?0:1)}
fs.writeFileSync(path.join(root,OUT),txt);console.log('اتكتبت',OUT,n,'ملف',mb,'ميجا','v='+v,(txt.length/1024).toFixed(0)+'KB');
