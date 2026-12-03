// فيش بوك: قراءة صفحة أسعار السمك من موقع سوق العبور (prices_today.aspx) وتحويلها لصفوف.
// كل صف في الصفحة شكله: «كيلو <الاسم> من سعر : <أقل> الى سعر : <أعلى> العبوة: <العبوة> شاهد منحى السعر».
// التاريخ مكتوب «تاريخ اليوم : 12/1/2026». الموقع بيكتبه شهر/يوم في الغالب، فبنختار القراية
// الأقرب لتاريخ النهارده (ومش في المستقبل بأكتر من يوم).

export function pageText(html) {
  return String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ");
}

const toEn = (s) => String(s).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
const iso = (y, m, d) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export function siteDay(text, now = new Date()) {
  const m = toEn(text).match(/تاريخ اليوم\s*:\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return null;
  const a = +m[1], b = +m[2], y = +m[3];
  const cands = [];
  if (a >= 1 && a <= 12 && b >= 1 && b <= 31) cands.push(iso(y, a, b)); // شهر/يوم
  if (b >= 1 && b <= 12 && a >= 1 && a <= 31) cands.push(iso(y, b, a)); // يوم/شهر
  const t = now.getTime();
  const ok = cands.filter((c) => Date.parse(c + "T00:00:00Z") <= t + 36 * 3600e3);
  const pool = ok.length ? ok : cands;
  pool.sort((x, z) => Math.abs(Date.parse(x) - t) - Math.abs(Date.parse(z) - t));
  return pool[0] ?? null;
}

export function parseRows(text) {
  const t = toEn(text);
  const re = /كيلو\s+(.+?)\s+من سعر\s*:\s*([\d.]+)\s*الى سعر\s*:\s*([\d.]+)\s*العبوة\s*:\s*(.*?)\s*شاهد منحى السعر/g;
  const rows = [], seen = new Set();
  let m;
  while ((m = re.exec(t))) {
    const name = m[1].trim(), min = +m[2], max = +m[3];
    if (!name || !isFinite(min) || !isFinite(max) || seen.has(name)) continue;
    seen.add(name);
    rows.push({ name, min: Math.min(min, max), max: Math.max(min, max), unit: "كيلو", pack: m[4].trim() });
  }
  return rows;
}

export function parsePage(html, now = new Date()) {
  const text = pageText(html);
  return { day: siteDay(text, now), rows: parseRows(text) };
}
