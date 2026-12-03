// فيش بوك: أسعار الجملة في سوق العبور. Edge Function اسمها prices، و Verify JWT مقفول عليها.
// الطلبات (POST JSON):
//   {action:"fetch"}            يجيب أسعار السمك من موقع سوق العبور ويحفظها في fish_prices. محتاج الهيدر x-cron-secret
//   {action:"fetch", dry:true}  نفس الكلام من غير حفظ ومن غير الرقم السري: بيرجّع اللي لقاه (للتجربة)
// الموقع ASP.NET قديم وبطيء: لازم نفتح الصفحة الرئيسية الأول ونحتفظ بالكوكيز، وبعدين نضغط زرار
// "الأسماك" (postback) فيحوّلنا على prices_today.aspx بنفس الجلسة.
import { createClient } from "npm:@supabase/supabase-js@2";
import { parsePage } from "./parse.js";

const BASE = "http://www.oboormarket.org.eg/";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SECRET_KEY") ?? "",
  { auth: { persistSession: false } },
);

const UA = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36";

// بيجيب صفحة أسعار السمك كـ HTML
async function fetchFishPage(perRequestMs: number): Promise<string> {
  const jar = new Map<string, string>();
  const keep = (r: Response) => {
    for (const c of r.headers.getSetCookie?.() ?? []) {
      const kv = c.split(";")[0], i = kv.indexOf("=");
      if (i > 0) jar.set(kv.slice(0, i).trim(), kv.slice(i + 1));
    }
  };
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const go = async (url: string, init: RequestInit = {}) => {
    const r = await fetch(url, {
      ...init,
      redirect: "manual",
      signal: AbortSignal.timeout(perRequestMs),
      headers: { "User-Agent": UA, ...(init.headers ?? {}), ...(jar.size ? { Cookie: cookie() } : {}) },
    });
    keep(r);
    return r;
  };

  let r = await go(BASE + "Default.aspx");
  const home = await r.text();
  if (!r.ok) throw new Error("home " + r.status);
  const form = new URLSearchParams();
  for (const n of ["__VIEWSTATE", "__VIEWSTATEGENERATOR", "__EVENTVALIDATION"]) {
    const m = home.match(new RegExp('id="' + n + '" value="([^"]*)"'));
    if (m) form.set(n, m[1]);
  }
  if (!form.has("__VIEWSTATE")) throw new Error("no viewstate");
  form.set("ctl00$ContentPlaceHolder1$ImageButton4.x", "10");
  form.set("ctl00$ContentPlaceHolder1$ImageButton4.y", "10");

  r = await go(BASE + "Default.aspx", {
    method: "POST",
    body: form,
    headers: { "Content-Type": "application/x-www-form-urlencoded", Referer: BASE + "Default.aspx" },
  });
  await r.body?.cancel();
  const loc = r.headers.get("location");
  if (!loc) throw new Error("no redirect (" + r.status + ")");
  r = await go(new URL(loc, BASE).toString());
  const page = await r.text();
  if (!r.ok) throw new Error("prices " + r.status);
  return page;
}

async function fetchWithRetry() {
  const started = Date.now();
  let last = "";
  for (let i = 0; i < 2; i++) {
    try {
      const page = await fetchFishPage(55000);
      const got = parsePage(page);
      if (got.rows.length && got.day) return { ...got, tries: i + 1, ms: Date.now() - started };
      last = "parsed 0 rows";
    } catch (e) {
      last = String((e as Error)?.message ?? e);
    }
    if (Date.now() - started > 70000) break; // مفيش وقت لمحاولة تانية
  }
  throw new Error(last);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action !== "fetch") return json({ error: "unknown action" }, 400);
    const dry = body.dry === true;
    if (!dry) {
      const { data } = await db.from("app_private").select("v").eq("k", "cron_secret").maybeSingle();
      if (!data?.v || req.headers.get("x-cron-secret") !== data.v) return json({ error: "forbidden" }, 403);
    }
    const got = await fetchWithRetry();
    if (dry) return json({ ok: true, dry: true, day: got.day, count: got.rows.length, tries: got.tries, ms: got.ms, rows: got.rows });
    const now = new Date().toISOString();
    const { error } = await db.from("fish_prices").upsert(
      got.rows.map((x) => ({ day: got.day, ...x, source: "obour", fetched_at: now })),
      { onConflict: "day,name" },
    );
    if (error) throw new Error("save: " + error.message);
    return json({ ok: true, day: got.day, count: got.rows.length, tries: got.tries, ms: got.ms });
  } catch (e) {
    return json({ ok: false, error: String((e as Error)?.message ?? e) }, 502);
  }
});
