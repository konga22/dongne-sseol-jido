// 지금 모드: 웹 안 카메라로 그 자리에서 찍은 한 장만 올린다(사진첩 선택 없음). 72시간 뒤 지도에서 사라진다.
import { store } from './store.js';
import { $, esc, toast, copyText } from './ui.js';
import { getMap } from './map.js';
import { jitter100, reverseName } from './geo.js';
import { prepareImage } from './photo.js';
import { anonRow, bindAnon } from './compose.js';
import { needsLogin, askLogin } from './gate.js';

export const LIVE_HOURS = 72;
const root = $('#compose');
let stream = null, cb = null, busy = false, shot = null, anon = true, dJ = null, dPlace = null, dCap = '';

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
  cb = o; busy = false; shot = null;
  root.hidden = false; $('#phone').classList.add('composing');
  if (draft && draft.photo) {
    shot = draft.photo; anon = draft.anon !== false; dJ = draft.J; dPlace = draft.place; dCap = draft.story || '';
    root.innerHTML = '<div id="live"></div>'; preview(); return;
  }
  root.innerHTML = `<div id="live"><video id="lv-v" playsinline muted autoplay></video>
    <button class="close glass" id="lv-x">닫기</button>
    <p class="lv-note glass" id="lv-note">지금 찍은 사진만 올릴 수 있어요. 앨범은 못 골라요</p>
    <button class="shutter" id="lv-shot" aria-label="사진 찍기" disabled></button></div>`;
  $('#lv-x').onclick = () => close(true);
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
    if (inApp) $('#lv-cp').onclick = async () => { const ok = await copyText(location.origin + location.pathname + location.search); toast(ok ? '링크를 복사했어요. 사파리나 크롬 주소창에 붙여 넣어 주세요' : '복사하지 못했어요'); };
  }
}

async function capture() {
  const v = $('#lv-v'); if (!v.videoWidth) { toast('카메라가 아직 준비 중이에요'); return; }
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
  try { shot = await prepareImage(blob); } catch { toast('사진을 만들지 못했어요. 다시 찍어 주세요'); return; }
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
      ${anonRow(anon)}
      <p class="err" id="lv-err" hidden></p>
      <div class="lv-row"><button class="btn-s" id="lv-again">다시 찍기</button><button class="big" id="lv-save">지금 여기 찍기<small>${LIVE_HOURS}시간 뒤 사라져요</small></button></div>
      <p class="lv-priv">사생활 보호로 100m 안쪽 근처에 표시돼요</p></div>`;
  $('#lv-x').onclick = () => close(true);
  $('#lv-again').onclick = () => openLive(cb);
  bindAnon((v) => { anon = v; });
  $('#lv-save').onclick = save;
}
async function save() {
  if (busy) return; busy = true; $('#lv-save').disabled = true;
  const story = $('#lv-cap').value.trim();
  let J = dJ, place = dPlace;
  if (!J) { const c = getMap().getCenter(); J = jitter100(c.lat, c.lng); }     // 원래 좌표는 여기서 버린다
  if (!place) { place = '이 근처'; try { place = (await Promise.race([reverseName(J.lat, J.lng), new Promise((r) => setTimeout(() => r('이 근처'), 2500))])) || '이 근처'; } catch {} }
  if (needsLogin()) {   // 로그인 필요: 찍은 사진·한 줄·자리를 보관하고 카카오로 보낸다
    busy = false; $('#lv-save').disabled = false;
    askLogin({ why: '지금을 올리려면', draft: { kind: '지금', J, place, story, photo: shot, anon } }); return;
  }
  if (!store.me().nick) store.setNick(store.suggestNick());
  let pin;
  try { pin = store.addPin({ kind: '지금', place, emotion: null, lat: J.lat, lng: J.lng, story, photo: shot, visibility: '모두 공개', anon, expiresAt: Date.now() + LIVE_HOURS * 3600e3, source: '사용자' }); }
  catch { busy = false; $('#lv-save').disabled = false; const e = $('#lv-err'); e.textContent = '저장 공간이 부족해요. 오래된 시험 사진을 지우고 다시 해 보세요.'; e.hidden = false; return; }
  close(false); cb && cb.onSaved && cb.onSaved(pin);
}
