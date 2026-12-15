-- فيش بوك: تسجيل السمك اللي بتشوفه وإنت على الخريطة (شرايف، نواجل، ...). بيتشغّل مرة واحدة من SQL Editor.
-- كل صف = صياد شاف نوع سمك في مكان معيّن. الصف بيتسجّل بالمكان والعمق ونوع القاع اللي التطبيق شايفه وقتها.
-- الخصوصية: كل صياد بيقرا صفوفه بس. الإدارة بتقرا الكل عشان الداتابيز. مفيش جدول عام.

create table if not exists fish_sightings (
  id         bigint generated always as identity primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fish       text not null check (char_length(fish) between 1 and 40),
  lat        double precision not null check (lat between -90 and 90),
  lon        double precision not null check (lon between -180 and 180),
  hab        text check (hab is null or char_length(hab) <= 20),   -- نوع القاع زي ما التطبيق شايفه: reef, edge, holes, sand ...
  depth      real check (depth is null or depth between 0 and 2000), -- متر تحت سطح المية
  at         timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists fish_sightings_user on fish_sightings (user_id, at desc);

alter table fish_sightings enable row level security;

drop policy if exists fish_sightings_read on fish_sightings;
create policy fish_sightings_read on fish_sightings for select using (user_id = auth.uid() or is_admin());

-- الصياد يسجّل باسمه بس، وبوقت قريب من دلوقتي (عشان محدش يسجّل بتاريخ قديم أو جاي)
drop policy if exists fish_sightings_insert on fish_sightings;
create policy fish_sightings_insert on fish_sightings for insert with check (
  user_id = auth.uid()
  and at between now() - interval '1 day' and now() + interval '10 minutes'
);

drop policy if exists fish_sightings_delete on fish_sightings;
create policy fish_sightings_delete on fish_sightings for delete using (user_id = auth.uid() or is_admin());

grant select, insert, delete on fish_sightings to authenticated;
