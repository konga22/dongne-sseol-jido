// 어드민 전용: 신고 들어온 핀 목록(신고로 숨겨진 핀 포함). 누르면 그 핀으로 이동, 줄 아래 [삭제] [신고 지우기]. 서버 함수(rpc/dongne_admin_*)가 어드민인지 검사한다.
import { store } from './store.js';
import { $, esc, toast, ago } from './ui.js';
import { confirmDelete, confirmBox } from './actions.js';

let el = null;
function build() {
  el = document.createElement('section'); el.id = 'adminrep'; el.className = 'full-panel'; el.setAttribute('aria-label', '신고 들어온 핀');
  el.innerHTML = '<div class="bar"><h2>신고 들어온 핀</h2><button id="ar-x">닫기</button></div><div class="body" id="ar-body"></div>';
  $('#phone').appendChild(el); $('#ar-x').onclick = () => el.classList.remove('open');
}
export async function countReports() { try { return (await store.adminReports()).length; } catch { return null; } }
export async function openReports({ onOpenPin } = {}) {
  if (!el) build(); el.classList.add('open');
  const body = $('#ar-body'); body.innerHTML = '<div class="empty">불러오는 중</div>';
  let list;
  try { list = await store.adminReports(); } catch { body.innerHTML = '<div class="empty">신고 목록을 불러오지 못했어요. 잠시 뒤 다시 해 보세요.</div>'; return; }
  if (!list.length) { body.innerHTML = '<div class="empty">신고 들어온 핀이 없어요</div>'; return; }
  const who = (p) => (p.anon ? `${esc(p.nick || '닉네임 없음')} (익명으로 올림)` : esc(p.nick || '닉네임 없음'));
  body.innerHTML = list.map((p, i) => `<div class="rrow"><button class="rmain" data-i="${i}"><b>${esc(p.place || '(장소 없음)')}${p.hidden ? '<span class="rtag">숨겨짐</span>' : ''}</b>
    <em>${who(p)} · 신고 ${p.reportCount}개${p.lastReportAt ? ' · 최근 ' + ago(p.lastReportAt) : ''}</em><small>${esc((p.story || '').slice(0, 60))}</small></button>
    <div class="ract"><button data-del="${i}" class="rdel">삭제</button><button data-clr="${i}">신고 지우기</button></div></div>`).join('');
  body.onclick = (e) => {
    const m = e.target.closest('.rmain'), d = e.target.closest('[data-del]'), c = e.target.closest('[data-clr]');
    if (m) { const p = list[+m.dataset.i]; el.classList.remove('open'); store.adoptPin(p); onOpenPin && onOpenPin(p); return; }
    if (d) {
      const p = list[+d.dataset.del];
      confirmDelete({ title: '이 핀을 지울까요?', body: `${p.place || '이 핀'} · ${p.nick || ''}. 댓글·좋아요·신고·사진도 함께 사라지며 되돌릴 수 없어요.`,
        onConfirm: async () => { await store.adminDeletePin(p.id); toast('지웠어요'); openReports({ onOpenPin }); } });
    }
    if (c) {
      const p = list[+c.dataset.clr];
      confirmBox({ title: '신고를 지울까요?', body: `${p.place || '이 핀'}의 신고 ${p.reportCount}개를 모두 지워요. 숨겨진 핀이면 다시 보여요.`, ok: '신고 지우기',
        onOk: () => store.adminClearReports(p.id).then(() => { toast('신고를 지웠어요'); openReports({ onOpenPin }); }, () => toast('지우지 못했어요. 다시 해 보세요')) });
    }
  };
}
