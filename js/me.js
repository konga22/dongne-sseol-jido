// 내 위치 점: 핀과 다른 모양(흰 테두리 동그라미 + 옅은 정확도 원). 핀 아래 층(pane)에 그려 핀·시트를 가리지 않는다.
import { getMap } from './map.js';

const BAD = 1000, STILL = 150; // 정확도 150m 넘으면 자동 이동 멈춤(점·원만 갱신) // 정확도가 이보다 나쁘면 점은 안 그리고 원만 그린다
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let dot = null, ring = null, wid = null, follow = true, last = null, bound = false;

function layers() {
  const m = getMap();
  if (!m.getPane('mepane')) { m.createPane('mepane').style.zIndex = 590; m.getPane('mepane').style.pointerEvents = 'none'; }
  if (!bound) {
    bound = true;
    m.on('dragstart zoomstart', (e) => { if (e.type === 'dragstart') follow = false; });
    document.addEventListener('visibilitychange', () => { document.visibilityState === 'visible' ? (last && watch()) : unwatch(); });
  }
  return m;
}

export function setMe(lat, lng, acc) {
  const m = layers(); last = { lat, lng, acc };
  const ll = [lat, lng];
  if (!ring) ring = L.circle(ll, { radius: acc || 30, pane: 'mepane', interactive: false, stroke: false, fillColor: '#111317', fillOpacity: 0.10 }).addTo(m);
  else ring.setLatLng(ll).setRadius(acc || 30);
  const bad = acc > BAD;
  if (bad) { if (dot) { dot.remove(); dot = null; } return; }
  if (!dot) dot = L.marker(ll, { pane: 'mepane', interactive: false, keyboard: false, icon: L.divIcon({ className: 'me-dot', html: '<i></i>', iconSize: [22, 22], iconAnchor: [11, 11] }) }).addTo(m);
  else dot.setLatLng(ll);
}
export const setFollow = (on) => { follow = on; };
export const myPos = () => last;

export function recenter(zoom = 16) {
  if (!last) return false;
  follow = true;
  getMap().setView([last.lat, last.lng], last.acc > BAD ? Math.min(14, zoom) : zoom, { animate: !reduce.matches });
  return true;
}

// 위치 허락을 받은 뒤 따라 움직이기. 화면이 보일 때만 돈다.
export function watch() {
  if (wid != null || !navigator.geolocation || document.visibilityState !== 'visible') return;
  wid = navigator.geolocation.watchPosition((p) => {
    setMe(p.coords.latitude, p.coords.longitude, p.coords.accuracy);
    if (follow && p.coords.accuracy <= STILL) getMap().panTo([p.coords.latitude, p.coords.longitude], { animate: !reduce.matches });
  }, () => {}, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
}
export function unwatch() { if (wid != null) { navigator.geolocation.clearWatch(wid); wid = null; } }
