import { normCat } from './cats.js';
import { $, esc, ago, draggable, passed, urgent, leftText, desk } from './ui.js';
import { centerAt, select, getMap } from './map.js';
import { distM } from './geo.js';

const el = $('#strip'), cards = $('.cards', el);
let list = [], onPick = null, tm = null, idx = -1;
draggable(el, $('.grab', el), { onClose: () => closeStrip() });
const STEP = 300 + 12;

const tag = (p) => p.source === '시험용' ? '<span class="tag test">시험용</span>' : p.source === '운영진' ? '<span class="tag team">운영진이 받은 사연</span>' : '';
// PC: 왼쪽 목록은 늘 보인다. 지도 안 핀을 가까운 순으로 세로로 나열하고, 지도를 옮기지 않는다. 같은 내용이면 다시 그리지 않아 스크롤이 유지된다.
let sig = '';
export function fillList(pins, { onOpenPin, caption } = {}) {
  const c = getMap().getCenter();
  list = pins.slice().sort((a, b) => distM(c, a) - distM(c, b)).slice(0, 50); onPick = onOpenPin;
  const s = (caption || '') + list.map((p) => p.id + (p.editedAt || '') + p.story.length).join(',');
  const cap = $('#deskcap'); if (cap) cap.textContent = caption || (list.length ? `지도 안 ${pins.length}곳` : '');
  el.classList.add('open');
  if (s === sig) return; sig = s; idx = -1;
  cards.innerHTML = list.length ? list.map(cardHtml).join('') : '<p class="empty">이 화면에는 아직 아무것도 없어요.<br>지도를 옮기거나, 첫 핀을 꽂아 보세요.</p>';
  cards.scrollTop = 0;
}
const cardHtml = (p, i) => `<article class="card" data-i="${i}"><div class="place"><span class="t">${esc(p.place)}</span><span class="tag${p.kind === '지금' && urgent(p) ? ' hot' : ''}">${p.kind === '지금' ? (urgent(p) ? leftText(p) : passed(p)) : esc(normCat(p.emotion))}</span></div>
    ${p.kind === '지금' && p.photo ? `<img class="lv-card" src="${esc(p.photo)}" alt="">` : ''}<div class="story">${esc(p.story)}</div><div class="meta">${tag(p)} ${esc(p.nick || '익명')} · ${ago(p.createdAt)}</div></article>`;
export function openStrip(pins, { startId, onOpenPin, onClose } = {}) {
  if (desk()) { fillList(pins, { onOpenPin, caption: `이 자리 ${pins.length}곳` }); return true; }
  const c = getMap().getCenter();
  list = pins.slice().sort((a, b) => distM(c.lat ? { lat: c.lat, lng: c.lng } : c, a) - distM({ lat: c.lat, lng: c.lng }, b)).slice(0, 30);
  if (!list.length) return false;
  onPick = onOpenPin; el._onClose = onClose;
  cards.innerHTML = list.map(cardHtml).join('');
  const start = Math.max(0, list.findIndex((p) => p.id === startId));
  el.classList.add('open'); idx = -1;
  cards.scrollLeft = start * STEP;
  focus(start);
  return true;
}
function focus(i) { if (i === idx || !list[i]) return; idx = i; const p = list[i]; select(p.id); centerAt(p.lat, p.lng, 0.275); }
export function closeStrip(silent) {
  if (!el.classList.contains('open')) return;
  el.classList.remove('open'); clearTimeout(tm);
  if (!silent) { select(null); el._onClose && el._onClose(); }
}
cards.addEventListener('scroll', () => { if (desk()) return; clearTimeout(tm); tm = setTimeout(() => focus(Math.min(list.length - 1, Math.max(0, Math.round(cards.scrollLeft / STEP)))), 120); });
cards.addEventListener('click', (e) => { const c = e.target.closest('.card'); if (c && onPick) onPick(list[+c.dataset.i]); });
