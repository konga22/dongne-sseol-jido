import { store } from './store.js';
import { $, esc, toast, canShoot, SHOOT_MSG } from './ui.js';
import { BODY, pinSvg } from './pins.js';
import { colorRow, bindColor, teamRow } from './admin.js';
import { CATS, DEFAULT_CAT, guessCat, normCat } from './cats.js';
import { getMap, centerAt } from './map.js';
import { reverseName } from './geo.js';
import { prepareImage } from './photo.js';
import { needsLogin, askLogin } from './gate.js';

const root = $('#compose');
let st = null, cb = null, picTok = 0;   // picTok: 사진을 연달아 고르면 마지막에 고른 것만 쓴다(먼저 고른 큰 사진이 늦게 끝나 덮어쓰지 않게)

// kind는 2단계(지금 24시간)에서 '지금'이 더해진다. 지금은 '썰'만.
// draft: 로그인하러 갔다 돌아왔을 때 쓰던 글·위치·사진·종류를 되살리는 값(js/gate.js). 있으면 위치 단계를 건너뛰고 글 단계로 바로 간다.
export function openCompose(kind, o, draft) {
  cb = o; st = { kind, step: 1, J: null, emotion: DEFAULT_CAT, catTouched: false, place: '이 근처', placeEdited: false, photo: null, vis: '모두 공개', anon: true, story: '', busy: false, color: null, team: false };
  root.hidden = false; $('#phone').classList.add('composing');
  root.innerHTML = `<div id="cpin"><svg width="36" height="44" viewBox="0 0 36 44" aria-hidden="true"><path d="${BODY}" fill="var(--accent)"/><circle cx="18" cy="16" r="5" fill="var(--ink)"/></svg></div><button class="close glass" id="c-x">닫기</button><section class="panel open" id="c-panel"></section>`;
  $('#c-x').onclick = () => close(true);
  if (draft && draft.J) {
    Object.assign(st, { J: draft.J, place: draft.place || st.place, placeEdited: true, story: draft.story || '', emotion: draft.emotion || st.emotion, catTouched: true, vis: draft.vis || st.vis, photo: draft.photo || null, anon: draft.anon !== false });
    stick(); centerAt(st.J.lat, st.J.lng, 0); step3();
  } else step1();
}
export const composing = () => !!st;

// 내 핀 수정: 꽂기 글쓰기 칸을 다시 쓴다. 위치 단계는 건너뛴다. 추억 썰은 글+종류+사진(바꾸기·빼기·넣기), 지금은 한 줄+사진 다시 찍기(카메라만).
// draft 는 사진을 다시 찍으러 갔다 돌아올 때 쓰던 글·종류·사진을 그대로 되살리려는 값이다.
export function openEdit(pin, o, draft) {
  const live = pin.kind === '지금', max = live ? 40 : 150;
  cb = o; st = { kind: pin.kind, step: 4, emotion: draft ? draft.emotion : normCat(pin.emotion), catTouched: true, busy: false, photo: draft ? draft.photo : undefined, color: pin.color || null };
  const shown = () => (st.photo === undefined ? pin.photo : st.photo);
  root.hidden = false; $('#phone').classList.add('composing');
  root.innerHTML = `<button class="close glass" id="c-x">닫기</button><section class="panel open" id="c-panel"><div class="inner">
    <h3>${esc(pin.place)}</h3>
    <textarea class="inp" id="c-story" maxlength="${max}" placeholder="${live ? '한 줄 (선택, 40자)' : '사연을 적어 주세요 (150자)'}" aria-label="${live ? '한 줄' : '사연'}"${live ? ' style="min-height:64px"' : ''}>${esc(draft ? draft.story : pin.story)}</textarea><div class="cnt"><span id="c-n">${(draft ? draft.story : pin.story).length}</span>/${max}</div>
    <div class="phrow" id="c-phrow"></div>
    ${live ? '' : `<div class="cats" id="c-cats" role="group" aria-label="종류">${CATS.map((c) => `<button data-c="${c}" class="${c === st.emotion ? 'on' : ''}">${c}</button>`).join('')}</div>`}
    ${!live && store.isAdmin() ? colorRow(pin.color) : ''}
    <p class="err" id="c-err" hidden></p>
    <button class="big" id="c-save">수정 저장</button></div></section>`;
  if (!live && store.isAdmin()) bindColor((c) => { st.color = c; });
  const drawPhoto = () => {
    const ph = shown();
    $('#c-phrow').innerHTML = (ph ? `<img src="${esc(ph)}" alt="">` : '') +
      (live ? '<button class="btn-s" id="c-retake">사진 다시 찍기</button>'
        : `<label class="btn-s" for="c-file">${ph ? '사진 바꾸기' : '사진 넣기 (선택)'}</label><input id="c-file" type="file" accept="image/*" hidden>${ph ? '<button class="btn-s" id="c-rm">빼기</button>' : ''}`);
    const f = $('#c-file'), rm = $('#c-rm'), rt = $('#c-retake');
    if (f) f.onchange = async (e) => {
      const file = e.target.files[0]; if (!file) return;
      lockSave(true);
      const my = ++picTok;
      try { const ph = await prepareImage(file); if (my !== picTok || !st) return; st.photo = ph; lockSave(false); showErr(''); drawPhoto(); }
      catch { lockSave(false); f.value = ''; showErr(/hei[cf]/i.test(file.type + file.name) ? '이 사진 형식(HEIC)은 이 브라우저에서 못 읽어요. JPEG로 저장하거나 화면 캡처로 올려 주세요.' : '사진을 읽지 못했어요. 다른 사진으로 해 보세요.'); }
    };
    if (rm) rm.onclick = () => { st.photo = null; drawPhoto(); };
    if (rt) rt.onclick = () => {
      if (!canShoot()) return toast(SHOOT_MSG, 3600);
      const d = { story: $('#c-story').value, emotion: st.emotion, photo: st.photo }; st = null;
      import('./live.js').then((m) => m.openLive({ retake: true,
        onShot: (img) => openEdit(pin, cb, { ...d, photo: img }),
        onClose: (cancel) => { if (cancel) openEdit(pin, cb, d); } }));
    };
  };
  drawPhoto();
  $('#c-x').onclick = () => close(true);
  $('#c-story').oninput = (e) => { $('#c-n').textContent = e.target.value.length; };
  const cats = $('#c-cats'); if (cats) cats.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; st.emotion = b.dataset.c; [...cats.children].forEach((x) => x.classList.toggle('on', x === b)); };
  $('#c-save').onclick = async () => {
    const story = $('#c-story').value.trim();
    if (!story && !live) { showErr('사연을 한 줄 적어 주세요.'); return; }
    if (st.busy || st.preparing) return; st.busy = true; const b = $('#c-save'); b.disabled = true; b.textContent = '저장 중'; showErr('');
    let p;
    try { p = await store.editPin(pin.id, { story, emotion: st.emotion, photo: st.photo, color: store.isAdmin() ? st.color : undefined }); }
    catch (e) { st.busy = false; b.disabled = false; b.textContent = '수정 저장'; showErr(e.message === 'storage' ? '저장 공간이 부족해요. 사진을 빼고 다시 해 보세요.' : '저장하지 못했어요. 옛 사진과 글은 그대로예요. 잠시 뒤 다시 해 보세요.'); return; }
    close(false); cb && cb.onSaved && cb.onSaved(p || pin);
  };
}
function close(cancel) {
  st && st.unstick && st.unstick();
  st && st.unwatch && st.unwatch();
  root.hidden = true; root.innerHTML = ''; $('#phone').classList.remove('composing'); st = null;
  cb && cb.onClose && cb.onClose(cancel);
}
const panel = () => $('#c-panel');

function step1() {
  panel().innerHTML = `<div class="inner"><h3>핀을 꽂을 자리에 지도를 맞춰 주세요</h3>
    <p class="note">지도를 움직여 가운데 핀을 꽂을 곳에 맞춰요</p><button class="big" id="c-go">여기로 정하기</button></div>`;
  // 가운데 핀이 한국 밖이면 그 순간 버튼을 흐리게 막고 이유를 보인다(서버도 한국 밖은 거절한다)
  const m = getMap(), note = panel().querySelector('.note'), go = $('#c-go'), ok = note.textContent;
  const check = () => { const c = m.getCenter(), inside = store.inKorea(c.lat, c.lng); go.disabled = !inside; note.textContent = inside ? ok : '한국 안에서만 꽂을 수 있어요'; note.classList.toggle('warn', !inside); };
  m.on('move', check); st.unwatch = () => m.off('move', check); check();
  $('#c-go').onclick = () => {
    if (go.disabled) return;
    const c = getMap().getCenter();
    st.J = { lat: c.lat, lng: c.lng };               // 추억 썰은 고른 자리 그대로 저장한다(장소가 내용이다)
    reverseName(st.J.lat, st.J.lng).then((n) => { st.place = n; const i = $('#c-place'); if (i && !st.placeEdited) i.value = n; });
    st.unwatch && st.unwatch(); st.unwatch = null;
    stick(); centerAt(st.J.lat, st.J.lng, 0.3);        // 핀은 고른 자리(지도 좌표)에 붙어 지도와 함께 움직인다
    step3();
  };
}
// 핀 그림을 고른 지도 좌표에 붙인다: 지도가 움직이는 동안(시트에 맞춰 올라갈 때)에도 핀이 지도 위에서 미끄러지지 않는다.
function stick() {
  const m = getMap(), el = $('#cpin');
  const put = () => { if (!st || !st.J) return; const p = m.latLngToContainerPoint([st.J.lat, st.J.lng]); el.style.transition = 'none'; el.style.top = p.y + 'px'; el.style.left = p.x + 'px'; };
  put(); m.on('move zoom moveend', put); st.unstick = () => m.off('move zoom moveend', put);   // moveend: 카카오는 멈춘 뒤 한 번 더 맞춘다
}
function step3() {
  st.step = 3;
  panel().innerHTML = `<div class="inner">
    <input class="inp" id="c-place" maxlength="20" value="${esc(st.place)}" aria-label="장소 이름" style="flex:none">
    <textarea class="inp" id="c-story" maxlength="150" placeholder="이 자리의 사연을 적어 주세요 (150자)" aria-label="사연">${esc(st.story)}</textarea><div class="cnt"><span id="c-n">${st.story.length}</span>/150</div>
    <div class="phrow"><label class="btn-s" for="c-file">사진 넣기 (선택)</label><input id="c-file" type="file" accept="image/*" hidden><span id="c-ph"></span></div>
    <div class="cats" id="c-cats" role="group" aria-label="종류">${CATS.map((c) => `<button data-c="${c}" class="${c === st.emotion ? 'on' : ''}">${c}</button>`).join('')}</div>
    <div class="seg" id="c-vis"><button data-v="모두 공개" class="${st.vis === '모두 공개' ? 'on' : ''}">모두 공개</button><button data-v="친구만" class="${st.vis === '친구만' ? 'on' : ''}">친구만</button></div>
    ${anonRow(st.anon)}
    ${store.isAdmin() ? colorRow(st.color) + teamRow(st.team) : ''}
    <p class="err" id="c-err" hidden></p>
    <button class="big" id="c-save">지도에 꽂기</button></div>`;
  if (store.isAdmin()) {   // 어드민에게만 핀 색·운영진 사연 선택이 그려진다
    bindColor((c) => { st.color = c; const pth = $('#cpin path'); if (pth) pth.setAttribute('fill', c || 'var(--accent)'); });
    $('#c-team').onchange = (e) => { st.team = e.target.checked; };
    const pth = $('#cpin path'); if (pth && st.color) pth.setAttribute('fill', st.color);
  }
  $('#c-place').oninput = () => { st.placeEdited = true; };
  bindAnon((v) => { st.anon = v; });
  const showPh = () => { $('#c-ph').innerHTML = `<span class="phrow"><img src="${st.photo}" alt=""><button id="c-rm" class="btn-s">빼기</button></span>`; $('#c-rm').onclick = () => { st.photo = null; $('#c-ph').textContent = ''; $('#c-file').value = ''; }; };
  if (st.photo) showPh();
  const showCat = () => [...$('#c-cats').children].forEach((x) => x.classList.toggle('on', x.dataset.c === st.emotion));
  $('#c-story').oninput = (e) => {
    $('#c-n').textContent = e.target.value.length;
    if (!st.catTouched) { const g = guessCat(e.target.value); st.emotion = g || DEFAULT_CAT; showCat(); }   // 사용자가 칩을 누른 뒤에는 덮어쓰지 않는다
  };
  $('#c-cats').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; st.emotion = b.dataset.c; st.catTouched = true; showCat(); };
  $('#c-vis').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; st.vis = b.dataset.v; [...$('#c-vis').children].forEach((x) => x.classList.toggle('on', x === b)); };
  $('#c-file').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    $('#c-ph').textContent = '사진 줄이는 중'; lockSave(true);
    const my = ++picTok;
    try { const ph = await prepareImage(f); if (my !== picTok || !st) return; st.photo = ph; lockSave(false); showPh(); }
    catch { lockSave(false); st.photo = null; $('#c-ph').textContent = ''; $('#c-file').value = ''; showErr(/hei[cf]/i.test(f.type + f.name) ? '이 사진 형식(HEIC)은 이 브라우저에서 못 읽어요. 사진 앱에서 JPEG로 저장하거나 화면 캡처로 올려 주세요.' : '사진을 읽지 못했어요. 다른 사진으로 해 보세요.'); }
  };
  $('#c-save').onclick = save;
}
// '익명으로 올리기' 한 줄(기본 켬). 끄면 카카오 닉네임이 작성자로 보인다. 글·라이브 화면이 같이 쓴다.
export function anonRow(on) {
  return `<label class="chk"><input type="checkbox" id="c-anon"${on ? ' checked' : ''}><span><b>익명으로 올리기</b><em id="c-anon-h">${anonHint(on)}</em></span></label>`;
}
export const anonHint = (on) => {
  if (on) return '작성자가 \'익명\'으로 보여요';
  const n = store.account()?.name;   // 카카오에서 받은 이름. 로그인 전이거나 이름이 없으면 일반 문구
  return n ? `작성자가 \'${esc(n)}\'으로 보여요` : '작성자가 카카오 닉네임으로 보여요';
};
export function bindAnon(onChange) {
  const c = $('#c-anon'); if (!c) return;
  c.onchange = () => { $('#c-anon-h').innerHTML = anonHint(c.checked); onChange(c.checked); };
}
// 사진을 고른 순간부터 줄이기가 끝날 때까지 올리기 버튼을 막는다(그 사이에 눌러 사진 없이 올라가는 것 방지). 큰 사진·HEIC는 몇 초 걸린다.
let saveLabel = '';
function lockSave(on) {
  const b = $('#c-save'); if (!b || !st) return;
  st.preparing = on;
  if (on) { saveLabel = b.textContent; b.disabled = true; b.textContent = '사진 준비 중'; }
  else { b.disabled = false; b.textContent = saveLabel || b.textContent; }
}
function showErr(t) { const e = $('#c-err'); e.textContent = t; e.hidden = !t; }
async function save() {
  const story = $('#c-story').value.trim();
  if (!story) { showErr('사연을 한 줄 적어 주세요.'); $('#c-story').focus(); return; }
  if (st.busy || st.preparing) return;
  const place = $('#c-place').value.trim() || '이 근처';
  if (needsLogin()) { askLogin({ why: '핀을 올리려면', draft: { kind: st.kind, J: st.J, place, story, emotion: st.emotion, vis: st.vis, photo: st.photo, anon: st.anon } }); return; }
  st.busy = true; const b = $('#c-save'); b.disabled = true; b.textContent = '올리는 중'; showErr('');
  if (!store.me().nick) store.setNick(store.suggestNick());
  let pin;
  try { pin = await store.addPin({ kind: st.kind, place, emotion: st.emotion, lat: st.J.lat, lng: st.J.lng, story, photo: st.photo, visibility: st.vis, anon: st.anon, source: store.isAdmin() && st.team ? '운영진' : '사용자', color: store.isAdmin() ? st.color : null }); }
  catch (e) { st.busy = false; b.disabled = false; b.textContent = '지도에 꽂기'; showErr(store.errText(e)); return; }   // 쓴 글·사진은 그대로 남아 다시 누를 수 있다
  close(false);
  cb && cb.onSaved && cb.onSaved(pin);
}
