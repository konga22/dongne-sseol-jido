// 사람들 지도에서 광고 핀을 눌렀을 때 올라오는 광고 시트(2026-12-17, Gemini 동네썰지도 회의: 2초 토스트 대신 썰 시트와 같은 아래 시트)
// 위에서 아래로: 손잡이 → '광고'·업종·도보 거리 → 대표 사진(있을 때만) → 가게 이름 → 광고 한 줄 → 한 줄 소개 → 길찾기·공유 → 근처 썰 보기
import { $, esc, toast, copyText, draggable, cut } from './ui.js';
import { distM } from './geo.js';
import { myPos } from './me.js';
import { adHit } from './biz.js';
import { store } from './store.js';

const el = $('#adsheet');
el.innerHTML = '<div class="grab"></div><div class="ad-in" id="ad-in"></div>';
['touchstart', 'touchmove', 'touchend', 'touchcancel', 'pointerdown', 'wheel'].forEach((t) => el.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
let cur = null, onNear = null;
draggable(el, $('.grab', el), { onClose: () => closeAd(), onExpand: () => {} });

export const adOpen = () => !!cur;
export function closeAd() { if (!cur) return; cur = null; el.classList.remove('open'); el.setAttribute('aria-hidden', 'true'); document.dispatchEvent(new Event('adsheet')); }

// 손님 지도에 실제로 보이는 썰(예시 상권 썰은 비즈니스 계산용이라 세지 않는다)
const nearReal = (sp) => store.pins().filter((p) => !store.isHidden(p) && !(p.expiresAt && p.expiresAt < Date.now()) && distM(p, sp) <= 500).length;
const routeUrl = (sp) => `https://map.kakao.com/link/to/${encodeURIComponent(sp.name)},${sp.lat},${sp.lng}`;

export function openAd(a, o = {}) {
  cur = a; onNear = o.onNear || null;
  const sp = a.shop, me = myPos(), d = me && me.lat ? distM(me, sp) : null, n = nearReal(sp);
  const where = d == null ? (sp.area ? esc(sp.area) : '') : d < 2000 ? `도보 ${Math.max(1, Math.round(d / 67))}분 · ${Math.round(d)}m` : `${(d / 1000).toFixed(1)}km`;
  $('#ad-in').innerHTML = `
    <div class="ad-top"><i class="ad-chip">광고</i><span>${esc(sp.kind || '가게')}${where ? ' · ' + where : ''}</span><button class="ad-x" id="ad-x" aria-label="닫기"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 4l10 10M14 4L4 14"/></svg></button></div>
    ${a.photo ? `<img class="ad-ph" src="${a.photo}" alt="">` : ''}
    <h2 class="ad-name">${esc(sp.name)}</h2>
    <p class="ad-copy">${esc(a.text)}</p>
    ${sp.line ? `<p class="ad-line">${esc(sp.line)}</p>` : ''}
    <div class="ad-acts"><a class="ad-go" id="ad-go" href="${routeUrl(sp)}" target="_blank" rel="noopener">길찾기</a><button class="ad-share" id="ad-share">공유</button></div>
    <button class="linkbtn ad-near" id="ad-near">${n ? `이 가게 근처 썰 ${n}개 보기` : '이 가게 근처 동네 보기'}</button>`;
  $('#ad-x').onclick = () => closeAd();
  $('#ad-go').onclick = () => { if (!o.preview) adHit(a.id, 'route'); };
  $('#ad-share').onclick = async () => {
    const text = `[${sp.area || '동네'}] ${sp.name} · "${cut(a.text, 40)}"`, url = routeUrl(sp);
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    toast((await copyText(`${text} ${url}`)) ? '가게 링크를 복사했어요' : '복사하지 못했어요');
  };
  $('#ad-near').onclick = () => { const f = onNear; closeAd(); f && f(sp); };
  if (!o.preview) adHit(a.id, 'click');
  el.classList.add('open'); el.setAttribute('aria-hidden', 'false'); el.scrollTop = 0;
  document.dispatchEvent(new Event('adsheet'));
}
