import { config } from './config.js';
import { store } from './store.js';
import { $, toast, copyText } from './ui.js';
import { EMOTIONS } from './pins.js';
import { initMap, getMap, render, current, view, select, centerAt } from './map.js';
import { openSheet, closeSheet, sheetPin } from './sheet.js';
import { openStrip, closeStrip } from './strip.js';
import { openCompose, composing } from './compose.js';
import { openFind } from './find.js';
import { distM } from './geo.js';
import { openFootprint } from './footprint.js';

// 서버가 켜져 있으면 연결(익명 로그인·불러오기)을 기다린다. 못 붙으면 이 기기 저장으로 계속한다.
if (store.remote) { $('#locating').textContent = '서버에 연결하는 중'; $('#locating').hidden = false; await store.ready; if (store.offline) toast('서버에 연결하지 못해 이 기기에만 저장돼요'); $('#locating').textContent = '내 동네 찾는 중'; $('#locating').hidden = true; }
store.onSyncError = (k) => toast(k === 'limit' ? '오늘은 더 꽂을 수 없어요(하루 상한)' : '서버에 저장하지 못했어요. 이 기기에는 남아 있어요');
const q = new URLSearchParams(location.search);
if (q.get('clear') === 'mock') store.clearMocks();
if (q.get('c')) store.joinCircle(q.get('c'));

/* ---------- 위쪽: 범위 알약 · 찾기 · 감정 칩 (따로 갈아 끼울 수 있는 부품) ---------- */
const scopeEl = $('#scope'), chipsEl = $('#emos');
function drawScope() { $('#btn-fp .dotmark').hidden = !(store.newCommentCount() > 0); scopeEl.innerHTML = ['전체', '친구'].map((s) => `<button data-s="${s}" class="sc ${view.scope === s ? 'on' : ''}">${s}</button>`).join(''); $('#friendbar').hidden = view.scope !== '친구'; }
function drawChips() { chipsEl.innerHTML = EMOTIONS.map((e) => `<button class="chip glass${view.emotions.includes(e) ? ' on' : ''}" data-e="${e}">${e}</button>`).join(''); }
scopeEl.onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  view.scope = b.dataset.s; drawScope(); closeAll(); render(); updateHandle();
};
$('#btn-fp').onclick = () => { closeAll(); openFootprint({ onClose: () => drawScope(), onOpenPin: (p) => { drawScope(); showPin(p); } }); };
$('#mode').onclick = (e) => { const b = e.target.closest('button'); if (b && b.dataset.m === '지금') toast('지금 모드는 곧 열려요'); };
chipsEl.onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return; const v = b.dataset.e;
  view.emotions = view.emotions.includes(v) ? view.emotions.filter((x) => x !== v) : view.emotions.concat(v);
  drawChips(); closeAll(); render(); updateHandle();
};
$('#friendbar').textContent = '내 친구 지도 초대 링크 복사';
$('#friendbar').onclick = async () => toast((await copyText(`${location.origin}${location.pathname}?c=${store.me().code}`)) ? '친구 초대 링크를 복사했어요' : '복사하지 못했어요');

/* ---------- 아래쪽: 손잡이 칩과 + 버튼 ---------- */
function inView() { const b = getMap().getBounds(); return current().filter((p) => b.contains([p.lat, p.lng])); }
function updateHandle() {
  const n = inView().length, h = $('#handle');
  h.textContent = n ? `주변 썰 ${n}개 보기` : view.scope === '친구' ? '아직 친구 썰이 없어요' : '이 동네 첫 썰을 꽂아 보세요';
  h.disabled = !n;
}
$('#handle').onclick = () => {
  closeSheet(true);
  openStrip(inView(), { onOpenPin: (p) => { closeStrip(true); showPin(p); }, onClose: () => hideChrome(false) }) && hideChrome(true);
};
function hideChrome(on) { $('#handle').hidden = on; $('#btn-plus').hidden = on; $('#btn-locate').hidden = on; }

// 2단계에서 선택지가 둘로 늘면 두 칸 메뉴가 뜬다.
const PLUS = [{ kind: '썰', label: '여기에 썰 꽂기' }];
$('#btn-plus').onclick = () => {
  if (PLUS.length === 1) return startCompose(PLUS[0].kind);
  const m = $('#plusmenu'); m.hidden = !m.hidden;
  m.innerHTML = PLUS.map((c, i) => `<button class="glass" data-i="${i}">${c.label}</button>`).join('');
  m.onclick = (e) => { const b = e.target.closest('button'); if (b) { m.hidden = true; startCompose(PLUS[+b.dataset.i].kind); } };
};
// 초대 링크로 들어온 사람은 `+`를 눌렀을 때 처음으로 위치를 묻는다(거부해도 지금 보던 자리에서 꽂는다).
let invited = false, asked = false;
function startCompose(kind) {
  if (invited && !asked && navigator.geolocation) {
    asked = true;
    navigator.geolocation.getCurrentPosition((p) => getMap().setView([p.coords.latitude, p.coords.longitude], 16, { animate: false }), () => {}, { timeout: 4000, maximumAge: 60000 });
  }
  closeAll(); hideChrome(true);
  openCompose(kind, {
    onClose: () => hideChrome(false),
    onSaved: (pin) => {
      const m = getMap(); m.setView([pin.lat, pin.lng], Math.max(m.getZoom(), 16), { animate: false });
      setTimeout(() => { render({ dropId: pin.id }); updateHandle(); setTimeout(() => showPin(pin), 750); }, 60);
    },
  });
}

/* ---------- 핀과 시트 ---------- */
function showPin(p, o = {}) { closeStrip(true); hideChrome(true); openSheet(p, { onClose: () => hideChrome(false), onChange: () => { render(); updateHandle(); }, ...o }); }
function closeAll() { closeStrip(true); closeSheet(true); select(null); hideChrome(false); }

/* ---------- 위치 ---------- */
function locate({ force } = {}) {
  const ov = $('#locating'); ov.hidden = false;
  const done = (c, z = 16) => { ov.hidden = true; getMap().setView([c.lat, c.lng], z, { animate: false }); afterPlace(c); };
  const fail = () => { ov.hidden = true; openFind({ auto: true, areas: hotAreas(), onPick: (c) => done(c) }); };
  if (q.get('at')) { const [lat, lng] = q.get('at').split(',').map(Number); return done({ lat, lng }); }
  if (!navigator.geolocation) return fail();
  let over = false; const t = setTimeout(() => { over = true; fail(); }, 5000);
  navigator.geolocation.getCurrentPosition((p) => { if (over) return; clearTimeout(t); done({ lat: p.coords.latitude, lng: p.coords.longitude }); }, () => { if (over) return; clearTimeout(t); fail(); }, { timeout: 5000, maximumAge: 60000 });
}
function afterPlace(c) {
  if (!store.mockCenter()) store.seedMocks(c);
  if (q.get('stress')) store.addStress(+q.get('stress'), c);
  drawScope(); render(); updateHandle();
}
$('#btn-locate').onclick = () => locate();
// 지금 썰이 있는 동네: 2km 칸에 핀이 많은 순으로 3곳
function hotAreas() {
  const g = new Map();
  current().forEach((p) => { const k = Math.round(p.lat / 0.02) + ':' + Math.round(p.lng / 0.02); const a = g.get(k) || { n: 0, lat: 0, lng: 0 }; a.n++; a.lat += p.lat; a.lng += p.lng; g.set(k, a); });
  return [...g.values()].sort((a, b) => b.n - a.n).slice(0, 3).map((a) => ({ n: a.n, lat: a.lat / a.n, lng: a.lng / a.n }));
}
$('#btn-find').onclick = () => { closeAll(); openFind({ areas: hotAreas(), onPick: (c) => { getMap().setView([c.lat, c.lng], 16); afterPlace(c); } }); };

/* ---------- 초대 링크 ---------- */
function route() {
  const m = decodeURIComponent(location.hash).match(/^#\/핀\/(.+)$/);
  if (!m) return false;
  const p = store.pin(m[1]);
  invited = true;
  $('#locating').hidden = true;
  if (!p || store.isHidden(p) || (p.expiresAt && p.expiresAt < Date.now())) { $('#gone').classList.add('open'); return true; }
  $('#gone').classList.remove('open');
  getMap().setView([p.lat, p.lng], 16, { animate: false }); render(); updateHandle();
  const nearby = current().filter((q) => q.id !== p.id && distM(q, p) < 1000).length;
  setTimeout(() => showPin(p, { invite: true, nearby, onMorePins: () => { closeSheet(true); select(null); hideChrome(false); history.replaceState(null, '', location.pathname + location.search); getMap().setView(getMap().getCenter(), 15); updateHandle(); } }), 200);
  return true;
}
// 초대 링크로 온 사람에게는 위치 권한을 묻지 않는다. 와 본 동네가 있으면 거기로, 없으면 동네 찾기로 보낸다.
$('#gone-go').onclick = () => {
  $('#gone').classList.remove('open'); history.replaceState(null, '', location.pathname + location.search);
  const c = store.mockCenter();
  if (c) { getMap().setView([c.lat, c.lng], 15, { animate: false }); render(); updateHandle(); } else openFind({ areas: hotAreas(), onPick: (p) => { getMap().setView([p.lat, p.lng], 16); afterPlace(p); } });
};
addEventListener('hashchange', () => { if (!route()) closeAll(); });

/* ---------- 시작 ---------- */
initMap({
  onPin: (p) => { if (composing()) return; showPin(p); },
  onBadge: (pins) => { if (composing()) return; closeSheet(true); openStrip(pins, { onOpenPin: (p) => { closeStrip(true); showPin(p); }, onClose: () => hideChrome(false) }) && hideChrome(true); },
  onMove: updateHandle,
});
getMap().on('click', () => { if (composing()) return; closeAll(); });
drawScope(); drawChips();
if (!route()) { if (store.mockCenter() && !q.get('at')) { /* 이미 와 본 사람도 열자마자 현재 위치를 다시 묻는다 */ } locate(); }
window.__dss = { store, view, getMap, render, config };
