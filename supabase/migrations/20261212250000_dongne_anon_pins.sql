-- 로그인 필요 + '익명으로 올리기'(2026-12-12 밤 사용자 결정). 20261212240000 까지 적용한 뒤에 적용한다. 다시 실행해도 된다.
-- 목적: 익명으로 올린 핀은 다른 사용자에게 작성자 id·닉네임이 새지 않게 하고, 서버에는 author_id 가 남아 수정·삭제·신고 처리는 된다.
-- 방법: ① 핀에 anon 칸 ② 다른 사람은 표(dongne_pins)를 직접 못 읽고 가림 뷰(dongne_visible_pins)로만 읽는다 ③ 다른 사람의 사용자 행(dongne_users)은 못 읽는다.
-- 적용 순서 주의: 이 파일을 먼저 적용하고 그 다음 새 앱을 배포한다(새 앱이 anon 칸을 보낸다).

-- ① 익명 여부. 이미 올라온 핀은 모두 랜덤 닉네임으로 올린 것이라 익명(true)으로 둔다.
alter table dongne_pins add column if not exists anon boolean not null default true;

-- 수정 가드: 익명 여부도 못 바꾼다(20261212240000 의 가드에 anon 한 줄만 더함)
create or replace function dongne_pins_guard() returns trigger language plpgsql as $$
begin
  if auth.uid() is null then return new; end if;   -- 대시보드·SQL 편집기(운영진)는 제한 없음
  if new.id is distinct from old.id or new.author_id is distinct from old.author_id or new.kind is distinct from old.kind
     or new.lat is distinct from old.lat or new.lng is distinct from old.lng
     or new.expires_at is distinct from old.expires_at or new.source is distinct from old.source or new.circle is distinct from old.circle
     or new.visibility is distinct from old.visibility or new.created_at is distinct from old.created_at
     or new.place is distinct from old.place or new.nick is distinct from old.nick or new.likes is distinct from old.likes
     or new.anon is distinct from old.anon then
    raise exception '글·종류·사진만 고칠 수 있어요';
  end if;
  if new.kind = '지금' and new.photo_path is null then raise exception '지금 핀은 사진이 있어야 해요'; end if;
  if new.story is distinct from old.story or new.emotion is distinct from old.emotion or new.photo_path is distinct from old.photo_path then new.edited_at := now(); end if;
  return new;
end $$;

-- ② 표는 내 행만 직접 읽을 수 있다(수정·삭제 정책은 그대로 본인 것만). 남의 핀은 아래 뷰로만 읽는다.
drop policy if exists pins_read on dongne_pins;
create policy pins_read on dongne_pins for select using (author_id = auth.uid());

-- 가림 뷰: 공개 핀은 누구나, 친구만 핀은 작성자·친구만, 신고 3건(운영진 핀 10건) 이상 숨김, 만료된 지금 핀은 내 것만(예전 규칙 그대로).
-- 익명(anon) 핀은 내 것이 아니면 author_id 를 null, nick 을 '익명'으로 가린다. 모두 공개 + 익명 핀은 circle(작성자 친구 코드)도 가린다.
-- security_invoker = false: 뷰가 표 주인 권한으로 읽어 행 보안을 건너뛰므로, 위 보이는 규칙을 이 뷰가 직접 지킨다.
drop view if exists dongne_visible_pins;
create view dongne_visible_pins with (security_invoker = false) as
select p.id,
  case when p.anon and p.author_id is distinct from auth.uid() then null else p.author_id end as author_id,
  case when p.anon then '익명' else p.nick end as nick,
  p.kind, p.place, p.emotion, p.story, p.photo_path, p.lat, p.lng,
  case when p.anon and p.visibility = '모두 공개' and p.author_id is distinct from auth.uid() then null else p.circle end as circle,
  p.visibility, p.source, p.likes, p.expires_at, p.created_at, p.edited_at, p.anon,
  (select count(*) from dongne_likes l where l.pin_id = p.id) as like_count
from dongne_pins p
where (select count(*) from dongne_reports r where r.pin_id = p.id) < (case when p.source = '운영진' then 10 else 3 end)
  and (p.expires_at is null or p.expires_at > now() or p.author_id = auth.uid())
  and (p.visibility = '모두 공개' or p.author_id = auth.uid()
       or exists (select 1 from dongne_friends f where f.user_id = auth.uid() and f.friend_id = p.author_id));
grant select on dongne_visible_pins to anon, authenticated;

-- 댓글은 '볼 수 있는 핀'의 것만 읽는다. 표가 내 행만 보이게 바뀌었으므로 표 대신 뷰를 본다.
drop policy if exists cm_read on dongne_comments;
create policy cm_read on dongne_comments for select using (exists (select 1 from dongne_visible_pins v where v.id = dongne_comments.pin_id));

-- ③ 사용자 행(닉네임·친구 코드·id)은 본인 것만 읽는다. 남의 id·코드로 익명 작성자를 찾지 못하게 한다.
drop policy if exists users_read on dongne_users;
create policy users_read on dongne_users for select using (id = auth.uid());

-- 확인(적용 뒤 SQL Editor가 아닌 앱의 anon 키로): GET /rest/v1/dongne_pins 는 내 핀만, GET /rest/v1/dongne_visible_pins 는 익명 핀에서 author_id=null·nick='익명'.
