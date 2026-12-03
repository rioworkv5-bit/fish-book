-- فيش بوك: ملاحظات الصيادين عن التوقيفة («التيار وقف دلوقتي»). بيتشغّل مرة واحدة من SQL Editor.
-- كل صف = صياد في منطقة قال إن التيار وقف دلوقتي. off_min = الفرق بالدقايق بين وقت الملاحظة وأقرب توقيفة
-- التطبيق كان حاسبها (موجب = التيار وقف بعدها). التطبيق بياخد وسيط الملاحظات لكل منطقة ويظبط بيه التوقيفة.
-- الخصوصية: الصفوف نفسها محدش بيقراها غير صاحبها. الكل بيقرا من الـ view slack_stats اللي فيها المنطقة والوقت والفرق بس،
-- من غير مين اللي سجّل، عشان محدش يعرف صياد معيّن كان فين وإمتى.
-- (رقم 017 محجوز لـ 017_family_link.draft.sql)

create table if not exists slack_reports (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  area       text not null check (length(area) between 2 and 30),
  at         timestamptz not null,
  off_min    int  not null check (off_min between -240 and 240),
  grp        text not null default '' check (length(grp) <= 2),
  v          int  not null default 1,           -- نسخة طريقة الحساب: لو الطريقة اتغيرت الملاحظات القديمة متتخلطش بالجديدة
  created_at timestamptz not null default now()
);
create index if not exists slack_reports_area on slack_reports (area, v, at desc);
create index if not exists slack_reports_user on slack_reports (user_id, created_at desc);

alter table slack_reports enable row level security;

drop policy if exists slack_reports_own_read on slack_reports;
create policy slack_reports_own_read on slack_reports for select using (user_id = auth.uid() or is_admin());

-- ملاحظة واحدة كل 20 دقيقة لكل صياد، ووقتها لازم يكون دلوقتي (مش ملاحظة قديمة أو جاية)
drop policy if exists slack_reports_insert on slack_reports;
create policy slack_reports_insert on slack_reports for insert with check (
  user_id = auth.uid()
  and at between now() - interval '10 minutes' and now() + interval '10 minutes'
  and not exists (select 1 from slack_reports r where r.user_id = auth.uid() and r.created_at > now() - interval '20 minutes')
);

drop policy if exists slack_reports_admin_delete on slack_reports;
create policy slack_reports_admin_delete on slack_reports for delete using (is_admin());

-- اللي الكل بيقراه: من غير user_id
create or replace view slack_stats as
  select area, at, off_min, grp, v from slack_reports;
revoke all on slack_stats from public;
grant select on slack_stats to anon, authenticated;
