// 카카오맵 어댑터: 카카오 지도 SDK를 앱이 쓰는 지도 함수 몇 개로만 감싼다. 나머지 코드는 카카오를 모른다.
// 줌은 Leaflet과 같은 숫자(클수록 확대)로 주고받고 여기서만 카카오 레벨(작을수록 확대)로 바꾼다: 줌 = 20 - 레벨 (실측: 레벨4 ≈ 줌16, 레벨3 ≈ 줌17).
// 나중에 CARTO·Mapbox를 얹을 때는 같은 함수 모양(map-leaflet.js 참고)으로 어댑터 파일 하나만 더 만들면 된다.
const BASE = 20;
const z2l = (z) => Math.max(1, Math.min(14, Math.round(BASE - z)));
const l2z = (l) => BASE - l;

let sdk = null;
export function loadKakao(key, ms = 8000) {
  if (sdk) return sdk;
  sdk = new Promise((res, rej) => {
    if (window.kakao && window.kakao.maps && window.kakao.maps.Map) { res(window.kakao.maps); return; }
    const s = document.createElement('script');
    const t = setTimeout(() => rej(new Error('kakao sdk timeout')), ms);
    s.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false`;
    s.onerror = () => { clearTimeout(t); rej(new Error('kakao sdk load failed')); };
    s.onload = () => { try { window.kakao.maps.load(() => { clearTimeout(t); res(window.kakao.maps); }); } catch (e) { clearTimeout(t); rej(e); } };
    document.head.appendChild(s);
  });
  sdk.catch(() => { sdk = null; });
  return sdk;
}

// 앱이 쓰는 이벤트 이름(Leaflet 식)을 카카오 이벤트로 바꾼다. moveend·zoomend는 지도가 멈춘 뒤의 idle 하나로 합친다.
const EV = { move: 'center_changed', zoom: 'zoom_changed', moveend: 'idle', zoomend: 'idle', click: 'click', dragstart: 'dragstart', zoomstart: 'zoom_start' };

export async function createKakaoMap(el, { key, center, zoom, minZoom, maxZoom, onFail }) {
  const K = await loadKakao(key);
  const ll = (lat, lng) => new K.LatLng(lat, lng);
  const kmap = new K.Map(el, { center: ll(center[0], center[1]), level: z2l(zoom) });
  kmap.setMaxLevel(z2l(minZoom)); kmap.setMinLevel(z2l(maxZoom));
  const groups = new Map();                              // 이름 → 올려 둔 것(핀·점) 목록
  const regs = [];
  const pt = (a) => (Array.isArray(a) ? a : [a.lat, a.lng]);   // 배열 [lat,lng]와 {lat,lng} 둘 다 받는다(getCenter() 값을 그대로 넣어도 되게)
  let panTok = 0;                                            // offsetView 마다 올라가는 번호(앞의 바로잡기를 취소하는 데 씀)
  let lastW = el.clientWidth, lastH = el.clientHeight;      // invalidateSize 가 크기 변화를 가려내는 기준

  const api = {
    engine: 'kakao',
    raw: kmap,
    cancelPan() { panTok++; },
    getCenter() { const c = kmap.getCenter(); return { lat: c.getLat(), lng: c.getLng() }; },
    getZoom() { return l2z(kmap.getLevel()); },
    getSize() { return { x: el.clientWidth, y: el.clientHeight }; },
    latLngToContainerPoint(a) { const p = kmap.getProjection().containerPointFromCoords(ll(a[0], a[1])); return { x: p.x, y: p.y }; },
    getBounds() {
      const b = kmap.getBounds(), sw = b.getSouthWest(), ne = b.getNorthEast();
      const mk = (s, w, n, e) => ({ contains: (a) => a[0] >= s && a[0] <= n && a[1] >= w && a[1] <= e, pad: (r) => mk(s - (n - s) * r, w - (e - w) * r, n + (n - s) * r, e + (e - w) * r) });
      return mk(sw.getLat(), sw.getLng(), ne.getLat(), ne.getLng());
    },
    setView(a, z, o = {}) {
      a = pt(a);
      const animate = o.animate !== false, want = z == null ? kmap.getLevel() : z2l(z);
      if (animate && want === kmap.getLevel()) { kmap.panTo(ll(a[0], a[1])); return api; }
      kmap.setCenter(ll(a[0], a[1]));
      if (want !== kmap.getLevel()) kmap.setLevel(want, animate ? { animate: true } : undefined);
      return api;
    },
    panTo(a, o = {}) { a = pt(a); o.animate === false ? kmap.setCenter(ll(a[0], a[1])) : kmap.panTo(ll(a[0], a[1])); return api; },
    // (lat,lng) 점이 화면 높이의 yFrac 자리에 오게 한다(시트·카드 띠가 올라와도 핀이 안 가려지게)
    offsetView(lat, lng, yFrac, z, animate) {
      const tok = ++panTok, K2 = K, want = z == null ? kmap.getLevel() : z2l(z), lv = want !== kmap.getLevel();
      // 지금 보이는 화면 기준으로 계산한다: 핀의 현재 화면 자리 p 를 구하고, 핀이 (가운데 x, 높이 yFrac) 에 오려면 지도 중심이 가야 할 화면 점으로 옮긴다.
      // setCenter 를 먼저 부르고 투영을 읽으면 폰에서 중심 갱신이 늦어 옛 중심 기준 좌표가 나와 엉뚱한 곳으로 튄다(아이폰 제보).
      const target = (anim) => {
        const w = el.clientWidth, h = el.clientHeight, pj = kmap.getProjection(), p = pj.containerPointFromCoords(ll(lat, lng));
        const c = pj.coordsFromContainerPoint(new K2.Point(p.x, h / 2 + (p.y - h * yFrac)));
        anim ? kmap.panTo(c) : kmap.setCenter(c);
      };
      if (lv) { kmap.setCenter(ll(lat, lng)); kmap.setLevel(want); target(false); } else target(animate);
      // 움직임이 끝난 뒤 핀이 원하는 자리에서 3px 넘게 벗어났으면 한 번 더 바로잡는다(최대 2번, 사용자가 끌기 시작하면 그만둔다)
      let tries = 0;
      const settle = () => {
        if (tok !== panTok) return;
        const h = el.clientHeight, p = kmap.getProjection().containerPointFromCoords(ll(lat, lng));
        if ((Math.abs(p.y - h * yFrac) > 3 || Math.abs(p.x - el.clientWidth / 2) > 3) && tries++ < 2) { target(false); setTimeout(settle, 120); }
      };
      const once = () => { K.event.removeListener(kmap, 'idle', once); setTimeout(settle, 60); };
      K.event.addListener(kmap, 'idle', once); setTimeout(() => { K.event.removeListener(kmap, 'idle', once); settle(); }, animate ? 900 : 200);
    },
    // 점 여러 개가 다 보이게(maxZoom 넘게 확대하지 않음)
    fitLatLngs(list, { maxZoom = 17, padPx = 70 } = {}) {
      const b = new K.LatLngBounds(); list.forEach((a) => b.extend(ll(a[0], a[1])));
      kmap.setBounds(b, padPx, padPx, padPx, padPx);
      if (api.getZoom() > maxZoom) kmap.setLevel(z2l(maxZoom));
    },
    // 크기가 실제로 바뀐 때만 다시 맞추고, 중심은 그대로 둔다(아이폰은 주소창이 접힐 때마다 resize 가 오는데, 그때마다 지도가 밀리면 안 된다)
    invalidateSize() {
      const w = el.clientWidth, h = el.clientHeight; if (w === lastW && h === lastH) return;
      lastW = w; lastH = h; const c = kmap.getCenter(); kmap.relayout(); kmap.setCenter(c);
    },
    on(types, fn) {
      const seen = new Set();
      types.split(/\s+/).forEach((t) => {
        const kev = EV[t]; if (!kev || seen.has(kev)) return; seen.add(kev);
        const h = () => fn({ type: t });
        K.event.addListener(kmap, kev, h); regs.push({ types, fn, kev, h });
      });
      return api;
    },
    off(types, fn) {
      for (let i = regs.length - 1; i >= 0; i--) if (regs[i].types === types && regs[i].fn === fn) { K.event.removeListener(kmap, regs[i].kev, regs[i].h); regs.splice(i, 1); }
      return api;
    },
    // HTML 조각을 지도 좌표에 얹는다. w·h는 조각 크기, ax·ay는 좌표가 조각의 어느 점(왼쪽 위 기준 픽셀)에 오는지.
    addOverlay({ lat, lng, html, w, h, ax, ay, z = 1, group = 'pins', onClick, tip }) {
      const box = document.createElement('div');
      box.className = 'pin-wrap'; box.style.cssText = `width:${w}px;height:${h}px;${onClick || tip ? '' : 'pointer-events:none;'}`; box.innerHTML = html;   // 누를 것 없는 표시(이름표·고리)는 아래 것을 가리지 않게
      const ov = new K.CustomOverlay({ position: ll(lat, lng), content: box, xAnchor: ax / w, yAnchor: ay / h, zIndex: z });   // clickable: 내용을 누르면 지도가 드래그·클릭으로 받지 않게 한다(카카오 공식 옵션)
      ov.setMap(kmap);
      let tipEl = null; const hideTip = () => { tipEl && tipEl.remove(); tipEl = null; };
      if (onClick) {
        box.style.cursor = 'pointer';
        // 핀을 누르는 동작이 지도로 새면 카카오가 그 자리에 가로채기 덮개를 깔아 mouseup 이 핀이 아닌 곳으로 가고(click 이 안 생김), 지도 click 이 되어 시트를 닫아 버린다.
        // 그래서 누르기 시작(마우스·터치·포인터)은 핀에서 끊고, click 만 핀이 받는다.
        ['mousedown', 'touchstart', 'pointerdown', 'dblclick'].forEach((t) => box.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
        box.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
      }
      if (tip) {
        // 말풍선은 카카오 오버레이로 만들지 않고 지도 상자 안의 평범한 요소로 띄운다. 호버 때 오버레이를 새로 얹으면 카카오가 오버레이 층을 다시 만지면서
        // 누르는 중이던 핀이 바뀌어 mouseup 이 핀을 벗어나 click 이 안 생겼다(데스크톱에서 핀이 안 눌림).
        box.addEventListener('mouseenter', () => {
          hideTip(); const pt = api.latLngToContainerPoint([lat, lng]);
          const t = document.createElement('div'); t.className = 'ktip'; t.innerHTML = tip.html;
          t.style.cssText = `position:absolute;z-index:5;left:${pt.x}px;top:${pt.y - ay - 6}px;transform:translate(-50%,-100%);pointer-events:none`;
          el.appendChild(t); tipEl = t;
        });
        box.addEventListener('mouseleave', hideTip);
      }
      const handle = {
        setLatLng(a, b) { ov.setPosition(ll(a, b)); return handle; },
        remove() { ov.setMap(null); hideTip(); const g = groups.get(group); g && g.delete(handle); },
      };
      (groups.get(group) || groups.set(group, new Set()).get(group)).add(handle);
      return handle;
    },
    clearGroup(group) { const g = groups.get(group); g && [...g].forEach((h) => h.remove()); },
    // 반지름(m)이 있는 옅은 원(내 위치 정확도)
    addCircle({ lat, lng, radius, color = '#111317', opacity = 0.1, group = 'me' }) {
      const c = new K.Circle({ center: ll(lat, lng), radius, strokeWeight: 0, strokeOpacity: 0, fillColor: color, fillOpacity: opacity });
      c.setMap(kmap);
      const handle = { set(a, b, r) { c.setPosition(ll(a, b)); c.setRadius(r); return handle; }, remove() { c.setMap(null); } };
      return handle;
    },
    zoomBy(d) { kmap.setLevel(kmap.getLevel() - d, { animate: true }); },
  };
  K.event.addListener(kmap, 'dragstart', () => { panTok++; });
  if (onFail) K.event.addListener(kmap, 'tilesloaded', () => onFail(false));
  return api;
}
