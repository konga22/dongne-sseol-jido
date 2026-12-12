-- 핀 올리기·사진 올리기는 카카오 로그인한 사용자만(2026-12-13, 사용자 "로그인 안해도 핀이 찍히면 안되는거 아니야?").
-- 앱의 관문만으로는 옛 앱·직접 요청을 못 막으므로 서버 규칙으로 강제한다. 익명 세션(jwt is_anonymous=true)은 거절.
drop policy if exists pins_ins on dongne_pins;
create policy pins_ins on dongne_pins for insert to authenticated
  with check (author_id = auth.uid() and source in ('사용자', '시험용')
              and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, true));
drop policy if exists dn_photo_ins on storage.objects;
create policy dn_photo_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'dongne-photos' and (storage.foldername(name))[1] in ('pins', auth.uid()::text)
              and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, true));
