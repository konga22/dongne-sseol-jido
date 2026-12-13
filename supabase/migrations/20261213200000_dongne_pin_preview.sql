-- 핀별 링크 미리보기(카톡·인스타 등이 링크를 열어 제목·소개를 읽을 때): 로그인 없이(anon) 부를 수 있는 함수.
-- Cloudflare Pages Function(functions/p/[id].js)이 이 함수로 핀 요약만 받아 og 태그를 만든다.
-- 돌려주는 것은 장소·카테고리·첫 문장(60자)·종류뿐이다(작성자·좌표·사진·친구 코드는 주지 않는다).
-- 조건: 모두 공개 + 신고로 숨겨진 핀 아님(운영진 핀은 10개, 그 밖은 3개 미만) + 만료 안 됨. 하나라도 어긋나면 0행(앱은 기본 미리보기로 대신한다).
-- 동(洞) 이름 칸은 DB에 없어(앱이 좌표로 찾아 화면에만 쓴다) 장소(place)로 대신한다.
create or replace function dongne_pin_preview(p_id uuid)
returns table (place text, emotion text, story text, kind text)
language sql stable security definer set search_path = public as $$
  select p.place,
         p.emotion,
         coalesce(
           substring(btrim(regexp_replace(p.story, '\s+', ' ', 'g')) from '^(.{4,60}?[.!?。])'),
           left(btrim(regexp_replace(p.story, '\s+', ' ', 'g')), 60)
         ) as story,
         p.kind
    from dongne_pins p
   where p.id = p_id
     and p.visibility = '모두 공개'
     and (p.expires_at is null or p.expires_at > now())
     and (select count(*) from dongne_reports r where r.pin_id = p.id) < case when p.source = '운영진' then 10 else 3 end;
$$;
revoke all on function dongne_pin_preview(uuid) from public;
grant execute on function dongne_pin_preview(uuid) to anon, authenticated;
