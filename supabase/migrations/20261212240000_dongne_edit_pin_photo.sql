-- 내 핀 수정에서 사진(photo_path)도 본인이 바꿀 수 있게 한다. 위치·작성자·종류(썰/지금)·만료·출처는 계속 못 바꾼다.
-- 지금 핀은 사진이 꼭 있어야 하므로 null 로 바꾸는 것은 막는다. 20261212230000 을 적용한 뒤에 적용한다.
create or replace function dongne_pins_guard() returns trigger language plpgsql as $$
begin
  if auth.uid() is null then return new; end if;   -- 대시보드·SQL 편집기(운영진)는 제한 없음
  if new.id is distinct from old.id or new.author_id is distinct from old.author_id or new.kind is distinct from old.kind
     or new.lat is distinct from old.lat or new.lng is distinct from old.lng
     or new.expires_at is distinct from old.expires_at or new.source is distinct from old.source or new.circle is distinct from old.circle
     or new.visibility is distinct from old.visibility or new.created_at is distinct from old.created_at
     or new.place is distinct from old.place or new.nick is distinct from old.nick or new.likes is distinct from old.likes then
    raise exception '글·종류·사진만 고칠 수 있어요';
  end if;
  if new.kind = '지금' and new.photo_path is null then raise exception '지금 핀은 사진이 있어야 해요'; end if;
  if new.story is distinct from old.story or new.emotion is distinct from old.emotion or new.photo_path is distinct from old.photo_path then new.edited_at := now(); end if;
  return new;
end $$;
