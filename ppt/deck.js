// 얍 발표 자료. 슬라이드 내용은 아래 SLIDES 한 곳에만 쓴다.
// 숫자 출처(2026-12-13 22시 실측): 핀·댓글·지역 수는 Supabase dongne_pins·dongne_comments 집계, 커밋 수는 git log(12/12 41개 + 12/13 80개).
const APP = 'https://yapmap.kro.kr';

const SLIDES = [
  { cls: 'cover', html: `
    <h1>얍</h1>
    <p class="sub">우리 동네 썰 지도</p>
    <p class="lead">매일 지나치는 골목과 벤치에 남은 진짜 이야기를, 지도에서 꺼내 보는 앱</p>
    <p class="by">김민상 · 2026년 12월</p>` },

  { cls: 'alley', html: `<div class="txt">
    <h2>이야기는 장소에서 생기는데,<br>남는 곳에는 장소가 없다</h2>
    <p class="lead">소개팅을 한 공원, 시험기간에 숨던 카페, 헤어진 골목. 이런 썰은 에브리타임 글이나 단톡방에 흘러가 버리고, 그 자리를 다시 지나는 사람은 아무것도 모른다.</p>
    <div class="rows">
      <div><span class="k">커뮤니티 글</span><span class="v">학교 단위, 시간 순서. 어디서 생긴 일인지 금방 묻힌다</span></div>
      <div><span class="k">인스타 스토리</span><span class="v">아는 사람만, 24시간 뒤 사라진다</span></div>
      <div><span class="k">지도 앱 리뷰</span><span class="v">가게 평가뿐. 사람 이야기를 쓸 자리가 없다</span></div>
    </div></div>` },

  { html: `
    <h2>그래서 <span class="hl">장소에 썰을 꽂는다</span></h2>
    <p class="lead">지도를 움직여 자리를 고르고, 한 줄을 쓰고, 꽂는다. 이름 없이 올려도 된다.</p>
    <div class="flow"><span>자리 고르기</span><i></i><span>종류 고르기</span><i></i><span>한 줄 쓰기</span><i></i><span>지도에 꽂기</span></div>
    <p class="note">종류는 썰 · 꿀팁 · 흑역사 · 설렘·이별 · 힐링 · 잡담 여섯 가지. 같은 지도에서 남의 썰을 구경하고, 한 사람이 한 핀에 댓글을 딱 한 번만 남긴다.</p>` },

  { html: `
    <h2>누가, 언제 열까</h2>
    <div class="rows">
      <div><span class="k">처음 타깃</span><span class="v">19~26세 대학생·자취생. 내 학교, 내 자취 동네의 썰이 궁금한 사람</span></div>
      <div><span class="k">여는 순간</span><span class="v">통학 지하철, 동네 카페, 도서관에서 심심할 때 “지금 내가 앉은 여기”를 열어 본다</span></div>
      <div><span class="k">넓혀 갈 타깃</span><span class="v">여행·데이트를 다니며 내 발자국을 전국 지도에 모으는 커플과 친구 무리</span></div>
      <div><span class="k">붙잡는 심리</span><span class="v">남의 비밀 엿보기(대나무숲), 우리 학교·우리 동네 소속감, 한 번뿐인 댓글의 진심</span></div>
    </div>` },

  { cls: 'split', html: `<div>
    <h2>링크 하나로 바로 열린다</h2>
    <p class="lead">설치도 가입도 없이 첫 화면이 지도다. 처음 온 사람에게는 사용법 네 장만 보여 주고, 공유받은 링크로 왔다면 그 핀이 바로 열린다.</p>
    <div class="rows">
      <div><span class="k">휴대폰 브라우저</span><span class="v">앱처럼 꽉 찬 화면, 홈 화면에 추가하면 아이콘으로</span></div>
      <div><span class="k">로그인</span><span class="v">구경은 그냥, 쓰고 댓글 달 때만 카카오 로그인</span></div>
    </div></div>
    <div class="fig"><div><img class="phone sm" src="img/app-first.jpg" alt="얍 첫 사용법 화면"><p class="figcap">처음 열면</p></div><div><img class="phone" src="img/app-pin.jpg" alt="공유받은 핀을 연 화면: 망원 한강공원 썰과 댓글 4개"><p class="figcap">공유 링크로 열면</p></div></div>` },

  { html: `
    <h2>네 가지로 계속 열게 만든다</h2>
    <div class="rows">
      <div><span class="k">추억 썰</span><span class="v">익명 또는 이름으로 남기는 장소 이야기. 사라지지 않고 그 자리에 쌓인다</span></div>
      <div><span class="k">스냅</span><span class="v">지금 여기서 찍은 사진 한 장이 지도에 떴다가 72시간 뒤 사라진다. 사진첩이 아니라 그 자리에서 찍은 것만</span></div>
      <div><span class="k">친구만</span><span class="v">친구 초대 코드로 이어진 사람에게만 보이는 핀. 친구 핀은 먹색으로 구분</span></div>
      <div><span class="k">내 발자국</span><span class="v">내가 핀을 꽂은 동네가 전국 지도에 칠해지고, 9:16 카드 한 장으로 스토리에 올린다</span></div>
    </div>` },

  { cls: 'split', html: `<div>
    <h2>썰 하나가 <span class="hl">다음 사람을 데려온다</span></h2>
    <p class="lead">핀을 카톡으로 보내면 링크 글자 대신 그 동네 지도와 첫 문장이 담긴 카드가 간다.</p>
    <div class="flow"><span>핀 공유</span><i></i><span>지도 카드</span><i></i><span>받은 썰 읽기</span><i></i><span>다른 썰은 로그인</span><i></i><span>친구 초대</span></div>
    <p class="note">로그인 전에는 받은 핀 하나만 끝까지 보이고, 지도는 움직일 수 있지만 다른 썰을 누르면 로그인 안내가 뜬다. 친구 초대도 [친구 되기] 버튼이 달린 카톡 카드로 보낸다.</p></div>
    <div class="fig"><div><img class="og" src="img/og-pin.jpg" alt="핀 링크 미리보기 그림: 망원 한강공원 지도와 첫 문장"><p class="figcap">핀마다 자동으로 그리는 링크 미리보기 그림</p></div></div>` },

  { cls: 'split', html: `<div>
    <h2>익명이라서 더 조심한다</h2>
    <div class="rows">
      <div><span class="k">신고</span><span class="v">신고 3번이면 자동으로 숨김. 운영자는 신고 목록을 따로 보고 어느 핀이든 지운다</span></div>
      <div><span class="k">친구만 핀</span><span class="v">링크 미리보기에 본문·장소 이름 없이 넓은 동네와 동그라미만. 내용은 로그인한 친구만</span></div>
      <div><span class="k">위치</span><span class="v">스냅 사진은 100m 안에서 흔들어 저장, 작성자·좌표는 공개 미리보기에 안 나간다</span></div>
      <div><span class="k">하루 제한</span><span class="v">한 사람이 하루 핀 5개, 댓글 20개까지 (서버에서 막는다)</span></div>
    </div></div>
    <div class="fig"><div><img class="og" src="img/og-friend.jpg" alt="친구만 핀의 미리보기 그림: 넓은 지도에 동그라미와 '친구에게만 보이는 썰'"><p class="figcap">친구만 핀의 미리보기</p></div></div>` },

  { html: `
    <h2>가볍게, 링크 하나로 돌아가게</h2>
    <div class="rows">
      <div><span class="k">화면</span><span class="v">빌드 없는 바닐라 JS 웹 앱. 휴대폰에서는 꽉 차게, PC에서는 가운데 폰 틀로</span></div>
      <div><span class="k">지도·로그인</span><span class="v">카카오 지도, 카카오 로그인, 카카오톡 공유</span></div>
      <div><span class="k">서버</span><span class="v">Supabase: 데이터베이스, 행 단위 권한 정책, 사진·미리보기 그림 저장소</span></div>
      <div><span class="k">배포</span><span class="v">Cloudflare Pages, 핀별 링크 미리보기(/p/핀번호)는 Pages Functions가 그때그때 만든다</span></div>
    </div>` },

  { html: `
    <h2>이틀 동안 만든 것</h2>
    <div class="stats">
      <div><div class="n">121<small>개</small></div><div class="l">커밋 (12월 12일 41개, 13일 80개)</div></div>
      <div><div class="n">89<small>개</small></div><div class="l">지도에 꽂힌 썰</div></div>
      <div><div class="n">294<small>개</small></div><div class="l">달린 댓글</div></div>
      <div><div class="n">38<small>곳</small></div><div class="l">썰이 있는 지역 (서울에서 제주까지)</div></div>
    </div>
    <p class="note">89개 가운데 85개는 첫 화면이 비지 않도록 운영진이 미리 채운 예시 썰이다(기획 단계의 ‘캠퍼스 한 곳에 시드 핀 먼저’ 전략). 댓글도 대부분 예시다.</p>` },

  { cls: 'demo', html: `<div>
    <h2>직접 열어 보세요</h2>
    <p class="lead">오른쪽은 지금 돌아가는 실제 앱이다. 휴대폰으로 QR을 찍으면 같은 지도가 열린다.</p>
    <div class="qr"><span id="qr"></span><div><p class="url">yapmap.kro.kr</p><p>설치 없이 바로</p></div></div></div>
    <div class="live" id="live"><iframe title="얍 실제 앱" data-src="/"></iframe></div>` },

  { html: `
    <h2>다음 한 달</h2>
    <div class="rows">
      <div><span class="k">한 곳에 몰기</span><span class="v">캠퍼스 한 곳과 홍대·신촌 한 곳에 진짜 썰 30개를 먼저 채운다</span></div>
      <div><span class="k">첫 100명</span><span class="v">에브리타임에 “우리 학교 썰 지도” 캡처와 링크로 한 동네에 모은다</span></div>
      <div><span class="k">재방문</span><span class="v">내 핀에 달린 새 댓글 알림, 스냅이 사라지기 전 다시 보기</span></div>
      <div><span class="k">재는 것</span><span class="v">공유 링크로 온 사람 중 로그인까지 간 비율, 첫 핀까지 걸린 시간</span></div>
    </div>` },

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
  if (!f.src) f.src = f.dataset.src;
  const s = box.clientWidth / 390;
  f.style.transform = `scale(${s})`;
}
const ro = new ResizeObserver(fitLive);

function show(i) {
  at = Math.max(0, Math.min(total - 1, i));
  const s = SLIDES[at];
  stage.innerHTML = `<section class="slide ${s.cls || ''}" aria-label="${at + 1}번째 장">${s.html}</section>`;
  document.getElementById('count').textContent = `${at + 1} / ${total}`;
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
