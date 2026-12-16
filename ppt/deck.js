// 얍 발표 자료. 슬라이드 내용은 아래 SLIDES 한 곳에만 쓴다.
// 숫자 출처(2026-12-13 22시 실측): 핀 89·댓글 294(예시 85·291 제외 실제 핀 4·댓글 3·좋아요 2)는 Supabase 집계, 커밋 121·버그 18은 git log.
// 평가지 문항은 제목으로 드러내지 않고 이야기 흐름에 녹였다. covers = 그 장이 답하는 기말 발표 평가지 문항(화면에는 안 보인다. 빠진 문항 점검용).
import { config } from '../js/config.js';
const APP = 'https://yapmap.kro.kr';

const SLIDES = [
  { cls: 'cover', html: `
    <h1>얍</h1>
    <p class="sub">우리 동네 썰 지도</p>
    <p class="lead">매일 지나치는 골목과 벤치에 남은 진짜 이야기를, 지도에서 꺼내 보는 앱</p>
    <p class="by">김민상 · 2026년 12월</p>` },

  { covers: ['사용자의 불편'], cls: 'alley', html: `<div class="txt">
    <h2>이야기는 장소에서 생기는데,<br>남는 곳에는 장소가 없다</h2>
    <p class="lead">자취하는 대학생이 소개팅을 한 망원 한강공원을 지나친다. 친구에게 그 썰을 들려주려면 단톡방에 길게 쓰고 위치를 따로 보내야 하고, 그 벤치를 지나는 다른 사람은 아무것도 모른다.</p>
    <div class="rows">
      <div><span class="k">커뮤니티 글</span><span class="v">학교 단위, 시간 순서. 어디서 생긴 일인지 금방 묻힌다</span></div>
      <div><span class="k">인스타 스토리</span><span class="v">아는 사람만, 24시간 뒤 사라진다</span></div>
      <div><span class="k">지도 앱 리뷰</span><span class="v">가게 평가뿐. 사람 이야기를 쓸 자리가 없다</span></div>
    </div></div>` },

  { covers: ['기존 방식 대비 효용'], html: `
    <h2>같은 소개팅 썰이,<br>그 공원 자리에 그대로 남는다</h2>
    <div class="two">
      <div class="side"><h3>단톡방에서는</h3><p>길게 쓰고, 지도 앱에서 위치를 찾아 따로 보내고, 친구는 둘을 맞춰 읽는다. 한 달 뒤엔 대화에 묻힌다.</p></div>
      <div class="side on withshot"><img class="sideshot" src="img/app-pin.jpg" alt=""><h3>얍에서는</h3><p>그 자리에 한 줄 꽂고 공유 한 번. 카톡에 그 동네 지도와 첫 문장이 담긴 카드가 가고, 누르면 그 핀이 바로 열린다.</p><p>썰이 그 자리에 계속 남아, 나중에 그 공원을 지나는 모르는 사람도 읽고 댓글을 단다.</p></div>
    </div>
    <p class="note">다시 열 이유도 따로 만들었다. 추억 썰만으로는 2~4일째 다시 열 이유가 약해서, 같은 지도에 72시간 지나면 사라지는 스냅을 얹었다.</p>` },

  { covers: ['핵심 작업 완료', '예외 상황 대응'], cls: 'demo', html: `<div>
    <h2>지금 처음 연 사람으로<br>해 보겠습니다</h2>
    <p class="lead">설치 없이 빈 상태에서 시작한다. 사용법 네 장을 넘기면 바로 지도다.</p>
    <div class="rows">
      <div><span class="k">로그인 없이 썰 누르기</span><span class="v">“카카오로 로그인해 주세요”. 로그인하고 오면 누르려던 썰이 그대로 열린다</span></div>
      <div><span class="k">썰 꽂기</span><span class="v">자리를 고르고, 종류와 한 줄을 적어 꽂는다. 핀이 톡 떨어진다</span></div>
      <div><span class="k">공유</span><span class="v">카톡으로 보내면 그 동네 지도와 첫 문장이 담긴 카드가 간다</span></div>
    </div>
    <div class="qr"><span id="qr"></span><div><p class="url">yapmap.kro.kr</p><p>설치 없이 바로</p></div></div>
    <p class="newtab"><a href="/" target="_blank" rel="noopener">새 탭에서 열기</a> · 카카오 로그인·카메라가 슬라이드 안에서 막히면</p></div>
    <div class="live" id="live"><iframe title="얍 실제 앱" allow="geolocation" data-src="/"></iframe></div>` },

  { covers: ['조건 변경'], cls: 'pair', html: `
    <h2>같은 핀이,<br>공개 범위 하나로 미리보기부터 달라진다</h2>
    <p class="lead">핀을 공유하면 카톡·인스타에 이 그림이 미리보기로 붙는다. ‘모두 공개’를 ‘친구만’으로 바꾸면 그림과 제목이 바뀌고, 친구가 아닌 사람은 링크를 열어도 내용을 못 본다.</p>
    <div class="two">
      <figure><img class="og" src="img/og-pin.jpg" alt="모두 공개 핀의 미리보기: 장소와 첫 문장, 지도와 핀"><figcaption><b>모두 공개</b> · 제목 “[망원 한강공원 잔디밭] 주선자가 추천해 준…”</figcaption></figure>
      <figure><img class="og" src="img/og-friend.jpg" alt="친구만 핀의 미리보기: 넓은 지도에 동그라미와 '친구에게만 보이는 썰'"><figcaption><b>친구만</b> · 제목 “친구만 볼 수 있는 썰이 왔어요”, 본문·장소 이름 없음</figcaption></figure>
    </div>` },

  { covers: ['예외 상황 대응'], html: `
    <h2>잘못 누르거나 아무것도 없어도<br>지도는 멈추지 않는다</h2>
    <div class="rows">
      <div><span class="k">썰이 없는 동네</span><span class="v">“이 동네 첫 썰을 꽂아 보세요” 한 줄로 바뀐다</span></div>
      <div><span class="k">지워졌거나 기한이 지난 썰</span><span class="v">링크를 열면 “사라진 썰이에요”와 <b>그 동네 보기</b> 버튼</span></div>
      <div><span class="k">위치 권한 거부</span><span class="v">“위치를 받지 못했어요. 가고 싶은 동네를 찾아 주세요.”와 <b>동네 찾기</b></span></div>
      <div><span class="k">하루에 너무 많이</span><span class="v">여섯 번째 핀은 서버가 막고 “오늘은 핀을 5개까지 꽂을 수 있어요”</span></div>
    </div>` },

  { covers: ['팀의 설계 결정'], html: `
    <h2>읽기는 그냥,<br>쓰기는 로그인하고 익명으로</h2>
    <div class="rows">
      <div><span class="k">앱 대신 웹</span><span class="v">썰은 링크로 퍼진다. 받은 사람이 설치 없이 바로 읽어야 해서 웹으로, 자주 쓰면 홈 화면에 추가</span></div>
      <div><span class="k">구경은 그냥, 쓰기는 로그인</span><span class="v">처음 온 사람은 받은 썰을 바로 읽고, 더 보려면 카카오 로그인. 쓰는 사람은 익명이 기본이라 부담이 적다</span></div>
      <div><span class="k">댓글은 한 번</span><span class="v">한 사람이 한 핀에 딱 한 줄. 싸움판 대신 한 줄씩 아껴 쓰게</span></div>
      <div><span class="k">빈 지도 막기</span><span class="v">첫 사용자가 빈 지도를 보지 않게 예시 썰 85개를 대학가·핫플에 미리 꽂았다(운영진 표시)</span></div>
      <div><span class="k">AI가 좋아져도</span><span class="v">가게 추천은 AI 지도가 더 잘하게 된다. 하지만 그 벤치에서 있었던 누군가의 썰은 사람이 꽂아야 남는다</span></div>
    </div>` },

  { covers: ['AI 제안에 대한 판단'], html: `
    <h2>AI가 만든 공유 링크를<br>카톡에 직접 보내 보고 고쳤다</h2>
    <div class="rows">
      <div><span class="k">AI가 만든 것</span><span class="v">Claude가 만든 핀 링크는 주소 뒤에 #/핀/번호를 붙이는 방식이었다</span></div>
      <div><span class="k">보내 보니</span><span class="v">카톡에서 모든 핀이 같은 미리보기로 나왔다. 카톡이 # 뒤를 읽지 않는 것을 확인했다</span></div>
      <div><span class="k">고친 것</span><span class="v">서버가 핀마다 제목·그림을 만드는 /p/핀번호 주소로 바꿨다. 방금 본 두 미리보기 그림이 그렇게 나온다</span></div>
    </div>
    <p class="note">기획 제안도 같은 식으로 걸렀다. Gemini의 “공유 링크로 온 사람에게 바로 위치 권한을 물으면 떠난다”는 받아들여, 권한은 <b>+ 여기에 썰 꽂기</b>를 누를 때 처음 묻게 바꿨다. Claude의 “첫 화면에 카드 한 장을 걸쳐 두자”는 게시판처럼 보여 버리고 지도만 꽉 채웠다.</p>` },

  { covers: ['Git으로 확인한 개선'], html: `
    <h2>휴대폰으로 써 보다가,<br>지도가 회색으로 빈 것을 봤다</h2>
    <div class="rows">
      <div><span class="k">본 것</span><span class="v">로그인 안 한 사람이 공유 링크에서 ‘이 동네 다른 썰 보기’를 누르면 지도가 회색으로 비었다</span></div>
      <div><span class="k">원인</span><span class="v">지도 중심을 {lat, lng} 객체로 넘겼는데 카카오 지도 어댑터는 [위도, 경도] 배열만 읽어 중심이 빈 값이 됐다</span></div>
      <div><span class="k">커밋 4625eb0</span><span class="v">js/map-kakao.js 3줄 추가, 1줄 삭제. 배열과 객체를 둘 다 받게 고친 뒤 실제 사이트에서 지도 타일 33장이 정상으로 그려지는 것을 확인</span></div>
    </div>
    <p class="note">12월 12일부터 이틀 동안 커밋 121개, 그중 실제로 써 보며 찾은 버그 수정이 18개다. 로그인 안 한 사용자가 서버에 직접 핀을 올릴 수 있던 구멍도 커밋 0fc37a7로 막았다.</p>` },

  { covers: ['실제 사용 사례'], html: `
    <h2>발표자가 이틀 동안<br>실제 동네에서 써 봤다</h2>
    <div class="rows">
      <div><span class="k">12월 12~13일</span><span class="v">아이폰 홈 화면에 추가해 쓰며 핀 4개, 댓글 3개, 좋아요 2개를 남겼다</span></div>
      <div><span class="k">친구와</span><span class="v">초대 링크로 친구 1명과 친구를 맺고, 친구만 핀이 서로 보이는지 확인했다</span></div>
      <div><span class="k">공유</span><span class="v">카톡과 인스타 DM으로 핀 링크를 보내 미리보기가 붙는지, ‘카카오톡으로 보내기’ 카드가 열리는지 직접 받아 봤다</span></div>
      <div><span class="k">그래서 고친 것</span><span class="v">친구 이름이 ‘동네 친구’로 나옴, 아이폰 상단 흐림, 첫 카카오 로그인 뒤 안 돌아옴, 다른 썰 지도 안 뜸</span></div>
    </div>
    <p class="note tiny">지도에 있는 썰 89개 중 85개, 댓글 294개 중 291개는 빈 지도를 막으려 운영진이 넣은 예시다. 위 숫자는 그것을 뺀 실제 사용이다.</p>` },

  { covers: ['수익 모델'], html: `
    <div class="revtop"><h2>쓰는 사람은 무료,<br>썰 데이터를 가게가 산다</h2><div class="money"><div><b>2,707억 원</b><span>당근 2025 매출. 이용자는 무료, 동네 광고로</span></div><div><b>노출당 과금</b><span>‘광고’ 표시 가게 핀, 반경 300m~1km</span></div><div><b>가게 30곳</b><span>대학가 한 곳에서 먼저 무료로 받아 잰다</span></div></div></div>
    <div class="shots"><figure><img src="img/rev-yap-biz-area.jpg" alt=""><figcaption><b>가게 기준 상권</b>반경 안 썰이 몇 시·무슨 요일에 꽂히나</figcaption></figure><figure><img src="img/rev-yap-biz-me.jpg" alt=""><figcaption><b>내 위치 기준</b>가게 밖에 나가서도 그 자리 기준으로</figcaption></figure><figure><img src="img/rev-yap-biz-ad.jpg" alt=""><figcaption><b>광고 성과</b>날마다 노출(예시)과 내 광고</figcaption></figure><figure><img src="img/rev-yap-adpin.jpg" alt=""><figcaption><b>사람들 지도</b>썰 핀 사이에 ‘광고’ 핀 하나</figcaption></figure></div>
    <p class="note tiny">지금 배포된 얍 비즈니스 화면. 예시 가게 ‘오후세시 커피’(지어낸 이름)를 망원 카페거리에 두고, 반경 500m 안 썰 35개(이 중 34개는 시연용 예시 썰)로 계산. 지도는 실제 앱과 같은 카카오맵. 출처: 당근 2025년 감사보고서 공시 보도(2026.3.27). 수익 방향은 Gemini 회의(동네썰지도 020).</p>` },

  { covers: ['외부 공개 판단'], html: `
    <h2>링크만 받은 친구도<br>여기까지는 혼자 쓸 수 있다</h2>
    <div class="two">
      <div class="side on"><h3>링크만으로 되는 것</h3><p>링크로 썰 읽기, 카카오 로그인, 썰 꽂기와 공유, 댓글, 친구 맺기, 스냅 사진 올리기</p></div>
      <div class="side"><h3>아직 안 되는 것</h3><p>새 댓글 알림(웹이라 아이폰은 홈 화면에 추가해야 받을 수 있는데 아직 안 붙임), 위젯, 신고가 많아질 때 운영자 혼자 보는 구조</p></div>
    </div>
    <p class="note">다음 한 달: 캠퍼스 한 곳과 홍대·신촌 한 곳에 진짜 썰 30개, 에브리타임으로 첫 100명. 공유 링크로 온 사람 중 로그인까지 간 비율을 잰다.</p>` },

  { cls: 'cover end', html: `
    <h2>우리 동네에도<br><span class="hl">썰 하나</span> 꽂아 보세요</h2>
    <p class="lead">yapmap.kro.kr</p>
    <p class="by">감사합니다</p>` },
];

const stage = document.getElementById('stage');
const total = SLIDES.length;
let at = 0;

function fitLive() {
  const box = document.getElementById('live'); if (!box) return;
  const f = box.querySelector('iframe');
  if (!f.src) startDemo(f);
  const s = box.clientWidth / 390;
  f.style.transform = `scale(${s})`;
}
const ro = new ResizeObserver(fitLive);
// 시연 앱은 같은 주소라 이 브라우저의 저장소를 같이 쓴다. 이미 사용법을 봤어도 처음 연 사람처럼 보이게 사용법 기록을 지우고 연다.
// 위치: 발표 페이지가 먼저 위치를 받아 보고, 받으면 앱도 실제 위치로(iframe에 geolocation 허용) 연다.
// 못 받으면(권한 거부·시간 초과) '동네 찾기'로 빠지지 않게 ?at= 로 PPT_FALLBACK 좌표(기본 홍대)에서 시작한다(앱이 이미 받는 옵션).
const FALLBACK = config.PPT_FALLBACK;   // 좌표는 js/config.js 의 PPT_FALLBACK 한 곳에서만 바꾼다
function startDemo(f) {
  try { ['dss:v1:tutorial', 'dss:v1:tutorial-snap', 'dss:v1:snaphint'].forEach((k) => localStorage.removeItem(k)); } catch {}
  const open = (q) => { f.src = f.dataset.src + '?' + (q ? q + '&' : '') + 't=' + Date.now(); };
  if (!navigator.geolocation) return open('at=' + FALLBACK);
  // 맥은 첫 위치를 잡는 데 몇 초 넘게 걸리기도 하고, 권한 창이 뜨면 사람이 누를 때까지 기다려야 한다. 그래서 넉넉히 15초.
  let done = false; const t = setTimeout(() => { if (!done) { done = true; open('at=' + FALLBACK); } }, 15000);
  navigator.geolocation.getCurrentPosition(() => { if (done) return; done = true; clearTimeout(t); open(''); },
    () => { if (done) return; done = true; clearTimeout(t); open('at=' + FALLBACK); }, { timeout: 15000, maximumAge: 300000 });
}

function show(i) {
  at = Math.max(0, Math.min(total - 1, i));
  const s = SLIDES[at];
  stage.innerHTML = `<section class="slide ${s.cls || ''}" aria-label="${at + 1}번째 장">${s.html}</section>`;
  document.getElementById('count').textContent = `${at + 1} / ${total}`; // 평가지 문항(covers)은 화면에 안 띄운다
  document.getElementById('bar').style.width = `${((at + 1) / total) * 100}%`;
  document.getElementById('prev').disabled = at === 0;
  document.getElementById('next').disabled = at === total - 1;
  history.replaceState(null, '', `#${at + 1}`);
  const qr = document.getElementById('qr');
  if (qr && window.qrcode) { const q = qrcode(0, 'M'); q.addData(APP); q.make(); qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
  const live = document.getElementById('live');
  ro.disconnect(); if (live) { ro.observe(live); fitLive(); }
}

addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('input, textarea')) return;
  if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); show(at + 1); }
  else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); show(at - 1); }
  else if ((e.key === 'r' || e.key === 'R') && document.getElementById('live')) startDemo(document.querySelector('#live iframe'));   // 리허설: 시연 앱을 처음부터
  else if (e.key === 'Home') show(0);
  else if (e.key === 'End') show(total - 1);
  else if (e.key === 'f' || e.key === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); }
});
document.getElementById('prev').onclick = () => show(at - 1);
document.getElementById('next').onclick = () => show(at + 1);
// 앱 화면(iframe)을 누른 뒤에도 키로 넘길 수 있게, 바깥을 누르면 발표 쪽으로 포커스를 돌린다
stage.addEventListener('click', (e) => { if (!e.target.closest('.live')) stage.focus(); });
addEventListener('hashchange', () => { const n = (parseInt(location.hash.slice(1), 10) || 1) - 1; if (n !== at) show(n); });
show((parseInt(location.hash.slice(1), 10) || 1) - 1);
