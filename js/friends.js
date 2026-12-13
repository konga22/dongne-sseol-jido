// 친구 목록 화면 + 친구 신청 카드(초대 링크를 연 사람에게). 서버 함수는 supabase/migrations/20261213180000_*.sql.
import { store } from './store.js';
import { inviteCopy, inviteKakao } from './invite.js';
import { $, esc, toast, copyText, shareBase } from './ui.js';
import { confirmBox, layer, closeOverlay } from './actions.js';

const ini = (name) => Array.from(name || '친')[0];
const av = (name, url) => url ? `<img class="fv" src="${esc(url)}" alt="" data-n="${esc(ini(name))}" referrerpolicy="no-referrer">` : `<span class="fv">${esc(ini(name))}</span>`;
// 사진을 못 불러오면 이름 첫 글자 동그라미로 바꾼다
addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.classList.contains('fv')) { const s = document.createElement('span'); s.className = 'fv'; s.textContent = t.dataset.n || ''; t.replaceWith(s); } }, true);
const day = (t) => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };

/* ---------- 친구 목록 ---------- */
// 그 친구가 올린 핀 중 내가 볼 수 있는 가장 최근 것. 친구 판정은 지도와 같다(작성자 id 또는 글쓴이 코드). 익명+모두 공개는 제외, 만료·신고로 숨겨진 핀 제외.
function latestPin(f) {
  const now = Date.now();
  return store.pins().filter((p) => (p.authorId === f.friend_id || (f.code && p.circle === f.code)) && (p.visibility === '친구만' || p.anon === false)
    && !(p.expiresAt && p.expiresAt <= now) && !store.isHidden(p)).sort((a, b) => b.createdAt - a.createdAt)[0] || null;
}
let fl = null;
function build() {
  fl = document.createElement('section'); fl.id = 'friends'; fl.className = 'full-panel'; fl.setAttribute('aria-label', '친구');
  fl.innerHTML = '<div class="bar"><h2>친구</h2><button id="fl-x">닫기</button></div><div class="body" id="fl-body"></div>';
  $('#phone').appendChild(fl); $('#fl-x').onclick = () => fl.classList.remove('open');
}
export async function openFriends({ onOpenPin } = {}) {
  if (!fl) build(); fl.classList.add('open');
  const body = $('#fl-body'); body.innerHTML = '<div class="empty">불러오는 중</div>';
  let list;
  try { list = await store.friends(); } catch { body.innerHTML = '<div class="empty">친구 목록을 불러오지 못했어요. 잠시 뒤 다시 해 보세요.</div>'; return; }
  if (!list.length) {
    body.innerHTML = '<div class="empty">아직 친구가 없어요<br>초대 링크를 보내 보세요</div><button class="big" id="fl-invk">카카오톡으로 초대하기</button><button class="big" id="fl-inv" style="margin-top:10px;background:var(--soft);color:var(--ink)">친구 초대 링크 복사</button>';
    $('#fl-invk').onclick = () => inviteKakao();
    $('#fl-inv').onclick = () => inviteCopy();
    return;
  }
  body.innerHTML = `<div class="flist">${list.map((f, i) => `<div class="frow"><button class="fmain" data-m="${i}">${av(f.name, f.avatar_url)}<span class="fi"><b>${esc(f.name)}</b><em>${day(f.since)}에 친구가 됐어요</em></span></button><button class="fend" data-i="${i}">끊기</button></div>`).join('')}</div>`;
  body.onclick = (e) => {
    const mm = e.target.closest('.fmain');
    if (mm) {   // 친구 줄: 그 친구가 최근에 올린 핀으로 이동(내가 볼 수 있는 핀 중 최신)
      const f = list[+mm.dataset.m], p = latestPin(f);
      if (!p) return toast(`${f.name}님은 아직 올린 핀이 없어요`);
      fl.classList.remove('open'); onOpenPin && onOpenPin(p); return;
    }
    const b = e.target.closest('.fend'); if (!b) return; const f = list[+b.dataset.i];
    confirmBox({ title: `${f.name}님과 친구를 끊을까요?`, body: '서로의 친구 목록에서 사라지고, 서로 친구에게만 보이던 핀도 안 보여요.', ok: '친구 끊기',
      onOk: () => store.removeFriend(f.friend_id, f.code).then(() => { toast('친구를 끊었어요'); openFriends({ onOpenPin }); }, () => toast('친구를 끊지 못했어요. 다시 해 보세요')) });
  };
}

/* ---------- 친구 신청 카드 ---------- */
export const inviteName = (i) => i.name || '동네 친구';
export function openInviteCard(code, info, done) {
  const n = inviteName(info);
  const o = layer(`<div class="ovl-dim"></div><div class="dlg inv" role="alertdialog" aria-label="친구 신청">${av(n, info.avatar_url)}<h3>${esc(n)}님이 친구 신청을 보냈어요</h3><p>친구가 되면 서로 친구에게만 보이는 핀을 볼 수 있어요.</p>
    <div class="dlg-btns"><button class="dlg-no" data-later>나중에</button><button class="dlg-ok" data-yes>친구 되기</button></div></div>`, 'ovl-dlg');
  let busy = false;
  const fin = (ok) => { closeOverlay(); done && done(ok); };
  o.onclick = async (e) => {
    if (busy) return;
    if (e.target.closest('[data-later]') || e.target.classList.contains('ovl-dim')) { store.dismissInvite(); return fin(false); }
    if (!e.target.closest('[data-yes]')) return;
    busy = true; const b = $('[data-yes]', o); b.textContent = '맺는 중'; b.disabled = true;
    try { await store.acceptInvite(code); toast(`${n}님과 친구가 됐어요`, 3000); fin(true); }
    catch { busy = false; b.textContent = '친구 되기'; b.disabled = false; toast('친구를 맺지 못했어요. 다시 해 보세요'); }
  };
}
