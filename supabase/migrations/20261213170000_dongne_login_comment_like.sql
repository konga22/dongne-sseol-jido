-- 사용자 결정(12/13): 로그인(카카오) 안 한 사람은 댓글·좋아요를 못 한다. 서버도 익명 사용자를 거절한다.
drop policy if exists cm_ins on public.dongne_comments;
create policy cm_ins on public.dongne_comments for insert to authenticated
  with check (author_id = auth.uid() and not coalesce((auth.jwt()->>'is_anonymous')::boolean, true));
drop policy if exists lk_ins on public.dongne_likes;
create policy lk_ins on public.dongne_likes for insert to authenticated
  with check (user_id = auth.uid() and not coalesce((auth.jwt()->>'is_anonymous')::boolean, true));
