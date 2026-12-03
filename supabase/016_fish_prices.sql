-- فيش بوك: أسعار الجملة في سوق العبور. بيتشغّل مرة واحدة من SQL Editor.
-- كل يوم دالة prices (Edge Function) بتجيب صفحة أسعار السمك من موقع سوق العبور
-- (http://www.oboormarket.org.eg/prices_today.aspx) وتحطها في fish_prices.
-- fish_price_edits: تعديلات صاحب التطبيق على أي سمكة (يخفيها، يغيّر اسمها أو سعرها، يكتب ملاحظة).
-- أي حد يقدر يقرا الجدولين. الكتابة في fish_prices للسيرفر بس، وفي fish_price_edits للأدمن بس.

create table if not exists fish_prices (
  day        date    not null,            -- تاريخ الأسعار زي ما الموقع كاتبه
  name       text    not null,            -- اسم الصنف زي ما هو في الموقع
  min        numeric not null,            -- أقل سعر للكيلو (جنيه)
  max        numeric not null,            -- أعلى سعر للكيلو (جنيه)
  unit       text    not null default 'كيلو',
  pack       text    not null default '',  -- العبوة
  source     text    not null default 'obour',
  fetched_at timestamptz not null default now(),
  primary key (day, name)
);
create index if not exists fish_prices_day on fish_prices (day desc);

alter table fish_prices enable row level security;
drop policy if exists fish_prices_read on fish_prices;
create policy fish_prices_read on fish_prices for select using (true);
-- من غير policy كتابة: السيرفر بس (service role) يكتب

create table if not exists fish_price_edits (
  name       text primary key,             -- نفس الاسم اللي في fish_prices
  hide       boolean not null default false,
  show_name  text,                         -- اسم يظهر بداله (فاضي = اسم الموقع)
  min        numeric,                      -- سعر بداله (فاضي = سعر الموقع)
  max        numeric,
  note       text not null default '',
  updated_at timestamptz not null default now()
);

alter table fish_price_edits enable row level security;
drop policy if exists fish_price_edits_read on fish_price_edits;
create policy fish_price_edits_read on fish_price_edits for select using (true);
drop policy if exists fish_price_edits_admin on fish_price_edits;
create policy fish_price_edits_admin on fish_price_edits for all using (is_admin()) with check (is_admin());

-- القرش مخفي من الأول: صيده ممنوع في البحر الأحمر. صاحب التطبيق يقدر يظهّره من لوحة المالك.
insert into fish_price_edits (name, hide, note) values
  ('قرش', true, 'صيد القرش ممنوع في البحر الأحمر')
on conflict (name) do nothing;

-- كل يوم 8:00 و 12:00 UTC (10 الصبح و2 الضهر شتوي في مصر، 11 و3 صيفي).
-- المرة التانية احتياطي لو الموقع اتأخر في تحديث أسعار المزاد. الصفوف بتتحدّث مش بتتكرر.
select cron.unschedule('fishbook-prices') where exists (select 1 from cron.job where jobname = 'fishbook-prices');
select cron.schedule('fishbook-prices', '0 8,12 * * *', $$
  select net.http_post(
    url := 'https://gcsgdfcufktrjsuhfqlf.supabase.co/functions/v1/prices',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'apikey', 'sb_publishable_4zpRHgNL9r20bpUxnOrFXg_zwg1_VY-',
      'x-cron-secret', (select v from public.app_private where k = 'cron_secret')),
    body := '{"action":"fetch"}'::jsonb,
    timeout_milliseconds := 180000)
$$);
