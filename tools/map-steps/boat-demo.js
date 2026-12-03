/* خطوات لـ test-map-look.mjs: 3 رحلات تجريبية من boat-data.js (أعماق مصطنعة) → دمج → على الخريطة، وبعدين يدوس على مربع */
(async()=>{
  if(!window.BoatData)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='boat-data.js?v=5';s.onload=ok;s.onerror=no;document.head.appendChild(s)});
  const B=BoatData,tr=[1,2,3].map(n=>({boat:'b'+n,pts:B.cleanTrip(B.demoTrip(n).points,{install:{tdM:0,offM:0},tide:()=>0}).pts}));
  const cells=B.mergeDepths(tr);bmShowBoat(cells,'demo');
  await new Promise(r=>setTimeout(r,1500));
  const pick=boatSet.cells.findIndex(c=>c.conf==='high')>=0?boatSet.cells.findIndex(c=>c.conf==='high'):0,c=boatSet.cells[pick];
  map.setView([c.lat,c.lon],16,{animate:false});bmSync();
  mapPin(null);mapSel={t:'bcell',i:pick,lat:c.lat,lon:c.lon};mapBar();
  return {cells:cells.length,shown:boatSet.cells.length,high:boatSet.cells.filter(x=>x.conf==='high').length,bar:document.getElementById('mapBar').innerText.slice(0,160)};
})()
