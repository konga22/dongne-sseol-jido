// 어드민(운영자) 전용 화면 조각: 핀 색 고르기. 어드민 여부는 서버(rpc/dongne_is_admin)가 정하고 store.isAdmin()으로 읽는다. 일반 사용자에게는 아무것도 그리지 않는다.
import { $, esc } from './ui.js';

export const SWATCHES = [['', '기본'], ['#FF7A1A', '주황'], ['#F2B705', '노랑'], ['#1FA971', '초록'], ['#2F80ED', '파랑'], ['#111317', '검정'], ['#8A8F98', '회색']];
export const isHex = (s) => /^#[0-9A-Fa-f]{6}$/.test(s || '');
// 핀 색 위에 올릴 글리프(그림) 색: 밝은 색이면 먹색, 어두우면 흰색
export function textOn(hex) {
  if (!isHex(hex)) return null;
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62 ? '#111317' : '#FFFFFF';
}
export function colorRow(color) {
  const cur = isHex(color) ? color.toUpperCase() : '';
  return `<div class="colrow" id="c-color" role="group" aria-label="핀 색"><b>핀 색 <small>어드민</small></b><div class="sw">${SWATCHES.map(([h, n]) => `<button type="button" data-h="${h}" class="${h.toUpperCase() === cur ? 'on' : ''}" aria-label="${n}" title="${n}"${h ? ` style="background:${h}"` : ''}>${h ? '' : '기본'}</button>`).join('')}</div>
    <input class="inp" id="c-hex" maxlength="7" placeholder="#RRGGBB 직접 입력" value="${esc(cur && !SWATCHES.some(([h]) => h.toUpperCase() === cur) ? cur : '')}" aria-label="핀 색 직접 입력"></div>`;
}
// onChange(color|null): 견본을 누르거나 올바른 #hex를 쓰면 부른다. 잘못된 글자는 무시한다.
export function bindColor(onChange) {
  const box = $('#c-color'); if (!box) return;
  const mark = (h) => [...box.querySelectorAll('.sw button')].forEach((b) => b.classList.toggle('on', b.dataset.h.toUpperCase() === (h || '').toUpperCase()));
  box.querySelector('.sw').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; $('#c-hex').value = ''; mark(b.dataset.h); onChange(b.dataset.h || null); };
  $('#c-hex').oninput = (e) => { let v = e.target.value.trim(); if (v && v[0] !== '#') v = '#' + v; if (isHex(v)) { mark(v); onChange(v.toUpperCase()); } else if (!v) { mark(''); onChange(null); } };
}
// 어드민이 올릴 때 '운영진 사연으로 올리기' 선택(source '운영진', 상세에 '운영진이 받은 사연' 꼬리표)
export const teamRow = (on) => `<label class="chk"><input type="checkbox" id="c-team"${on ? ' checked' : ''}><span><b>운영진 사연으로 올리기</b><em>상세에 '운영진이 받은 사연'이라고 붙어요 <small>어드민</small></em></span></label>`;
