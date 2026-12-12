import { config } from './config.js';
import { pinHtml, visiblePins, layout } from './pins.js';
import { $, reduced, desk, esc } from './ui.js';

export const view = { mode: '썰', scope: '전체', emotions: [] };
let map, layer, selId = null, handlers = {}, tileErr = 0;
export const getMap = () => map;
export const current = () => visiblePins(view);

export function initMap(h) {
  handlers = h;
  map = L.map('map', { zoomControl: false, maxZoom: config.maxZoom, minZoom: 5, zoomSnap: 1, tap: true }).setView([37.5665, 126.978], 12);
  L.tileLayer(config.tileUrl, { attribution: config.tileAttr, maxZoom: config.maxZoom })
    .on('tileerror', () => { if (++tileErr === 4) $('#tilewarn').hidden = false; })
    .on('tileload', () => { if (tileErr) { tileErr = 0; $('#tilewarn').hidden = true; } })
    .addTo(map);
  layer = L.layerGroup().addTo(map);
  L.control.zoom({ position: 'bottomright', zoomInTitle: '확대', zoomOutTitle: '축소' }).addTo(map);
  addEventListener('resize', () => map.invalidateSize());
  map.on('moveend zoomend', () => { render(); handlers.onMove && handlers.onMove(); });
  return map;
}

export function render(opts = {}) {
  if (!map) return;
  layer.clearLayers();
  const bounds = map.getBounds().pad(0.25);
  const pins = current().filter((p) => bounds.contains([p.lat, p.lng]));
  layout(pins, map).forEach((it) => {
    if (it.type === 'pin') {
      const p = it.pin, drop = opts.dropId === p.id, soft = !drop && opts.softIds && opts.softIds.has(p.id);
      const icon = L.divIcon({ className: 'pin-wrap', html: pinHtml(p, { sel: p.id === selId, drop, soft }), ...(p.kind === '지금' ? { iconSize: [54, 66], iconAnchor: [27, 58] } : { iconSize: [36, 44], iconAnchor: [18, 44] }) });
      const mk = L.marker([p.lat, p.lng], { icon, keyboard: false }).on('click', () => handlers.onPin(p)).addTo(layer);
      if (desk()) mk.bindTooltip(`<b>${esc(p.place)}</b>${esc((p.story || '').slice(0, 40))}`, { direction: 'top', offset: [0, p.kind === '지금' ? -62 : -40], className: 'tip', opacity: 1 });
      if (drop) {
        const rip = L.divIcon({ className: 'pin-wrap', html: '<div class="ripple"></div>', iconSize: [56, 56], iconAnchor: [28, 28] });
        L.marker([p.lat, p.lng], { icon: rip, interactive: false, keyboard: false }).addTo(layer);
        if (navigator.vibrate && !reduced()) navigator.vibrate(12);
      }
    } else if (it.type === 'cluster') {
      const icon = L.divIcon({ className: 'pin-wrap', html: `<div class="cluster">${it.pins.length}</div>`, iconSize: [40, 40], iconAnchor: [20, 20] });
      L.marker([it.lat, it.lng], { icon, keyboard: false }).on('click', () => {
        const b = L.latLngBounds(it.pins.map((p) => [p.lat, p.lng]));
        b.getSouthWest().equals(b.getNorthEast(), 1e-6) ? map.setView([it.lat, it.lng], 17) : map.fitBounds(b.pad(0.4), { maxZoom: 17 });
      }).addTo(layer);
    } else {
      const p = it.pins[0];
      const icon = L.divIcon({ className: 'pin-wrap', html: pinHtml(p, { count: it.pins.length, sel: it.pins.some((q) => q.id === selId) }), ...(p.kind === '지금' ? { iconSize: [54, 66], iconAnchor: [27, 58] } : { iconSize: [36, 44], iconAnchor: [18, 44] }) });
      L.marker([it.lat, it.lng], { icon, keyboard: false }).on('click', () => handlers.onBadge(it.pins)).addTo(layer);
    }
  });
}

export function select(id) { selId = id; render(); }

// 핀(점)이 화면 높이의 yFrac 자리에 오게 지도를 옮긴다. 시트·카드 띠가 올라와도 핀이 가려지지 않게 하려는 것.
export function centerAt(lat, lng, yFrac = 0.5, zoom) {
  if (desk()) yFrac = 0.5;   // PC는 시트가 옆 패널이라 핀을 가운데에 둔다
  const z = zoom ?? map.getZoom(), h = map.getSize().y;
  const p = map.project([lat, lng], z).add([0, h * (0.5 - yFrac)]);
  map.setView(map.unproject(p, z), z, { animate: !reduced() });
}
