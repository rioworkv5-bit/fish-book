-- فيش بوك: لينك الأهل. *** مسودة: ماتتشغلش لسه ***
-- الملف ده لسه ماتجربش على قاعدة بيانات، واسمه فيه draft عشان مايتشغلش بالغلط. بيحتاج 016_boat_data يكون اتشغل قبله.
--
--   boat_family_links  لينك لكل رحلة منشورة: رمز عشوائي طويل بيتعمل على الموبايل، وصالح لحد آخر يوم بعد الرحلة
--   family_link_status الدالة الوحيدة اللي اللينك بيقرا منها، ومن غير تسجيل دخول
--
-- الخصوصية: اللينك بيرجع حالة بس (آخر خبر من المركب إمتى، والرحلة خلصت ولا لأ). مفيش مكان ولا عمق ولا طرحات ولا أسماء.
-- اللي يعمل اللينك: اللي نشر الرحلة (المنظم)، أو صاحب المركب، أو الريس بتاعه.

create table boat_family_links (
  token      text primary key check (token ~ '^[a-z2-9]{16,64}$'),
  trip_id    bigint not null references trips on delete cascade,
  created_by uuid not null references profiles on delete cascade default auth.uid(),
  expires_at timestamptz not null,
  revoked    boolean not null default false,
  created_at timestamptz not null default now()
);
create index boat_family_links_trip on boat_family_links (trip_id);

create function family_link_can(p_trip bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from trips t where t.id = p_trip
                 and (t.publisher_id = auth.uid() or boat_data_can(t.boat_id)))
$$;

alter table boat_family_links enable row level security;
create policy boat_family_links_read on boat_family_links for select using (family_link_can(trip_id));
create policy boat_family_links_add on boat_family_links for insert with check (
  created_by = auth.uid() and family_link_can(trip_id)
  and expires_at <= (select (t.start_date + t.days + 1)::timestamptz + interval '1 day' from trips t where t.id = trip_id));
create policy boat_family_links_revoke on boat_family_links for update using (family_link_can(trip_id)) with check (family_link_can(trip_id));

-- الحالة للأهل. أي حد معاه الرمز يقدر يناديها، ومابترجعش غير الوقت والحالة.
create function family_link_status(p_token text)
returns table (last_seen timestamptz, trip_over boolean, expires_at timestamptz)
language sql stable security definer set search_path = public as $$
  select (select max(c.t1) from boat_tracks k join boat_track_chunks c on c.track_id = k.id
           where k.boat_id = t.boat_id and c.t1 >= t.start_date::timestamptz and c.t1 < (t.start_date + t.days + 1)::timestamptz),
         current_date > t.start_date + t.days - 1,
         l.expires_at
  from boat_family_links l join trips t on t.id = l.trip_id
  where l.token = p_token and not l.revoked and l.expires_at > now() and t.status = 'open'
$$;

revoke execute on function family_link_can(bigint), family_link_status(text) from public;
grant execute on function family_link_can(bigint) to authenticated;
grant execute on function family_link_status(text) to anon, authenticated;
