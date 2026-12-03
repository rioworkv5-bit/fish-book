/* خطوات لـ test-map-look.mjs: مكانين معلّمين «من خبرتي» (أسماء تجريبية)، وموقع وسرعة تجريبيين عشان الشريط اللي فوق */
(async()=>{
  const c=map.getCenter(),add=(n,t,dy,dx,d)=>{const r=BM.validKnown({name:n,type:t,depth:d,own:true,lat:c.lat+dy,lon:c.lng+dx});if(!r.ok)throw new Error(r.err);r.v.id+=Math.round(Math.random()*1e6);known.push(r.v);return r.v};
  known=[];const a=add('تجربة: بير','well',.012,-.01,36),b=add('تجربة: حافة','edge',-.008,.014,''),e=add('تجربة: طرحة','spot',.02,.02,18);
  BM.saveKnown(known);drawMarks();
  /* موقع وسرعة تجريبيين (مش GPS حقيقي) */
  mePos={lat:c.lat-.03,lon:c.lng-.02};meSpd=7.4;meWatch=-1;
  mapPin(null);mapSel={t:'known',id:a.id};mapBar();fetchDepth(a);
  await new Promise(r=>setTimeout(r,600));mapBar();
  return {top:document.getElementById('mTop').innerText.replace(/\s+/g,' '),bar:document.getElementById('mapBar').innerText.slice(0,200)};
})()
