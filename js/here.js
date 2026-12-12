// 지금 모드: 핀은 지도에서 고르지 않고 "내 현재 위치"에만 꽂힌다(docs/사용자결정.md 2026-12-13).
// 위치를 카메라 여는 순간 미리 잡아 두고, 5초 안에 못 잡거나 오차가 크면 최근 10분 안에 성공한 위치로 대신한다.
import { myPos } from './me.js';

export const WAIT_MS = 5000, CACHE_MS = 10 * 60e3, GOOD_ACC = 1000;
const KEY = 'dss:v1:lastpos';
// 허용 거리: 기본 500m, GPS 오차가 크면 max(500, min(오차×1.5, 1000))m
export const allowM = (acc) => Math.max(500, Math.min((acc || 0) * 1.5, 1000));

const read = () => { try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); return c && Date.now() - c.t <= CACHE_MS ? c : null; } catch { return null; } };
const save = (p) => { try { localStorage.setItem(KEY, JSON.stringify({ lat: p.lat, lng: p.lng, acc: p.acc, t: Date.now() })); } catch { /* 저장 공간이 없어도 위치 규칙은 계속 */ } };
const fixed = () => { const a = new URLSearchParams(location.search).get('at'); if (!a) return null; const [lat, lng] = a.split(',').map(Number); return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng, acc: 20 } : null; };   // 시험용 ?at=

// 결과: { ok:true, lat, lng, acc, cached } | { ok:false, why:'denied'|'none' }
export function getHere() {
  const f = fixed(); if (f) { save(f); return Promise.resolve({ ok: true, ...f, cached: false }); }
  return new Promise((res) => {
    if (!navigator.geolocation) { const c = read(); return res(c ? { ok: true, ...c, cached: true } : { ok: false, why: 'none' }); }
    let done = false, denied = false;
    const finish = (r) => { if (done) return; done = true; clearTimeout(t); res(r); };
    const fallback = () => { const c = read(); finish(c ? { ok: true, lat: c.lat, lng: c.lng, acc: c.acc, cached: true } : { ok: false, why: denied ? 'denied' : 'none' }); };
    const t = setTimeout(fallback, WAIT_MS);
    const m = myPos(); if (m && m.acc <= GOOD_ACC) { const p = { lat: m.lat, lng: m.lng, acc: m.acc }; save(p); }   // 지도가 이미 잡은 위치는 캐시로 먼저 보관
    navigator.geolocation.getCurrentPosition((p) => {
      const r = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy };
      if (r.acc <= GOOD_ACC) { save(r); finish({ ok: true, ...r, cached: false }); } else fallback();
    }, (e) => { if (e && e.code === 1) { denied = true; finish({ ok: false, why: 'denied' }); } else fallback(); }, { enableHighAccuracy: true, timeout: WAIT_MS, maximumAge: 30000 });
  });
}
