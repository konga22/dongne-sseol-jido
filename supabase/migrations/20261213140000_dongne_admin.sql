-- 어드민(운영자) 계정(2026-12-13, 사용자 "민상 계정을 어드민으로, 어디서든·어떤 핀 색이든").
-- 어드민: 하루 5개 상한 없음, 출처 '운영진' 핀 가능, 핀 색(pin_color) 지정 가능. 위치 제한(지금 모드 500m)은 앱 규칙이라 앱에서 어드민이면 건너뛴다.
create table if not exists dongne_admins (user_id uuid primary key references auth.users(id) on delete cascade, created_at timestamptz not null default now());
alter table dongne_admins enable row level security;
revoke all on dongne_admins from anon, authenticated;
create or replace function dongne_is_admin() returns boolean language sql stable security definer set search_path = public
  as $$ select exists (select 1 from dongne_admins where user_id = auth.uid()) $$;
grant execute on function dongne_is_admin() to authenticated;

alter table dongne_pins add column if not exists pin_color text check (pin_color is null or pin_color ~ '^#[0-9A-Fa-f]{6}$');

drop policy if exists pins_ins on dongne_pins;
create policy pins_ins on dongne_pins for insert to authenticated
  with check (author_id = auth.uid()
              and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, true)
              and (dongne_is_admin() or (source in ('사용자', '시험용') and pin_color is null)));

create or replace function dongne_limit_pins() returns trigger language plpgsql set search_path = public as $$
begin
  if new.source = '사용자' and not dongne_is_admin() and (select count(*) from dongne_pins
       where author_id = new.author_id and source = '사용자' and created_at > now() - interval '1 day') >= 5 then
    raise exception 'daily pin limit' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- 고치기 guard: 어드민만 pin_color를 바꿀 수 있다
create or replace function dongne_pins_guard() returns trigger language plpgsql set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;   -- 대시보드·SQL 편집기(운영진)는 제한 없음
  if new.id is distinct from old.id or new.author_id is distinct from old.author_id or new.kind is distinct from old.kind
     or new.lat is distinct from old.lat or new.lng is distinct from old.lng
     or new.expires_at is distinct from old.expires_at or new.source is distinct from old.source or new.circle is distinct from old.circle
     or new.visibility is distinct from old.visibility or new.created_at is distinct from old.created_at
     or new.place is distinct from old.place or new.nick is distinct from old.nick or new.likes is distinct from old.likes
     or new.anon is distinct from old.anon
     or (new.pin_color is distinct from old.pin_color and not dongne_is_admin()) then
    raise exception '글·종류·사진만 고칠 수 있어요';
  end if;
  if new.kind = '지금' and new.photo_path is null then raise exception '지금 핀은 사진이 있어야 해요'; end if;
  if new.story is distinct from old.story or new.emotion is distinct from old.emotion or new.photo_path is distinct from old.photo_path then new.edited_at := now(); end if;
  return new;
end $$;

-- 보기용 뷰에 pin_color를 맨 뒤에 덧붙인다(기존 열 순서 유지)
create or replace view dongne_visible_pins with (security_invoker = false) as
 SELECT id,
   CASE WHEN (anon AND (author_id IS DISTINCT FROM auth.uid())) THEN NULL::uuid ELSE author_id END AS author_id,
   CASE WHEN anon THEN '익명'::text ELSE nick END AS nick,
   kind, place, emotion, story, photo_path, lat, lng,
   CASE WHEN (anon AND (visibility = '모두 공개'::text) AND (author_id IS DISTINCT FROM auth.uid())) THEN NULL::text ELSE circle END AS circle,
   visibility, source, likes, expires_at, created_at, edited_at, anon,
   (SELECT count(*) FROM dongne_likes l WHERE l.pin_id = p.id) AS like_count,
   pin_color
 FROM dongne_pins p
 WHERE ((SELECT count(*) FROM dongne_reports r WHERE r.pin_id = p.id) < CASE WHEN source = '운영진'::text THEN 10 ELSE 3 END)
   AND (expires_at IS NULL OR expires_at > now() OR author_id = auth.uid())
   AND (visibility = '모두 공개'::text OR author_id = auth.uid()
        OR EXISTS (SELECT 1 FROM dongne_friends f WHERE f.user_id = auth.uid() AND f.friend_id = p.author_id));

insert into dongne_admins(user_id) values ('abd7c33b-ebd1-4e8d-a12b-690e95b81d68') on conflict do nothing;  -- 민상(카카오)
