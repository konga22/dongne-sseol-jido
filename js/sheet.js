import { normCat } from './cats.js';
import { store } from './store.js';
import { $, esc, ago, toast, copyText, draggable, shareUrl, passed, urgent, leftText, LIVE_NAME } from './ui.js';
import { pinSvg } from './pins.js';
import { centerAt, centerBand, select } from './map.js';
import { openCard } from './card.js';
import { actionSheet, confirmDelete } from './actions.js';
import { needsLogin, askLogin } from './gate.js';
import { openEdit } from './compose.js';
import { areaName } from './geo.js';
import { config } from './config.js';
import { sendKakao } from './kakaoshare.js';

const el = $('#sheet');
el.innerHTML = '<div class="grab"></div><div id="sheet-in" style="display:flex;flex-direction:column;flex:1 1 auto;min-height:0"></div>';
const inner = $('#sheet-in');
let cur = null, opts = {};
// 시트 위 손가락 움직임이 아래 지도(카카오 SDK의 문서 단위 터치 처리)로 새지 않게 한다. 시트 안 스크롤은 그대로 된다.
['touchstart', 'touchmove', 'touchend', 'touchcancel', 'pointerdown', 'wheel'].forEach((t) => el.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
draggable(el, $('.grab', el), { onClose: () => closeSheet(), onExpand: () => el.classList.add('full') });

export const sheetPin = () => cur;
export function openSheet(pin, o = {}) {
  cur = pin; opts = o; el.classList.remove('full', 'xl'); el.classList.toggle('live', pin.kind === '지금');
  render(); prefetchArea(pin); el.classList.add('open'); select(pin.id);
  if (!o.keepView) centerBand(pin.lat, pin.lng, el, o.zoom);   // 방금 꽂은 핀은 지도를 다시 옮기지 않는다(keepView)
}
// 주기 읽기로 새 댓글이 왔을 때 열린 시트의 댓글 목록만 새로 그린다.
store.onRevert = () => { if (cur) render(); };   // 좋아요·신고 서버 저장이 실패해 되돌렸으면 열린 시트를 다시 그린다
export function refreshComments() { if (!cur) return; const ul = $('#cms', inner); if (ul) ul.innerHTML = cmHtml(cur); }
export function closeSheet(silent) {
  if (!cur) return;
  el.classList.remove('open', 'full', 'xl'); cur = null;
  if (!silent) { select(null); opts.onClose && opts.onClose(); }
}

const tagHtml = (p) => p.source === '시험용' ? '<span class="tag test">시험용</span>' : p.source === '운영진' ? '<span class="tag team">운영진이 받은 사연</span>' : '';
function footHtml(p) {
  if (needsLogin()) return '<button type="button" class="inp cm-lock" id="cm-lock">로그인하면 댓글을 달 수 있어요</button>' + extra();   // 익명은 댓글·좋아요 불가(사용자 결정 2026-12-13): 누르면 카카오 로그인 창
  if (store.myComment(p.id)) return '<div class="stamp">내 댓글 완료 · 1/1</div>' + extra();
  return `<form id="cmf"><input class="inp" id="cmi" maxlength="80" placeholder="${p.kind === '지금' ? '이 순간에 딱 1번 남기기' : '이 추억에 딱 1번 남기기'}" aria-label="댓글"><button class="btn-p">남기기</button></form>` + extra();
}
const extra = () => opts.invite ? `<button class="linkbtn" id="more-pins">${opts.nearby ? `이 동네 다른 썰 ${opts.nearby}개 보기` : '이 동네 보기'}</button>` : '';
function cmHtml(p) {
  const cs = store.comments(p.id);
  return cs.length ? cs.map((c) => `<li><b>${esc(c.nick)} · ${ago(c.createdAt)}</b>${esc(c.text)}</li>`).join('') : '<li class="cm-empty">아직 남긴 댓글이 없어요. 첫 한 줄을 남겨 보세요.</li>';
}
function render() {
  const p = cur, liked = store.isLiked(p.id);
  inner.innerHTML = `
    <button class="back" id="back"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3L5 8l5 5"/></svg>목록으로</button>
    <div class="head"><div class="ttl"><h2>${esc(p.place)}</h2>
      <div class="sub"><span class="tag">${p.kind === '지금' ? passed(p) : esc(normCat(p.emotion))}</span>${p.kind === '지금' && urgent(p) ? `<span class="tag hot">${leftText(p)}</span>` : ''}${tagHtml(p)}<span>${esc(p.nick || '익명')}${p.kind === '지금' ? '' : ' · ' + ago(p.createdAt)}${p.editedAt ? ' <span class="edited">· 수정됨</span>' : ''}</span></div></div>
      <button class="more" id="more" aria-label="더보기">⋯</button></div>
    <div class="body">
      ${p.photo ? '<div class="photo" id="phbox"><div class="ld">사진 불러오는 중</div><img alt="" id="ph"><span class="exp glass" id="exp">펼치기</span></div>' : ''}
      <p class="story clamp" id="story">${esc(p.story)}</p><button class="tmore" id="tmore" hidden>더 보기</button>
      <div class="acts"><button class="act${liked ? ' on' : ''}" id="like" aria-label="좋아요"><svg width="20" height="20" viewBox="0 0 24 24" fill="${liked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg><span id="lc">${store.likeCount(p)}</span></button>
        <button class="act" id="share" aria-label="공유"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M9 7h8v8"/></svg>공유</button></div>
      <ul class="cm" id="cms">${cmHtml(p)}</ul>
    </div>
    <div class="foot" id="foot">${footHtml(p)}</div>`;
  if (p.photo) { const im = $('#ph', inner); im.onload = () => { im.classList.add('ok'); $('.ld', inner)?.remove(); }; im.onerror = () => { $('.ld', inner).textContent = '사진을 불러오지 못했어요'; }; im.src = p.photo; }
  if (p.photo) $('#phbox', inner).onclick = () => { const o = $('#phbox', inner).classList.toggle('orig'); el.classList.toggle('xl', o); $('#exp', inner).textContent = o ? '접기' : '펼치기'; };
  const st = $('#story', inner), tm = $('#tmore', inner);
  requestAnimationFrame(() => { if (st.scrollHeight > st.clientHeight + 1) tm.hidden = false; });
  tm.onclick = () => { st.classList.remove('clamp'); tm.hidden = true; };
  bind();
}
function bind() {
  const p = cur;
  const lock = $('#cm-lock', inner); if (lock) lock.onclick = () => askLogin({ why: '댓글을 달려면', back: p.id });
  $('#like', inner).onclick = () => { if (needsLogin()) return askLogin({ why: '좋아요를 하려면', back: p.id }); store.toggleLike(p.id); $('#like', inner).classList.toggle('on', store.isLiked(p.id)); $('#like svg', inner).setAttribute('fill', store.isLiked(p.id) ? 'currentColor' : 'none'); $('#lc', inner).textContent = store.likeCount(p); };
  const sh = $('#share', inner); if (sh) sh.onclick = () => shareMenu(p);
  $('#back', inner).onclick = () => closeSheet();
  $('#more', inner).onclick = (e) => { e.stopPropagation(); menu(); };
  $('#more-pins', inner)?.addEventListener('click', () => opts.onMorePins && opts.onMorePins());
  const f = $('#cmf', inner);
  if (f) f.onsubmit = (e) => {
    e.preventDefault();
    const text = $('#cmi', inner).value.trim();
    if (!text) { $('#cmi', inner).focus(); return; }
    if (!store.me().nick) return askNick(text);
    post(text);
  };
}
function askNick(text) {
  const foot = $('#foot', inner), sug = store.suggestNick();
  foot.innerHTML = `<form id="nkf"><input class="inp" id="nki" maxlength="12" value="${sug}" aria-label="닉네임"><button class="btn-p">확인</button></form>
    ${opts.invite ? '' : ''}<p class="note" style="margin:6px 4px 0;font-size:12px;color:var(--sub)">이 이름으로 댓글이 남아요. 바꿔도 돼요.</p>`;
  const i = $('#nki', inner); i.focus(); i.select();
  $('#nkf', inner).onsubmit = (e) => { e.preventDefault(); store.setNick(i.value.trim() || sug); post(text); };
}
async function post(text) {
  const pid = cur.id, btn = $('#cmf button, #nkf button', inner); if (btn) { btn.disabled = true; btn.textContent = '올리는 중'; }
  try { await store.addComment(pid, text); }
  catch (e) {   // 실패하면 쓴 글이 입력칸에 그대로 남는다
    if (cur && cur.id === pid) { $('#foot', inner).innerHTML = footHtml(cur); bind(); const i = $('#cmi', inner); if (i) i.value = text; toast(e.message === 'already' ? '이미 댓글을 남겼어요' : store.errText(e), 3600); }
    return;
  }
  if (!cur || cur.id !== pid) return;
  $('#cms', inner).innerHTML = cmHtml(cur);
  $('#foot', inner).innerHTML = footHtml(cur); bind();
}
// 공유 글: "[동네명] "본문 앞 22~25자…"" + 줄바꿈 + 링크. 닉네임·번지는 넣지 않는다(동네명은 동 단위).
const areaCache = new Map();
function prefetchArea(p) { if (!areaCache.has(p.id)) areaCache.set(p.id, areaName(p.lat, p.lng).catch(() => '')); return areaCache.get(p.id); }
export function clip(t) {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  if (s.length <= 25) return s;
  let cut = 24; const sp = s.lastIndexOf(' ', 25); if (sp >= 22) cut = sp;
  return s.slice(0, cut).trim() + '…';
}
export function shareText(p, area) {
  const where = '[' + (area || '우리 동네') + ']';
  if (p.kind === '지금') return where + ' ' + LIVE_NAME + ' 방금 올라온 사진';
  if (p.visibility === '친구만') return where + ' 친구에게만 열린 썰이에요';
  const c = clip(p.story);
  return c ? `${where} "${c}"` : where + ' 추억 썰이 올라왔어요';
}
async function shareLink(p) {
  const area = await Promise.race([prefetchArea(p), new Promise((r) => setTimeout(() => r(''), 1200))]);
  const intro = shareText(p, area), url = shareUrl(p.id), text = intro + '\n' + url, touch = matchMedia('(pointer: coarse)').matches;
  // 시스템 공유창에는 소개 글과 링크를 따로 넘긴다(인스타·카톡이 링크를 링크로 받아 미리보기를 붙인다). 복사는 한 덩어리 그대로.
  if (touch && navigator.share) { try { await navigator.share({ text: intro, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  toast((await copyText(text)) ? '글과 링크를 복사했어요' : '복사하지 못했어요');
}
// 카카오톡으로 보내기: 제목·설명·그림·버튼 링크를 카톡 feed 카드로. 카카오 SDK 가 안 되면(차단·오프라인·도메인 미등록) 시스템 공유로 대신한다.
// 핀별 미리보기 그림이 올라가 있으면 그 주소(고친 시각을 ?v= 로), 없거나 확인이 안 되면 기본 그림
async function ogImage(p) {
  const dflt = `${config.APP_URL}/og.png?v=3`;
  const u = store.ogUrl && store.ogUrl(p.id, p.editedAt || 0); if (!u || (p.visibility || '모두 공개') !== '모두 공개') return dflt;
  try { const r = await fetch(u, { method: 'HEAD', signal: AbortSignal.timeout(3000) }); return r.ok ? u : dflt; } catch { return dflt; }
}
async function shareKakao(p) {
  const area = await Promise.race([prefetchArea(p), new Promise((r) => setTimeout(() => r(''), 1200))]);
  const ok = await sendKakao({ title: shareText(p, area), description: `${p.kind === '지금' ? LIVE_NAME : normCat(p.emotion)} · 얍에서 보기`, url: shareUrl(p.id), imageUrl: await ogImage(p) });
  if (!ok) shareLink(p);
}
function shareMenu(p) {
  prefetchArea(p);
  actionSheet([{ label: '카카오톡으로 보내기', onClick: () => shareKakao(p) }, { label: '링크 공유', onClick: () => shareLink(p) }, { label: '스토리 이미지', onClick: () => openCard(p.kind === '지금' ? 'live' : 'story', p) }], '공유');
}
function menu() {
  const p = cur, live = p.kind === '지금', mine = store.isMine(p);
  const rows = [];
  const gate = (why, fn) => () => (needsLogin() ? askLogin({ why }) : fn());   // 로그인 안 된 예전 익명 핀: 카카오를 붙이면 같은 핀을 계속 고칠 수 있다
  if (mine) rows.push({ label: live ? '한 줄 수정' : '수정하기', onClick: gate('내 핀을 고치려면', () => edit(p)) }, 'sep', { label: '삭제하기', danger: true, onClick: gate('내 핀을 지우려면', () => del(p)) });
  else rows.push(store.reported(p.id) ? { label: '신고함', disabled: true } : { label: '신고하기', onClick: () => report(p) });
  if (!mine && store.isAdmin()) rows.push('sep', { label: '삭제하기 (어드민)', danger: true, onClick: () => delAdmin(p) });   // 어드민은 어느 핀이든 지운다(서버 함수도 어드민만 받는다)
  actionSheet(rows);
}
function report(p) {
  if (!store.report(p.id)) return toast('이미 신고했어요');
  toast('신고했어요');
  if (store.isHidden(p)) { closeSheet(); opts.onChange && opts.onChange(); }
}
function edit(p) {
  const o = opts; closeSheet(true);
  const back = (pin) => { openSheet(store.pin(pin.id) || pin, { ...o, keepView: true }); };
  openEdit(p, { onSaved: (np) => { toast('수정했어요'); o.onChange && o.onChange(); back(np); }, onClose: (cancel) => { if (cancel) back(p); } });
}
function delAdmin(p) {
  confirmDelete({
    title: '어드민으로 이 핀을 지울까요?', body: `${p.place || '이 핀'}${p.nick ? ' · ' + p.nick : ''}. 댓글·좋아요·신고·사진도 함께 사라지며 되돌릴 수 없어요.`,
    onConfirm: async () => { await store.adminDeletePin(p.id); closeSheet(); toast('지웠어요'); opts.onChange && opts.onChange(); },
  });
}
function del(p) {
  const live = p.kind === '지금';
  confirmDelete({
    title: live ? '이 사진을 지울까요?' : '이 썰을 지울까요?', body: '달린 댓글도 함께 사라지며 되돌릴 수 없어요.',
    onConfirm: async () => { await store.deletePin(p.id); closeSheet(); toast('지웠어요'); opts.onChange && opts.onChange(); },
  });
}
