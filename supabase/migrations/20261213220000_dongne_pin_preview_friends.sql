-- 친구만 보이는 핀도 링크 미리보기가 나오게 한다(사용자 결정: 그림도 만들고, 내용은 안 드러나게).
-- 친구만 핀은 제한된 행만 돌려준다: kind·visibility·has_og·og_v 와 emotion 은 null, place·story 도 null.
-- (친구만 핀의 그림은 앱이 글·장소 이름 없이 넓은 동네 지도 + 큰 동그라미 + '친구에게만 보이는 썰'로만 그려 올린다. 20261213210000 의 공개 버킷 dongne-og 에 올라가므로 내용이 없어야 한다.)
-- 공개 핀은 지금처럼. 신고 숨김·만료는 둘 다 0행. 사람이 링크를 열면 앱이 로그인·친구 여부로 막는다(친구 아니면 못 봄).
-- 반환 형식에 visibility 를 더하므로 지우고 다시 만든다.
drop function if exists dongne_pin_preview(uuid);
create or replace function dongne_pin_preview(p_id uuid)
returns table (place text, emotion text, story text, kind text, has_og boolean, og_v bigint, visibility text)
language sql stable security definer set search_path = public, storage as $$
  select case when p.visibility = '모두 공개' then p.place end,
         case when p.visibility = '모두 공개' then p.emotion end,
         case when p.visibility = '모두 공개' then coalesce(
           substring(btrim(regexp_replace(p.story, '\s+', ' ', 'g')) from '^(.{4,60}?[.!?。])'),
           left(btrim(regexp_replace(p.story, '\s+', ' ', 'g')), 60)
         ) end,
         p.kind,
         exists (select 1 from storage.objects o where o.bucket_id = 'dongne-og' and o.name = p.id::text || '.jpg') as has_og,
         (select extract(epoch from o.updated_at)::bigint from storage.objects o where o.bucket_id = 'dongne-og' and o.name = p.id::text || '.jpg') as og_v,
         p.visibility
    from dongne_pins p
   where p.id = p_id
     and (p.expires_at is null or p.expires_at > now())
     and (select count(*) from dongne_reports r where r.pin_id = p.id) < case when p.source = '운영진' then 10 else 3 end;
$$;
revoke all on function dongne_pin_preview(uuid) from public;
grant execute on function dongne_pin_preview(uuid) to anon, authenticated;
