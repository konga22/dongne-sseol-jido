export const $ = (s, r = document) => r.querySelector(s);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function ago(t) {
  const m = Math.max(1, Math.round((Date.now() - t) / 60000));
  if (m < 60) return m + '분 전';
  const h = Math.round(m / 60); if (h < 24) return h + '시간 전';
  return Math.round(h / 24) + '일 전';
}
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
export function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200); }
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
export const shareUrl = (id) => `${location.origin}${location.pathname}#/핀/${id}`;
