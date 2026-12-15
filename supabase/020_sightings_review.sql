-- فيش بوك: مراجعة تسجيلات السمك. بيتشغّل مرة واحدة من SQL Editor بعد 019_fish_sightings.sql.
-- تسجيلات الإدارة (حساب المالك) بتتعتمد على طول وبتأثر على التوقعات على الخريطة.
-- تسجيلات الصيادين التانيين بتتحفظ بس، ومبتظهرش على الخريطة غير لما الإدارة تعتمدها (approved = true).
-- الكل بيقرا التسجيلات المعتمدة من view من غير أي بيانات عن اللي سجّل.

alter table fish_sightings add column if not exists approved boolean not null default false;

-- أي تسجيل جديد: لو الإدارة بتسجّل يتعتمد فورًا، غير كده لأ. الصيادين مش بيقدروا يعتمدوا لنفسهم.
create or replace function fish_sightings_autoapprove() returns trigger
language plpgsql set search_path = public as $$
begin
  new.approved := coalesce(is_admin(), false);
  return new;
end $$;

drop trigger if exists fish_sightings_autoapprove on fish_sightings;
create trigger fish_sightings_autoapprove before insert on fish_sightings
  for each row execute function fish_sightings_autoapprove();

-- الإدارة بس بتعدّل الصفوف (عشان تعتمد)
drop policy if exists fish_sightings_admin_update on fish_sightings;
create policy fish_sightings_admin_update on fish_sightings for update using (is_admin()) with check (is_admin());
grant update on fish_sightings to authenticated;

-- اللي الكل بيقراه: التسجيلات المعتمدة بس، من غير user_id
create or replace view fish_sightings_public as
  select fish, lat, lon, hab, depth, at from fish_sightings where approved;
revoke all on fish_sightings_public from public;
grant select on fish_sightings_public to anon, authenticated;
