import { config } from './config.js';
import { store } from './store.js';
import { setMe, myPos, recenter, watch, setFollow } from './me.js';
import { $, toast, toastOk, LIVE_NAME, copyText, appBase, shareBase, appLabel, desk, canShoot, SHOOT_MSG, hashText } from './ui.js';
import { openTutorial, tutorialSeen, tutorialOpen, openSnapTutorial, snapTutorialSeen, showSnapHint } from './tutorial.js';
import { openFriends, openInviteCard, inviteName } from './friends.js';
import { openReports } from './adminreports.js';
import { EMOTIONS } from './pins.js';
import { initMap, getMap, render, current, view, select, centerAt, shield } from './map.js';
import { openSheet, closeSheet, sheetPin, refreshComments } from './sheet.js';
import { openAd, closeAd, adOpen } from './adsheet.js';
import { openStrip, closeStrip, fillList } from './strip.js';
import { openCompose, composing } from './compose.js';
import { openFind, closeFind } from './find.js';
import { distM, areaName } from './geo.js';
import { openLive } from './live.js';
import { openFootprint } from './footprint.js';
import { inviteKakao } from './invite.js';
import { openProfile, drawMeButton, whoName } from './profile.js';
import { openBiz } from './biz.js';
import { confirmBox } from './actions.js';
import { needsLogin, askLogin, takeDraft, hasDraft, takeBackPin } from './gate.js';

// 홈 화면 앱: 카카오톡·사파리에서 로그인을 마치고 돌아오면(화면이 다시 보이면) 저장소의 로그인 세션을 다시 읽어 바로 반영한다(다시 불러오면 로그인 알림·쓰던 글 이어 가기가 이어진다).
if (store.remote) { const back = () => { if (document.visibilityState === 'visible' && store.loginReturned()) location.reload(); }; document.addEventListener('visibilitychange', back); addEventListener('pageshow', back); }
// 서버가 켜져 있으면 연결(익명 로그인·불러오기)을 기다린다. 못 붙으면 이 기기 저장으로 계속한다.
if (store.remote) { $('#locating').textContent = '서버에 연결하는 중'; $('#locating').hidden = false; await store.ready; if (store.offline) toast('서버에 연결하지 못해 이 기기에만 저장돼요'); $('#locating').textContent = '내 동네 찾는 중'; $('#locating').hidden = true; }
// 카카오 로그인에서 돌아온 결과를 사용자 말로 알린다(주소 정리는 remote.js 가 이미 했다)
{
  const r = store.loginResult();
  if (r.kind === 'ok') setTimeout(() => toastOk(`로그인이 잘 됐어요 · ${whoName()}`, 3200), 500);   // 연결(위 await store.ready)이 끝난 뒤, 다른 안내가 덮지 않는 자리에 띄운다
  else if (r.kind === 'denied') toast('카카오 로그인을 취소했어요');
  else if (r.kind === 'exists') setTimeout(() => confirmBox({
    title: '이 카카오는 이미 쓰고 있어요', body: hasDraft() ? '그 계정으로 들어가면 이 폰에서 올린 핀은 보이지 않아요. 쓰던 글은 그대로 보관돼요. 계속할까요?' : '그 계정으로 들어가면 이 폰에서 올린 핀은 보이지 않아요. 계속할까요?', ok: '그 계정으로 들어가기', no: '그만두기',
    onOk: () => store.loginKakao(), onNo: () => resumeDraft(),
  }), 400);
  else if (r.kind === 'error') toast('카카오 로그인이 되지 않았어요. 잠시 뒤 다시 해 보세요', 3600);
}
store.onSyncError = (k) => toast(k === 'limit' ? '오늘은 더 할 수 없어요(하루 상한)' : '서버에 저장하지 못했어요. 다시 해 보세요');
const q = new URLSearchParams(location.search);
if (q.get('clear') === 'mock') store.clearMocks();
if (q.get('c')) { store.joinCircle(q.get('c')); const u = new URL(location.href); u.searchParams.delete('c'); history.replaceState(null, '', u.pathname + u.search + u.hash); }   // 코드는 보관했으니 주소에서는 뺀다(새로 고침으로 다시 뜨지 않게)
// 친구 신청 카드: 로그인 알림 → 이 카드 → (닫은 뒤) 사용법. 비로그인이면 하단에 짧은 안내만 하고, 로그인하고 돌아오면 카드를 띄운다.
let inviteWait = !!store.pendingInvite(), inviteOpen = false;
async function runInvite(afterMs) {
  await new Promise((r) => setTimeout(r, afterMs));
  const c = store.pendingInvite(); let shown = false;
  try {
    const info = c && await store.inviteInfo(c);
    if (c && (!info || info.is_self || info.is_friend)) store.dismissInvite();
    else if (info && needsLogin()) { toast(`${inviteName(info)}님이 친구 신청을 보냈어요 · 로그인하면 받을 수 있어요`, 4500); }
    else if (info && store.account()) {
      if (composing() || sheetPin()) { inviteWait = false; return; }   // 글쓰는 중이면 방해하지 않고, 코드는 보관된 채로 둔다
      inviteOpen = shown = true; openInviteCard(c, info, () => { inviteOpen = false; setTimeout(maybeTutorial, 500); });
    }
  } catch { /* 서버 함수가 없거나 못 붙으면 카드 없이 지나간다 */ }
  inviteWait = false;
  if (!shown) setTimeout(maybeTutorial, needsLogin() && c ? 4800 : 300);
}

/* ---------- 위쪽: 범위 알약 · 찾기 · 감정 칩 (따로 갈아 끼울 수 있는 부품) ---------- */
const scopeEl = $('#scope'), chipsEl = $('#emos');
function drawScope() { $('#btn-fp .dotmark').hidden = !(store.newCommentCount() > 0); drawMeButton(); scopeEl.innerHTML = ['전체', '친구'].map((s) => `<button data-s="${s}" class="sc ${view.scope === s ? 'on' : ''}">${s}</button>`).join(''); $('#friendbar').hidden = view.scope !== '친구'; }
function drawChips() {
  if (view.mode === '지금') {   // 지금 모드: 감정 칩 대신 핀이 있는 동네 칩(1탭 이동)
    const ar = hotAreas(); chipsEl._areas = ar;
    chipsEl.innerHTML = ar.length ? ar.map((a, i) => `<button class="chip glass" data-a="${i}">${a.n}곳 모인 동네</button>`).join('') : `<span class="chip glass">아직 올라온 ${LIVE_NAME}이 없어요</span>`;
    ar.forEach((a, i) => areaName(a.lat, a.lng).then((n) => { const b = chipsEl.querySelector(`[data-a="${i}"]`); if (n && b) b.textContent = `${n} · ${a.n}`; }));
    return;
  }
  chipsEl.innerHTML = EMOTIONS.map((e) => `<button class="chip glass${view.emotions.includes(e) ? ' on' : ''}" data-e="${e}">${e}</button>`).join('');
}
scopeEl.onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  view.scope = b.dataset.s; drawScope(); closeAll(); render(); updateHandle();
  if (view.scope === '친구') fitAll(true);   // 친구 핀이 화면 밖에 있으면 다 보이게 지도를 맞춘다
};
// 보이는 핀(현재 모드·범위·칩 기준)이 다 한 화면에 들어오게 맞춘다. onlyIfOut=true 면 이미 다 보이면 그대로 둔다. 맞췄으면 true.
function fitAll(onlyIfOut) {
  const all = current(); if (!all.length) return false;
  const b = getMap().getBounds();
  if (onlyIfOut && all.every((p) => b.contains([p.lat, p.lng]))) return false;
  getMap().fitLatLngs(all.map((p) => [p.lat, p.lng]), { maxZoom: 16 }); return true;
}
const openFp = () => { closeAll(); openFootprint({ onClose: () => drawScope(), onOpenPin: (p) => { drawScope(); showPin(p); } }); };
$('#btn-fp').onclick = openFp;
$('#btn-me').onclick = () => { closeAll(); openProfile({ onClose: () => drawScope(), onOpenPin: (p) => { drawScope(); showPin(p); }, onOpenFootprint: openFp, onOpenFriends: () => openFriends({ onOpenPin: gotoPin }), onOpenReports: () => openReports({ onOpenPin: gotoPin }), onOpenBiz: () => openBiz({ center: () => getMap().getCenter(), map: getMap, onOpenPin: gotoPin, onClose: () => { drawScope(); render(); } }) }); };
// 위쪽 토글: 추억 썰 ↔ 지금. 같은 지도에서 보이는 핀·색·칩·+ 버튼만 바뀐다. 추억 썰 쪽 코드는 이 토글을 안 거치면 그대로다.
function drawMode() {
  document.documentElement.dataset.mode = view.mode;
  document.querySelector('meta[name=theme-color]').content = view.mode === '지금' ? '#1B1E24' : '#F2EFE9';   // 지도 땅색(라이트)·어두운 지도(지금)
  [...$('#mode').children].forEach((b) => b.classList.toggle('on', b.dataset.m === view.mode));
  $('#mode [data-m="지금"]').textContent = LIVE_NAME;
  $('#btn-plus').innerHTML = view.mode === '지금' ? `+ ${LIVE_NAME} 찍기<small>${store.isAdmin() ? '어디서든 · 72시간 뒤 사라져요' : canShoot() ? '내 위치에 · 72시간 뒤 사라져요' : '폰에서 찍어 올려요'}</small>` : '+ 여기에 썰 꽂기';
}
$('#mode').onclick = (e) => {
  const b = e.target.closest('button'); if (!b || b.dataset.m === view.mode) return;
  view.mode = b.dataset.m; view.emotions = []; closeAll(); drawMode(); drawChips(); render(); updateHandle();
  if (view.mode === '지금' && !snapTutorialSeen()) setTimeout(() => openSnapTutorial(), 350);   // 스냅을 처음 누르면 스냅 사용법(한 번)
};
chipsEl.onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.a != null) { const a = chipsEl._areas[+b.dataset.a]; closeAll(); getMap().setView([a.lat, a.lng], 16); return; }
  const v = b.dataset.e;
  view.emotions = view.emotions.includes(v) ? view.emotions.filter((x) => x !== v) : view.emotions.concat(v);
  drawChips(); closeAll(); render(); updateHandle();
};
$('#friendbar').textContent = '카카오톡으로 친구 초대하기';
$('#friendbar').onclick = () => needsLogin() ? askLogin({ why: '친구와 지도를 나누려면' }) : inviteKakao();

/* ---------- 아래쪽: 손잡이 칩과 + 버튼 ---------- */
function inView() { const b = getMap().getBounds(); return current().filter((p) => b.contains([p.lat, p.lng])); }
// 핀 하나로 이동해 시트를 연다(친구 줄·어드민 신고 목록). 스냅 핀이면 스냅 모드로 바꾼다.
function gotoPin(p) {
  closeAll(); closeSheet(true); const want = p.kind === '지금' ? '지금' : '썰';
  if (view.mode !== want) { view.mode = want; view.emotions = []; drawMode(); drawChips(); }
  setFollow(false); getMap().setView([p.lat, p.lng], 16, { animate: false }); render(); updateHandle(); showPin(p);
}
function updateHandle() {
  const n = inView().length, h = $('#handle');
  const say = view.mode === '지금' ? (n ? `주변 ${LIVE_NAME} ${n}곳 보기` : view.scope === '친구' ? `아직 친구 ${LIVE_NAME}이 없어요` : `이 동네 첫 ${LIVE_NAME}을 찍어 보세요`) : n ? `주변 썰 ${n}개 보기` : view.scope === '친구' ? '아직 친구 썰이 없어요' : '이 동네 첫 썰을 꽂아 보세요';
  // 새 디자인: 아래 한 줄 도크의 왼쪽 칸(숫자 + 짧은 말). 긴 문장은 읽어 주기 이름으로.
  h.innerHTML = `<b>${n}</b><span>주변 ${view.mode === '지금' ? LIVE_NAME : '썰'}</span>`; h.setAttribute('aria-label', say); h.title = say;
  h.disabled = !n;
  if (desk()) fillList(inView(), { onOpenPin: (p) => { closeStrip(true); showPin(p); } });
}
$('#handle').onclick = () => {
  closeSheet(true);
  openStrip(inView(), { onOpenPin: (p) => { closeStrip(true); showPin(p); }, onClose: () => hideChrome(false) }) && hideChrome(true);
};
function hideChrome(on) { $('#handle').hidden = on; $('#btn-plus').hidden = on; $('#btn-locate').hidden = on; }

$('#btn-plus').onclick = () => needsLogin() ? askLogin({ why: view.mode === '지금' ? `${LIVE_NAME}을 올리려면` : '썰을 꽂으려면' }) : startCompose(view.mode === '지금' ? '지금' : '썰');   // 비로그인은 쓰기 화면을 열기 전에 로그인부터(사용자 결정 2026-12-13)
// 초대 링크로 들어온 사람은 `+`를 눌렀을 때 처음으로 위치를 묻는다(거부해도 지금 보던 자리에서 꽂는다).
let invited = false, asked = false;
// PC(카메라 없음): 지금은 폰에서 바로 찍어 올린다. 이 주소의 QR을 보여 준다.
function desktopNote() {
  const root = $('#compose'); closeAll(); hideChrome(true);
  let qr = '';
  try { const q = qrcode(0, 'M'); q.addData(appBase()); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch { /* QR 실패해도 안내 글은 나온다 */ }
  root.hidden = false; $('#phone').classList.add('composing');
  root.innerHTML = `<div id="live"><div class="lv-err"><h3>폰에서 바로 찍을 수 있어요</h3><p>${LIVE_NAME}은 폰 카메라로 내 위치에서 찍어 올려요. 폰으로 이 주소를 열어 주세요.</p>
    ${qr ? `<div class="lv-qr" aria-label="이 주소의 QR 코드">${qr}</div>` : ''}<p class="lv-url">${appLabel()}</p><button class="btn-s" id="lv-x3">닫기</button></div></div>`;
  $('#lv-x3').onclick = () => { root.hidden = true; root.innerHTML = ''; $('#phone').classList.remove('composing'); hideChrome(false); };
}
function startCompose(kind, draft) {
  if (kind === '지금' && !canShoot() && !store.isAdmin()) return desktopNote();
  if (invited && !asked && navigator.geolocation) {
    asked = true;
    navigator.geolocation.getCurrentPosition((p) => { if (!store.inKorea(p.coords.latitude, p.coords.longitude)) return; setMe(p.coords.latitude, p.coords.longitude, p.coords.accuracy); getMap().setView([p.coords.latitude, p.coords.longitude], 16, { animate: false }); watch(); }, () => {}, { timeout: 4000, maximumAge: 60000 });
  }
  closeAll(); hideChrome(true);
  const handlers = {
    onClose: () => hideChrome(false),
    onSwitch: () => { view.mode = '썰'; view.emotions = []; closeAll(); drawMode(); drawChips(); render(); updateHandle(); },   // 위치 거부 때 '추억 썰로 바꾸기'
    onSaved: (pin) => {
      // 추억 썰은 꽂던 자리 그대로(지도를 다시 맞추지 않음). 지금은 흔든 자리로 한 번 맞춘다.
      if (pin.kind === '지금') { const m = getMap(); m.setView([pin.lat, pin.lng], Math.max(m.getZoom(), 16), { animate: false }); }
      setTimeout(() => { render({ dropId: pin.id }); updateHandle(); drawChips(); setTimeout(() => showPin(pin, { keepView: pin.kind !== '지금' }), 750); }, 60);
    },
  };
  kind === '지금' ? openLive(handlers, draft) : openCompose(kind, handlers, draft);
}

/* ---------- 핀과 시트 ---------- */
// 비로그인(카카오 로그인 전)은 공유 링크로 받은 핀 하나만 열 수 있다. 다른 핀은 열지 않고 로그인 안내를 띄운다(로그인하고 돌아오면 그 핀이 열린다).
let got = null, routed = false; try { got = sessionStorage.getItem('dss:v1:recv'); } catch {}
const locked = (p) => needsLogin() && p.id !== got;
function showPin(p, o = {}) {
  if (locked(p)) return askLogin({ why: '다른 썰을 보려면', back: p.id });
  closeStrip(true); hideChrome(true); openSheet(p, { onClose: () => { hideChrome(false); clearHash(); setTimeout(maybeTutorial, 500); }, onChange: () => { render(); updateHandle(); }, ...o }); }
// 핀 링크로 열린 주소(#/핀/…)는 상세를 닫으면 #/로 돌려, 새로고침해도 상세가 다시 열리지 않게 한다
const clearHash = () => { if (/^#\/핀\//.test(hashText())) history.replaceState(null, '', location.pathname + location.search + '#/'); };
function closeAll() { closeStrip(true); closeSheet(true); closeAd(); select(null); hideChrome(false); clearHash(); }

/* ---------- 위치 ---------- */
function locate({ force } = {}) {
  const ov = $('#locating'); ov.hidden = false;
  const done = (c, z = 16) => { ov.hidden = true; getMap().setView([c.lat, c.lng], z, { animate: false }); afterPlace(c); };
  const fail = () => { ov.hidden = true; if (invited) return; openFind({ auto: true, areas: hotAreas(), onPick: (c) => done(c) }); };
  if (q.get('at')) { const [lat, lng] = q.get('at').split(',').map(Number); return done({ lat, lng }); }
  if (!navigator.geolocation) return fail();
  let over = false; const t = setTimeout(() => { over = true; fail(); }, 5000);
  navigator.geolocation.getCurrentPosition((p) => { if (over) return; clearTimeout(t); if (!store.inKorea(p.coords.latitude, p.coords.longitude)) { toast('지금 위치는 한국 밖이에요. 가고 싶은 한국 동네를 찾아 주세요', 3600); return fail(); } setMe(p.coords.latitude, p.coords.longitude, p.coords.accuracy); done({ lat: p.coords.latitude, lng: p.coords.longitude }, p.coords.accuracy > 1000 ? 14 : 16); watch(); }, () => { if (over) return; clearTimeout(t); fail(); }, { timeout: 5000, maximumAge: 60000 });
}
function afterPlace(c) {
  if (!store.mockCenter()) store.seedMocks(c);
  store.seedLive(c);
  if (q.get('stress')) store.addStress(+q.get('stress'), c);
  drawScope(); drawChips(); render(); updateHandle();
}
$('#btn-locate').onclick = () => { if (myPos() && recenter()) { watch(); } else locate(); };
// 지금 썰이 있는 동네: 2km 칸에 핀이 많은 순으로 3곳
function hotAreas() {
  const g = new Map();
  current().forEach((p) => { const k = Math.round(p.lat / 0.02) + ':' + Math.round(p.lng / 0.02); const a = g.get(k) || { n: 0, lat: 0, lng: 0 }; a.n++; a.lat += p.lat; a.lng += p.lng; g.set(k, a); });
  return [...g.values()].sort((a, b) => b.n - a.n).slice(0, 3).map((a) => ({ n: a.n, lat: a.lat / a.n, lng: a.lng / a.n }));
}
$('#btn-find').onclick = () => { closeAll(); openFind({ areas: hotAreas(), onPick: (c) => { getMap().setView([c.lat, c.lng], 16); afterPlace(c); } }); };

/* ---------- 초대 링크 ---------- */
function route() {
  const m = hashText().match(/^#\/핀\/(.+)$/);
  if (!m) return false;
  const p = store.pin(m[1]);
  if (needsLogin() && !routed && p) { routed = true; got = p.id; try { sessionStorage.setItem('dss:v1:recv', got); } catch {} }   // 비로그인: 공유 링크로 받은 첫 핀만 열린다
  invited = true; setFollow(false); // 초대 링크로 열면 핀에 머문다
  closeFind(); $('#fp').classList.remove('open');   // 먼저 떠 있던 동네 찾기·발자국이 상세를 덮지 않게
  $('#locating').hidden = true;
  if (!p || store.isHidden(p) || (p.expiresAt && p.expiresAt < Date.now())) { $('#gone').classList.add('open'); return true; }
  $('#gone').classList.remove('open');
  const want = p.kind === '지금' ? '지금' : '썰';
  if (view.mode !== want) { view.mode = want; view.emotions = []; drawMode(); drawChips(); }   // 지금 핀 링크면 지금 모드로 열린다
  getMap().setView([p.lat, p.lng], 16, { animate: false }); render(); updateHandle();
  const nearby = current().filter((q) => q.id !== p.id && distM(q, p) < 1000).length;
  setTimeout(() => showPin(p, { invite: true, nearby, onMorePins: () => { closeSheet(true); select(null); hideChrome(false); history.replaceState(null, '', location.pathname + location.search); const c = getMap().getCenter(); getMap().setView([c.lat, c.lng], 15); updateHandle(); if (needsLogin()) toast('다른 썰은 로그인하면 볼 수 있어요', 3200); } }), 200);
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
await initMap({
  onPin: (p) => { if (composing()) return; showPin(p); },
  onBadge: (pins) => { if (composing()) return; if (needsLogin()) return askLogin({ why: '이 동네 썰 목록을 보려면' }); closeSheet(true); openStrip(pins, { onOpenPin: (p) => { closeStrip(true); showPin(p); }, onClose: () => hideChrome(false) }) && hideChrome(true); },
  onMove: updateHandle,
  // 광고 핀: 열린 썰 시트·목록을 닫고 광고 시트를 올린다. '근처 썰 보기'는 가게 자리로 당겨 썰 핀을 보여 준다
  onAd: (a) => { if (composing()) return; closeAll(); openAd(a, { onNear: (sp) => { getMap().setView([sp.lat, sp.lng], 17); } }); },
});
// 지도 위에 얹은 버튼·칩 줄·시트에서 시작한 터치·누름이 지도로 새어 지도가 같이 움직이지 않게 막는다.
['#topbar', '#btn-me', '#friendbar', '#btn-locate', '#btn-plus', '#handle', '#strip', '#sheet', '#adsheet', '#tilewarn'].forEach((q) => { const e = $(q); if (e) shield(e); });
getMap().on('click', () => { if (composing()) return; closeAll(); });
matchMedia('(min-width: 1024px)').addEventListener('change', () => { getMap().invalidateSize(); updateHandle(); drawMode(); });
/* PC: Esc로 한 겹씩 닫는다 */
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const ov = $('#ovl'); if (ov) return ov.querySelector('.ovl-dim').click();
  const fp = document.querySelector('.full-panel.open'); if (fp) return fp.querySelector('.bar button')?.click();
  if (composing()) return $('#c-x')?.click();
  if (sheetPin()) return closeSheet();
  if (adOpen()) return closeAd();
});
drawMode(); drawScope(); drawChips();
// 로그인하러 갔다 돌아왔으면(성공이든 취소든) 쓰던 글·사진을 되살려 이어서 올릴 수 있게 한다. 충돌(exists)은 확인창에서 고른 뒤 이어진다.
async function resumeDraft() {
  const d = await takeDraft(); if (!d) return;
  if (d.J) getMap().setView([d.J.lat, d.J.lng], 16, { animate: false });
  if (d.kind === '지금' && !canShoot() && !store.isAdmin()) return desktopNote();
  const a = store.account();
  toast(a && a.kakao ? '로그인했어요. 쓰던 내용이 그대로 있어요. 올리기를 눌러 주세요' : '로그인하지 못했어요. 쓰던 내용은 남아 있어요', 3600);
  if (d.kind === '지금' && view.mode !== '지금') { view.mode = '지금'; view.emotions = []; drawMode(); drawChips(); render(); }
  startCompose(d.kind, d);
}
if (['ok', 'denied', 'error'].includes(store.loginResult().kind)) {
  setTimeout(resumeDraft, 600);
  const bp = takeBackPin();   // 댓글·좋아요 때문에 로그인했으면 그 핀으로 돌아온다
  if (bp) setTimeout(() => { const p = store.pins().find((x) => x.id === bp); if (p && !composing()) { getMap().setView([p.lat, p.lng], 16, { animate: false }); showPin(p); } }, 800);
}
// 사용법: 처음 연 사람에게 한 번만. 초대 링크로 핀을 바로 연 사람은 핀 시트를 닫은 뒤(showPin 의 onClose)에 뜬다.
function maybeTutorial() {
  if (inviteWait || inviteOpen || tutorialSeen() || tutorialOpen() || composing() || sheetPin() || hasDraft() || $('#gone').classList.contains('open')) return;
  openTutorial((finished) => { if (finished) setTimeout(showSnapHint, 400); });   // 끝까지 본 사람에게만 스냅 버튼을 알려 준다(건너뛴 사람은 그대로 둔다)
}
if (!route()) { if (store.mockCenter() && !q.get('at')) { /* 이미 와 본 사람도 열자마자 현재 위치를 다시 묻는다 */ } locate(); }
if (invited) inviteWait = false;   // 핀 링크로 연 사람은 핀이 먼저. 보관된 코드는 다음에 연 때 카드로
if (!invited) { if (inviteWait) runInvite(store.loginResult().kind === 'ok' ? 3900 : 900); else setTimeout(maybeTutorial, 1200); }
/* ---------- 주기 읽기: 화면이 보일 때만 4초마다 새로 생긴 핀·댓글·신고만 받아 온다(다른 폰의 핀이 5초 안에 뜬다) ---------- */
const POLL_MS = 4000; let polling = false;
async function pollOnce() {
  if (polling || document.visibilityState !== 'visible' || composing() || !store.remote || store.offline) return;
  polling = true;
  try {
    const ch = await store.poll(); if (!ch) return;
    render({ softIds: new Set(ch.newPins.map((p) => p.id)) });
    updateHandle(); drawChips(); drawScope();
    if (ch.newComments.length) refreshComments();
  } catch (e) { /* 네트워크가 흔들리면 다음 번에 다시 읽는다 */ } finally { polling = false; }
}
// 앞 요청이 끝난 뒤 4초 쉬고 다시 읽는다(느린 망에서 요청이 겹치지 않게). 시트가 열려 있어도 계속 읽는다.
const pollLoop = async () => { await pollOnce(); setTimeout(pollLoop, POLL_MS); };
if (store.remote) { setTimeout(pollLoop, POLL_MS); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pollOnce(); }); }
window.__dss = { store, view, getMap, render, config, runInvite };
import('./filterfold.js');   // 새 디자인: 칩 줄을 '전체 · 필터 ▾' 하나로 접기
if (q.get('harness')) import('./harness.js');   // 시험 전용: tools/devices.html 이 쓴다
