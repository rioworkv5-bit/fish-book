// صورة لشاشة «بيانات المركب» بمقاس الموبايل في متصفح حقيقي، بنفس ستايل التطبيق، من غير سيرفر ولا تسجيل دخول:
//   node tools/test-boat-data-look.mjs <tab> <صورة.png>      (tab: dev أو cap أو أي قسم تاني)
// بيعمل صفحة مؤقتة فيها ستايل index.html والشاشة، بيوصل الجهاز التجريبي شوية، وبيصوّر.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';import {pathToFileURL,fileURLToPath} from 'node:url';
const [tab='dev',shot='bd-look.png',acts='']=process.argv.slice(2);const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'..'),idx=fs.readFileSync(path.join(root,'index.html'),'utf8');
const css=idx.slice(idx.indexOf('<style>'),idx.indexOf('</style>')+8);
const page=`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${css}
<body><main id="main" style="padding:12px"></main><div id="out" hidden>running</div>
<script>window.onerror=m=>{document.getElementById('out').textContent='ERR '+m}</script>
<script src="${pathToFileURL(path.join(root,'boat-data.js')).href}"></script>
<script>const B=BoatData,cl=(a,v)=>{const b=document.createElement('button');b.dataset.bd=a;if(v)b.dataset.v=v;document.getElementById('main').appendChild(b);b.click();b.remove()};
B.rate=40;document.getElementById('main').innerHTML=B.view();cl('tab',${JSON.stringify(tab)});cl('on');
/* الخطوات تقدر تحط window.wait=1 وتشيلها لما تخلص، والصورة بتستنى لحد كده (بحد أقصى 25 ثانية) */
let w0=Date.now();setTimeout(()=>{${acts};const iv=setInterval(()=>{if(!window.wait||Date.now()-w0>25000){clearInterval(iv);setTimeout(()=>{document.getElementById('out').textContent='PASS'},700)}},200)},2500);</script>`;
const tmp=path.join(os.tmpdir(),'bd-look-'+process.pid+'.html');fs.writeFileSync(tmp,page);
try{console.log(execFileSync('node',[path.join(here,'browser-test.mjs'),tmp,path.resolve(shot)],{encoding:'utf8'}).trim())}
finally{fs.rmSync(tmp,{force:true})}
