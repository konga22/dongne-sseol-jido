-- ① 친구 맺기는 초대 코드 수락 함수(dongne_accept_invite)로만 한다. ② 새 사진은 uid 없는 경로(pins/<무작위>.jpg)로 올리고 지우기는 올린 사람(owner)만.
-- 20261212250000 까지 적용한 뒤에 적용한다. 다시 실행해도 된다.

-- ① 친구 표에 직접 넣기(fr_ins)를 없앤다. 이제 아무도 표에 직접 쓸 수 없고(읽기는 내 행만), 아래 함수만 양쪽 행을 넣는다.
drop policy if exists fr_ins on dongne_friends;
revoke insert, update, delete on dongne_friends from anon, authenticated;

-- 초대 코드(dongne_users.code)를 가진 사람과 나를 서로 친구로 만든다. 로그인(카카오)한 사용자만, 자기 코드나 없는 코드는 아무 일도 안 일어난다.
create or replace function dongne_accept_invite(p_code text) returns boolean
language plpgsql security definer set search_path = public as $$
declare owner_id uuid;
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '28000'; end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'login required' using errcode = '28000'; end if;
  select id into owner_id from dongne_users where code = upper(trim(p_code));
  if owner_id is null or owner_id = auth.uid() then return false; end if;
  insert into dongne_friends (user_id, friend_id) values (auth.uid(), owner_id), (owner_id, auth.uid()) on conflict do nothing;
  return true;
end $$;
revoke all on function dongne_accept_invite(text) from public, anon;
grant execute on function dongne_accept_invite(text) to authenticated;

-- ② 사진 통로. 새 사진은 dongne-photos/pins/<무작위uuid>.jpg (경로에 사용자 id가 없다). 옛 경로(<uid>/…)도 올리기는 허용(배포 전환 동안 옛 앱이 쓸 수 있게).
-- 지우기·덮어쓰기는 폴더 이름이 아니라 올린 사람(storage.objects.owner_id)으로 판단한다. owner_id 는 text 라 auth.uid()::text 와 비교한다.
drop policy if exists dn_photo_ins on storage.objects;
create policy dn_photo_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'dongne-photos' and (storage.foldername(name))[1] in ('pins', auth.uid()::text));
drop policy if exists dn_photo_del on storage.objects;
create policy dn_photo_del on storage.objects for delete to authenticated
  using (bucket_id = 'dongne-photos' and owner_id = auth.uid()::text);
drop policy if exists dn_photo_upd on storage.objects;
create policy dn_photo_upd on storage.objects for update to authenticated
  using (bucket_id = 'dongne-photos' and owner_id = auth.uid()::text);

-- 확인: (가) 다른 사용자 토큰으로 POST /rest/v1/dongne_friends → 거절, (나) POST /rest/v1/rpc/dongne_accept_invite {"p_code":"<코드>"} → true 이고 양쪽 행 생김,
-- (다) 새 사진 업로드 pins/<uuid>.jpg 성공 → 같은 사용자가 DELETE 성공, 다른 사용자 DELETE 는 0건.
