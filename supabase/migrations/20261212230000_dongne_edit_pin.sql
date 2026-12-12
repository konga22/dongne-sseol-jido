-- 내 핀 수정: 글(story)과 종류(emotion)만 본인이 고칠 수 있고, 위치·사진·작성자·종류(썰/지금)·만료는 못 바꾼다.
-- 고치면 edited_at 이 자동으로 찍혀 화면에 '수정됨'이 나온다. 삭제 정책(pins_del)과 사진 삭제 정책(dn_photo_del)은 첫 마이그레이션에 이미 있다.
alter table dongne_pins add column if not exists edited_at timestamptz;

drop policy if exists pins_upd on dongne_pins;
create policy pins_upd on dongne_pins for update using (author_id = auth.uid()) with check (author_id = auth.uid());

create or replace function dongne_pins_guard() returns trigger language plpgsql as $$
begin
  if auth.uid() is null then return new; end if;   -- 대시보드·SQL 편집기(운영진)는 제한 없음
  if new.id is distinct from old.id or new.author_id is distinct from old.author_id or new.kind is distinct from old.kind
     or new.lat is distinct from old.lat or new.lng is distinct from old.lng or new.photo_path is distinct from old.photo_path
     or new.expires_at is distinct from old.expires_at or new.source is distinct from old.source or new.circle is distinct from old.circle
     or new.visibility is distinct from old.visibility or new.created_at is distinct from old.created_at
     or new.place is distinct from old.place or new.nick is distinct from old.nick or new.likes is distinct from old.likes then
    raise exception '글과 종류만 고칠 수 있어요';
  end if;
  if new.story is distinct from old.story or new.emotion is distinct from old.emotion then new.edited_at := now(); end if;
  return new;
end $$;
drop trigger if exists dongne_pins_guard on dongne_pins;
create trigger dongne_pins_guard before update on dongne_pins for each row execute function dongne_pins_guard();

-- p.* 에 edited_at 이 끼므로 뷰를 지우고 다시 만든다(열 순서가 바뀌어 create or replace 가 안 된다).
drop view if exists dongne_visible_pins;
create view dongne_visible_pins with (security_invoker = true) as
select p.*, (select count(*) from dongne_likes l where l.pin_id = p.id) as like_count
from dongne_pins p
where (select count(*) from dongne_reports r where r.pin_id = p.id) < (case when p.source = '운영진' then 10 else 3 end)
  and (p.expires_at is null or p.expires_at > now() or p.author_id = auth.uid());
grant select on dongne_visible_pins to anon, authenticated;
