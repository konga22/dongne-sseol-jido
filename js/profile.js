// 내 정보: 계정(로그인 상태·이름·올린 핀·친구·로그아웃). 내 발자국은 지도 기록이라 따로 두고, 여기서는 들어가는 줄만 둔다.
import { store } from './store.js';
import { inviteCopy, inviteKakao } from './invite.js';
import { $, esc, toast, copyText, shareBase, ago, LIVE_NAME } from './ui.js';
import { normCat } from './cats.js';
import { confirmBox } from './actions.js';
import { needsLogin, askLogin } from './gate.js';
import { openTutorial } from './tutorial.js';
import { countReports } from './adminreports.js';

const el = $('#me'), btn = $('#btn-me');
let onClose = null, onOpen = null, onFoot = null, onFriends = null, onReports = null, onBiz = null;

// 보이는 이름: 카카오에서 받은 이름, 없으면 앱 닉네임
export const whoName = () => { const a = store.account(); return (a && a.name) || store.me().nick || '내'; };
// 홈의 상태 버튼: 로그인 전이면 '로그인', 뒤면 이름 첫 글자 동그라미. 새 댓글이 있으면 점.
export function drawMeButton() {
  const a = store.account(), dot = store.newCommentCount() > 0 ? '<i class="dotmark"></i>' : '';
  if (a && a.kakao) { btn.className = 'glass in'; btn.innerHTML = `<span>${esc(Array.from(whoName())[0] || '내')}</span>${dot}`; btn.setAttribute('aria-label', `내 정보, ${whoName()} 로그인됨`); }
  else { btn.className = 'glass out'; btn.innerHTML = `${a ? '로그인' : '내 정보'}${dot}`; btn.setAttribute('aria-label', a ? '로그인' : '내 정보'); }
}
$('#me').innerHTML = '<div class="bar"><h2>내 정보</h2><button id="me-x">닫기</button></div><div class="body" id="me-body"></div>';
$('#me-x').onclick = () => { el.classList.remove('open'); onClose && onClose(); };

export function openProfile(o = {}) {
  onClose = o.onClose; onOpen = o.onOpenPin; onFoot = o.onOpenFootprint; onFriends = o.onOpenFriends; onReports = o.onOpenReports; onBiz = o.onOpenBiz; el.classList.add('open'); draw();
}

async function draw() {
  const body = $('#me-body'), a = store.account(), kakao = !!(a && a.kakao);
  const mine = store.myPins().filter((p) => p.source !== '시험용');
  const anon = mine.filter((p) => p.anon !== false).length, named = mine.length - anon;
  const head = kakao
    ? `<div class="who"><span class="av">${esc(Array.from(whoName())[0] || '내')}</span><div><b>${esc(whoName())}</b><em>카카오로 로그인됨${a.admin ? ' <span class="adm">어드민</span>' : ''}</em></div></div>`
    : `<div class="who"><span class="av off">?</span><div><b>로그인하지 않았어요</b><em>${a ? '지금은 이름 없이 둘러보는 중' : '이 기기에만 저장돼요'}</em></div></div>`
      + (a ? '<p class="hint">로그인하면 핀을 올리고, 다른 폰에서도 내 핀을 이어 볼 수 있어요. 올릴 때 익명으로도 올릴 수 있어요.</p><button class="big" id="me-in">카카오로 로그인</button>' : '');
  const list = mine.length
    ? mine.map((p) => `<button data-id="${p.id}"><span>${esc(p.place)}</span><em>${p.kind === '지금' ? LIVE_NAME : esc(normCat(p.emotion))} · ${p.anon !== false ? '익명' : '이름 공개'} · ${ago(p.createdAt)}</em></button>`).join('')
    : '<div class="empty">아직 올린 핀이 없어요</div>';
  body.innerHTML = `${head}
    <button class="row" id="me-fp"><span>내 발자국</span><em>다녀온 동네 지도 ›</em></button>
    <div class="mh">올린 핀 ${mine.length}개<small>익명 ${anon} · 이름 공개 ${named}</small></div>
    <div class="plist" id="me-list">${list}</div>
    ${kakao && a.admin ? '<button class="row" id="me-rp"><span>신고 들어온 핀</span><em id="me-rpn">세는 중</em></button>' : ''}
    ${kakao && a.admin ? '<button class="row" id="me-og"><span>미리보기 그림 다시 만들기</span><em id="me-ogn">›</em></button>' : ''}
    <button class="row" id="me-fl"><span>친구</span><em id="me-fc">세는 중</em></button>
    <button class="row" id="me-invk"><span>카카오톡으로 초대하기</span><em>›</em></button>
    <button class="row" id="me-inv"><span>친구 초대 링크 복사</span><em>›</em></button>
    <button class="row" id="me-tut"><span>사용법 다시 보기</span><em>›</em></button>
    <button class="row bizrow" id="me-biz"><span>얍 비즈니스</span><em>가게 사장님이라면 ›</em></button>
    ${kakao ? '<button class="out" id="me-out">로그아웃</button>' : ''}
    ${a && a.realAdmin ? `<button class="advsw" id="me-adv" role="switch" aria-checked="${a.admin}">어드민 모드 <b>${a.admin ? '켜짐' : '꺼짐'}</b></button>` : ''}`;
  const rp = $('#me-rp'); if (rp) { rp.onclick = () => { el.classList.remove('open'); onReports && onReports(); }; countReports().then((n) => { const e = $('#me-rpn'); if (e) e.textContent = n == null ? '불러오지 못했어요' : `${n}개 ›`; }); }
  const adv = $('#me-adv'); if (adv) adv.onclick = () => { store.setAdminView(!store.adminView()); location.reload(); };   // 화면 전체가 일반/어드민 기준으로 다시 그려지게 새로 연다
  const og = $('#me-og'); if (og) og.onclick = async () => {
    if (og.disabled) return; og.disabled = true; const e = $('#me-ogn');
    try {
      const r = await store.rebuildOgAll((d, t, f) => { if (e) e.textContent = `${d}/${t}${f ? ` · 실패 ${f}` : ''}`; });
      if (e) e.textContent = r ? `${r.total - r.failed}개 만듦${r.failed ? ` · 실패 ${r.failed}` : ''}` : '어드민만 쓸 수 있어요';
      toast(r ? (r.failed ? `미리보기 그림 ${r.total - r.failed}개를 만들고 ${r.failed}개는 못 만들었어요(다시 눌러 보세요)` : `미리보기 그림 ${r.total}개를 만들었어요`) : '서버에 연결돼 있어야 해요', 3600);
    } catch { if (e) e.textContent = '실패'; toast('미리보기 그림을 만들지 못했어요', 3200); }
    og.disabled = false;
  };
  $('#me-fl').onclick = () => needsLogin() ? askLogin({ why: '친구 목록을 보려면' }) : onFriends && (el.classList.remove('open'), onFriends());
  $('#me-tut').onclick = () => { el.classList.remove('open'); onClose && onClose(); openTutorial(null, true); };
  $('#me-fp').onclick = () => { el.classList.remove('open'); onFoot && onFoot(); };
  $('#me-biz').onclick = () => { el.classList.remove('open'); onBiz && onBiz(); };
  $('#me-list').onclick = (e) => { const b = e.target.closest('button'); if (b && onOpen) { el.classList.remove('open'); onOpen(store.pin(b.dataset.id)); } };
  $('#me-inv').onclick = () => needsLogin() ? askLogin({ why: '친구와 지도를 나누려면' }) : inviteCopy();
  $('#me-invk').onclick = () => needsLogin() ? askLogin({ why: '친구와 지도를 나누려면' }) : inviteKakao();
  const inn = $('#me-in'); if (inn) inn.onclick = () => { inn.disabled = true; inn.textContent = '카카오로 가는 중'; store.linkKakao().catch(() => { toast('카카오로 가지 못했어요. 잠시 뒤 다시 해 보세요', 3600); inn.disabled = false; inn.textContent = '카카오로 로그인'; }); };
  const out = $('#me-out'); if (out) out.onclick = () => confirmBox({
    title: '로그아웃할까요?', body: '로그아웃하면 이 폰에서는 내 핀이 보이지 않아요. 같은 카카오로 다시 들어오면 그대로 돌아와요.', ok: '로그아웃',
    onOk: () => store.logout().catch(() => toast('로그아웃하지 못했어요')),
  });
  const n = await store.friendCount(); const fc = $('#me-fc'); if (fc) fc.textContent = n == null ? '불러오지 못했어요' : `${n}명 ›`;
}
