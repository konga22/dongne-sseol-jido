// Leaflet(OSM 타일) 어댑터: 카카오맵을 못 불러올 때의 대체 경로이자 config.mapEngine = 'leaflet'일 때의 지도. map-kakao.js와 같은 함수 모양.
// 앱 쪽에서 Leaflet 전역(L)은 index.html이 vendor/leaflet/leaflet.js로 불러 둔다.
export async function createLeafletMap(el, { center, zoom, minZoom, maxZoom, tileUrl, tileAttr, onTile }) {
  const map = L.map(el, { zoomControl: false, maxZoom, minZoom, zoomSnap: 1, tap: true }).setView(center, zoom);
  let err = 0;
  L.tileLayer(tileUrl, { attribution: tileAttr, maxZoom })
    .on('tileerror', () => { if (++err === 4) onTile && onTile(true); })
    .on('tileload', () => { if (err) { err = 0; onTile && onTile(false); } })
    .addTo(map);
  const groups = new Map();
  if (!map.getPane('mepane')) { map.createPane('mepane').style.zIndex = 590; map.getPane('mepane').style.pointerEvents = 'none'; }
  const lg = (g) => groups.get(g) || groups.set(g, L.layerGroup().addTo(map)).get(g);
  L.control.zoom({ position: 'bottomright', zoomInTitle: '확대', zoomOutTitle: '축소' }).addTo(map);
  const api = {
    engine: 'leaflet',
    raw: map,
    getCenter: () => map.getCenter(),
    getZoom: () => map.getZoom(),
    getSize: () => map.getSize(),
    latLngToContainerPoint: (a) => map.latLngToContainerPoint(a),
    getBounds: () => map.getBounds(),
    setView(a, z, o) { map.setView(a, z, o); return api; },
    panTo(a, o) { map.panTo(a, o); return api; },
    offsetView(lat, lng, yFrac, z, animate) {
      const zz = z ?? map.getZoom(), h = map.getSize().y;
      const p = map.project([lat, lng], zz).add([0, h * (0.5 - yFrac)]);
      map.setView(map.unproject(p, zz), zz, { animate });
    },
    fitLatLngs(list, { maxZoom: mz = 17 } = {}) {
      const b = L.latLngBounds(list);
      b.getSouthWest().equals(b.getNorthEast(), 1e-6) ? map.setView(list[0], mz) : map.fitBounds(b.pad(0.4), { maxZoom: mz });
    },
    invalidateSize: () => map.invalidateSize(),
    on(t, f) { map.on(t, f); return api; },
    off(t, f) { map.off(t, f); return api; },
    addOverlay({ lat, lng, html, w, h, ax, ay, z = 1, group = 'pins', onClick, tip }) {
      const icon = L.divIcon({ className: 'pin-wrap', html, iconSize: [w, h], iconAnchor: [ax, ay] });
      const mk = L.marker([lat, lng], { icon, keyboard: false, interactive: !!onClick || !!tip, zIndexOffset: z * 100, ...(group === 'me' ? { pane: 'mepane' } : {}) }).addTo(lg(group));
      if (onClick) mk.on('click', onClick);
      if (tip) mk.bindTooltip(tip.html, { direction: 'top', offset: [0, -(ay + 4)], className: 'tip', opacity: 1 });
      return { setLatLng(a, b) { mk.setLatLng([a, b]); }, remove() { lg(group).removeLayer(mk); } };
    },
    clearGroup(g) { lg(g).clearLayers(); },
    addCircle({ lat, lng, radius, color = '#111317', opacity = 0.1 }) {
      const c = L.circle([lat, lng], { radius, pane: 'mepane', interactive: false, stroke: false, fillColor: color, fillOpacity: opacity }).addTo(map);
      return { set(a, b, r) { c.setLatLng([a, b]).setRadius(r); }, remove() { c.remove(); } };
    },
    zoomBy: (d) => (d > 0 ? map.zoomIn(d) : map.zoomOut(-d)),
  };
  return api;
}
