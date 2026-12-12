import { store } from './store.js';
import { $, esc, toast } from './ui.js';
import { BODY, pinSvg } from './pins.js';
import { CATS, DEFAULT_CAT, guessCat } from './cats.js';
import { getMap, centerAt } from './map.js';
import { reverseName } from './geo.js';
import { prepareImage } from './photo.js';

const root = $('#compose');
let st = null, cb = null;

// kind는 2단계(지금 24시간)에서 '지금'이 더해진다. 지금은 '썰'만.
export function openCompose(kind, o) {
  cb = o; st = { kind, step: 1, J: null, emotion: DEFAULT_CAT, catTouched: false, place: '이 근처', placeEdited: false, photo: null, vis: '모두 공개', busy: false };
  root.hidden = false; $('#phone').classList.add('composing');
  root.innerHTML = `<div id="cpin"><svg width="36" height="44" viewBox="0 0 36 44" aria-hidden="true"><path d="${BODY}" fill="var(--accent)"/><circle cx="18" cy="16" r="5" fill="var(--ink)"/></svg></div><button class="close glass" id="c-x">닫기</button><section class="panel open" id="c-panel"></section>`;
  $('#c-x').onclick = () => close(true);
  step1();
}
export const composing = () => !!st;
function close(cancel) {
  st && st.unstick && st.unstick();
  root.hidden = true; root.innerHTML = ''; $('#phone').classList.remove('composing'); st = null;
  cb && cb.onClose && cb.onClose(cancel);
}
const panel = () => $('#c-panel');

function step1() {
  panel().innerHTML = `<div class="inner"><h3>핀을 꽂을 자리에 지도를 맞춰 주세요</h3>
    <p class="note">지도를 움직여 가운데 핀을 꽂을 곳에 맞춰요</p><button class="big" id="c-go">여기로 정하기</button></div>`;
  $('#c-go').onclick = () => {
    const c = getMap().getCenter();
    st.J = { lat: c.lat, lng: c.lng };               // 추억 썰은 고른 자리 그대로 저장한다(장소가 내용이다)
    reverseName(st.J.lat, st.J.lng).then((n) => { st.place = n; const i = $('#c-place'); if (i && !st.placeEdited) i.value = n; });
    stick(); centerAt(st.J.lat, st.J.lng, 0.3);        // 핀은 고른 자리(지도 좌표)에 붙어 지도와 함께 움직인다
    step3();
  };
}
// 핀 그림을 고른 지도 좌표에 붙인다: 지도가 움직이는 동안(시트에 맞춰 올라갈 때)에도 핀이 지도 위에서 미끄러지지 않는다.
function stick() {
  const m = getMap(), el = $('#cpin');
  const put = () => { if (!st || !st.J) return; const p = m.latLngToContainerPoint([st.J.lat, st.J.lng]); el.style.transition = 'none'; el.style.top = p.y + 'px'; el.style.left = p.x + 'px'; };
  put(); m.on('move zoom', put); st.unstick = () => m.off('move zoom', put);
}
function step3() {
  st.step = 3;
  panel().innerHTML = `<div class="inner">
    <input class="inp" id="c-place" maxlength="20" value="${esc(st.place)}" aria-label="장소 이름" style="flex:none">
    <textarea class="inp" id="c-story" maxlength="150" placeholder="이 자리의 사연을 적어 주세요 (150자)" aria-label="사연"></textarea><div class="cnt"><span id="c-n">0</span>/150</div>
    <div class="phrow"><label class="btn-s" for="c-file">사진 넣기 (선택)</label><input id="c-file" type="file" accept="image/*" hidden><span id="c-ph"></span></div>
    <div class="cats" id="c-cats" role="group" aria-label="종류">${CATS.map((c) => `<button data-c="${c}" class="${c === st.emotion ? 'on' : ''}">${c}</button>`).join('')}</div>
    <div class="seg" id="c-vis"><button data-v="모두 공개" class="on">모두 공개</button><button data-v="친구만">친구만</button></div>
    <p class="err" id="c-err" hidden></p>
    <button class="big" id="c-save">지도에 꽂기</button></div>`;
  $('#c-place').oninput = () => { st.placeEdited = true; };
  const showCat = () => [...$('#c-cats').children].forEach((x) => x.classList.toggle('on', x.dataset.c === st.emotion));
  $('#c-story').oninput = (e) => {
    $('#c-n').textContent = e.target.value.length;
    if (!st.catTouched) { const g = guessCat(e.target.value); st.emotion = g || DEFAULT_CAT; showCat(); }   // 사용자가 칩을 누른 뒤에는 덮어쓰지 않는다
  };
  $('#c-cats').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; st.emotion = b.dataset.c; st.catTouched = true; showCat(); };
  $('#c-vis').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; st.vis = b.dataset.v; [...$('#c-vis').children].forEach((x) => x.classList.toggle('on', x === b)); };
  $('#c-file').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    $('#c-ph').textContent = '사진 줄이는 중';
    try { st.photo = await prepareImage(f); $('#c-ph').innerHTML = `<span class="phrow"><img src="${st.photo}" alt=""><button id="c-rm" class="btn-s">빼기</button></span>`; $('#c-rm').onclick = () => { st.photo = null; $('#c-ph').textContent = ''; $('#c-file').value = ''; }; }
    catch { st.photo = null; $('#c-ph').textContent = ''; $('#c-file').value = ''; showErr(/hei[cf]/i.test(f.type + f.name) ? '이 사진 형식(HEIC)은 이 브라우저에서 못 읽어요. 사진 앱에서 JPEG로 저장하거나 화면 캡처로 올려 주세요.' : '사진을 읽지 못했어요. 다른 사진으로 해 보세요.'); }
  };
  $('#c-save').onclick = save;
}
function showErr(t) { const e = $('#c-err'); e.textContent = t; e.hidden = !t; }
function save() {
  const story = $('#c-story').value.trim();
  if (!story) { showErr('사연을 한 줄 적어 주세요.'); $('#c-story').focus(); return; }
  if (st.busy) return; st.busy = true;
  if (!store.me().nick) store.setNick(store.suggestNick());
  let pin;
  try { pin = store.addPin({ kind: st.kind, place: $('#c-place').value.trim() || '이 근처', emotion: st.emotion, lat: st.J.lat, lng: st.J.lng, story, photo: st.photo, visibility: st.vis, source: '사용자' }); }
  catch { st.busy = false; showErr('저장 공간이 부족해요. 사진을 빼고 다시 해 보세요.'); return; }
  close(false);
  cb && cb.onSaved && cb.onSaved(pin);
}
