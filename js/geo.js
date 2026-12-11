import { config } from './config.js';

export const distM = (a, b) => {
  const R = 6371000, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

// 실제 좌표를 반경 100m 안에서 무작위로 흔든다. 흔든 값만 저장·전송한다(원래 좌표는 어디에도 남기지 않는다).
export function jitter100(lat, lng) {
  const r = 100 * Math.sqrt(Math.random()), t = Math.random() * 2 * Math.PI;
  return { lat: lat + (r * Math.cos(t)) / 111320, lng: lng + (r * Math.sin(t)) / (111320 * Math.cos(lat * Math.PI / 180)) };
}

// Nominatim: 자동완성 없이 '찾기'를 눌렀을 때만 한 번. 1초에 한 번 넘게 부르지 않고, 같은 글자는 저장해 둔 결과를 쓴다. (docs/출처와_약관.md)
let lastCall = 0, blockedUntil = 0;
const cache = new Map();
async function nominatim(path) {
  if (cache.has(path)) return cache.get(path);
  if (Date.now() < blockedUntil) throw new Error('쉬는 중');   // 429 등으로 막혔으면 잠시 부르지 않는다(청중이 한꺼번에 써도 핀 저장은 안 막힘)
  const wait = 1000 - (Date.now() - lastCall);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const res = await fetch(config.searchUrl + path, { signal: ctl.signal, headers: { 'Accept-Language': 'ko' } });
    if (!res.ok) { if (res.status === 429 || res.status >= 500) blockedUntil = Date.now() + 30000; throw new Error('http ' + res.status); }
    const j = await res.json(); cache.set(path, j); return j;
  } finally { clearTimeout(t); }
}
export const searchPlace = (q) => nominatim(`/search?format=jsonv2&limit=6&countrycodes=kr&accept-language=ko&q=${encodeURIComponent(q)}`);
export async function reverseName(lat, lng) {
  try {
    const j = await nominatim(`/reverse?format=jsonv2&zoom=18&accept-language=ko&lat=${lat.toFixed(3)}&lon=${lng.toFixed(3)}`);
    const a = j.address || {};
    const base = j.name || a.road || a.neighbourhood || a.suburb || a.city_district || '';
    return base ? (j.name ? base : base + ' 근처') : '이 근처';
  } catch { return '이 근처'; }
}

export async function areaName(lat, lng) {
  try {
    const j = await nominatim(`/reverse?format=jsonv2&zoom=14&accept-language=ko&lat=${lat.toFixed(3)}&lon=${lng.toFixed(3)}`);
    const a = j.address || {};
    return a.suburb || a.neighbourhood || a.city_district || a.town || a.village || a.city || '';
  } catch { return ''; }
}

// 시·군·구 경계(통계청 2013). 한 번 불러와 모양 문자열과 판정용 좌표를 만든다.
let koreaP = null;
export function loadKorea() {
  if (!koreaP) koreaP = fetch(config.koreaGeoUrl).then((r) => { if (!r.ok) throw new Error('http'); return r.json(); }).then((g) => {
    const X0 = 124.5, Y1 = 38.7, K = 100, cx = Math.cos(36.5 * Math.PI / 180);
    const proj = ([lo, la]) => [((lo - X0) * cx * K), ((Y1 - la) * K)];
    return g.features.map((f) => {
      const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      let d = '', minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
      polys.forEach((poly) => poly.forEach((ring) => {
        d += 'M' + ring.map((pt) => { const [x, y] = proj(pt); return x.toFixed(2) + ' ' + y.toFixed(2); }).join('L') + 'Z';
        ring.forEach(([lo, la]) => { minX = Math.min(minX, lo); maxX = Math.max(maxX, lo); minY = Math.min(minY, la); maxY = Math.max(maxY, la); });
      }));
      return { name: f.properties.name, code: f.properties.code, d, polys, bbox: [minX, minY, maxX, maxY] };
    });
  }).catch((e) => { koreaP = null; throw e; });
  return koreaP;
}
export const KOREA_VIEW = { w: (131.95 - 124.5) * Math.cos(36.5 * Math.PI / 180) * 100, h: (38.7 - 33.0) * 100 };
function inRing(lng, lat, ring) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
export function featureAt(features, lat, lng) {
  for (const f of features) {
    const b = f.bbox; if (lng < b[0] || lng > b[2] || lat < b[1] || lat > b[3]) continue;
    for (const poly of f.polys) if (inRing(lng, lat, poly[0]) && !poly.slice(1).some((h) => inRing(lng, lat, h))) return f;
  }
  return null;
}
