-- 종류 6개(썰·꿀팁·흑역사·설렘·이별·힐링·잡담)로 바꾼다. 서버에 있는 옛 행(이별·썸·대학)은 그대로 두고
-- 화면에서 새 이름으로 읽으므로, 옛 이름도 허용 목록에 남긴다.
alter table dongne_pins drop constraint if exists dongne_pins_emotion_check;
alter table dongne_pins add constraint dongne_pins_emotion_check
  check (emotion is null or emotion in ('이별', '썸', '대학', '썰', '꿀팁', '흑역사', '설렘·이별', '힐링', '잡담'));
