import { config } from './config.js';
export const $ = (s, r = document) => r.querySelector(s);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function ago(t) {
  const m = Math.max(1, Math.round((Date.now() - t) / 60000));
  if (m < 60) return m + '분 전';
  const h = Math.round(m / 60); if (h < 24) return h + '시간 전';
  return Math.round(h / 24) + '일 전';
}
// 화면에 보이는 '지금' 모드 이름(한 곳). 코드 키·서버 kind 는 '지금' 그대로 둔다.
export const LIVE_NAME = '스냅';
// 지금 핀 남은 시간: 1시간 이상이면 '71시간', 아니면 '25분'
export function left(p) {
  const ms = (p.expiresAt || 0) - Date.now(); if (ms <= 0) return '사라짐';
  return ms >= 3600e3 ? Math.floor(ms / 3600e3) + '시간' : Math.max(1, Math.ceil(ms / 60000)) + '분';
}
// 지금 핀은 지난 시간을 먼저 보여 준다(사용자결정 12/12): 방금(1분 안)·N분 전·N시간 전. 남은 시간은 6시간 이하일 때만 강조.
export function passed(p) {
  const ms = Date.now() - p.createdAt; if (ms < 60000) return '방금';
  const m = Math.floor(ms / 60000); if (m < 60) return m + '분 전';
  const h = Math.floor(m / 60); return h < 24 ? h + '시간 전' : Math.floor(h / 24) + '일 전';
}
export const urgent = (p) => { const ms = (p.expiresAt || 0) - Date.now(); return ms > 0 && ms <= 6 * 3600e3; };
export const leftText = (p) => { const ms = (p.expiresAt || 0) - Date.now(); return (ms >= 3600e3 ? Math.ceil(ms / 3600e3) + '시간' : Math.max(1, Math.ceil(ms / 60000)) + '분') + ' 남음'; };
let tt;
export function toast(msg, ms = 2200) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms); }
// 로그인 성공 알림: 일반 토스트(다른 안내가 덮어쓴다)와 따로, + 버튼 위에 3초 동안 확실히 보인다.
let ot;
export function toastOk(msg, ms = 3000) {
  let t = $('#toast-ok');
  if (!t) { t = document.createElement('div'); t.id = 'toast-ok'; t.setAttribute('role', 'status'); $('#toast').after(t); }
  t.innerHTML = `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 9.5l3.5 3.5 7.5-8"/></svg><span>${esc(msg)}</span>`;
  t.classList.remove('on'); void t.offsetWidth; t.classList.add('on');
  clearTimeout(ot); ot = setTimeout(() => t.classList.remove('on'), ms);
}
// 지금 사진은 현장에서 찍은 것만 받는다. 마우스 쓰는 PC에서는 카메라 대신 파일을 고르게 되므로 막고 폰에서 하라고 안내한다.
export const canShoot = () => !(desk() && matchMedia('(pointer: fine)').matches) || new URLSearchParams(location.search).get('fakecam') === '1';
export const SHOOT_MSG = `${LIVE_NAME}은 폰에서 찍어 올려요. 폰으로 같은 주소를 열어 주세요`;
export async function copyText(s) {
  try { await navigator.clipboard.writeText(s); return true; } catch {
    const a = document.createElement('textarea'); a.value = s; document.body.appendChild(a); a.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); return ok;
  }
}
// 패널 손잡이를 끌어 내리면 닫고, 올리면 펼친다.
export function draggable(panel, grab, { onClose, onExpand }) {
  let y0 = null, dy = 0;
  grab.addEventListener('pointerdown', (e) => { if (e.isPrimary === false) return; y0 = e.clientY; dy = 0; try { grab.setPointerCapture(e.pointerId); } catch {} panel.classList.add('dragging'); });
  grab.addEventListener('pointermove', (e) => { if (y0 == null) return; dy = e.clientY - y0; panel.style.transform = `translateY(${Math.max(dy, 0)}px)`; });
  const end = () => {
    if (y0 == null) return; panel.classList.remove('dragging'); panel.style.transform = '';
    if (dy > 80) onClose(); else if (dy < -50 && onExpand) onExpand();
    y0 = null;
  };
  grab.addEventListener('pointerup', end); grab.addEventListener('pointercancel', end);
}
// 공개 주소로 열려 있을 때(새 주소나 예전 pages.dev 주소)는 공유 링크를 새 주소로 만든다. localhost 같은 시험 주소에서는 지금 주소 그대로.
const prod = () => config.appHosts.includes(location.hostname);
export const appBase = () => (prod() ? config.APP_URL + '/' : location.origin + location.pathname);
export const appLabel = () => (prod() ? config.APP_LABEL : (location.host + location.pathname).replace(/\/$/, '').slice(0, 30));
export const shareBase = () => (prod() ? config.SHARE_URL + '/' : appBase());   // 보이는·복사되는 링크(한글 주소)
// 핀 링크: 공개 주소에서는 핀별 미리보기가 붙는 /p/<id>(서버 함수가 앱 #/핀/<id> 로 보낸다). 시험 주소는 해시 링크(함수가 없다). 옛 #/핀/ 링크도 계속 열린다.
export const shareUrl = (id) => (prod() ? `${shareBase()}p/${id}` : `${appBase()}#/핀/${id}`);
export const qrPinUrl = (id) => (prod() ? `${appBase()}p/${id}` : `${appBase()}#/핀/${id}`);
export const desk = () => matchMedia('(min-width: 1024px)').matches;

// 주소 # 뒤를 글자로. 깨진 %가 섞인 링크(예: #/핀/%%%)에서도 멈추지 않게 그대로 돌려준다.
export const hashText = () => { try { return decodeURIComponent(location.hash); } catch { return location.hash; } };

// 글자 n개로 자르기(slice는 이모지를 반쪽으로 잘라 ?가 뜬다).
export const cut = (s, n) => Array.from(String(s ?? '')).slice(0, n).join('');
