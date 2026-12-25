// فيش بوك: التطبيق يفتح من غير نت بعد أول زيارة.
// فيه مخزنين منفصلين:
//   CACHE: ملفات التطبيق نفسه (الصفحة والكود). بيتغيّر رقمه مع كل نسخة، والقديم بيتمسح.
//   MAPC : ملفات الخريطة (data/). مابيتمسحش مع تحديث التطبيق، عشان اللي حمّل الخريطة للبحر مايلاقيهاش ضاعت.
//          كل ملف متحفظ ومعاه بصمته (x-h)، وبيتجاب من جديد بس لو القايمة (data/map-files.json) بتقول إنه اتغيّر.
// بيانات الجو (Open-Meteo) مش بتتحفظ هنا، التطبيق بيحفظها بنفسه في localStorage.
const CACHE = 'fishbook-v73';
const MAPC = 'fishbook-map-1'; // نفس الاسم في index.html
const LIST = 'data/map-files.json';
const FILES = ['./', './index.html', './yasser-faq.js', './prices.js', './fish-guide.js', './boat-map.js', './boat-data.js', './boat-rules.js', './i18n-en.js', './' + LIST, './manifest.webmanifest', './icons/icon-192.png', './icons/badge-96.png', './vendor/leaflet/leaflet.js', './vendor/leaflet/leaflet.css', './vendor/leaflet/images/layers.png', './vendor/leaflet/images/layers-2x.png', './vendor/leaflet/images/marker-icon.png', './vendor/leaflet/images/marker-icon-2x.png', './vendor/leaflet/images/marker-shadow.png'];
// في البحر الشبكة بتبقى موجودة وميتة: مانستناش أكتر من كده لو فيه نسخة محفوظة
const WAIT_CODE = 4000, WAIT_DATA = 25000;

self.addEventListener('install', e => {
  // cache:'reload' عشان مانحفظش نسخة قديمة من كاش المتصفح جوه نسخة جديدة
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      // ملفات الخريطة اللي النسخ القديمة كانت حافظاها مع الكود: ننقلها لمخزن الخريطة بدل ما تضيع
      .then(async ks => {
        try {
          const m = await caches.open(MAPC);
          for (const k of ks.filter(k => k.indexOf('fishbook-v') === 0)) {
            const c = await caches.open(k);
            for (const q of await c.keys()) {
              const n = q.url.split(/[?#]/)[0];
              if (n.indexOf(self.registration.scope + 'data/') !== 0 || n.endsWith(LIST)) continue;
              if (!(await m.match(n))) { const r = await c.match(q); if (r) await m.put(n, r); }
              if (k === CACHE) await c.delete(q);
            }
          }
        } catch (x) {}
        return ks;
      })
      // مخازن فيش بوك القديمة بس، والخريطة بتفضل
      .then(ks => Promise.all(ks.filter(k => k.indexOf('fishbook-') === 0 && k !== CACHE && k !== MAPC).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// الإشعارات: السيرفر بيبعت {title, body, url}
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || 'فيش بوك', {
    body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/badge-96.png', dir: 'rtl', lang: 'ar', data: { url: d.url || './' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const u = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if (c.url.indexOf(self.registration.scope) === 0) { c.navigate(u); return c.focus(); }
    return self.clients.openWindow(u);
  }));
});

const timed = (url, opt, ms) => { const a = new AbortController(), t = setTimeout(() => a.abort(), ms); return fetch(url, Object.assign({ signal: a.signal }, opt)).finally(() => clearTimeout(t)); };

/* ---------- ملفات الخريطة ---------- */
let listMem = null, listAt = 0;
async function mapList() {
  if (listMem && Date.now() - listAt < 60000) return listMem;
  try { const r = await caches.match('./' + LIST, { cacheName: CACHE }); if (r) { listMem = (await r.json()).files; listAt = Date.now(); } } catch (x) {}
  return listMem;
}
async function digest(buf, name) {
  if (!self.crypto || !crypto.subtle) return '';
  let b = new Uint8Array(buf); if (name.endsWith('.json')) b = b.filter(x => x !== 13);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 12);
}
async function mapFile(e, name) {
  const key = self.registration.scope + 'data/' + name, c = await caches.open(MAPC), hit = await c.match(key), L = await mapList(), want = L && L[name];
  // محفوظ ومش متغيّر: من الموبايل على طول، من غير ما نسأل النت خالص
  if (hit && (!want || hit.headers.get('x-h') === want[1])) return hit;
  try {
    const r = await timed(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }, hit ? WAIT_CODE : WAIT_DATA);
    if (!r.ok) throw new Error('http ' + r.status);
    const buf = await r.arrayBuffer(), type = r.headers.get('Content-Type') || 'application/octet-stream';
    e.waitUntil(digest(buf, name).then(h => c.put(key, new Response(buf.slice(0), { headers: { 'Content-Type': type, 'x-h': h } }))).catch(() => {}));
    return new Response(buf, { headers: { 'Content-Type': type } });
  } catch (x) { return hit || Response.error(); }
}

/* ---------- ملفات التطبيق ---------- */
let slowTill = 0; // النت طلع بطيء على فتح الصفحة: باقي ملفاتها من نفس النسخة المحفوظة، عشان ماتتخلطش نسختين
async function codeFile(e, nav) {
  const saved = () => caches.open(CACHE).then(c => c.match(e.request).then(r => r || c.match(e.request, { ignoreSearch: true }))).then(r => r || (nav ? caches.open(CACHE).then(c => c.match('./index.html')) : undefined));
  // نسأل الموقع كل مرة على آخر نسخة (no-cache)، عشان المتصفح ميفتحش نسخة قديمة من الكاش بتاعه بعد تحديث
  const net = fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => {
    if (r.ok) {
      const copy = r.clone(), u = new URL(e.request.url);
      // الصفحة بتتحفظ من غير اللي بعد علامة الاستفهام: لينك النقطة فيه مكان، ومش لازم يتخزن
      e.waitUntil(caches.open(CACHE).then(c => c.put(nav ? u.origin + u.pathname : e.request, copy)).catch(() => {}));
    }
    return r;
  });
  net.catch(() => {});
  if (!nav && Date.now() < slowTill) { const s = await saved(); if (s) return s; }
  let t; const late = new Promise(ok => { t = setTimeout(() => ok(null), WAIT_CODE); });
  try { const r = await Promise.race([net, late]); if (r) return r; } catch (x) { /* مفيش نت */ } finally { clearTimeout(t); }
  const s = await saved();
  if (s) { if (nav) slowTill = Date.now() + 30000; return s; }
  return net.catch(() => Response.error());
}

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), scope = self.registration.scope;
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.href.indexOf(scope) !== 0) return;
  if (u.searchParams.has('dl')) return; // زرار «حمّل الخريطة للبحر» بيجيب من الموقع نفسه وبيحفظ بإيده
  const rel = decodeURIComponent(u.href.slice(scope.length).split(/[?#]/)[0]);
  if (rel.indexOf('data/') === 0 && rel !== LIST) { e.respondWith(mapFile(e, rel.slice(5))); return; }
  // الصوت: ملفات كبيرة وبتتطلب على حتت، فالمتصفح يجيبها بنفسه لو فيه نت
  if (e.request.headers.has('range')) return;
  const nav = e.request.mode === 'navigate';
  if (nav || rel === LIST || /(^|\/|\.html|\.js|\.css|\.webmanifest)$/.test(rel)) { e.respondWith(codeFile(e, nav)); return; }
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok && r.status === 200) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {})); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
