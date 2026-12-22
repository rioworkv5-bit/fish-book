// بيبني data/land.json (اليابس بالظبط) من خط الساحل بتاع OpenStreetMap، وبيقص خطوط الأعماق اللي في data/contours.json
// عند الساحل عشان مفيش خط عمق يترسم على البر.
// المصدر: خط الساحل natural=coastline من Overpass (نفس منطقة build-map-data.mjs وأوسع شوية):
//   [out:json][timeout:240];way["natural"="coastline"](24.4,32.8,28.4,36.1);out geom;
//   (بتاريخ 2026-12-03 الملف كان 5.3 ميجا، 546 طريق، 82,743 نقطة)
// والمية اللي جوه البر (البحيرات والمراسي زي الجونة) من natural=water، عشان تفضل مية:
//   [out:json][timeout:180];(way["natural"="water"](24.5,32.9,28.3,36.0);relation["natural"="water"](24.5,32.9,28.3,36.0););out geom;
//   (بتاريخ 2026-12-03 الملف كان 1.3 ميجا، 442 مساحة)
// التشغيل:  node tools/build-land.mjs <coast.json> [data] [water.json]
// الناتج: اليابس متقطع مربعات 0.1 درجة (حوالي 11 كم)، كل مربع فيه حلقات اليابس اللي جواه بس.
// كده الموبايل بيرسم ويختبر المربعات اللي على الشاشة بس، مش الساحل كله.
// OSM بيرسم خط الساحل واليابس على شماله (لو ماشي على الخط). ده اللي بيخلينا نقفل الحلقات صح.
import fs from 'node:fs';
import path from 'node:path';

const [coastFile, outArg, waterFile] = process.argv.slice(2);
const outDir = path.resolve(outArg || 'data'); fs.mkdirSync(outDir, { recursive: true });
// منطقة الطلب (أوسع) ومنطقة الخريطة (اللي بنكتبها)
// BOX=x0,y0,x1,y1 يغيّر المنطقة. MERGE=1 يضم المنطقة الجديدة على land.json الموجود بدل ما يستبدله (كده اتضاف خليج السويس والعقبة 2026-12-22:
//   BOX=32.2,28.3,36.0,30.1 MERGE=1، والمية اللي غرب 32.9 تحت 28.3 كلها صحرا فبتتعلّم يابس)
const [bx0, by0, bx1, by1] = (process.env.BOX || '32.9,24.5,36.0,28.3').split(',').map(Number);
const B = { x0: bx0, y0: by0, x1: bx1, y1: by1 }, R = { x0: bx0 - 0.1, y0: by0 - 0.1, x1: bx1 + 0.1, y1: by1 + 0.05 };
const CELL = 0.1, Q = 1e5;

/* ---------- 1) لمّ الطرق في سلاسل ---------- */
const ways = JSON.parse(fs.readFileSync(coastFile, 'utf8')).elements.filter(e => e.type === 'way' && e.geometry && e.geometry.length > 1)
  .map(e => e.geometry.map(p => [p.lon, p.lat]));
const key = p => p[0].toFixed(7) + ',' + p[1].toFixed(7);
const byStart = new Map();
ways.forEach((w, i) => byStart.set(key(w[0]), i));
const used = new Uint8Array(ways.length), chains = [];
for (let i = 0; i < ways.length; i++) {
  if (used[i]) continue;
  // نرجع لورا لحد أول السلسلة
  let s = i, guard = 0;
  for (;;) { const prev = ways.findIndex((w, j) => !used[j] && j !== s && key(w[w.length - 1]) === key(ways[s][0])); if (prev < 0 || prev === i || ++guard > ways.length) break; s = prev; }
  let cur = ways[s].slice(); used[s] = 1;
  for (;;) { const n = byStart.get(key(cur[cur.length - 1])); if (n == null || used[n]) break; used[n] = 1; cur = cur.concat(ways[n].slice(1)); }
  chains.push(cur);
}
const closed = c => key(c[0]) === key(c[c.length - 1]);
console.log('chains:', chains.length, 'closed:', chains.filter(closed).length);

/* ---------- 2) قص السلاسل المفتوحة على حدود R ---------- */
const inR = p => p[0] > R.x0 && p[0] < R.x1 && p[1] > R.y0 && p[1] < R.y1;
function hit(a, b) { // نقطة تقاطع الخط من a (جوه) لـ b (بره) مع حدود R
  let t = 1;
  const dx = b[0] - a[0], dy = b[1] - a[1];
  if (dx < 0) t = Math.min(t, (R.x0 - a[0]) / dx); if (dx > 0) t = Math.min(t, (R.x1 - a[0]) / dx);
  if (dy < 0) t = Math.min(t, (R.y0 - a[1]) / dy); if (dy > 0) t = Math.min(t, (R.y1 - a[1]) / dy);
  const p = [a[0] + dx * t, a[1] + dy * t];
  // نلزقها على الحد بالظبط
  const e = 1e-9; if (Math.abs(p[0] - R.x0) < e) p[0] = R.x0; if (Math.abs(p[0] - R.x1) < e) p[0] = R.x1; if (Math.abs(p[1] - R.y0) < e) p[1] = R.y0; if (Math.abs(p[1] - R.y1) < e) p[1] = R.y1;
  return p;
}
const rings = [], pieces = []; let broken = 0;
for (const c of chains) {
  if (closed(c) && c.every(inR)) { rings.push(c); continue; }
  if (!closed(c) && inR(c[0]) && inR(c[c.length - 1])) { broken++; continue; } // ساحل ناقص في OSM: بنسيبه
  // نبدأ من نقطة بره عشان كل قطعة تبدأ وتخلص على الحد
  let start = c.findIndex(p => !inR(p)); if (start < 0) { rings.push(c); continue; }
  const seq = closed(c) ? c.slice(start, -1).concat(c.slice(0, start + 1)) : c.slice(start);
  let cur = null;
  for (let i = 0; i < seq.length; i++) {
    const p = seq[i], q = seq[i - 1];
    if (inR(p)) { if (!cur) cur = [hit(p, q)]; cur.push(p); }
    else if (cur) { cur.push(hit(q, p)); pieces.push(cur); cur = null; }
  }
  if (cur) broken++; // السلسلة خلصت جوه R من غير ما تكمل: ناقصة
}
console.log('closed rings:', rings.length, 'pieces:', pieces.length, 'broken chains skipped:', broken);


/* ---------- 3) نقفل القطع بالمشي على حدود R عكس عقارب الساعة (اليابس على الشمال) ---------- */
const W = R.x1 - R.x0, H = R.y1 - R.y0, PER = 2 * (W + H);
const tOf = p => p[1] === R.y0 ? p[0] - R.x0 : p[0] === R.x1 ? W + p[1] - R.y0 : p[1] === R.y1 ? W + H + R.x1 - p[0] : 2 * W + H + R.y1 - p[1];
const CORNERS = [[W, [R.x1, R.y0]], [W + H, [R.x1, R.y1]], [2 * W + H, [R.x0, R.y1]], [0, [R.x0, R.y0]]];
const ends = pieces.map((p, i) => ({ i, ts: tOf(p[0]), te: tOf(p[p.length - 1]) }));
const done = new Uint8Array(pieces.length);
const fwd = (a, b) => { let d = b - a; while (d < 0) d += PER; return d; };
for (const s of ends) {
  if (done[s.i]) continue;
  let ring = [], cur = s, ok = false;
  for (let guard = 0; guard <= pieces.length; guard++) {
    done[cur.i] = 1; ring = ring.concat(pieces[cur.i]);
    let best = null, bd = Infinity;
    for (const o of ends) { const d = fwd(cur.te, o.ts); if (d < bd) { bd = d; best = o; } }
    CORNERS.map(([ct, cp]) => [fwd(cur.te, ct), cp]).filter(([d]) => d > 0 && d < bd).sort((a, b) => a[0] - b[0]).forEach(([, cp]) => ring.push(cp));
    if (best.i === s.i) { ok = true; break; }
    if (done[best.i]) break;
    cur = best;
  }
  if (!ok) { console.log('ring did not close, skipped'); continue; }
  ring.push(ring[0]); rings.push(ring);
}
console.log('land rings:', rings.length);

/* ---------- 4) تبسيط خفيف (حوالي 2 متر) وتقطيع على مربعات 0.1 درجة ---------- */
function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]], t2 = tol * tol;
  while (st.length) {
    const [a, b] = st.pop(); let mx = 0, mi = -1;
    const ax = pts[a][0], ay = pts[a][1], dx = pts[b][0] - ax, dy = pts[b][1] - ay, len = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      let px = pts[i][0] - ax, py = pts[i][1] - ay, d;
      if (len === 0) d = px * px + py * py;
      else { const u = Math.max(0, Math.min(1, (px * dx + py * dy) / len)); px -= u * dx; py -= u * dy; d = px * px + py * py; }
      if (d > mx) { mx = d; mi = i; }
    }
    if (mx > t2) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
// Sutherland–Hodgman: حلقة (ممكن تكون مقعرة) جوه مستطيل
function clipRect(ring, x0, y0, x1, y1) {
  let pts = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring.slice();
  const edges = [[p => p[0] >= x0, (a, b) => [x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0])]],
    [p => p[0] <= x1, (a, b) => [x1, a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0])]],
    [p => p[1] >= y0, (a, b) => [a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0]],
    [p => p[1] <= y1, (a, b) => [a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]), y1]]];
  for (const [inside, cut] of edges) {
    if (!pts.length) break; const out = [];
    for (let i = 0; i < pts.length; i++) { const a = pts[(i + pts.length - 1) % pts.length], b = pts[i];
      if (inside(b)) { if (!inside(a)) out.push(cut(a, b)); out.push(b); } else if (inside(a)) out.push(cut(a, b)); }
    pts = out;
  }
  return pts;
}
const area = r => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
function pack(pts) { const out = []; let px = 0, py = 0; for (const [x, y] of pts) { const ix = Math.round(x * Q), iy = Math.round(y * Q); if (out.length && ix === px && iy === py) continue; out.push(ix - px, iy - py); px = ix; py = iy; } return out; }
const simple = rings.map(r => simplify(r, 0.00002)).filter(r => r.length >= 4);
const bbox = r => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of r) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } return [a, b, c, d]; };
const boxes = simple.map(bbox);
const NX = Math.round((B.x1 - B.x0) / CELL), NY = Math.round((B.y1 - B.y0) / CELL), cells = {};
let npts = 0, full = 0;
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
  const x0 = B.x0 + i * CELL, y0 = B.y0 + j * CELL, x1 = x0 + CELL, y1 = y0 + CELL, out = [];
  simple.forEach((r, k) => { const b = boxes[k]; if (b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) return;
    const c = clipRect(r, x0, y0, x1, y1); if (c.length >= 3 && Math.abs(area(c)) > 1e-10) out.push(c); });
  if (!out.length) continue;
  // مربع يابس كله: علامة 1 بدل الحلقة
  if (out.length === 1 && Math.abs(Math.abs(area(out[0])) - CELL * CELL) < 1e-9) { cells[i + ':' + j] = 1; full++; continue; }
  cells[i + ':' + j] = out.map(r => { const p = pack(r); npts += p.length / 2; return p; });
}
/* المية جوه البر: البحيرات والمراسي والقنوات. بنسيب الخزانات والنافورات وحمامات الزينة والبرك الصغيرة (أقل من 1500 متر مربع). */
const water = {}; let nw = 0, wpts = 0;
if (waterFile) {
  const SKIP = /^(reservoir|reflecting_pool|fountain|wastewater|pond|basin|swimming_pool)$/;
  const els = JSON.parse(fs.readFileSync(waterFile, 'utf8')).elements, polys = [];
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  function stitch(ws) { const out = [], pool = ws.map(w => w.slice()); while (pool.length) { let cur = pool.pop(), grew = true;
    while (grew && !same(cur[0], cur[cur.length - 1])) { grew = false; for (let i = 0; i < pool.length; i++) { const w = pool[i], e = cur[cur.length - 1];
      if (same(w[0], e)) cur = cur.concat(w.slice(1)); else if (same(w[w.length - 1], e)) cur = cur.concat(w.slice(0, -1).reverse()); else continue; pool.splice(i, 1); grew = true; break; } }
    if (same(cur[0], cur[cur.length - 1])) out.push(cur); } return out; }
  for (const e of els) { const t = e.tags || {}; if (SKIP.test(t.water || '')) continue;
    if (e.type === 'way' && e.geometry) { const r = e.geometry.map(p => [p.lon, p.lat]); if (same(r[0], r[r.length - 1])) polys.push(r); }
    else if (e.type === 'relation') stitch((e.members || []).filter(m => m.type === 'way' && m.geometry && m.role !== 'inner').map(m => m.geometry.map(p => [p.lon, p.lat]))).forEach(r => polys.push(r)); }
  const m2 = r => Math.abs(area(r)) * 111320 * 111320 * Math.cos(r[0][1] * Math.PI / 180);
  const wr = polys.filter(r => m2(r) >= 1500).map(r => simplify(r, 0.00002)).filter(r => r.length >= 4), wb = wr.map(bbox);
  nw = wr.length;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x0 = B.x0 + i * CELL, y0 = B.y0 + j * CELL, x1 = x0 + CELL, y1 = y0 + CELL, out = [];
    wr.forEach((r, k) => { const b = wb[k]; if (b[2] < x0 || b[0] > x1 || b[3] < y0 || b[1] > y1) return; const c = clipRect(r, x0, y0, x1, y1); if (c.length >= 3 && Math.abs(area(c)) > 1e-10) out.push(c); });
    if (out.length && cells[i + ':' + j]) water[i + ':' + j] = out.map(r => { const p = pack(r); wpts += p.length / 2; return p; });
  }
  console.log('inland water areas:', nw, 'in', Object.keys(water).length, 'cells,', wpts, 'pts');
}
const fresh = { q: Q, cell: CELL, x0: B.x0, y0: B.y0, nx: NX, ny: NY, src: 'OpenStreetMap coastline + water (2026-12-03)', cells, water };
let land = fresh;
if (process.env.MERGE) {
  const old = JSON.parse(fs.readFileSync(path.join(outDir, 'land.json'), 'utf8')), i0 = Math.round((old.x0 - B.x0) / CELL), j0 = Math.round((B.y0 - old.y0) / CELL);
  if (i0 < 0 || j0 !== old.ny) throw new Error('MERGE: المنطقة الجديدة لازم تبدأ فوق القديمة على طول');
  land = { ...old, x0: B.x0, nx: Math.max(NX, old.nx + i0), ny: old.ny + NY, src: 'OpenStreetMap coastline + water (2026-12-03, north 2026-12-22)', cells: {}, water: {} };
  const sh = (o, d, di, dj) => { for (const k in o) { const [i, j] = k.split(':').map(Number); d[(i + di) + ':' + (j + dj)] = o[k]; } };
  sh(old.cells, land.cells, i0, 0); sh(old.water || {}, land.water, i0, 0); sh(cells, land.cells, 0, j0); sh(water, land.water, 0, j0);
  for (let j = 0; j < old.ny; j++) for (let i = 0; i < i0; i++) land.cells[i + ':' + j] = 1;
  Object.keys(cells).forEach(k => delete cells[k]); Object.assign(cells, land.cells); Object.keys(water).forEach(k => delete water[k]); Object.assign(water, land.water); B.y0 = old.y0;
}
fs.writeFileSync(path.join(outDir, 'land.json'), JSON.stringify(land));
console.log('land cells:', Object.keys(cells).length, '(all land:', full + ')', npts, 'pts,', (fs.statSync(path.join(outDir, 'land.json')).size / 1024 | 0) + ' KB');

/* ---------- 5) قص خطوط الأعماق عند الساحل ---------- */
const unpk = (a, q) => { const o = []; let x = 0, y = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; o.push([x / q, y / q]); } return o; };
const cellRings = {}, waterRings = {}; for (const k in cells) cellRings[k] = cells[k] === 1 ? 1 : cells[k].map(a => unpk(a, Q)); for (const k in water) waterRings[k] = water[k].map(a => unpk(a, Q));
const pip = (rs, x, y) => { let inside = false; for (const r of rs) for (let a = 0, b = r.length - 1; a < r.length; b = a++) { const [xa, ya] = r[a], [xb, yb] = r[b]; if ((ya > y) !== (yb > y) && x < (xb - xa) * (y - ya) / (yb - ya) + xa) inside = !inside; } return inside; };
function onLand(x, y) {
  const k = Math.floor((x - B.x0) / CELL) + ':' + Math.floor((y - B.y0) / CELL), c = cellRings[k];
  if (!c) return false; if (c !== 1 && !pip(c, x, y)) return false;
  return !(waterRings[k] && pip(waterRings[k], x, y));
}
const cf = path.join(outDir, 'contours.json');
if (fs.existsSync(cf)) {
  const c = JSON.parse(fs.readFileSync(cf, 'utf8')); let cut = 0, before = 0, after = 0;
  const edge = (a, b) => { let lo = 0, hi = 1; for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2, p = [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m]; if (onLand(p[0], p[1])) hi = m; else lo = m; } return [a[0] + (b[0] - a[0]) * lo, a[1] + (b[1] - a[1]) * lo]; };
  const pk4 = pts => { const out = []; let px = 0, py = 0; for (const [x, y] of pts) { const ix = Math.round(x * c.q), iy = Math.round(y * c.q); if (out.length && ix === px && iy === py) continue; out.push(ix - px, iy - py); px = ix; py = iy; } return out; };
  for (const lv in c.levels) {
    const res = [];
    for (const a of c.levels[lv]) {
      const pts = unpk(a, c.q); before++; // [lon,lat]: build-map-data بيكتب x=lon الأول
      let cur = [];
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], l = onLand(p[0], p[1]);
        if (!l) { if (!cur.length && i > 0) cur.push(edge(p, pts[i - 1])); cur.push(p); }
        else if (cur.length) { cur.push(edge(pts[i - 1], p)); if (cur.length > 1) res.push(cur); cur = []; cut++; }
        else if (i === 0) cut++;
      }
      if (cur.length > 1) res.push(cur);
    }
    c.levels[lv] = res.map(pk4).filter(k => k.length >= 4); after += c.levels[lv].length;
  }
  c.clip = 'OSM coastline';
  fs.writeFileSync(cf, JSON.stringify(c));
  console.log('contours clipped at the coast:', before, '->', after, 'lines,', cut, 'cuts,', (fs.statSync(cf).size / 1024 | 0) + ' KB');
}
