-- فيش بوك: المركب متتحجزش مرتين. بيتشغّل مرة واحدة من SQL Editor بعد 011. ينفع يتشغّل تاني من غير ضرر.
--   1) رحلتين مفتوحتين على نفس المركب في أيام متداخلة: ممنوع.
--   2) حجزين بيحصلوا في نفس اللحظة (رحلة ويوم محجوز من بره، أو رحلتين): المركب بتتقفل لحد ما الأول يخلص.
--   3) أماكن الرحلة متزيدش عن حمولة المركب، والحمولة متقلش عن رحلة جاية.
--   4) المركب المحجوزة كاملة متتزودش أماكنها.
--   5) النت قطع والعميل داس «احجز» تاني: التطبيق بيبعت نفس رقم الطلب، فبيرجعله نفس الحجز بدل حجز جديد.
-- مهم: متعيدش تشغيل 011 بعد الملف ده (هيرجّع نسخة تانية من book_trip).
--   6) صاحب المركب يقدر يلغي أي رحلة على مركبه (إلغاء بس، من غير تعديل)، والرحلة الملغية مبتتفتحش تاني.
-- الرحلات القديمة المتداخلة (لو فيه) مبتتمسحش، وآخر استعلام في الملف بيعرضها.

-- اسمها بيبدأ بـ a_ عشان تشتغل قبل باقي الفحوصات (Postgres بيرتبها بالاسم)
create or replace function boat_lock() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from boats where id = new.boat_id for no key update;
  return new;
end $$;
drop trigger if exists a_trips_boat_lock on trips;
create trigger a_trips_boat_lock before insert or update on trips
  for each row execute function boat_lock();
drop trigger if exists a_boat_blocks_lock on boat_blocks;
create trigger a_boat_blocks_lock before insert or update on boat_blocks
  for each row execute function boat_lock();

create or replace function trips_once_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare opening boolean := tg_op = 'INSERT';
begin
  if new.status <> 'open' then return new; end if;
  if tg_op = 'UPDATE' then
    opening := old.status <> 'open';
    if (opening or new.seats_total > old.seats_total) and exists (
         select 1 from bookings k where k.trip_id = new.id and k.status = 'booked' and k.whole
         and k.seats < new.seats_total) then
      raise exception 'whole_boat_booked';
    end if;
  end if;
  if opening or new.start_date <> old.start_date or new.days <> old.days then
    if exists (select 1 from trips t where t.boat_id = new.boat_id and t.id is distinct from new.id
               and t.status = 'open'
               and t.start_date <= new.start_date + new.days - 1
               and t.start_date + t.days - 1 >= new.start_date) then
      raise exception 'day_has_trip';
    end if;
  end if;
  if opening or new.seats_total <> old.seats_total or new.start_date <> old.start_date or new.days <> old.days then
    if new.seats_total > (select capacity from boats where id = new.boat_id) then
      raise exception 'over_capacity';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trips_once_guard on trips;
create trigger trips_once_guard before insert or update on trips
  for each row execute function trips_once_guard();

create or replace function boats_capacity_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.capacity < old.capacity and exists (
       select 1 from trips t where t.boat_id = new.id and t.status = 'open'
       and t.start_date + t.days - 1 >= (now() at time zone 'Africa/Cairo')::date
       and t.seats_total > new.capacity) then
    raise exception 'capacity_below_trips';
  end if;
  return new;
end $$;
drop trigger if exists boats_capacity_guard on boats;
create trigger boats_capacity_guard before update on boats
  for each row execute function boats_capacity_guard();

alter table bookings add column if not exists request_key uuid;
create unique index if not exists bookings_request on bookings (user_id, request_key) where status = 'booked';

-- نسخة التطبيق القديمة مبتبعتش p_key، فبياخد القيمة الافتراضية
drop function if exists book_trip(bigint, int, boolean, text, text);
create or replace function book_trip(p_trip bigint, p_seats int, p_whole boolean, p_name text, p_phone text, p_key uuid default null)
returns bigint
language plpgsql security definer set search_path = public as $$
declare t trips; taken int; has_whole boolean; room int; bid bigint;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into t from trips where id = p_trip for update;
  if not found then raise exception 'trip_not_available'; end if;
  -- نفس رقم الطلب يعني نفس الحجز (الرد الأول موصلش للموبايل)
  if p_key is not null then
    select id into bid from bookings where user_id = auth.uid() and request_key = p_key and status = 'booked';
    if found then
      if t.status <> 'open' then raise exception 'trip_not_available'; end if;
      return bid;
    end if;
  end if;
  if t.status <> 'open' then raise exception 'trip_not_available'; end if;
  if t.start_date <= (now() at time zone 'Africa/Cairo')::date then raise exception 'booking_closed'; end if;
  select coalesce(sum(seats), 0), coalesce(bool_or(whole), false) into taken, has_whole
    from bookings where trip_id = p_trip and status = 'booked';
  -- رحلة قديمة أماكنها أكتر من حمولة المركب: الحمولة هي الحد
  select least(t.seats_total, capacity) into room from boats where id = t.boat_id;
  if p_whole then
    if taken > 0 or t.price_whole = 0 then raise exception 'whole_boat_not_available'; end if;
    p_seats := room;
  elsif p_seats is null or p_seats < 1 or has_whole or taken + p_seats > room then
    raise exception 'not_enough_seats';
  end if;
  insert into bookings (trip_id, user_id, name, phone, seats, whole, request_key)
  values (p_trip, auth.uid(), trim(p_name), trim(p_phone), p_seats, p_whole, p_key)
  returning id into bid;
  return bid;
end $$;

revoke execute on function book_trip(bigint, int, boolean, text, text, uuid) from public, anon;
grant  execute on function book_trip(bigint, int, boolean, text, text, uuid) to authenticated;

-- الأماكن الفاضية متزيدش عن حمولة المركب (نفس حد book_trip)
create or replace view trips_public as
select t.*, b.name as boat_name, b.capacity as boat_capacity, b.owner_id as boat_owner_id,
       p.name as publisher_name, p.role as publisher_role, p.verified as publisher_verified,
       least(t.seats_total, b.capacity) - coalesce((select sum(k.seats) from bookings k
                                 where k.trip_id = t.id and k.status = 'booked'), 0) as seats_left
from trips t
join boats b on b.id = t.boat_id
join profiles p on p.id = t.publisher_id;

-- صاحب المركب (owner_id بس) يلغي رحلة غيره على مركبه
drop policy if exists trips_owner_cancel on trips;
create policy trips_owner_cancel on trips for update
  using (exists (select 1 from boats b where b.id = boat_id and b.owner_id = auth.uid()))
  with check (status = 'cancelled' and exists (select 1 from boats b where b.id = boat_id and b.owner_id = auth.uid()));

create or replace function trips_cancel_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;   -- SQL Editor والسيرفر
  if old.status = 'cancelled' and new.status = 'open' then raise exception 'trip_cancelled'; end if;
  if auth.uid() <> old.publisher_id and not (
       old.status = 'open' and new.status = 'cancelled'
       and to_jsonb(new) - 'status' = to_jsonb(old) - 'status'
       and old.start_date + old.days - 1 >= (now() at time zone 'Africa/Cairo')::date) then
    raise exception 'cancel_only';
  end if;
  return new;
end $$;
drop trigger if exists trips_cancel_guard on trips;
create trigger trips_cancel_guard before update on trips
  for each row execute function trips_cancel_guard();

-- إشعار الإلغاء: للحاجزين، وللناشر لو اللي لغى صاحب المركب
create or replace function notify_trip_cancel() returns trigger
language plpgsql security definer set search_path = public as $$
declare bname text; msg text;
begin
  if old.status = 'open' and new.status = 'cancelled' then
    select name into bname from boats where id = new.boat_id;
    msg := 'رحلة ' || bname || ' يوم ' || to_char(new.start_date, 'DD/MM');
    insert into notif_queue (user_id, title, body, url)
    select distinct k.user_id, 'الرحلة اتلغت', msg || ' اتلغت.', './#log'
    from bookings k where k.trip_id = new.id and k.status = 'booked' and k.user_id <> new.publisher_id;
    if auth.uid() <> new.publisher_id then
      insert into notif_queue (user_id, title, body, url)
      values (new.publisher_id, 'الرحلة اتلغت', msg || ' لغاها صاحب المركب.', './#manage');
    end if;
  end if;
  return new;
end $$;

-- لو الاستعلام ده رجّع صفوف: دي مشاكل موجودة من قبل الملف ده ومحتاجة تتصلح بإيدك
select 'رحلتين متداخلتين' as problem, b.name as boat, a.id as trip_1, a.start_date as date_1, c.id as trip_2, c.start_date as date_2
from trips a
join trips c on c.boat_id = a.boat_id and c.id > a.id and c.status = 'open'
  and c.start_date <= a.start_date + a.days - 1 and c.start_date + c.days - 1 >= a.start_date
join boats b on b.id = a.boat_id
where a.status = 'open' and a.start_date + a.days - 1 >= current_date
union all
select 'أماكن أكتر من الحمولة', b.name, a.id, a.start_date, null, null
from trips a join boats b on b.id = a.boat_id
where a.status = 'open' and a.start_date + a.days - 1 >= current_date and a.seats_total > b.capacity
order by 4;
