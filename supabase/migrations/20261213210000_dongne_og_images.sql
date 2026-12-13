-- 핀별 링크 미리보기 그림(1200×630 JPEG). 앱이 핀을 올릴 때 캔버스로 그려 올리고, 미리보기 함수(/p/<id>)가 있으면 그 주소를 og:image 로 쓴다.
-- 저장 위치: 공개 버킷 dongne-og, 파일 이름은 고정 규칙 '<핀id>.jpg'(핀 테이블에 칸을 더하지 않는다). 읽기는 공개 주소로 누구나.
-- 쓰기·지우기: 그 핀을 올린 사람 또는 어드민(어드민은 이미 있는 핀의 그림을 한꺼번에 다시 만든다). 올리는 쪽은 카카오 로그인 사용자뿐(핀이 이미 그래서).
-- 올리려면 핀 행이 먼저 있어야 하고(앱이 핀을 넣은 뒤에 그린다), 핀을 지울 때는 행을 지우기 전에 그림을 먼저 지운다(어드민은 순서 무관).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dongne-og', 'dongne-og', true, 307200, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 307200, allowed_mime_types = array['image/jpeg'];

-- 파일 이름 '<uuid>.jpg' 의 핀을 내가 올렸거나 내가 어드민이면 참
create or replace function dongne_og_owner(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$'
     and (dongne_is_admin() or exists (select 1 from dongne_pins p where p.id::text = replace(p_name, '.jpg', '') and p.author_id = auth.uid()));
$$;
revoke all on function dongne_og_owner(text) from public;
grant execute on function dongne_og_owner(text) to authenticated;

drop policy if exists og_ins on storage.objects;
create policy og_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'dongne-og' and dongne_og_owner(name) and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, true));
drop policy if exists og_upd on storage.objects;
create policy og_upd on storage.objects for update to authenticated
  using (bucket_id = 'dongne-og' and dongne_og_owner(name)) with check (bucket_id = 'dongne-og' and dongne_og_owner(name));
drop policy if exists og_del on storage.objects;
create policy og_del on storage.objects for delete to authenticated using (bucket_id = 'dongne-og' and dongne_og_owner(name));
-- 덮어쓰기(upsert)·지우기는 읽기 정책도 통과해야 한다. 파일 자체는 공개 주소로 이미 공개라 목록 읽기도 열어 둔다.
drop policy if exists og_sel on storage.objects;
create policy og_sel on storage.objects for select to anon, authenticated using (bucket_id = 'dongne-og');

-- 미리보기 함수에 '그림이 있는지(has_og)'와 '바뀐 시각(og_v, 주소 뒤 ?v= 로 붙여 캐시를 새로 받게)'을 더한다. 반환 형식이 바뀌어 지우고 다시 만든다.
drop function if exists dongne_pin_preview(uuid);
create or replace function dongne_pin_preview(p_id uuid)
returns table (place text, emotion text, story text, kind text, has_og boolean, og_v bigint)
language sql stable security definer set search_path = public, storage as $$
  select p.place,
         p.emotion,
         coalesce(
           substring(btrim(regexp_replace(p.story, '\s+', ' ', 'g')) from '^(.{4,60}?[.!?。])'),
           left(btrim(regexp_replace(p.story, '\s+', ' ', 'g')), 60)
         ) as story,
         p.kind,
         exists (select 1 from storage.objects o where o.bucket_id = 'dongne-og' and o.name = p.id::text || '.jpg') as has_og,
         (select extract(epoch from o.updated_at)::bigint from storage.objects o where o.bucket_id = 'dongne-og' and o.name = p.id::text || '.jpg') as og_v
    from dongne_pins p
   where p.id = p_id
     and p.visibility = '모두 공개'
     and (p.expires_at is null or p.expires_at > now())
     and (select count(*) from dongne_reports r where r.pin_id = p.id) < case when p.source = '운영진' then 10 else 3 end;
$$;
revoke all on function dongne_pin_preview(uuid) from public;
grant execute on function dongne_pin_preview(uuid) to anon, authenticated;
