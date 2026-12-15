// بيبني data/habitat/: نوع القاع تحت كل خلية 50 متر، من أطلس ألن للشعاب (Allen Coral Atlas، CC BY 4.0).
// نفس شبكة data/atlas بالظبط (index.json فيه cell و x0 و y1 و tile)، فالتطبيق بيقرا الاتنين بنفس الطريقة.
// التشغيل:  node tools/build-habitat.mjs E:/fishbook-atlas/reed-see/Geomorphic-Map_geomorphic.geojson E:/fishbook-atlas/reed-see/benthic.geojson
// الملفات كبيرة (400 و630 ميجا) فبتتقري حتة حتة، من غير JSON.parse للملف كله.
// كود كل خلية (لون رمادي في PNG):
//   0 مفيش  1 شعب  2 حرف الشعب  3 صخر ودبش  4 رملة  5 حشايش  6 رملة وطين
// الترتيب لما خلية فيها أكتر من حاجة: حرف الشعب (من شكل الشعب) الأول، بعده نوع القاع، بعده شكل الشعب.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const [geoFile, benFile] = process.argv.slice(2);
if (!geoFile || !benFile) { console.log('محتاج ملف geomorphic وملف benthic'); process.exit(2); }
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const I = JSON.parse(fs.readFileSync(path.join(root, 'data/atlas/index.json'), 'utf8'));
const { cell, x0, y1, tile, w, h } = I;

const GEO = { 'Reef Slope': 2, 'Sheltered Reef Slope': 2, 'Back Reef Slope': 2, 'Reef Crest': 1, 'Outer Reef Flat': 1, 'Inner Reef Flat': 1,
  'Terrestrial Reef Flat': 1, 'Reef Flat': 1, 'Plateau': 3, 'Shallow Lagoon': 4, 'Deep Lagoon': 6 };
const BEN = { 'Coral/Algae': 1, 'Rock': 3, 'Rubble': 3, 'Sand': 4, 'Seagrass': 5, 'Microalgal Mats': 6 };

const geo = new Uint8Array(w * h), ben = new Uint8Array(w * h);

/* بيملا الخلايا اللي نصها جوه المضلع (قاعدة زوجي/فردي على كل الحلقات). مضلع أصغر من خلية بياخد الخلية اللي فيها نصه. */
function fillPoly(rings, code, G) {
  let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
  for (const r of rings) for (const p of r) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0]; }
  const r0 = Math.max(0, Math.ceil((y1 - maxY) / cell - 0.5)), r1 = Math.min(h - 1, Math.floor((y1 - minY) / cell - 0.5));
  let any = false;
  for (let r = r0; r <= r1; r++) {
    const lat = y1 - (r + 0.5) * cell, xs = [];
    for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i], b = ring[j];
      if ((a[1] > lat) !== (b[1] > lat)) xs.push(a[0] + (lat - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const c0 = Math.max(0, Math.ceil((xs[k] - x0) / cell - 0.5)), c1 = Math.min(w - 1, Math.floor((xs[k + 1] - x0) / cell - 0.5));
      for (let c = c0; c <= c1; c++) { G[r * w + c] = code; any = true; }
    }
  }
  if (!any) {
    const c = Math.floor(((minX + maxX) / 2 - x0) / cell), r = Math.floor((y1 - (minY + maxY) / 2) / cell);
    if (c >= 0 && c < w && r >= 0 && r < h && !G[r * w + c]) G[r * w + c] = code;
  }
}

/* قراية الملف حتة حتة: بيدوّر على "class":"..." وبعده geometry، وبيقرا مصفوفة الإحداثيات لحد ما الأقواس تتقفل */
async function scan(file, table, G) {
  const fd = fs.openSync(file, 'r'), size = fs.statSync(file).size, CH = 1 << 24;
  let buf = '', pos = 0, n = 0, skipped = {};
  const cls = /"class":\s*"([^"]+)"\s*\},\s*"geometry":\s*\{\s*"type":\s*"(\w+)",\s*"coordinates":\s*/g;
  const b = Buffer.alloc(CH);
  while (true) {
    let m; cls.lastIndex = 0; let consumed = 0;
    while ((m = cls.exec(buf))) {
      const start = m.index + m[0].length; let depth = 0, i = start;
      for (; i < buf.length; i++) { const ch = buf.charCodeAt(i); if (ch === 91) depth++; else if (ch === 93) { depth--; if (depth === 0) break; } }
      if (i >= buf.length) { consumed = m.index; break; }
      const code = table[m[1]];
      if (code) {
        const co = JSON.parse(buf.slice(start, i + 1));
        if (m[2] === 'Polygon') fillPoly(co, code, G); else if (m[2] === 'MultiPolygon') for (const p of co) fillPoly(p, code, G);
      } else skipped[m[1]] = (skipped[m[1]] || 0) + 1;
      n++; consumed = i + 1; cls.lastIndex = i + 1;
    }
    if (consumed === 0 && !m) consumed = Math.max(0, buf.length - 200);
    buf = buf.slice(consumed);
    if (pos >= size) break;
    const got = fs.readSync(fd, b, 0, CH, pos); pos += got;
    buf += b.toString('utf8', 0, got);
    if (n % 50000 < 2000) process.stdout.write(`\r${path.basename(file)}: ${Math.round(pos / size * 100)}% (${n})   `);
  }
  fs.closeSync(fd);
  console.log(`\n${path.basename(file)}: ${n} مضلع`, Object.keys(skipped).length ? 'متساب: ' + JSON.stringify(skipped) : '');
}

/* PNG رمادي 8 بت */
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = b => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function png(px, tw, th) {
  const raw = Buffer.alloc((tw + 1) * th); for (let y = 0; y < th; y++) { raw[y * (tw + 1)] = 0; px.copy(raw, y * (tw + 1) + 1, y * tw, (y + 1) * tw); }
  const hd = Buffer.alloc(13); hd.writeUInt32BE(tw, 0); hd.writeUInt32BE(th, 4); hd[8] = 8; hd[9] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

await scan(geoFile, GEO, geo);
await scan(benFile, BEN, ben);

const out = path.join(root, 'data/habitat'); fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (f.endsWith('.png')) fs.unlinkSync(path.join(out, f));
const tiles = {}, count = new Array(7).fill(0);
for (let tr = 0; tr * tile < h; tr++) for (let tc = 0; tc * tile < w; tc++) {
  const tw = Math.min(tile, w - tc * tile), th = Math.min(tile, h - tr * tile), px = Buffer.alloc(tw * th); let nz = 0;
  for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
    const i = (tr * tile + y) * w + tc * tile + x, g = geo[i], bn = ben[i];
    const v = g === 2 ? 2 : bn || g;
    if (v) { px[y * tw + x] = v; nz++; count[v]++; }
  }
  if (nz) { const k = tr + '_' + tc; fs.writeFileSync(path.join(out, k + '.png'), png(px, tw, th)); tiles[k] = nz; }
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({ v: 1, cell, x0, y1, tile, w, h,
  codes: { 1: 'شعب', 2: 'حرف الشعب', 3: 'صخر ودبش', 4: 'رملة', 5: 'حشايش', 6: 'رملة وطين' },
  source: 'Allen Coral Atlas: Geomorphic + Benthic maps (CC BY 4.0), 50 m', tiles }));
console.log('بلاطات:', Object.keys(tiles).length, 'خلايا لكل نوع:', count.slice(1).join(' / '));
