// بيعلّم الشعب الكبيرة (تقريب للشعب اللي فيها جحور للسمك الكبير).
// الأطلس مش فيه معلومات عن الجحور، فبنقول: الحواف (كود 2) اللي متصلة بمجموعة شعب كبيرة، المجموعة فيها أكتر من --min خلية (كل خلية 50 م).
// الحواف في الشعب الصغيرة أو المفردة بتفضل كود 2، والشعب الناعمة (المسطحات، كود 1) متتغيرش.
// التشغيل:  node tools/tag-big-reefs.mjs --min 400 --dry   (يطبع الأرقام بس)
//           node tools/tag-big-reefs.mjs --min 400           (يكتب الكود 7 في data/habitat)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const minIx = args.indexOf('--min');
const MIN = minIx >= 0 ? Number(args[minIx + 1]) : 400;
const CODE = 7;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'data/habitat');
const I = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
const { tile, w, h } = I;
const ntr = Math.ceil(h / tile), ntc = Math.ceil(w / tile);

/* ---------- PNG قراية (8 بت، لون رمادي) ---------- */
function readPng(file) {
  const b = fs.readFileSync(file);
  let p = 8, pw = 0, ph = 0; const idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString('latin1', p + 4, p + 8), data = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { pw = data.readUInt32BE(0); ph = data.readUInt32BE(4); if (data[8] !== 8 || data[9] !== 0) throw new Error('png غير مدعوم: ' + file); }
    else if (type === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), out = new Uint8Array(pw * ph);
  for (let y = 0; y < ph; y++) {
    const f = raw[y * (pw + 1)], o = y * (pw + 1) + 1;
    for (let x = 0; x < pw; x++) {
      const v = raw[o + x], a = x ? out[y * pw + x - 1] : 0, bb = y ? out[(y - 1) * pw + x] : 0, c = x && y ? out[(y - 1) * pw + x - 1] : 0;
      let r;
      if (f === 0) r = v;
      else if (f === 1) r = v + a;
      else if (f === 2) r = v + bb;
      else if (f === 3) r = v + ((a + bb) >> 1);
      else { const pp = a + bb - c, pa = Math.abs(pp - a), pb = Math.abs(pp - bb), pc = Math.abs(pp - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? bb : c); }
      out[y * pw + x] = r & 255;
    }
  }
  return { w: pw, h: ph, px: out };
}

/* ---------- PNG كتابة (نفس المكتبة اللي في build-habitat.mjs) ---------- */
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = b => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
function writePng(px, tw, th) {
  const raw = Buffer.alloc((tw + 1) * th);
  for (let y = 0; y < th; y++) { raw[y * (tw + 1)] = 0; Buffer.from(px.buffer, px.byteOffset + y * tw, tw).copy(raw, y * (tw + 1) + 1); }
  const hd = Buffer.alloc(13); hd.writeUInt32BE(tw, 0); hd.writeUInt32BE(th, 4); hd[8] = 8; hd[9] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/* ---------- كل الخلايا في مصفوفة واحدة ---------- */
const keys = Object.keys(I.tiles);
const TOFF = new Int32Array(ntr * ntc).fill(-1), TW = new Int32Array(ntr * ntc), TH = new Int32Array(ntr * ntc);
const parts = []; let total = 0;
for (const k of keys) {
  const [tr, tc] = k.split('_').map(Number), t = tr * ntc + tc, im = readPng(path.join(dir, k + '.png'));
  TOFF[t] = total; TW[t] = im.w; TH[t] = im.h; total += im.px.length; parts.push(im.px);
}
const PX = new Uint8Array(total);
{ let o = 0; for (const p of parts) { PX.set(p, o); o += p.length; } }
parts.length = 0;

function gidx(r, c) {
  if (r < 0 || c < 0 || r >= h || c >= w) return -1;
  const t = Math.floor(r / tile) * ntc + Math.floor(c / tile), o = TOFF[t];
  if (o < 0) return -1;
  return o + (r % tile) * TW[t] + (c % tile);
}
const isReef = v => v === 1 || v === 2;

/* ---------- مجموعات الشعب المتصلة (4 جيران) ---------- */
const LAB = new Int32Array(total);
const sizes = [0];
const stack = new Int32Array(total * 2);
// كل خلية في مصفوفة PX بتتحول لـ (r,c): بنمر على كل مربع tile واحد واحد
for (let tr = 0; tr < ntr; tr++) for (let tc = 0; tc < ntc; tc++) {
  const t = tr * ntc + tc, o = TOFF[t]; if (o < 0) continue;
  for (let y = 0; y < TH[t]; y++) for (let x = 0; x < TW[t]; x++) {
    const i = o + y * TW[t] + x;
    if (!isReef(PX[i]) || LAB[i]) continue;
    const id = sizes.length; sizes.push(0);
    let sp = 0; stack[sp++] = tr * tile + y; stack[sp++] = tc * tile + x; LAB[i] = id;
    while (sp > 0) {
      const c = stack[--sp], r = stack[--sp];
      sizes[id]++;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dr, nc = c + dc, j = gidx(nr, nc);
        if (j >= 0 && !LAB[j] && isReef(PX[j])) { LAB[j] = id; stack[sp++] = nr; stack[sp++] = nc; }
      }
    }
  }
}

/* ---------- تقرير الأحجام ---------- */
const comps = sizes.length - 1;
const sorted = sizes.slice(1).sort((a, b) => b - a);
const bins = [50, 100, 200, 400, 1000, 4000];
console.log('مجموعات شعب:', comps, '· أكبر 5:', sorted.slice(0, 5).join(', '));
for (const b of bins) {
  const n = sorted.filter(s => s >= b).length, cells = sorted.filter(s => s >= b).reduce((a, s) => a + s, 0);
  console.log(`  >= ${b} خلية (${(b * 0.0025).toFixed(2)} كم²): ${n} مجموعة، ${cells} خلية من ${sorted.reduce((a, s) => a + s, 0)}`);
}
const tagged = [];
let changed = 0;
for (let i = 0; i < total; i++) if (PX[i] === 2 && LAB[i] && sizes[LAB[i]] >= MIN) { changed++; }
console.log(`الحواف اللي هتتعلّم ككود ${CODE} (المجموعة >= ${MIN} خلية): ${changed}`);
if (dry) { console.log('dry run: مفيش ملفات اتكتبت.'); process.exit(0); }

/* ---------- كتابة الكود 7 ورسم الـ PNG اللي اتغيّر ---------- */
for (let i = 0; i < total; i++) if (PX[i] === 2 && LAB[i] && sizes[LAB[i]] >= MIN) PX[i] = CODE;
for (const k of keys) {
  const [tr, tc] = k.split('_').map(Number), t = tr * ntc + tc, o = TOFF[t], n = TW[t] * TH[t];
  const px = PX.subarray(o, o + n);
  fs.writeFileSync(path.join(dir, k + '.png'), writePng(px, TW[t], TH[t]));
  tagged.push(k);
}
I.codes = { ...I.codes, [CODE]: 'شعب كبيرة بجحور' };
fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(I));
console.log(`اتكتب: ${tagged.length} ملف PNG، و index.json اتحدّث.`);
