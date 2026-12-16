// 얍 비즈니스: 동네 가게 사장님 전용 모드(당근 비즈니스처럼 같은 앱 안에서 버튼 하나로 바뀐다).
// 사용자 지시 2026-12-16 "얍도 앱 안에서 버튼 누르면 얍 비즈니스로 바뀌고 비지니스 전용으로 구성해줘".
// 시제품: 가게·광고는 이 기기에만 저장하고(서버 표 없음), 결제는 붙이지 않는다. 노출·누름 숫자는 '예시'라고 밝힌다.
// 손님 썰 탭만 진짜 데이터다(지금 지도에 있는 핀 가운데 가게 반경 안의 것).
import { store } from './store.js';
import { $, esc, ago, toast } from './ui.js';
import { distM } from './geo.js';
import { normCat } from './cats.js';

const KEY = 'dss:v1:biz';
const KINDS = ['카페', '식당', '술집', '디저트', '옷·소품', '학원·스터디', '기타'];
const RADII = [[300, '300m'], [500, '500m'], [1000, '1km']];
const DAYS = [3, 7, 14];
const BUDGET = [5000, 10000, 30000];
const CPM = 3000;        // 1,000번 노출에 3,000원(가정, 발표 자료의 '노출당 과금' 예시 값)
// 예시 가게: 발표 자료 예시(망원 한강공원 소개팅 썰)와 같은 동네. 지도 가운데를 못 읽을 때만 이 자리에 둔다
const DEMO = { name: '오후세시 커피', kind: '카페', line: '한강공원 가는 길, 창가 자리 많은 작은 카페', lat: 37.5556, lng: 126.8988, area: '망원동', demo: true };

let el = null, tab = 'home', opts = {};
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { shop: null, ads: [] }; } catch { return { shop: null, ads: [] }; } };
const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const won = (n) => n.toLocaleString('ko-KR');
// 반경 안의 사람 수 대신 쓰는 가정: 하루 예산 ÷ 노출 단가. 숫자는 늘 '추정'으로만 보여 준다
const reach = (budget, days) => Math.round(budget / CPM * 1000) * days;

function nearPins(shop, r = 500) {
  return store.pins().filter((p) => !store.isHidden(p) && distM(p, shop) <= r && !(p.expiresAt && p.expiresAt < Date.now()))
    .sort((a, b) => distM(a, shop) - distM(b, shop));
}

export function openBiz(o = {}) {
  opts = o;
  if (!el) {
    el = document.createElement('section');
    el.id = 'biz'; el.className = 'full-panel'; el.setAttribute('aria-label', '얍 비즈니스');
    $('#phone').appendChild(el);
  }
  tab = 'home'; draw(); el.classList.add('open');
  document.documentElement.dataset.biz = '1';
}
function close() {
  el.classList.remove('open'); delete document.documentElement.dataset.biz;
  opts.onClose && opts.onClose();
}

function draw() {
  const s = load();
  const head = `<div class="bz-top"><b class="bz-wm">얍<i>비즈니스</i></b><button id="bz-x">얍으로 돌아가기</button></div>`;
  if (!s.shop) { el.innerHTML = head + setupHtml(); bindSetup(); }
  else {
    el.innerHTML = head + `<div class="bz-body" id="bz-body">${({ home: homeHtml, near: nearHtml, ad: adHtml, shop: shopHtml })[tab](s)}</div>
      <nav class="bz-tabs">${[['home', '홈'], ['near', '손님 썰'], ['ad', '광고'], ['shop', '내 가게']].map(([k, t]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</nav>`;
    el.querySelector('.bz-tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; draw(); } };
    ({ home: bindHome, near: bindNear, ad: bindAd, shop: bindShop })[tab](s);
  }
  $('#bz-x').onclick = close;
}

/* ---------- 처음: 가게 등록 ---------- */
function setupHtml() {
  return `<div class="bz-body"><h2 class="bz-h">동네 손님에게<br>우리 가게를 알려 보세요</h2>
    <p class="bz-p">얍 지도에는 동네 사람들이 직접 꽂은 썰이 쌓여요. 가게를 등록하면 우리 가게 근처 썰을 모아 보고, ‘광고’ 표시가 붙은 가게 핀을 반경 안에 띄울 수 있어요.</p>
    <label class="bz-f"><span>가게 이름</span><input id="bz-name" maxlength="20" placeholder="예: 오후세시 커피"></label>
    <div class="bz-f"><span>업종</span><div class="bz-chips" id="bz-kind">${KINDS.map((k, i) => `<button data-k="${k}" class="${i === 0 ? 'on' : ''}">${k}</button>`).join('')}</div></div>
    <label class="bz-f"><span>한 줄 소개</span><input id="bz-line" maxlength="30" placeholder="손님에게 보일 한 줄(30자)"></label>
    <p class="bz-small">가게 위치는 지금 지도 가운데로 정해요. 지도를 가게 앞으로 옮긴 뒤 등록하세요.</p>
    <button class="big" id="bz-make">가게 등록하기</button>
    <button class="bz-ghost" id="bz-demo">예시 가게로 둘러보기</button>
    <p class="bz-small">시제품이라 가게와 광고는 이 기기에만 저장되고 결제는 되지 않아요.</p></div>`;
}
function bindSetup() {
  let kind = KINDS[0];
  $('#bz-kind').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; kind = b.dataset.k; el.querySelectorAll('#bz-kind button').forEach((x) => x.classList.toggle('on', x === b)); };
  $('#bz-make').onclick = () => {
    const name = $('#bz-name').value.trim(); if (!name) { toast('가게 이름을 적어 주세요'); $('#bz-name').focus(); return; }
    const c = (opts.center && opts.center()) || DEMO;
    save({ shop: { name, kind, line: $('#bz-line').value.trim(), lat: c.lat, lng: c.lng, area: '' }, ads: [] }); tab = 'home'; draw(); toast('가게를 등록했어요');
  };
  $('#bz-demo').onclick = () => {
    const end = Date.now() + 4 * 86400e3;
    const c = (opts.center && opts.center()) || DEMO;   // 예시 가게는 지금 보고 있는 지도 가운데에 둔다(그 동네 썰이 '손님 썰'에 바로 보이게)
    save({ shop: { ...DEMO, lat: c.lat, lng: c.lng, area: c === DEMO ? DEMO.area : '' }, ads: [{ id: 'demo-ad', text: '오늘 소개팅 끝났으면 창가 자리 비어 있어요 ☕️', radius: 500, days: 7, budget: 10000, start: end - 7 * 86400e3, end, demo: true }] });
    tab = 'home'; draw();
  };
}

/* ---------- 홈 ---------- */
function homeHtml(s) {
  const sp = s.shop, live = s.ads.filter((a) => a.end > Date.now()), near = nearPins(sp);
  const seen = live.reduce((n, a) => n + Math.round(reach(a.budget, Math.min(a.days, Math.floor((Date.now() - a.start) / 86400e3)))), 0);
  return `<div class="bz-shop"><span class="bz-av">${esc(Array.from(sp.name)[0])}</span><div><b>${esc(sp.name)}</b><em>${esc(sp.kind)}${sp.area ? ' · ' + esc(sp.area) : ''}</em></div></div>
    <div class="bz-stats">
      <div><b>${near.length}</b><span>반경 500m 안 썰</span></div>
      <div><b>${live.length}</b><span>진행 중 광고</span></div>
      <div><b>${seen ? won(seen) : 0}</b><span>광고 노출(예시)</span></div>
    </div>
    <button class="bz-card" data-go="ad"><b>광고 핀 만들기</b><span>우리 가게 반경 안 지도에 ‘광고’ 표시 핀을 띄워요 ›</span></button>
    <button class="bz-card" data-go="near"><b>근처 손님 썰 보기</b><span>${near.length ? `가장 가까운 썰: ${esc(near[0].place)} · ${Math.round(distM(near[0], sp))}m` : '아직 근처에 꽂힌 썰이 없어요'} ›</span></button>
    <p class="bz-small">노출 숫자는 예산으로 계산한 예시예요. 실제 집계는 서버에 광고 표를 붙인 뒤 시작해요.</p>`;
}
function bindHome() { el.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { tab = b.dataset.go; draw(); }; }); }

/* ---------- 손님 썰(진짜 핀) ---------- */
function nearHtml(s) {
  const list = nearPins(s.shop);
  return `<h2 class="bz-h2">우리 가게 근처 썰 <small>반경 500m · ${list.length}개</small></h2>
    <p class="bz-small">동네 사람들이 직접 꽂은 썰이에요. 가게는 읽기만 하고, 썰에 광고 댓글을 달 수는 없어요.</p>
    <div class="bz-list">${list.length ? list.slice(0, 40).map((p) => `<button data-id="${esc(p.id)}"><b>${esc(p.place)}</b><span>${esc(String(p.text || '').slice(0, 60))}</span><em>${p.kind === '지금' ? '스냅' : esc(normCat(p.emotion))} · ${Math.round(distM(p, s.shop))}m · ${ago(p.createdAt)}</em></button>`).join('')
      : '<div class="bz-empty">아직 근처에 꽂힌 썰이 없어요.<br>가게 앞에서 손님에게 얍을 알려 보세요.</div>'}</div>`;
}
function bindNear() {
  const l = el.querySelector('.bz-list'); if (!l) return;
  l.onclick = (e) => { const b = e.target.closest('button[data-id]'); if (!b) return; const p = store.pin(b.dataset.id); if (p && opts.onOpenPin) { el.classList.remove('open'); delete document.documentElement.dataset.biz; opts.onOpenPin(p); } };
}

/* ---------- 광고 ---------- */
function adHtml(s) {
  const now = Date.now();
  const rows = s.ads.slice().sort((a, b) => b.start - a.start).map((a) => {
    const on = a.end > now, d = Math.floor((Math.min(now, a.end) - a.start) / 86400e3);   // 다 지난 날만 센다(시작한 날은 0)
    return `<div class="bz-ad ${on ? '' : 'off'}"><div><b>${esc(a.text)}</b><em>반경 ${a.radius >= 1000 ? a.radius / 1000 + 'km' : a.radius + 'm'} · 하루 ${won(a.budget)}원 · ${on ? `${Math.ceil((a.end - now) / 86400e3)}일 남음` : '끝남'}</em></div><span>${won(reach(a.budget, Math.min(d, a.days)))}<small>노출(예시)</small></span></div>`;
  }).join('');
  return `<h2 class="bz-h2">광고 핀 만들기</h2>
    <div class="bz-prev"><div class="bz-pin"><i>광고</i><b id="bz-pt">${esc(s.shop.name)}</b><span id="bz-pl">한 줄을 적으면 여기 보여요</span></div><p>사람들 지도에는 이렇게 보여요. 썰 핀과 섞이지 않게 늘 ‘광고’ 표시가 붙어요.</p></div>
    <label class="bz-f"><span>한 줄(40자)</span><input id="bz-text" maxlength="40" placeholder="예: 오늘 소개팅 끝났으면 창가 자리 비어 있어요"></label>
    <div class="bz-f"><span>보일 반경</span><div class="bz-chips" id="bz-r">${RADII.map(([v, t], i) => `<button data-v="${v}" class="${i === 1 ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <div class="bz-f"><span>기간</span><div class="bz-chips" id="bz-d">${DAYS.map((v, i) => `<button data-v="${v}" class="${i === 1 ? 'on' : ''}">${v}일</button>`).join('')}</div></div>
    <div class="bz-f"><span>하루 예산</span><div class="bz-chips" id="bz-b">${BUDGET.map((v, i) => `<button data-v="${v}" class="${i === 1 ? 'on' : ''}">${won(v)}원</button>`).join('')}</div></div>
    <div class="bz-sum" id="bz-sum"></div>
    <button class="big" id="bz-go">광고 시작하기</button>
    <p class="bz-small">시제품이라 결제는 되지 않고, 이 기기에만 저장돼요. 노출 수는 1,000번 노출에 ${won(CPM)}원으로 계산한 추정이에요.</p>
    ${rows ? `<h2 class="bz-h2">내 광고</h2><div class="bz-ads">${rows}</div>` : ''}`;
}
function bindAd(s) {
  const pick = { r: 500, d: 7, b: 10000 };
  const sum = () => { $('#bz-sum').innerHTML = `<span>총 ${won(pick.b * pick.d)}원</span><span>예상 노출 약 ${won(reach(pick.b, pick.d))}번</span>`; };
  [['#bz-r', 'r'], ['#bz-d', 'd'], ['#bz-b', 'b']].forEach(([sel, k]) => {
    $(sel).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; pick[k] = +b.dataset.v; el.querySelectorAll(sel + ' button').forEach((x) => x.classList.toggle('on', x === b)); sum(); };
  });
  $('#bz-text').oninput = (e) => { $('#bz-pl').textContent = e.target.value.trim() || '한 줄을 적으면 여기 보여요'; };
  sum();
  $('#bz-go').onclick = () => {
    const text = $('#bz-text').value.trim(); if (!text) { toast('광고 한 줄을 적어 주세요'); $('#bz-text').focus(); return; }
    const st = load(), start = Date.now();
    st.ads.push({ id: 'ad' + start, text, radius: pick.r, days: pick.d, budget: pick.b, start, end: start + pick.d * 86400e3 });
    save(st); draw(); toast('광고를 시작했어요(시제품: 결제 없음)');
  };
}

/* ---------- 내 가게 ---------- */
function shopHtml(s) {
  const sp = s.shop;
  return `<h2 class="bz-h2">손님에게 보이는 가게 카드</h2>
    <div class="bz-pcard"><span class="bz-av">${esc(Array.from(sp.name)[0])}</span><b>${esc(sp.name)}</b><em>${esc(sp.kind)}${sp.area ? ' · ' + esc(sp.area) : ''}</em><p>${esc(sp.line || '한 줄 소개가 아직 없어요')}</p><span class="bz-tag">근처 썰 ${nearPins(sp).length}개</span></div>
    <label class="bz-f"><span>한 줄 소개</span><input id="bz-line2" maxlength="30" value="${esc(sp.line || '')}"></label>
    <button class="big" id="bz-save">저장하기</button>
    <button class="bz-ghost danger" id="bz-del">가게 지우기</button>
    ${sp.demo ? '<p class="bz-small">지금은 예시 가게예요. 지우면 내 가게를 새로 등록할 수 있어요.</p>' : ''}`;
}
function bindShop() {
  $('#bz-save').onclick = () => { const st = load(); st.shop.line = $('#bz-line2').value.trim(); save(st); draw(); toast('저장했어요'); };
  $('#bz-del').onclick = () => { save({ shop: null, ads: [] }); tab = 'home'; draw(); toast('가게를 지웠어요'); };
}
