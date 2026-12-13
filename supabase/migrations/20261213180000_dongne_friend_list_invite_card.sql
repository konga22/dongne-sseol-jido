-- 친구 목록 + 친구 신청 카드. 20261213170000 까지 적용한 뒤에 적용한다. 다시 실행해도 된다.
-- ① 사용자 표에 보여 줄 이름·프로필 사진(카카오에서 받은 값을 본인이 올린다), 친구 표에 친구가 된 날.
alter table dongne_users add column if not exists display_name text check (display_name is null or char_length(display_name) <= 40);
alter table dongne_users add column if not exists avatar_url text check (avatar_url is null or (avatar_url like 'https://%' and char_length(avatar_url) <= 500));
alter table dongne_friends add column if not exists created_at timestamptz not null default now();

-- ② 내 이름·사진 올리기(내 행만). 로그인(카카오)한 사람만.
create or replace function dongne_set_profile(p_name text, p_avatar text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'login required' using errcode = '28000'; end if;
  update dongne_users set display_name = nullif(left(trim(coalesce(p_name, '')), 40), ''),
    avatar_url = case when p_avatar like 'https://%' and char_length(p_avatar) <= 500 then p_avatar else null end
  where id = auth.uid();
end $$;
revoke all on function dongne_set_profile(text, text) from public, anon;
grant execute on function dongne_set_profile(text, text) to authenticated;

-- ③ 초대 코드를 연 사람에게 보여 줄 최소 정보: 이름·사진, (로그인했다면) 이미 친구인지·내 코드인지. 비로그인(익명 포함)도 부를 수 있다. 사용자 id·코드는 돌려주지 않는다.
create or replace function dongne_invite_info(p_code text)
returns table (name text, avatar_url text, is_friend boolean, is_self boolean)
language sql stable security definer set search_path = public as $$
  select coalesce(u.display_name, nullif(u.nick, '동네주민'), '동네 친구'), u.avatar_url,
         exists (select 1 from dongne_friends f where f.user_id = auth.uid() and f.friend_id = u.id),
         u.id = auth.uid()
  from dongne_users u where u.code = upper(trim(p_code)) limit 1
$$;
revoke all on function dongne_invite_info(text) from public;
grant execute on function dongne_invite_info(text) to anon, authenticated;

-- ④ 내 친구 목록(친구 코드는 친구 지도 거르기에 쓴다), 친구 끊기(양쪽 행 삭제)
create or replace function dongne_friend_list()
returns table (friend_id uuid, name text, avatar_url text, code text, since timestamptz)
language sql stable security definer set search_path = public as $$
  select u.id, coalesce(u.display_name, nullif(u.nick, '동네주민'), '동네 친구'), u.avatar_url, u.code, f.created_at
  from dongne_friends f join dongne_users u on u.id = f.friend_id
  where f.user_id = auth.uid() order by f.created_at desc
$$;
revoke all on function dongne_friend_list() from public, anon;
grant execute on function dongne_friend_list() to authenticated;

create or replace function dongne_remove_friend(p_friend uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login required' using errcode = '28000'; end if;
  delete from dongne_friends where (user_id = auth.uid() and friend_id = p_friend) or (user_id = p_friend and friend_id = auth.uid());
end $$;
revoke all on function dongne_remove_friend(uuid) from public, anon;
grant execute on function dongne_remove_friend(uuid) to authenticated;

-- 확인: (가) 로그아웃 상태 apikey 만으로 POST /rest/v1/rpc/dongne_invite_info {"p_code":"<코드>"} → name·avatar_url·false·false,
-- (나) 같은 호출이 id·code 를 돌려주지 않음, (다) 로그인 사용자의 dongne_friend_list 가 내 친구만, (라) dongne_remove_friend 뒤 양쪽 목록에서 사라짐,
-- (마) dongne_set_profile 을 익명 토큰으로 호출 → 거절.
