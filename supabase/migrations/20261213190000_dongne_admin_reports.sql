-- 어드민 신고 관리: 신고 많은 핀 목록(신고로 숨겨진 핀 포함), 어떤 핀이든 삭제, 신고 지우기(복구). 20261213180000 까지 적용한 뒤에 적용한다. 다시 실행해도 된다.
-- ① 신고 읽기 범위를 좁힌다: 지금까지는 누구나 모든 신고(신고한 사람 id 포함)를 읽을 수 있었다 → 내 신고만.
--    앱은 신고 수를 두 곳에서 쓴다. (가) 숨김 판정 — 서버 뷰(dongne_visible_pins)가 신고 3개(운영진 핀 10개) 넘은 핀을 이미 빼서 내려주므로(뷰는 소유자 권한이라 정책과 무관)
--    화면에서 다시 셀 필요가 없다. (나) '내가 신고했는지' — 내 신고만 읽어도 된다. 바뀌는 점: 다른 사람의 신고로 3개가 채워진 핀은 앱을 다시 열거나 새로 불러올 때 사라진다(전에는 실시간 증분으로 바로).
drop policy if exists rp_read on dongne_reports;
create policy rp_read on dongne_reports for select using (user_id = auth.uid());

-- ② 사진 파일 지우기: 올린 사람 또는 어드민(어드민이 남의 핀을 지울 때 사진도 같이 정리)
drop policy if exists dn_photo_del on storage.objects;
create policy dn_photo_del on storage.objects for delete to authenticated
  using (bucket_id = 'dongne-photos' and (owner_id = auth.uid()::text or dongne_is_admin()));
-- Storage API 로 지울 때는 읽기(select) 정책도 통과해야 한다(지휘 실측 함정). 어드민도 읽기를 열어 둔다.
drop policy if exists dn_photo_read on storage.objects;
create policy dn_photo_read on storage.objects for select to authenticated
  using (bucket_id = 'dongne-photos' and (owner_id = auth.uid()::text or dongne_is_admin()));

-- ③ 신고가 들어온 핀 목록(신고 많은 순). 신고로 숨겨진 핀 포함, 작성자 닉네임은 실제 값(어드민만 부를 수 있음).
create or replace function dongne_admin_reports()
returns table (id uuid, author_id uuid, nick text, anon boolean, kind text, place text, emotion text, story text, photo_path text, lat double precision, lng double precision,
               circle text, visibility text, source text, expires_at timestamptz, created_at timestamptz, edited_at timestamptz, pin_color text,
               like_count bigint, report_count bigint, last_report_at timestamptz, hidden boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not dongne_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  return query
    select p.id, p.author_id, p.nick, p.anon, p.kind, p.place, p.emotion, p.story, p.photo_path, p.lat, p.lng,
           p.circle, p.visibility, p.source, p.expires_at, p.created_at, p.edited_at, p.pin_color,
           (select count(*) from dongne_likes l where l.pin_id = p.id),
           r.n, r.last_at, r.n >= (case when p.source = '운영진' then 10 else 3 end)
    from dongne_pins p
    join (select x.pin_id, count(*) as n, max(x.created_at) as last_at from dongne_reports x group by x.pin_id) r on r.pin_id = p.id
    order by r.n desc, r.last_at desc;
end $$;
revoke all on function dongne_admin_reports() from public, anon;
grant execute on function dongne_admin_reports() to authenticated;

-- ④ 어느 핀이든 삭제(어드민만). 핀 행을 지우고(댓글·좋아요·신고는 on delete cascade) 사진 경로를 돌려준다 — 앱이 이어서 Storage 에서 파일을 지운다(위 ② 정책).
create or replace function dongne_admin_delete_pin(p_pin uuid) returns text
language plpgsql security definer set search_path = public as $$
declare path text;
begin
  if not dongne_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  delete from dongne_pins where id = p_pin returning photo_path into path;
  return path;
end $$;
revoke all on function dongne_admin_delete_pin(uuid) from public, anon;
grant execute on function dongne_admin_delete_pin(uuid) to authenticated;

-- ⑤ 신고 지우기(복구): 그 핀의 신고를 모두 지워 다시 보이게 한다(어드민만)
create or replace function dongne_admin_clear_reports(p_pin uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not dongne_is_admin() then raise exception 'admin only' using errcode = '42501'; end if;
  delete from dongne_reports where pin_id = p_pin;
end $$;
revoke all on function dongne_admin_clear_reports(uuid) from public, anon;
grant execute on function dongne_admin_clear_reports(uuid) to authenticated;

-- 확인: (가) 일반 사용자 토큰으로 rpc/dongne_admin_reports·dongne_admin_delete_pin·dongne_admin_clear_reports → 42501, 익명 키 → 거절
-- (나) 일반 사용자가 GET /rest/v1/dongne_reports → 내 신고만, (다) 어드민 rpc/dongne_admin_reports → 신고 많은 순 + hidden 표시, 숨겨진 핀 포함
-- (라) 어드민 delete → 행·댓글·좋아요·신고 사라짐 + 돌려받은 사진 경로로 Storage DELETE 성공, (마) 신고 지우기 뒤 뷰(dongne_visible_pins)에 핀이 다시 나타남
