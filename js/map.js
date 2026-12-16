import { config } from './config.js';
import { pinHtml, visiblePins, layout } from './pins.js';
import { $, reduced, desk, esc, cut } from './ui.js';
import { createKakaoMap } from './map-kakao.js';
import { createLeafletMap } from './map-leaflet.js';
import { bizOn, drawMap as drawBiz, activeAd } from './biz.js';
import { adOpen, openAd } from './adsheet.js';

export const view = { mode: '썰', scope: '전체', emotions: [] };
let map, selId = null, handlers = {};
export const getMap = () => map;
export const current = () => visiblePins(view);

// 지도 층: 카카오맵(기본) 또는 Leaflet. 바깥 코드는 아래 어댑터 함수(getMap()이 돌려주는 것)만 부른다. 카카오를 못 불러오면 자동으로 Leaflet으로 간다.
const warn = (on) => { $('#tilewarn').hidden = !on; };
export async function initMap(h) {
  handlers = h;
  const o = { center: [37.5665, 126.978], zoom: 12, minZoom: 5, maxZoom: config.maxZoom };
  const want = new URLSearchParams(location.search).get('map') || config.mapEngine;   // ?map=leaflet 으로 대체 지도를 시험할 수 있다
  if (want !== 'leaflet' && config.kakaoKey) {
    try { map = await createKakaoMap($('#map'), { ...o, key: config.kakaoKey }); addZoomButtons(); }
    catch (e) { console.warn('카카오맵을 못 불러와 Leaflet으로 대신합니다:', e && e.message); map = null; $('#map').innerHTML = ''; }
  }
  if (!map) map = await createLeafletMap($('#map'), { ...o, tileUrl: config.tileUrl, tileAttr: config.tileAttr, onTile: warn });
  document.documentElement.dataset.map = map.engine;
  addEventListener('resize', () => map.invalidateSize());
  map.on('moveend zoomend', () => { render(); handlers.onMove && handlers.onMove(); });
  return map;
}
// 카카오 지도용 확대·축소 단추(PC에서만 보인다). Leaflet 쪽은 자체 단추가 있다.
function addZoomButtons() {
  const d = document.createElement('div'); d.className = 'kzoom';
  d.innerHTML = '<button type="button" aria-label="확대">+</button><button type="button" aria-label="축소">−</button>';
  d.addEventListener('mousedown', (e) => e.stopPropagation());
  d.children[0].onclick = () => map.zoomBy(1); d.children[1].onclick = () => map.zoomBy(-1);
  $('#map').appendChild(d);
}
// 지도 위에 얹은 버튼·칩 줄·시트에서 시작한 터치·누름이 지도로 새어 지도가 같이 움직이지 않게 막는다.
export function shield(el) {
  ['click', 'dblclick', 'mousedown', 'touchstart', 'pointerdown', 'contextmenu'].forEach((t) => el.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
  ['wheel', 'mousewheel'].forEach((t) => el.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
}

const dims = (p) => (p.kind === '지금' ? { w: 54, h: 66, ax: 27, ay: 58 } : { w: 36, h: 44, ax: 18, ay: 44 });
export function render(opts = {}) {
  if (!map) return;
  if (bizOn()) return drawBiz();   // 비즈니스 화면: 썰 핀 대신 썰 밀도 육각 칸
  map.clearGroup('pins');
  const bounds = map.getBounds().pad(0.25);
  const pins = current().filter((p) => bounds.contains([p.lat, p.lng]));
  layout(pins, map).forEach((it) => {
    if (it.type === 'pin') {
      const p = it.pin, drop = opts.dropId === p.id, soft = !drop && opts.softIds && opts.softIds.has(p.id), sel = p.id === selId;
      map.addOverlay({ lat: p.lat, lng: p.lng, html: pinHtml(p, { sel, drop, soft }), ...dims(p), z: sel ? 20 : 10, onClick: () => handlers.onPin(p),
        tip: desk() ? { html: `<b>${esc(p.place)}</b>${esc(cut(p.story, 40))}` } : null });
      if (drop) {
        map.addOverlay({ lat: p.lat, lng: p.lng, html: '<div class="ripple"></div>', w: 56, h: 56, ax: 28, ay: 28, z: 5 });
        if (navigator.vibrate && !reduced()) navigator.vibrate(12);
      }
    } else if (it.type === 'cluster') {
      map.addOverlay({ lat: it.lat, lng: it.lng, html: `<div class="cluster">${it.pins.length}</div>`, w: 40, h: 40, ax: 20, ay: 20, z: 10,
        onClick: () => map.fitLatLngs(it.pins.map((p) => [p.lat, p.lng]), { maxZoom: 17 }) });
    } else {
      const p = it.pins[0], sel = it.pins.some((q) => q.id === selId);
      map.addOverlay({ lat: it.lat, lng: it.lng, html: pinHtml(p, { count: it.pins.length, sel }), ...dims(p), z: sel ? 20 : 10, onClick: () => handlers.onBadge(it.pins) });
    }
  });
  drawAd();
}

// 광고 핀: 이 기기에서 만든 진행 중 광고 하나를 가게 자리에 띄운다(썰 핀과 다른 모양, 늘 '광고' 표시)
document.addEventListener('adsheet', () => { if (map && !bizOn()) render(); });   // 광고 시트를 여닫으면 핀 테두리를 바꾼다
function drawAd() {
  const a = activeAd(); if (!a || view.mode !== '썰' || map.getZoom() < 14 || !map.getBounds().contains([a.shop.lat, a.shop.lng])) return;
  // 지도에는 '광고' 꼬리표 + 가게 이름(8자)만 작게: 광고 한 줄은 누르면 올라오는 광고 시트에 크게(썰 핀을 가리지 않게, 평소엔 썰 핀보다 아래)
  const on = adOpen();
  map.addOverlay({ lat: a.shop.lat, lng: a.shop.lng, w: 148, h: 37, ax: 74, ay: 37, z: on ? 25 : 8,
    html: `<div class="adpin sm${on ? ' on' : ''}"><i>광고</i><b>${esc(cut(a.shop.name, 8))}</b></div>`,
    onClick: () => (handlers.onAd ? handlers.onAd(a) : openAd(a)) });
}

// 핀을 '상단 칩 줄 아래 ~ 열린 시트 위' 띠의 가운데에 놓는다. 띠는 실제 화면 치수(칩 줄 아래쪽, 시트의 열린 높이)로 잰다.
export function centerBand(lat, lng, sheetEl, zoom) {
  if (desk() || !map) return centerAt(lat, lng, 0.3, zoom);
  const mapEl = $('#map'), h = mapEl.clientHeight, chips = $('#chips');
  const top = (chips ? chips.getBoundingClientRect().bottom - mapEl.getBoundingClientRect().top : 90) + 8, bottom = h - sheetEl.offsetHeight - 6;
  const tip = bottom - top >= 90 ? (top + bottom) / 2 + 22 : h * 0.2;   // 핀 끝(좌표)은 핀 그림 가운데보다 22px 아래. 띠가 너무 좁으면 위쪽 20%
  centerAt(lat, lng, Math.min(0.9, Math.max(0.05, tip / h)), zoom);
}
export function select(id) { selId = id; render(); }

// 핀(점)이 화면 높이의 yFrac 자리에 오게 지도를 옮긴다. 시트·카드 띠가 올라와도 핀이 가려지지 않게 하려는 것.
export function centerAt(lat, lng, yFrac = 0.5, zoom) {
  if (desk()) yFrac = 0.5;   // PC는 시트가 옆 패널이라 핀을 가운데에 둔다
  map.offsetView(lat, lng, yFrac, zoom, !reduced());
}
