-- 신고 숨김 기준: 사용자·시험용 핀은 3건, 운영진이 받아 넣은 실제 사연(source='운영진')은 10건.
-- 장난 신고 한 번에 발표용 실제 사연이 지도에서 사라지는 것을 막는다.
create or replace view dongne_visible_pins with (security_invoker = true) as
select p.*, (select count(*) from dongne_likes l where l.pin_id = p.id) as like_count
from dongne_pins p
where (select count(*) from dongne_reports r where r.pin_id = p.id) < (case when p.source = '운영진' then 10 else 3 end)
  and (p.expires_at is null or p.expires_at > now() or p.author_id = auth.uid());
