-- 동네 썰 지도: 표·행 보안·하루 상한·신고 숨김 뷰·사진 통로.
-- 한 프로젝트를 다섯 앱이 나눠 쓰므로 모든 이름 앞에 dongne_ 를 붙인다. 다른 앱의 표는 건드리지 않는다.
-- 실행: Supabase 대시보드 SQL Editor에 통째로 붙여 넣고 Run. 다시 실행해도 되게 if not exists / or replace 를 썼다.
-- 사전 조건: Authentication > Sign In / Providers 에서 "Allow anonymous sign-ins" 켜기.

create table if not exists dongne_users (
  id uuid primary key references auth.users on delete cascade,
  nick text not null check (char_length(nick) between 1 and 20),
  code text not null unique default upper(substr(md5(random()::text), 1, 8)),
  created_at timestamptz not null default now()
);

create table if not exists dongne_pins (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references dongne_users on delete cascade,
  nick text not null,
  kind text not null default '썰' check (kind in ('썰', '지금')),
  place text not null check (char_length(place) between 1 and 40),
  emotion text check (emotion in ('이별', '썸', '흑역사', '대학', '힐링')),
  story text not null default '' check (char_length(story) <= 150),
  photo_path text,
  lat double precision not null check (lat between 33 and 39),
  lng double precision not null check (lng between 124 and 132),   -- 100m 흔든 값만 저장한다
  circle text not null,
  visibility text not null default '모두 공개' check (visibility in ('모두 공개', '친구만')),
  source text not null default '사용자' check (source in ('사용자', '시험용', '운영진')),
  likes int not null default 0,
  expires_at timestamptz,                                           -- 지금 핀만(72시간). 썰은 null
  created_at timestamptz not null default now(),
  check ((kind = '지금') = (expires_at is not null))
);
create index if not exists dongne_pins_geo on dongne_pins (lat, lng);
create index if not exists dongne_pins_author on dongne_pins (author_id, created_at desc);

create table if not exists dongne_comments (
  id uuid primary key default gen_random_uuid(),
  pin_id uuid not null references dongne_pins on delete cascade,
  author_id uuid not null default auth.uid() references dongne_users on delete cascade,
  nick text not null,
  text text not null check (char_length(text) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (pin_id, author_id)                                        -- 핀마다 사람당 댓글 1개
);

create table if not exists dongne_likes (
  pin_id uuid not null references dongne_pins on delete cascade,
  user_id uuid not null default auth.uid() references dongne_users on delete cascade,
  primary key (pin_id, user_id)
);

create table if not exists dongne_reports (
  pin_id uuid not null references dongne_pins on delete cascade,
  user_id uuid not null default auth.uid() references dongne_users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (pin_id, user_id)
);

create table if not exists dongne_friends (
  user_id uuid not null default auth.uid() references dongne_users on delete cascade,
  friend_id uuid not null references dongne_users on delete cascade,
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

-- ---------- 하루 상한(익명 사용자 남용 방지): 핀 5개, 댓글 20개 ----------
create or replace function dongne_limit_pins() returns trigger language plpgsql as $$
begin
  if new.source = '사용자' and (select count(*) from dongne_pins
       where author_id = new.author_id and source = '사용자' and created_at > now() - interval '1 day') >= 5 then
    raise exception 'daily pin limit' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists dongne_limit_pins on dongne_pins;
create trigger dongne_limit_pins before insert on dongne_pins for each row execute function dongne_limit_pins();

create or replace function dongne_limit_comments() returns trigger language plpgsql as $$
begin
  if (select count(*) from dongne_comments where author_id = new.author_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'daily comment limit' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists dongne_limit_comments on dongne_comments;
create trigger dongne_limit_comments before insert on dongne_comments for each row execute function dongne_limit_comments();

-- ---------- 지도에 보이는 핀 뷰: 신고 3건 이상 숨김, 만료된 지금 핀은 내 것만 ----------
create or replace view dongne_visible_pins with (security_invoker = true) as
select p.*, (select count(*) from dongne_likes l where l.pin_id = p.id) as like_count
from dongne_pins p
where (select count(*) from dongne_reports r where r.pin_id = p.id) < 3
  and (p.expires_at is null or p.expires_at > now() or p.author_id = auth.uid());

-- ---------- 행 보안 ----------
alter table dongne_users enable row level security;
alter table dongne_pins enable row level security;
alter table dongne_comments enable row level security;
alter table dongne_likes enable row level security;
alter table dongne_reports enable row level security;
alter table dongne_friends enable row level security;

drop policy if exists users_read on dongne_users;   create policy users_read on dongne_users for select using (true);
drop policy if exists users_ins on dongne_users;    create policy users_ins on dongne_users for insert with check (id = auth.uid());
drop policy if exists users_upd on dongne_users;    create policy users_upd on dongne_users for update using (id = auth.uid());

-- 핀: 공개는 누구나, 친구만은 작성자·친구만. 쓰기는 본인 것만. 시험용·운영진 표시는 대시보드(SQL)로만 넣는다.
drop policy if exists pins_read on dongne_pins;
create policy pins_read on dongne_pins for select using (
  visibility = '모두 공개' or author_id = auth.uid()
  or exists (select 1 from dongne_friends f where f.user_id = auth.uid() and f.friend_id = dongne_pins.author_id));
drop policy if exists pins_ins on dongne_pins;
create policy pins_ins on dongne_pins for insert with check (author_id = auth.uid() and source in ('사용자', '시험용'));
drop policy if exists pins_del on dongne_pins;
create policy pins_del on dongne_pins for delete using (author_id = auth.uid());

drop policy if exists cm_read on dongne_comments;   create policy cm_read on dongne_comments for select using (exists (select 1 from dongne_pins p where p.id = dongne_comments.pin_id));
drop policy if exists cm_ins on dongne_comments;    create policy cm_ins on dongne_comments for insert with check (author_id = auth.uid());
drop policy if exists cm_del on dongne_comments;    create policy cm_del on dongne_comments for delete using (author_id = auth.uid());

drop policy if exists lk_read on dongne_likes;      create policy lk_read on dongne_likes for select using (true);
drop policy if exists lk_ins on dongne_likes;       create policy lk_ins on dongne_likes for insert with check (user_id = auth.uid());
drop policy if exists lk_del on dongne_likes;       create policy lk_del on dongne_likes for delete using (user_id = auth.uid());

drop policy if exists rp_read on dongne_reports;    create policy rp_read on dongne_reports for select using (true);
drop policy if exists rp_ins on dongne_reports;     create policy rp_ins on dongne_reports for insert with check (user_id = auth.uid());

drop policy if exists fr_read on dongne_friends;    create policy fr_read on dongne_friends for select using (user_id = auth.uid() or friend_id = auth.uid());
drop policy if exists fr_ins on dongne_friends;     create policy fr_ins on dongne_friends for insert with check (user_id = auth.uid());

-- ---------- 사진 통로: 올리기는 로그인(익명 포함)한 본인 폴더에만, 읽기는 누구나 ----------
insert into storage.buckets (id, name, public) values ('dongne-photos', 'dongne-photos', true) on conflict (id) do nothing;
drop policy if exists dn_photo_read on storage.objects;
create policy dn_photo_read on storage.objects for select using (bucket_id = 'dongne-photos');
drop policy if exists dn_photo_ins on storage.objects;
create policy dn_photo_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'dongne-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists dn_photo_del on storage.objects;
create policy dn_photo_del on storage.objects for delete to authenticated
  using (bucket_id = 'dongne-photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- 발표 전 시험용 정리(사용자가 대시보드에서 직접. 먼저 select count(*) 로 개수 확인):
--   select count(*) from dongne_pins where source = '시험용';
--   delete from dongne_pins where source = '시험용';
