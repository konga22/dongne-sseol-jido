-- 공개 배포 전 정리(2026-12-13, 지휘): ① 사진 목록을 아무나 못 보게(공개 주소로 보기는 그대로) ② 함수 search_path 고정(Supabase 보안 점검 경고).
drop policy if exists dn_photo_read on storage.objects;
create policy dn_photo_read on storage.objects for select to authenticated
  using (bucket_id = 'dongne-photos' and owner_id = auth.uid()::text);
alter function dongne_limit_comments() set search_path = public;
alter function dongne_limit_pins() set search_path = public;
alter function dongne_pins_guard() set search_path = public;
