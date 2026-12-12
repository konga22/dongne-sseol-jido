import { normCat } from './cats.js';
import { store } from './store.js';
import { $, esc, ago, toast, copyText, draggable, shareUrl, passed, urgent, leftText } from './ui.js';
import { pinSvg } from './pins.js';
import { centerAt, select } from './map.js';
import { openCard } from './card.js';
import { actionSheet, confirmDelete } from './actions.js';
import { openEdit } from './compose.js';

const el = $('#sheet');
el.innerHTML = '<div class="grab"></div><div id="sheet-in" style="display:flex;flex-direction:column;flex:1;min-height:0"></div>';
const inner = $('#sheet-in');
let cur = null, opts = {};
draggable(el, $('.grab', el), { onClose: () => closeSheet(), onExpand: () => el.classList.add('full') });

export const sheetPin = () => cur;
export function openSheet(pin, o = {}) {
  cur = pin; opts = o; el.classList.remove('full'); el.classList.toggle('live', pin.kind === '지금');
  render(); el.classList.add('open'); select(pin.id);
  if (!o.keepView) centerAt(pin.lat, pin.lng, pin.photo ? 0.2 : 0.3, o.zoom);   // 방금 꽂은 핀은 지도를 다시 옮기지 않는다(keepView)
}
// 주기 읽기로 새 댓글이 왔을 때 열린 시트의 댓글 목록만 새로 그린다.
export function refreshComments() { if (!cur) return; const ul = $('#cms', inner); if (ul) ul.innerHTML = cmHtml(cur); }
export function closeSheet(silent) {
  if (!cur) return;
  el.classList.remove('open', 'full'); cur = null;
  if (!silent) { select(null); opts.onClose && opts.onClose(); }
}

const tagHtml = (p) => p.source === '시험용' ? '<span class="tag test">시험용</span>' : p.source === '운영진' ? '<span class="tag team">운영진이 받은 사연</span>' : '';
function footHtml(p) {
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
      <p class="story">${esc(p.story)}</p>
      <div class="acts"><button class="btn-s${liked ? ' on' : ''}" id="like">좋아요 <span id="lc">${store.likeCount(p)}</span></button>
        <button class="btn-s" id="share">9:16 카드</button></div>
      <ul class="cm" id="cms">${cmHtml(p)}</ul>
    </div>
    <div class="foot" id="foot">${footHtml(p)}</div>`;
  if (p.photo) { const im = $('#ph', inner); im.onload = () => { im.classList.add('ok'); $('.ld', inner)?.remove(); }; im.onerror = () => { $('.ld', inner).textContent = '사진을 불러오지 못했어요'; }; im.src = p.photo; }
  if (p.photo) $('#phbox', inner).onclick = () => { const o = $('#phbox', inner).classList.toggle('orig'); $('#exp', inner).textContent = o ? '접기' : '펼치기'; };
  bind();
}
function bind() {
  const p = cur;
  $('#like', inner).onclick = () => { store.toggleLike(p.id); $('#like', inner).classList.toggle('on', store.isLiked(p.id)); $('#lc', inner).textContent = store.likeCount(p); };
  const sh = $('#share', inner); if (sh) sh.onclick = () => openCard(p.kind === '지금' ? 'live' : 'story', p);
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
function post(text) {
  try { store.addComment(cur.id, text); }
  catch (e) { toast(e.message === 'already' ? '이미 댓글을 남겼어요' : '저장 공간이 부족해요'); }
  $('#cms', inner).innerHTML = cmHtml(cur);
  $('#foot', inner).innerHTML = footHtml(cur); bind();
}
async function shareLink(p) {
  const url = shareUrl(p.id), touch = matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.share) { try { await navigator.share({ title: p.place, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  toast((await copyText(url)) ? '링크를 복사했어요' : '복사하지 못했어요');
}
function menu() {
  const p = cur, live = p.kind === '지금', mine = store.isMine(p);
  const rows = [{ label: '링크 공유', onClick: () => shareLink(p) }];
  if (mine) rows.push({ label: live ? '한 줄 수정' : '수정하기', onClick: () => edit(p) }, 'sep', { label: '삭제하기', danger: true, onClick: () => del(p) });
  else rows.push('sep', store.reported(p.id) ? { label: '신고함', disabled: true } : { label: '신고하기', onClick: () => report(p) });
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
function del(p) {
  const live = p.kind === '지금';
  confirmDelete({
    title: live ? '이 사진을 지울까요?' : '이 썰을 지울까요?', body: '달린 댓글도 함께 사라지며 되돌릴 수 없어요.',
    onConfirm: async () => { await store.deletePin(p.id); closeSheet(); toast('지웠어요'); opts.onChange && opts.onChange(); },
  });
}
