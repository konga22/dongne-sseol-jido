// 지금 모드: 웹 안 카메라로 그 자리에서 찍은 한 장만 올린다(사진첩 선택 없음). 72시간 뒤 지도에서 사라진다.
import { store } from './store.js';
import { $, esc, toast, copyText, LIVE_NAME } from './ui.js';
import { getMap } from './map.js';
import { jitter100, reverseName } from './geo.js';
import { prepareImage } from './photo.js';
import { anonRow, bindAnon } from './compose.js';
import { needsLogin, askLogin } from './gate.js';
import { getHere } from './here.js';
import { teamRow } from './admin.js';

export const LIVE_HOURS = 72;
const root = $('#compose');
let stream = null, cb = null, busy = false, shot = null, anon = true, dJ = null, dPlace = null, dCap = '', herePm = null, here = null, team = false;

function stop() { if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; } }
function close(cancel) {
  stop(); root.hidden = true; root.innerHTML = ''; $('#phone').classList.remove('composing'); shot = null; busy = false; anon = true; dJ = dPlace = null; dCap = '';
  cb && cb.onClose && cb.onClose(cancel);
}
// 시험용: 주소에 ?fakecam=1 을 붙이면 카메라 대신 그림 한 장짜리 화면을 쓴다(카메라 없는 PC 확인용).
function fakeStream() {
  const c = document.createElement('canvas'); c.width = 720; c.height = 960; const g = c.getContext('2d');
  const t0 = Date.now();
  const draw = () => { g.fillStyle = '#6B7280'; g.fillRect(0, 0, 720, 960); g.fillStyle = '#F3F4F6'; g.font = '48px sans-serif'; g.fillText('시험용 카메라 ' + Math.round((Date.now() - t0) / 1000) + 's', 80, 480); };
  draw(); setInterval(draw, 500); return c.captureStream(2);
}
async function getStream() {
  if (new URLSearchParams(location.search).get('fakecam')) return fakeStream();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nocam');
  return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
}

// draft: 로그인하러 갔다 돌아왔을 때 찍어 둔 사진·한 줄·자리를 되살린다(js/gate.js). 카메라를 다시 켜지 않고 바로 미리보기로 간다.
export async function openLive(o, draft) {
  cb = o; busy = false; shot = null; here = null; herePm = null; team = false;
  const admin = store.isAdmin();   // 어드민은 어디서든(위치 제한 없음), 사진첩도 가능(운영 사연 올리기용)
  root.hidden = false; $('#phone').classList.add('composing');
  if (draft && draft.photo) {
    shot = draft.photo; anon = draft.anon !== false; dJ = draft.J; dPlace = draft.place; dCap = draft.story || '';
    root.innerHTML = '<div id="live"></div>'; preview(); return;
  }
  root.innerHTML = `<div id="live"><video id="lv-v" playsinline muted autoplay></video>
    <button class="close glass" id="lv-x">닫기</button>
    <p class="lv-note glass" id="lv-note">${LIVE_NAME}은 지금 찍은 사진만 올릴 수 있어요. 앨범은 못 골라요</p>
    <button class="shutter" id="lv-shot" aria-label="사진 찍기" disabled></button>${admin && !o.retake ? albumBtn() : ''}</div>`;
  if (admin && !o.retake) bindAlbum();
  $('#lv-x').onclick = () => close(true);
  // 위치는 카메라를 여는 순간 미리 잡는다(5초 안에 못 잡거나 오차가 크면 최근 10분 안 성공한 위치로). 거부면 카메라 대신 안내.
  if (!o.retake && !admin) herePm = getHere().then((r) => { here = r; if (!r.ok && r.why === 'denied' && root.contains($('#live'))) block('denied'); return r; });
  try {
    stream = await getStream();
    const v = $('#lv-v'); v.srcObject = stream; await v.play().catch(() => {});
    $('#lv-shot').disabled = false;
    $('#lv-shot').onclick = capture;
  } catch {
    stop();
    const inApp = /KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp|DaumApps|Line\/|; wv\)|FB_IAB/i.test(navigator.userAgent);   // 카톡·인스타·QR 스캐너 같은 앱 안 브라우저
    $('#live').innerHTML = `<div class="lv-err"><h3>카메라를 켤 수 없어요</h3><p>${inApp ? '지금 보는 곳은 앱 안 브라우저라 카메라가 막혀 있어요. 링크를 복사해 사파리나 크롬에서 열어 주세요.' : '사파리나 크롬으로 열면 카메라가 켜져요. 카메라 권한을 허용했는지도 확인해 주세요.'}</p>${inApp ? '<button class="big" id="lv-cp">링크 복사하고 사파리/크롬으로 열기</button>' : ''}<button class="${inApp ? 'btn-s' : 'big'}" id="lv-x2">닫기</button></div>`;
    $('#lv-x2').onclick = () => close(true);
    if (admin && !o.retake) { $('#live').querySelector('.lv-err').insertAdjacentHTML('beforeend', albumBtn()); bindAlbum(); }
    if (inApp) $('#lv-cp').onclick = async () => { const ok = await copyText(location.origin + location.pathname + location.search); toast(ok ? '링크를 복사했어요. 사파리나 크롬 주소창에 붙여 넣어 주세요' : '복사하지 못했어요'); };
  }
}

// 위치 규칙 안내 화면: 거부(denied) / 못 잡음(none). 추억 썰은 위치 없이도 꽂을 수 있어 그쪽으로 바꾸는 버튼을 둔다.
function block(why) {
  stop();
  const denied = why === 'denied';
  $('#live').innerHTML = `<div class="lv-err"><h3>${denied ? `위치 권한을 켜야 ${LIVE_NAME}을 찍을 수 있어요` : '내 위치를 잡지 못했어요'}</h3>
    <p>${denied ? '브라우저 설정에서 이 사이트의 위치를 허용해 주세요. 추억 썰은 위치 없이도 어디든 꽂을 수 있어요.' : `${LIVE_NAME}은 내 위치에만 꽂혀요. 창가나 밖에서 다시 해 보세요.`}</p>
    <button class="big" id="lv-sw">추억 썰로 바꾸기</button>
    ${denied ? '' : '<button class="btn-s" id="lv-rt">다시 시도</button>'}
    <button class="btn-s" id="lv-x2">닫기</button></div>`;
  $('#lv-sw').onclick = () => { const f = cb && cb.onSwitch; close(true); f && f(); };
  $('#lv-x2').onclick = () => close(true);
  const rt = $('#lv-rt'); if (rt) rt.onclick = () => openLive(cb);
}

const albumBtn = () => '<label class="btn-s glass lv-album">앨범에서 고르기 <small>어드민</small><input id="lv-album" type="file" accept="image/*" hidden></label>';
function bindAlbum() {
  const i = $('#lv-album'); if (!i) return;
  i.onchange = async () => {
    const f = i.files[0]; if (!f) return;
    try { shot = await prepareImage(f); } catch { i.value = ''; toast('사진을 읽지 못했어요. 다른 사진으로 해 보세요'); return; }
    stop(); preview();
  };
}
async function capture() {
  const v = $('#lv-v'); if (!v.videoWidth) { toast('카메라가 아직 준비 중이에요'); return; }
  const sh = $('#lv-shot'); if (sh.disabled) return; sh.disabled = true;   // 줄이는 동안 또 눌러 두 번 찍히지 않게
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
  try { shot = await prepareImage(blob); } catch { sh.disabled = false; toast('사진을 만들지 못했어요. 다시 찍어 주세요'); return; }
  stop(); preview();
}
function preview() {
  if (cb && cb.retake) {   // 수정에서 사진 다시 찍기: 한 줄·시간 안내 없이 사진만 돌려준다
    $('#live').innerHTML = `<img class="lv-pv" src="${shot}" alt="찍은 사진"><button class="close glass" id="lv-x">닫기</button>
      <div class="lv-sheet"><div class="lv-row"><button class="btn-s" id="lv-again">다시 찍기</button><button class="big" id="lv-save">이 사진으로 바꾸기</button></div></div>`;
    $('#lv-x').onclick = () => close(true); $('#lv-again').onclick = () => openLive(cb);
    $('#lv-save').onclick = () => { const d = shot; close(false); cb.onShot && cb.onShot(d); };
    return;
  }
  $('#live').innerHTML = `<img class="lv-pv" src="${shot}" alt="찍은 사진">
    <button class="close glass" id="lv-x">닫기</button>
    <div class="lv-sheet"><input class="inp" id="lv-cap" maxlength="40" placeholder="한 줄 (선택, 40자)" aria-label="한 줄" value="${esc(dCap)}">
      ${anonRow(anon)}${store.isAdmin() ? teamRow(team) : ''}
      <p class="err" id="lv-err" hidden></p>
      <div class="lv-row"><button class="btn-s" id="lv-again">다시 찍기</button><button class="big" id="lv-save">${LIVE_NAME} 올리기<small>${LIVE_HOURS}시간 뒤 사라져요</small></button></div>
      <p class="lv-priv">사생활 보호로 100m 안쪽 근처에 표시돼요</p></div>`;
  $('#lv-x').onclick = () => close(true);
  $('#lv-again').onclick = () => openLive(cb);
  bindAnon((v) => { anon = v; });
  const tm = $('#c-team'); if (tm) tm.onchange = () => { team = tm.checked; };
  $('#lv-save').onclick = save;
}
async function save() {
  if (busy) return; busy = true; $('#lv-save').disabled = true;
  const story = $('#lv-cap').value.trim();
  let J = dJ, place = dPlace;
  if (!J && store.isAdmin()) { const c = getMap().getCenter(); J = jitter100(c.lat, c.lng); }   // 어드민: 지도에서 고른 자리(가운데)에 꽂는다
  if (!J) {   // 핀은 지도 가운데가 아니라 내 위치에 꽂는다. 저장 직전에 한 번 더 잡아 보고(캐시 허용), 못 잡으면 처음 잡은 위치를 쓴다.
    const now = await getHere(); const h = now.ok ? now : here;
    if (!h || !h.ok) { busy = false; $('#lv-save').disabled = false; return block(h && h.why === 'denied' ? 'denied' : 'none'); }
    J = jitter100(h.lat, h.lng);     // 원래 좌표는 여기서 버린다
  }
  if (!place) { place = '이 근처'; try { place = (await Promise.race([reverseName(J.lat, J.lng), new Promise((r) => setTimeout(() => r('이 근처'), 2500))])) || '이 근처'; } catch {} }
  if (needsLogin()) {   // 로그인 필요: 찍은 사진·한 줄·자리를 보관하고 카카오로 보낸다
    busy = false; $('#lv-save').disabled = false;
    askLogin({ why: `${LIVE_NAME}을 올리려면`, draft: { kind: '지금', J, place, story, photo: shot, anon } }); return;
  }
  if (!store.me().nick) store.setNick(store.suggestNick());
  let pin;
  $('#lv-save').firstChild.textContent = '올리는 중'; const es = $('#lv-err'); es.hidden = true;
  try { pin = await store.addPin({ kind: '지금', place, emotion: null, lat: J.lat, lng: J.lng, story, photo: shot, visibility: '모두 공개', anon, expiresAt: Date.now() + LIVE_HOURS * 3600e3, source: store.isAdmin() && team ? '운영진' : '사용자' }); }
  catch (er) { busy = false; const sv = $('#lv-save'); sv.disabled = false; sv.firstChild.textContent = `${LIVE_NAME} 올리기`; es.textContent = store.errText(er); es.hidden = false; return; }   // 찍은 사진·한 줄은 그대로 남아 다시 누를 수 있다
  close(false); cb && cb.onSaved && cb.onSaved(pin);
}
