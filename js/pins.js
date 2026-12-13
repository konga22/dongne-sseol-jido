import { store } from './store.js';
import { passed, urgent, leftText, esc } from './ui.js';

import { CATS, normCat } from './cats.js';
import { textOn } from './admin.js';
export const EMOTIONS = CATS;   // 지도 거르기 칩과 글쓰기 종류 칩이 같은 6개를 쓴다
export const BODY = 'M18 43C18 43 3 27 3 16a15 15 0 0 1 30 0C33 27 18 43 18 43Z';
// 핀 36x44 안에 그리는 모양. t: fill=먹색 채움, stroke=먹색 선, cut=포인트색 선. 화면 SVG와 9:16 카드 canvas가 같이 쓴다.
export const GLYPHS = {
  썰: [{ t: 'fill', d: 'M10.5 11.8Q10.5 9.6 12.7 9.6H23.3Q25.5 9.6 25.5 11.8V17.6Q25.5 19.8 23.3 19.8H17.8L13.2 23.6V19.8H12.7Q10.5 19.8 10.5 17.6Z' }],
  꿀팁: [{ t: 'fill', d: 'M18 8.8a5.6 5.6 0 0 0-3.1 10.3V21H21.1V19.1A5.6 5.6 0 0 0 18 8.8Z' }, { t: 'stroke', d: 'M15.4 23.6H20.6' }],
  흑역사: [{ t: 'fill', d: 'M12.7 12.6a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0' }, { t: 'fill', d: 'M20.4 11.4a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0' }, { t: 'stroke', d: 'M11.5 18.5Q17.5 24.5 25 17.2' }],
  '설렘·이별': [{ t: 'fill', d: 'M18 24.5C18 24.5 10 19 10 14.2A4.2 4.2 0 0 1 18 12.3A4.2 4.2 0 0 1 26 14.2C26 19 18 24.5 18 24.5Z' }],
  힐링: [{ t: 'fill', d: 'M10.5 22.5C10.5 14 15.5 9.5 25.5 9.5C25.5 18.5 21 24 13.5 24Z' }, { t: 'cut', d: 'M12 23L21.5 13.5' }],
  잡담: [{ t: 'stroke', d: 'M10.5 14.5Q13 11.2 15.5 14.5T20.5 14.5T25.5 14.5' }, { t: 'stroke', d: 'M10.5 20Q13 16.7 15.5 20T20.5 20T25.5 20' }],
};
// color: 어드민이 지정한 핀 색(#RRGGBB). 없으면 기본 포인트 색.
// 친구 핀: 친구가 쓴 핀(친구만·모두 공개 모두). 익명+모두 공개는 글쓴이를 알 수 없어 제외. 어드민이 지정한 핀 색(color)이 있으면 그 색을 두고 먹색 점만 붙여 충돌을 피한다.
export const isFriendPin = (p) => p.authorId !== store.me().id && (store.isFriendAuthor(p.authorId) || store.circles().includes(p.circle)) && (p.visibility === '친구만' || p.anon === false);
export function pinSvg(emotion, color, friend) {
  const fr = friend && !color;   // 친구 핀 몸통은 먹색(포인트색과 다르고, 색을 새로 늘리지 않음). 글자·선은 바탕색
  const body = fr ? 'var(--ink)' : color || 'var(--accent)', on = fr ? 'var(--bg)' : (color && textOn(color)) || 'var(--on-accent)';
  const g = (GLYPHS[normCat(emotion)] || []).map((e) => e.t === 'fill' ? `<path d="${e.d}" fill="${on}"/>`
    : `<path d="${e.d}" fill="none" stroke="${e.t === 'cut' ? body : on}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  const rim = fr ? ' stroke="var(--bg)" stroke-width="1.6" paint-order="stroke"' : '', dot = friend && color ? '<circle cx="29" cy="8" r="5" fill="var(--ink)" stroke="#fff" stroke-width="1.6"/>' : '';
  return `<svg width="36" height="44" viewBox="0 0 36 44" aria-hidden="true"><path d="${BODY}" fill="${body}"${rim}/>${g}${dot}</svg>`;
}
export const pinHtml = (p, o = {}) => p.kind === '지금'
  ? `<div class="pin live${o.sel ? ' sel' : ''}${isFriendPin(p) ? ' fr' : ''}"><div class="pin-in${o.drop ? ' drop' : o.soft ? ' drop soft' : ''}"><img class="lv-th" src="${esc(p.photo || '')}" alt=""><span class="lv-left${urgent(p) ? ' hot' : ''}">${urgent(p) ? leftText(p) : passed(p)}</span>${o.count ? `<span class="count">${o.count}</span>` : ''}</div></div>`
  : `<div class="pin${o.sel ? ' sel' : ''}"><div class="pin-in${o.drop ? ' drop' : o.soft ? ' drop soft' : ''}">${pinSvg(p.emotion, p.color, isFriendPin(p))}${o.count ? `<span class="count">${o.count}</span>` : ''}</div></div>`;

// 지도에 보일 핀은 여기서만 거른다. 2단계에서 mode·만료 조건이 이미 이 자리에 있다.
export function visiblePins({ mode = '썰', scope = '전체', emotions = [] } = {}) {
  const now = Date.now(), circles = store.circles();
  return store.pins().filter((p) => {
    if ((p.kind || '썰') !== mode) return false;
    if (p.expiresAt && p.expiresAt <= now) return false;
    if (store.isHidden(p)) return false;
    const mine = p.authorId === store.me().id;
    if (scope === '친구') {
      // 친구가 쓴 핀(공개 포함) + 친구만 핀. 친구 판정은 서버 친구 목록(작성자 id, 익명이면 글쓴이 코드 circle). 익명+모두 공개 핀은 빼서 익명을 지킨다. 내 핀은 친구만 핀만.
      if (mine) { if (p.visibility !== '친구만') return false; }
      else if (!(store.isFriendAuthor(p.authorId) || circles.includes(p.circle))) return false;
      else if (p.visibility !== '친구만' && p.anon !== false) return false;
    }
    // 전체: 서버 뷰(dongne_visible_pins)가 이미 볼 수 있는 핀만 내려준다. 서버가 없을 때(이 기기 저장)만 남의 친구만 핀을 숨긴다.
    else if (p.visibility === '친구만' && !mine && !store.remote) return false;
    if (emotions.length && !emotions.includes(normCat(p.emotion))) return false;
    return true;
  });
}

// 줌 15 이하: 56px 칸 안의 핀을 숫자 원 하나로 묶는다. 줌 16: 그대로. 최대 줌(17): 24px 안에 모인 핀은 숫자 배지 핀 하나.
// 위경도 → 줌 z에서의 세계 픽셀(웹 메르카토르). 묶음 칸 나누기에만 쓴다(지도 엔진과 무관).
const worldPx = (lat, lng, z) => { const s = 256 * 2 ** z, r = Math.sin(lat * Math.PI / 180); return { x: (lng + 180) / 360 * s, y: (0.5 - Math.log((1 + r) / (1 - r)) / (4 * Math.PI)) * s }; };
export function layout(pins, map) {
  const z = Math.round(map.getZoom());
  if (z === 16) return pins.map((p) => ({ type: 'pin', pin: p }));
  const size = z <= 15 ? 56 : 24, cells = new Map();
  pins.forEach((p) => { const q = worldPx(p.lat, p.lng, z), k = Math.floor(q.x / size) + ':' + Math.floor(q.y / size); (cells.get(k) || cells.set(k, []).get(k)).push(p); });
  const out = [];
  cells.forEach((arr) => {
    if (arr.length === 1) { out.push({ type: 'pin', pin: arr[0] }); return; }
    const lat = arr.reduce((s, p) => s + p.lat, 0) / arr.length, lng = arr.reduce((s, p) => s + p.lng, 0) / arr.length;
    out.push({ type: z <= 15 ? 'cluster' : 'badge', pins: arr, lat, lng });
  });
  return out;
}
