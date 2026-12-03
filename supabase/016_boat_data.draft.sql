-- فيش بوك: بيانات المركب (قرايات الجهاز). *** مسودة: ماتتشغلش لسه ***
-- الملف ده لسه ماتجربش على قاعدة بيانات، واسمه فيه draft عشان مايتشغلش بالغلط.
-- لما الجهاز الحقيقي ييجي والشكل يثبت، يتراجع ويتسمى 016_boat_data.sql ويتشغل مرة واحدة بعد 015.
--
--   boat_tracks        رحلة مسجلة من جهاز المركب (رقمها بيتعمل على الموبايل عشان الرفع يتكرر من غير تكرار)
--   boat_track_chunks  القرايات في حزم (دقيقة في الحزمة). كل قراية: [وقت بالمللي ثانية، خط عرض، خط طول، عمق، حرارة، سرعة، اتجاه]
--   boat_track_push    دالة الرفع: تتنادى مرة لكل حزمة، ولو نفس الحزمة اتبعتت تاني مابيحصلش حاجة
--
-- الخصوصية: المسار والأعماق بتاعة مركب بيشوفها صاحب المركب والريس بتاعه بس. مفيش قراءة عامة.
-- أي طبقة مجمعة للكل (أعماق، حرارة، تيار) هتتعمل بعدين في دوال منفصلة من غير اسم المركب.

create table boat_tracks (
  id          uuid primary key,
  boat_id     bigint not null references boats on delete cascade,
  recorded_by uuid not null references profiles on delete cascade,
  started_at  timestamptz not null,
  ended_at    timestamptz not null,
  points      int not null default 0 check (points >= 0),
  created_at  timestamptz not null default now()
);
create index boat_tracks_boat on boat_tracks (boat_id, started_at desc);

create table boat_track_chunks (
  track_id uuid not null references boat_tracks on delete cascade,
  seq      int  not null check (seq >= 0),
  t0       timestamptz not null,
  t1       timestamptz not null check (t1 >= t0),
  n        int  not null check (n between 1 and 120),
  pts      jsonb not null check (jsonb_typeof(pts) = 'array' and jsonb_array_length(pts) = n and length(pts::text) <= 20000),
  primary key (track_id, seq)
);

-- مين له حق على بيانات المركب: صاحبها أو الريس بتاعها
create function boat_data_can(p_boat bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from boats b where b.id = p_boat
                 and (coalesce(b.owner_id, b.created_by) = auth.uid() or b.captain_id = auth.uid()))
$$;

alter table boat_tracks enable row level security;
alter table boat_track_chunks enable row level security;
create policy boat_tracks_read on boat_tracks for select using (boat_data_can(boat_id));
create policy boat_track_chunks_read on boat_track_chunks for select using (
  exists (select 1 from boat_tracks t where t.id = track_id and boat_data_can(t.boat_id)));
-- مفيش policy للكتابة: الكتابة من الدالة اللي تحت بس

create function boat_track_push(p_track uuid, p_boat bigint, p_seq int, p_t0 timestamptz, p_t1 timestamptz, p_pts jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_n int; v_new int;
begin
  if auth.uid() is null or not boat_data_can(p_boat) then raise exception 'not_allowed'; end if;
  v_n := jsonb_array_length(p_pts);
  insert into boat_tracks (id, boat_id, recorded_by, started_at, ended_at)
    values (p_track, p_boat, auth.uid(), p_t0, p_t1) on conflict (id) do nothing;
  -- الرحلة لازم تكون لنفس المركب (محدش يكتب على رحلة مركب تاني برقمها)
  if not exists (select 1 from boat_tracks where id = p_track and boat_id = p_boat) then raise exception 'wrong_boat'; end if;
  insert into boat_track_chunks (track_id, seq, t0, t1, n, pts)
    values (p_track, p_seq, p_t0, p_t1, v_n, p_pts) on conflict (track_id, seq) do nothing;
  get diagnostics v_new = row_count;
  if v_new = 1 then
    update boat_tracks set points = points + v_n,
      started_at = least(started_at, p_t0), ended_at = greatest(ended_at, p_t1) where id = p_track;
  end if;
end $$;

revoke execute on function boat_data_can(bigint), boat_track_push(uuid, bigint, int, timestamptz, timestamptz, jsonb) from public, anon;
grant execute on function boat_data_can(bigint), boat_track_push(uuid, bigint, int, timestamptz, timestamptz, jsonb) to authenticated;
