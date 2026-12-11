import { store } from './store.js';
import { passed, urgent, leftText, esc } from './ui.js';

export const EMOTIONS = ['이별', '썸', '흑역사', '대학', '힐링'];
export const BODY = 'M18 43C18 43 3 27 3 16a15 15 0 0 1 30 0C33 27 18 43 18 43Z';
// 핀 36x44 안에 그리는 모양. t: fill=글자색 채움, stroke=글자색 선, cut=포인트색 선(갈라진 자리). 화면 SVG와 9:16 카드 canvas가 같이 쓴다.
export const GLYPHS = {
  이별: [{ t: 'fill', d: 'M18 24.5C18 24.5 10 19 10 14.2A4.2 4.2 0 0 1 18 12.3A4.2 4.2 0 0 1 26 14.2C26 19 18 24.5 18 24.5Z' }, { t: 'cut', d: 'M18 11.5L16.2 15.5L19.6 17.5L17.4 22.5' }],
  썸: [{ t: 'stroke', d: 'M12 16a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0' }, { t: 'stroke', d: 'M17 16a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0' }],
  흑역사: [{ t: 'fill', d: 'M12.7 12.6a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0' }, { t: 'fill', d: 'M20.4 11.4a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0' }, { t: 'stroke', d: 'M11.5 18.5Q17.5 24.5 25 17.2' }],
  대학: [{ t: 'fill', d: 'M18 9L28.5 14L18 19L7.5 14Z' }, { t: 'fill', d: 'M12.3 17.4V21.6Q18 25 23.7 21.6V17.4L18 20Z' }, { t: 'stroke', d: 'M27 15V21' }],
  힐링: [{ t: 'fill', d: 'M10.5 22.5C10.5 14 15.5 9.5 25.5 9.5C25.5 18.5 21 24 13.5 24Z' }, { t: 'cut', d: 'M12 23L21.5 13.5' }],
};
export function pinSvg(emotion) {
  const g = (GLYPHS[emotion] || []).map((e) => e.t === 'fill' ? `<path d="${e.d}" fill="var(--ink)"/>`
    : `<path d="${e.d}" fill="none" stroke="${e.t === 'cut' ? 'var(--accent)' : 'var(--ink)'}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  return `<svg width="36" height="44" viewBox="0 0 36 44" aria-hidden="true"><path d="${BODY}" fill="var(--accent)"/>${g}</svg>`;
}
export const pinHtml = (p, o = {}) => p.kind === '지금'
  ? `<div class="pin live${o.sel ? ' sel' : ''}"><div class="pin-in${o.drop ? ' drop' : o.soft ? ' drop soft' : ''}"><img class="lv-th" src="${esc(p.photo || '')}" alt=""><span class="lv-left${urgent(p) ? ' hot' : ''}">${urgent(p) ? leftText(p) : passed(p)}</span>${o.count ? `<span class="count">${o.count}</span>` : ''}</div></div>`
  : `<div class="pin${o.sel ? ' sel' : ''}"><div class="pin-in${o.drop ? ' drop' : o.soft ? ' drop soft' : ''}">${pinSvg(p.emotion)}${o.count ? `<span class="count">${o.count}</span>` : ''}</div></div>`;

// 지도에 보일 핀은 여기서만 거른다. 2단계에서 mode·만료 조건이 이미 이 자리에 있다.
export function visiblePins({ mode = '썰', scope = '전체', emotions = [] } = {}) {
  const now = Date.now(), circles = store.circles();
  return store.pins().filter((p) => {
    if ((p.kind || '썰') !== mode) return false;
    if (p.expiresAt && p.expiresAt <= now) return false;
    if (store.isHidden(p)) return false;
    if (scope === '친구') { if (p.visibility !== '친구만' || !circles.includes(p.circle)) return false; }
    else if (p.visibility === '친구만' && p.authorId !== store.me().id) return false;
    if (emotions.length && !emotions.includes(p.emotion)) return false;
    return true;
  });
}

// 줌 15 이하: 56px 칸 안의 핀을 숫자 원 하나로 묶는다. 줌 16: 그대로. 최대 줌(17): 24px 안에 모인 핀은 숫자 배지 핀 하나.
export function layout(pins, map) {
  const z = Math.round(map.getZoom());
  if (z === 16) return pins.map((p) => ({ type: 'pin', pin: p }));
  const size = z <= 15 ? 56 : 24, cells = new Map();
  pins.forEach((p) => { const q = map.project([p.lat, p.lng], z), k = Math.floor(q.x / size) + ':' + Math.floor(q.y / size); (cells.get(k) || cells.set(k, []).get(k)).push(p); });
  const out = [];
  cells.forEach((arr) => {
    if (arr.length === 1) { out.push({ type: 'pin', pin: arr[0] }); return; }
    const lat = arr.reduce((s, p) => s + p.lat, 0) / arr.length, lng = arr.reduce((s, p) => s + p.lng, 0) / arr.length;
    out.push({ type: z <= 15 ? 'cluster' : 'badge', pins: arr, lat, lng });
  });
  return out;
}
