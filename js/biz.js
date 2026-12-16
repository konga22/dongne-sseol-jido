// 얍 비즈니스: 같은 앱이 버튼 하나로 '가게 사장님 화면'으로 바뀐다(당근 비즈니스처럼).
// 사용자 지시(2026-12-16): "얍 비즈니스를 누르면 UI/UX가 비즈니스로 바뀐다. 우리는 썰로 사람들 데이터를 모으고,
// 그걸 이용한 비즈니스 페이지가 따로 있어야 한다. 데이터로 할 수 있는 걸 시각화로 제공한다."
// 그래서: 지도는 그대로 두고 썰 핀 대신 '썰이 몰린 곳' 육각 칸 + 가게 반경 고리를 깔고,
// 아래 패널은 상권(그래프) · 손님 썰 · 광고 · 내 가게. 그래프는 전부 지금 지도에 있는 진짜 썰로 계산한다.
// 시제품: 가게·광고는 이 기기에만 저장(서버 표 없음), 결제 없음. 광고 노출 수만 '예시'로 밝힌다.
import { store } from './store.js';
import { $, esc, ago, toast, cut } from './ui.js';
import { prepareImage } from './photo.js';
import { openAd } from './adsheet.js';
import { distM } from './geo.js';
import { normCat } from './cats.js';
import { myPos } from './me.js';
import { demoPins, AREAS, nearestArea } from './bizdemo.js';

const KEY = 'dss:v1:biz';
const KINDS = ['카페', '식당', '술집', '디저트', '옷·소품', '학원·스터디', '기타'];
const RADII = [[300, '300m'], [500, '500m'], [1000, '1km']];
const DAYS = [3, 7, 14];
const BUDGET = [5000, 10000, 30000];
const CPM = 3000;        // 1,000번 노출에 3,000원(가정)
const DEMO = { name: '오후세시 커피', kind: '카페', line: '한강공원 가는 길, 창가 자리 많은 작은 카페', lat: 37.5556, lng: 126.8988, area: '망원동', demo: true };
const ACC = '#FF2E5B', GREY = '#D5D8DE', INK = '#111317';

let el = null, opts = {}, R = 500;
// 예전 판이 '지금 지도 가운데'에 아무렇게나 둔 예시 가게는 발표에 쓴 망원 카페거리 예시 가게로 옮긴다(광고는 그대로)
function fixDemo(s) {
  const sp = s && s.shop;
  if (!sp || !sp.demo || AREAS.some((A) => Math.abs(A.lat - sp.lat) < 1e-4 && Math.abs(A.lng - sp.lng) < 1e-4)) return s;
  const A = AREAS[0]; s.shop = { ...A.shop, lat: A.lat, lng: A.lng, area: A.area, demo: true };
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
  return s;
}
const load = () => { try { return fixDemo(JSON.parse(localStorage.getItem(KEY))) || { shop: null, ads: [] }; } catch { return { shop: null, ads: [] }; } };
const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; } };
const won = (n) => n.toLocaleString('ko-KR');
const reach = (budget, days) => Math.round(budget / CPM * 1000) * days;
export const bizOn = () => document.documentElement.dataset.biz === '1';
const rname = (r) => (r >= 1000 ? r / 1000 + 'km' : r + 'm');

// 진짜 썰 + 예시 상권 썰(bizdemo.js, 비즈니스 계산에만)
const allPins = () => store.pins().filter((p) => !store.isHidden(p)).concat(demoPins());
function nearPins(c, r = R) {
  return allPins().filter((p) => distM(p, c) <= r && !(p.expiresAt && p.expiresAt < Date.now()))
    .sort((a, b) => distM(a, c) - distM(b, c));
}
// 기준점: 등록한 가게 위치(기본) 또는 내 위치(위치를 못 받으면 지금 지도 가운데)
let base = 'shop';
function origin(s = load()) {
  if (base === 'me') { const m = myPos(); if (m && m.lat) return { lat: m.lat, lng: m.lng, me: true }; const c = opts.center?.(); if (c) return { lat: c.lat, lng: c.lng, me: true, center: true }; }
  return s.shop;
}
const baseName = () => (base === 'me' ? '내 위치' : '가게');
// 손님이 광고를 눌러 본 수·길찾기를 누른 수(이 기기에서, 같은 탭에서는 광고마다 한 번만 센다)
export function adHit(id, kind) {
  const k = `dss:v1:adhit:${id}:${kind}`;
  try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch {}
  const s = load(), a = s.ads.find((x) => x.id === id); if (!a) return;
  a[kind === 'route' ? 'routes' : 'clicks'] = (a[kind === 'route' ? 'routes' : 'clicks'] || 0) + 1; save(s);
}
// 일반 지도에 띄울 광고 핀(이 기기에서 만든 진행 중 광고 하나). map.js가 부른다
export function activeAd() {
  const s = load(); if (!s.shop) return null;
  const now = Date.now(); const a = s.ads.filter((x) => x.end > now).sort((x, y) => y.start - x.start)[0];
  return a ? { ...a, shop: s.shop } : null;
}

/* ---------- 화면 틀: 얍과 같은 순서(로딩 → 사용법 → 홈) ----------
   홈도 얍 홈과 같은 자리: 위 가운데 탭(상권·광고), 왼쪽 위 동그란 버튼(얍으로), 오른쪽 위 알약(내 가게),
   그 아래 칩 줄(반경·썰 종류), 지도, 아래 알약(데이터 보기)과 큰 버튼(+ 광고 핀 만들기), 왼쪽 아래 가게 위치 버튼. */
const TUT = 'dss:v1:biz-tut';
let mode = 'area', cat = '전체', sheetOpen = false, selCell = null, cells = new Map();
const seen = () => { try { return localStorage.getItem(TUT) === '1'; } catch { return true; } };
const markSeen = () => { try { localStorage.setItem(TUT, '1'); } catch {} };
const desk = () => matchMedia('(min-width:1024px)').matches;
const svgBack = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.5 4.5L7 10l5.5 5.5"/></svg>';
const svgShop = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8l1.5-4.5h11L17 8M3 8h14M3 8a2.3 2.3 0 0 0 4.7 0 2.3 2.3 0 0 0 4.6 0A2.3 2.3 0 0 0 17 8M4.5 10.5V16.5h11v-6M8.5 16.5v-3.5h3v3.5"/></svg>';

export function openBiz(o = {}) {
  opts = o;
  if (!el) {
    el = document.createElement('section');
    el.id = 'biz'; el.setAttribute('aria-label', '얍 비즈니스');
    $('#phone').appendChild(el);
    // 버튼·패널에서 시작한 누름이 지도로 새지 않게(빈 곳은 지도를 그대로 움직인다)
    ['click', 'mousedown', 'touchstart', 'pointerdown', 'wheel', 'dblclick'].forEach((t) => el.addEventListener(t, (e) => { if (e.target.closest('.bz-ui')) e.stopPropagation(); }, { passive: true }));
  }
  mode = 'area'; cat = '전체'; sheetOpen = desk();
  document.documentElement.dataset.biz = '1'; el.classList.add('open');
  // 1) 로딩: 얍 첫 화면처럼 잠깐(가게 근처 썰을 모으는 동안)
  el.innerHTML = `<div class="bz-ui bz-load"><div class="bz-logo"><b>얍</b><i>비즈니스</i></div><p>우리 가게 근처 썰 모으는 중</p><span class="bz-spin" aria-hidden="true"></span></div>`;
  opts.map?.()?.clearGroup('pins');
  setTimeout(() => { if (!bizOn()) return; seen() ? afterTut() : tutorial(); }, 900);
}
function afterTut() { if (!load().shop) setup(); else home(); }
function close() {
  el.classList.remove('open'); el.innerHTML = ''; delete document.documentElement.dataset.biz;
  opts.map?.()?.clearGroup('biz');
  opts.onClose && opts.onClose();
}

/* ---------- 2) 사용법(처음 한 번): 얍 사용법과 같은 틀 ---------- */
const hexArt = () => `<div class="t-map bzt-map"><i></i><i></i><i></i>${[[38, 30, .9], [52, 22, .55], [52, 40, .7], [24, 40, .35], [66, 34, .3], [38, 50, .45]].map(([x, y, a]) => `<span class="bzt-hex" style="left:${x}%;top:${y}%;--a:${a}"></span>`).join('')}<span class="bzt-shop">우리 가게</span></div>`;
const chartArt = () => `<div class="t-map bzt-chart"><div><b>저녁 6~9시</b><span>썰이 가장 많이 꽂혀요</span></div><svg viewBox="0 0 240 90">${[18, 10, 8, 14, 22, 30, 26, 44, 70, 84, 52, 30].map((v, i) => `<rect x="${i * 20 + 3}" y="${88 - v}" width="14" height="${v}" rx="2" fill="${i === 9 || i === 8 ? ACC : GREY}"/>`).join('')}</svg></div>`;
const adArt = () => `<div class="t-map bzt-ad"><i></i><i></i><i></i><div class="adpin"><i>광고</i><b>오후세시 커피</b><span>창가 자리 비어 있어요</span></div></div>`;
const SLIDES = [
  { art: hexArt, h: '썰이 몰린 곳이<br>지도에 진하게 칠해져요', p: '동네 사람들이 직접 꽂은 썰을 육각 칸으로 모았어요. 진할수록 이야기가 많이 쌓인 곳이에요.' },
  { art: chartArt, h: '언제, 무슨 이야기가<br>오가는지 그래프로 봐요', p: '시간대·요일·자주 나온 말로 우리 가게 근처 손님을 읽어요.' },
  { art: adArt, h: '광고 핀 하나로<br>사람들 지도에 가게를 띄워요', p: '반경과 기간을 고르면 ‘광고’ 표시가 붙은 핀이 근처 사람들 지도에 떠요.' },
];
function tutorial() {
  let i = 0;
  el.innerHTML = `<div class="bz-ui bz-tut"><button class="t-skip" id="bzt-skip">건너뛰기</button><div class="t-slides" id="bzt-sl">${SLIDES.map((s, k) => `<article aria-label="${k + 1}/${SLIDES.length}"><div class="t-art">${s.art()}</div><h2>${s.h}</h2><p>${s.p}</p></article>`).join('')}</div><div class="t-dots" id="bzt-dots">${SLIDES.map(() => '<i></i>').join('')}</div><button class="big t-next" id="bzt-next">다음</button></div>`;
  const sl = $('#bzt-sl'); let lock = 0;
  const show = (k) => { i = k; [...$('#bzt-dots').children].forEach((d, n) => d.classList.toggle('on', n === k)); $('#bzt-next').textContent = k === SLIDES.length - 1 ? '시작하기' : '다음'; };
  sl.addEventListener('scroll', () => { if (Date.now() < lock) return; const k = Math.round(sl.scrollLeft / sl.clientWidth); if (k !== i) show(k); }, { passive: true });
  $('#bzt-next').onclick = () => { if (i >= SLIDES.length - 1) { markSeen(); return afterTut(); } show(i + 1); lock = Date.now() + 700; sl.scrollTo({ left: (i) * sl.clientWidth, behavior: 'smooth' }); };
  $('#bzt-skip').onclick = () => { markSeen(); afterTut(); };
  show(0);
}

/* ---------- 가게 등록(가게가 없을 때) ---------- */
function setup() {
  el.innerHTML = `<div class="bz-ui bz-panel"><div class="bz-bar"><button class="bz-icon" id="bz-x" aria-label="얍으로 돌아가기">${svgBack}</button><h2>가게 등록</h2><span></span></div><div class="bz-body">${setupHtml()}</div></div>`;
  $('#bz-x').onclick = close; bindSetup();
}

/* ---------- 3) 홈 ---------- */
function cats(list) { const m = new Map(); list.forEach((p) => { const k = catOf(p); m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]).map(([k]) => k); }
const catOf = (p) => (p.kind === '지금' ? '스냅' : normCat(p.emotion));
function home() {
  const s = load(); if (!s.shop) return setup();
  selCell = null;
  const o = origin(s), all = nearPins(o), list = filtered(o);
  const live = s.ads.filter((a) => a.end > Date.now());
  el.innerHTML = `
    <div class="bz-ui bz-topbar">
      <button class="bz-icon glass" id="bz-x" aria-label="얍으로 돌아가기">${svgBack}</button>
      <div class="bz-mode glass" role="tablist"><button data-m="area" class="${mode === 'area' ? 'on' : ''}">상권</button><button data-m="ad" class="${mode === 'ad' ? 'on' : ''}">광고</button></div>
      <button class="bz-me glass" id="bz-me">내 가게</button>
      ${mode === 'area' ? `<div class="bz-chips" id="bz-chips"><span class="bz-base glass" role="radiogroup" aria-label="기준"><button data-b="shop" class="${base === 'shop' ? 'on' : ''}">가게 기준</button><button data-b="me" class="${base === 'me' ? 'on' : ''}">내 위치</button></span><i class="bz-div"></i>${RADII.map(([v, t]) => `<button class="chip glass ${v === R ? 'on' : ''}" data-r="${v}">${t}</button>`).join('')}<i class="bz-div"></i>${['전체', ...cats(all)].map((k) => `<button class="chip glass ${k === cat ? 'on' : ''}" data-c="${esc(k)}">${esc(k)}</button>`).join('')}</div>` : ''}
    </div>
    <button class="bz-ui bz-locate glass" id="bz-loc" aria-label="${base === 'me' ? '내 위치로' : '가게 위치로'}">${svgShop}</button>
    <button class="bz-ui bz-handle glass" id="bz-handle">${mode === 'area' ? `반경 안 썰 ${list.length}개 · 그래프 보기` : `진행 중 광고 ${live.length}개 · 성과 보기`}</button>
    <button class="bz-ui big bz-plus" id="bz-plus">+ 광고 핀 만들기</button>
    <div class="bz-ui bz-sheet${sheetOpen ? ' open' : ''}" id="bz-sheet" aria-hidden="${!sheetOpen}"><button class="bz-grab" id="bz-grab" aria-label="접기"><i></i></button><div class="bz-body" id="bz-body">${mode === 'area' ? areaHtml(s) + nearHtml(s) : adStatsHtml(s)}</div></div>`;
  $('#bz-x').onclick = close;
  $('#bz-me').onclick = shopPanel;
  $('#bz-plus').onclick = adPanel;
  $('#bz-loc').onclick = () => focusShop();
  $('#bz-handle').onclick = () => setSheet(true);
  $('#bz-grab').onclick = () => setSheet(false);
  grabDrag();
  el.querySelector('.bz-mode').onclick = (e) => { const b = e.target.closest('button'); if (!b || b.dataset.m === mode) return; mode = b.dataset.m; home(); drawMap(); };
  if ($('#bz-chips')) $('#bz-chips').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.b) { setBase(b.dataset.b); return; } if (b.dataset.r) { R = +b.dataset.r; home(); focusShop(); } else { cat = b.dataset.c; home(); drawMap(); } };
  if (mode === 'area') bindNear(); else bindAdStats(s);
  focusShop();
}
function setSheet(on) {
  if (desk()) on = true;
  sheetOpen = on; const sh = $('#bz-sheet'); if (!sh) return;
  sh.classList.toggle('open', on); sh.setAttribute('aria-hidden', String(!on));
  if (on) sh.querySelector('.bz-body').scrollTop = 0;
  focusShop();
}
// 시트 손잡이를 아래로 끌면 접힌다
function grabDrag() {
  const g = $('#bz-grab'), sh = $('#bz-sheet'); let y0 = null;
  g.addEventListener('pointerdown', (e) => { y0 = e.clientY; g.setPointerCapture(e.pointerId); });
  g.addEventListener('pointermove', (e) => { if (y0 == null) return; const d = Math.max(0, e.clientY - y0); sh.style.transform = `translateY(${d}px)`; });
  const up = (e) => { if (y0 == null) return; const d = e.clientY - y0; y0 = null; sh.style.transform = ''; if (d > 60) setSheet(false); };
  g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
}
const filtered = (c) => nearPins(c).filter((p) => cat === '전체' || catOf(p) === cat);
function focusShop() {
  const s = load(), m = opts.map?.(); if (!m || !s.shop) return;
  const z = R >= 1000 ? 14 : R >= 500 ? 15 : 16, o = mode === 'ad' ? s.shop : origin(s);  // 광고는 늘 가게 자리 기준
  m.offsetView(o.lat, o.lng, desk() ? .5 : sheetOpen ? .2 : .46, z, false);
  drawMap();
}
function setBase(b) {
  if (b === base) return;
  base = b;
  if (b === 'me') { const o = origin(); toast(o.center ? '위치를 못 받아서 지금 지도 가운데를 기준으로 봐요' : '내 위치 기준으로 봐요'); }
  else toast('가게 기준으로 봐요');
  home();
}

/* ---------- 내 가게(얍의 '내 정보' 자리) ---------- */
function shopPanel() {
  const s = load(), sp = s.shop;
  const p = document.createElement('div'); p.className = 'bz-ui bz-panel';
  p.innerHTML = `<div class="bz-bar"><span></span><h2>내 가게</h2><button class="bz-txt" id="bzp-x">닫기</button></div><div class="bz-body">${shopHtml(s)}
    <div class="bz-rows"><button id="bzp-tut"><b>사용법 다시 보기</b><span>›</span></button><button id="bzp-out"><b>얍으로 돌아가기</b><span>›</span></button></div></div>`;
  el.appendChild(p);
  const shut = () => p.remove();
  p.querySelector('#bzp-x').onclick = shut;
  p.querySelector('#bzp-tut').onclick = () => tutorial();
  p.querySelector('#bzp-out').onclick = close;
  bindShop(shut);
}
/* ---------- 광고 핀 만들기(얍의 '썰 꽂기' 자리) ---------- */
function adPanel() {
  const s = load();
  const p = document.createElement('div'); p.className = 'bz-ui bz-panel';
  p.innerHTML = `<div class="bz-bar"><button class="bz-icon" id="bza-x" aria-label="닫기">${svgBack}</button><h2>광고 핀 만들기</h2><span></span></div><div class="bz-body">${adFormHtml(s)}</div>`;
  el.appendChild(p);
  p.querySelector('#bza-x').onclick = () => p.remove();
  bindAdForm(() => { p.remove(); mode = 'ad'; sheetOpen = true; home(); });
}
/* ---------- 지도: 썰이 몰린 곳(육각 칸) + 가게 + 반경 고리 ---------- */
export function drawMap() {
  const m = opts.map?.(); if (!m || !bizOn()) return;
  m.clearGroup('pins'); m.clearGroup('biz');
  const s = load(); if (!s.shop) return;
  const sp = mode === 'ad' ? s.shop : origin(s), cos = Math.cos(sp.lat * Math.PI / 180);
  const p0 = m.latLngToContainerPoint([sp.lat, sp.lng]), p1 = m.latLngToContainerPoint([sp.lat, sp.lng + 100 / (111320 * cos)]);
  const pxm = Math.abs(p1.x - p0.x) / 100;       // 1m가 몇 px인지
  const S = R >= 1000 ? 120 : R >= 500 ? 80 : 55;  // 육각 칸 크기(m, 가운데에서 꼭짓점까지)
  cells = new Map();
  if (mode === 'ad') return drawAdMap(m, s, sp, pxm);
  for (const p of nearPins(sp, R).filter((p) => cat === '전체' || catOf(p) === cat)) {
    const x = (p.lng - sp.lng) * 111320 * cos, y = (p.lat - sp.lat) * 111320;
    const q = (Math.sqrt(3) / 3 * x - y / 3) / S, r = (2 / 3 * y) / S;      // 뾰족한 위 육각, 축 좌표(y는 북쪽이 +)
    let rx = Math.round(q), rz = Math.round(r); const ry = Math.round(-q - r);
    const dx = Math.abs(rx - q), dz = Math.abs(rz - r), dy = Math.abs(ry + q + r);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (!(dy > dz)) rz = -rx - ry;
    const k = rx + ',' + rz; const c = cells.get(k) || { n: 0, pins: [], size: S }; c.n++; c.pins.push(p); cells.set(k, c);
  }
  const max = Math.max(1, ...[...cells.values()].map((c) => c.n));
  const w = Math.sqrt(3) * S * pxm, h = 2 * S * pxm;
  for (const [k, c] of cells) {
    const [q, r] = k.split(',').map(Number), n = c.n;
    const x = S * Math.sqrt(3) * (q + r / 2), y = S * 1.5 * r;
    c.lat = sp.lat + y / 111320; c.lng = sp.lng + x / (111320 * cos);
    // 칸을 누르면 그 칸에 꽂힌 썰만 시트에 모아 보여 준다(사용자 지적 12-17: 육각형이 뭔지, 눌리지도 않음)
    m.addOverlay({ lat: c.lat, lng: c.lng, group: 'biz', w, h, ax: w / 2, ay: h / 2, z: k === selCell ? 3 : 2, onClick: () => openCell(k),
      html: `<div class="bzhex${k === selCell ? ' on' : ''}" style="width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;--a:${(.22 + .6 * n / max).toFixed(2)}">${w > 26 ? `<b>${n}</b>` : ''}</div>` });
  }
  const d = 2 * R * pxm;
  m.addOverlay({ lat: sp.lat, lng: sp.lng, group: 'biz', w: d, h: d, ax: d / 2, ay: d / 2, z: 1, html: `<div class="bzring" style="width:${d}px;height:${d}px"><span>${rname(R)}</span></div>` });
  m.addOverlay({ lat: s.shop.lat, lng: s.shop.lng, group: 'biz', w: 140, h: 40, ax: 70, ay: 40, z: 30, html: `<div class="bzshop"><b>${esc(s.shop.name)}</b></div>` });
  if (sp.me) m.addOverlay({ lat: sp.lat, lng: sp.lng, group: 'biz', w: 22, h: 22, ax: 11, ay: 11, z: 31, html: '<div class="bzme" aria-label="내 위치"></div>' });
}

// 육각 칸 하나를 눌렀을 때: 그 칸 썰만 시트에(지도는 그 칸으로 옮긴다). '전체 상권으로'를 누르면 돌아간다
function openCell(k) {
  const c = cells.get(k), body = $('#bz-body'); if (!c || !body) return;
  selCell = k;
  const s = load(), o = origin(s), list = c.pins.slice().sort((a, b) => b.createdAt - a.createdAt);
  const cm = new Map(); list.forEach((p) => cm.set(catOf(p), (cm.get(catOf(p)) || 0) + 1));
  const top = [...cm].sort((a, b) => b[1] - a[1])[0];
  const hr = Array(24).fill(0); list.forEach((p) => hr[new Date(p.createdAt).getHours()]++); const bh = hr.indexOf(Math.max(...hr));
  body.innerHTML = `<div class="bz-sh"><b>이 칸 썰 ${list.length}개</b><button class="bz-txt" id="bz-cellx">전체 상권으로</button></div>
    <p class="bz-small bz-cellnote">육각 칸은 지도를 폭 약 ${Math.round(c.size * Math.sqrt(3))}m 벌집으로 나눠 그 안에 꽂힌 썰 수를 센 거예요. 진할수록 많아요. ${baseName()}에서 약 ${Math.round(distM(c, o))}m.</p>
    <div class="bz-kpi"><div><b>${list.length}</b><span>썰</span></div><div><b>${esc(top[0])}</b><span>가장 많은 종류</span></div><div><b>${bh}시</b><span>가장 많이 꽂힌 때</span></div></div>
    <section class="bz-sec"><div class="bz-list">${list.slice(0, 40).map((p) => `<button data-id="${esc(p.id)}"><b>${esc(p.place)}</b><span>${esc(String(p.story || '').slice(0, 60))}</span><em>${p.example ? '<i class="bz-ex">예시</i>' : ''}${esc(catOf(p))} · ${ago(p.createdAt)}</em></button>`).join('')}</div></section>`;
  body.querySelector('#bz-cellx').onclick = () => { selCell = null; body.innerHTML = areaHtml(s) + nearHtml(s); bindNear(); body.scrollTop = 0; drawMap(); };
  bindNear();
  sheetOpen = true; const sh = $('#bz-sheet'); sh.classList.add('open'); sh.setAttribute('aria-hidden', 'false'); body.scrollTop = 0;
  const m = opts.map?.(); if (m) m.offsetView(c.lat, c.lng, desk() ? .5 : .2, m.getZoom(), true);
  drawMap();
}

function drawAdMap(m, s, sp, pxm) {
  const a = s.ads.filter((x) => x.end > Date.now()).sort((x, y) => y.start - x.start)[0];
  const r = a ? a.radius : R, d = 2 * r * pxm;
  m.addOverlay({ lat: sp.lat, lng: sp.lng, group: 'biz', w: d, h: d, ax: d / 2, ay: d / 2, z: 1, html: `<div class="bzring ad" style="width:${d}px;height:${d}px"><span>광고 반경 ${rname(r)}</span></div>` });
  // 손님 지도와 같은 작은 광고 핀(누르면 손님이 보는 광고 시트를 미리 본다)
  m.addOverlay({ lat: sp.lat, lng: sp.lng, group: 'biz', w: 148, h: 37, ax: 74, ay: 37, z: 30, html: `<div class="adpin sm"><i>광고</i><b>${esc(cut(sp.name, 8))}</b></div>`,
    onClick: a ? () => openAd({ ...a, shop: s.shop }, { preview: true }) : undefined });
}

/* ---------- 처음: 가게 등록 ---------- */
function setupHtml() {
  return `<h2 class="bz-h">우리 가게를 알려 주세요</h2>
    <label class="bz-f"><span>가게 이름</span><input id="bz-name" maxlength="20" placeholder="예: 오후세시 커피"></label>
    <div class="bz-f"><span>업종</span><div class="bz-chips" id="bz-kind">${KINDS.map((k, i) => `<button data-k="${k}" class="${i === 0 ? 'on' : ''}">${k}</button>`).join('')}</div></div>
    <label class="bz-f"><span>한 줄 소개</span><input id="bz-line" maxlength="30" placeholder="손님에게 보일 한 줄(30자)"></label>
    <p class="bz-small">가게 위치는 지금 지도 가운데로 정해요.</p>
    <button class="big" id="bz-make">가게 등록하기</button>
    <div class="bz-f"><span>예시 가게로 둘러보기</span><div class="bz-demos" id="bz-demo">${[nearestArea(opts.center?.()), ...AREAS].filter((A, i, arr) => arr.indexOf(A) === i).map((A) => `<button data-a="${A.key}"><b>${esc(A.shop.name)}</b><em>${esc(A.street)}</em></button>`).join('')}</div></div>
    <p class="bz-small">시제품이라 가게와 광고는 이 기기에만 저장되고 결제는 되지 않아요.</p>`;
}
function bindSetup() {
  let kind = KINDS[0];
  $('#bz-kind').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; kind = b.dataset.k; el.querySelectorAll('#bz-kind button').forEach((x) => x.classList.toggle('on', x === b)); };
  $('#bz-make').onclick = () => {
    const name = $('#bz-name').value.trim(); if (!name) { toast('가게 이름을 적어 주세요'); $('#bz-name').focus(); return; }
    const c = (opts.center && opts.center()) || DEMO;
    save({ shop: { name, kind, line: $('#bz-line').value.trim(), lat: c.lat, lng: c.lng, area: '' }, ads: [] }); mode = 'area'; home(); toast('가게를 등록했어요');
  };
  // 예시 가게: 카페가 몰린 실제 거리 세 곳 중 하나(bizdemo.js). 가게 이름·광고는 지어낸 것
  $('#bz-demo').onclick = (e) => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const A = AREAS.find((x) => x.key === b.dataset.a), end = Date.now() + 4 * 86400e3;
    save({ shop: { ...A.shop, lat: A.lat, lng: A.lng, area: A.area, demo: true }, ads: [{ id: 'demo-ad', text: A.key === 'seongsu' ? '오늘 소금빵 3시에 한 판 더 나와요' : A.key === 'yeonnam' ? '숲길 산책 끝나면 2층 창가 자리 비어 있어요' : '오늘 소개팅 끝났으면 창가 자리 비어 있어요', radius: 500, days: 7, budget: 10000, start: end - 7 * 86400e3, end, demo: true }] });
    base = 'shop'; mode = 'area'; home();
  };
}

/* ---------- 상권: 썰 데이터 그래프 ---------- */
const STOP = new Set(['그냥', '진짜', '너무', '정말', '오늘', '여기', '거기', '이거', '그거', '저거', '우리', '나는', '내가', '있는', '없는', '하는', '같은', '처음', '그때', '다시', '근데', '그리고', '이제', '조금', '많이', '하고', '해서', '사람', '갑자기', '어떤', '했는', '했던', '있었', '없었', '그날', '뭔가', '완전', '여기서', '거기서', '이번', '오늘은']);
function words(list) {
  const c = new Map();
  for (const p of list) for (let w of String(p.story || '').split(/[^가-힣A-Za-z0-9]+/)) {
    w = w.replace(/(에서|으로|한테|이랑|까지|부터|처럼|에게|는데|은|는|이|가|을|를|에|의|도|로|랑|과|와|요|다)$/, '');
    if (w.length < 2 || STOP.has(w) || /^\d+$/.test(w)) continue;
    c.set(w, (c.get(w) || 0) + 1);
  }
  return [...c].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 6);
}
// 막대 그래프(SVG). hi: 강조할 칸(-2면 가장 큰 칸)
function bars(vals, labels, { h = 92, hi = -1, unit = '' } = {}) {
  const n = vals.length, W = 320, bw = W / n, max = Math.max(1, ...vals);
  return `<svg class="bz-chart" viewBox="0 0 ${W} ${h + 18}" role="img" aria-label="${unit}">${vals.map((v, i) => {
    const bh = Math.max(v ? 3 : 1, v / max * h);
    return `<rect x="${(i * bw + bw * .14).toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${(bw * .72).toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${i === hi || (hi === -2 && v === max && v) ? ACC : GREY}"/>`;
  }).join('')}${labels.map(([i, t]) => `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${h + 14}" text-anchor="middle">${t}</text>`).join('')}</svg>`;
}
function areaHtml(s) {
  const sp = origin(s), list = filtered(sp), now = Date.now();
  const ex = list.filter((p) => p.example).length;
  const head = `<div class="bz-sh"><b>${base === 'me' ? '내 위치 근처 상권' : '우리 가게 근처 상권'}</b><span>반경 ${rname(R)}${cat !== '전체' ? ' · ' + esc(cat) : ''}</span></div>`;
  if (!list.length) return `${head}<div class="bz-empty">반경 안에 아직 썰이 없어요.<br>반경을 넓히거나, 가게 앞에서 손님에게 얍을 알려 보세요.</div>`;
  const wk = list.filter((p) => now - p.createdAt < 7 * 86400e3).length;
  const likes = list.reduce((n, p) => n + (p.likes || 0), 0);
  const hr = Array(24).fill(0); list.forEach((p) => hr[new Date(p.createdAt).getHours()]++);
  let bi = 0, bs = -1; for (let i = 0; i < 24; i++) { const v = hr[i] + hr[(i + 1) % 24] + hr[(i + 2) % 24]; if (v > bs) { bs = v; bi = i; } }
  const hname = (x) => (x < 6 ? '새벽' : x < 12 ? '오전' : x < 18 ? '오후' : '저녁');
  const wd = Array(7).fill(0); list.forEach((p) => wd[(new Date(p.createdAt).getDay() + 6) % 7]++);
  const wdn = ['월', '화', '수', '목', '금', '토', '일'], wmax = wd.indexOf(Math.max(...wd));
  const cm = new Map(); list.forEach((p) => { const k = catOf(p); cm.set(k, (cm.get(k) || 0) + 1); });
  const cats = [...cm].sort((a, b) => b[1] - a[1]);
  const shades = [ACC, '#3A3F48', '#7A818D', '#A9AEB8', '#CDD1D7', '#E4E6EA', '#EFF0F2'];
  const tr = Array(8).fill(0); list.forEach((p) => { const k = Math.floor((now - p.createdAt) / (7 * 86400e3)); if (k < 8) tr[7 - k]++; });
  const tmax = Math.max(1, ...tr), pts = tr.map((v, i) => [(i / 7 * 296 + 12).toFixed(1), (66 - v / tmax * 56).toFixed(1)]);
  const kw = words(list), kmax = kw.length ? kw[0][1] : 1;
  const places = [...list.reduce((m, p) => m.set(p.place, (m.get(p.place) || []).concat(p)), new Map())].sort((a, b) => b[1].length - a[1].length).slice(0, 3);
  return `${head}
    <div class="bz-kpi"><div><b>${list.length}</b><span>반경 안 썰</span></div><div><b>${wk}</b><span>최근 7일</span></div><div><b>${likes}</b><span>공감</span></div></div>
    <section class="bz-sec"><h3>${hname(bi)} ${bi % 12 || 12}시~${(bi + 3) % 12 || 12}시에 썰이 가장 많이 꽂혀요</h3>${bars(hr, [[0, '0시'], [6, '6시'], [12, '12시'], [18, '18시'], [23, '23시']], { h: 64, hi: -2, unit: '시간대별 썰 수' })}</section>
    <section class="bz-sec"><h3>${wdn[wmax]}요일에 가장 많아요</h3>${bars(wd, wdn.map((t, i) => [i, t]), { h: 42, hi: wmax, unit: '요일별 썰 수' })}</section>
    <section class="bz-sec"><h3>근처 썰의 ${Math.round(cats[0][1] / list.length * 100)}%가 '${esc(cats[0][0])}'</h3>
      <div class="bz-stack">${cats.map(([k, n], i) => `<i style="flex:${n};background:${shades[Math.min(i, 6)]}"></i>`).join('')}</div>
      <div class="bz-legend">${cats.slice(0, 5).map(([k, n], i) => `<span><i style="background:${shades[Math.min(i, 6)]}"></i>${esc(k)} ${Math.round(n / list.length * 100)}%</span>`).join('')}</div></section>
    ${kw.length ? `<section class="bz-sec"><h3>손님 썰에 자주 나온 말</h3><div class="bz-kw">${kw.map(([w, n], i) => `<div><span>${esc(w)}</span><i style="width:${(n / kmax * 100).toFixed(0)}%;background:${i ? GREY : ACC}"></i><em>${n}</em></div>`).join('')}</div></section>` : ''}
    <section class="bz-sec"><h3>8주 동안 반경 안 썰</h3><svg class="bz-chart" viewBox="0 0 320 84" role="img" aria-label="주별 썰 수"><polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === 7 ? 4.5 : 2.5}" fill="${i === 7 ? ACC : INK}"/>`).join('')}<text x="12" y="82">8주 전</text><text x="308" y="82" text-anchor="end">이번 주 ${tr[7]}개</text></svg></section>
    <section class="bz-sec"><h3>썰이 몰린 곳</h3><div class="bz-list">${places.map(([pl, ps]) => `<button data-id="${esc(ps[0].id)}"><b>${esc(pl)}</b><em>썰 ${ps.length}개 · ${baseName()}에서 ${Math.round(distM(ps[0], sp))}m</em></button>`).join('')}</div></section>
    <p class="bz-small">${baseName()} 반경 ${rname(R)} 안 썰 ${list.length}개로 계산했어요${ex ? `(그중 ${ex}개는 시연용 예시 썰)` : ''}. 지도 위 육각 칸이 진할수록 썰이 많이 꽂힌 곳이고, 칸을 누르면 그 칸 썰만 봐요.</p>`;
}

/* ---------- 손님 썰(진짜 핀) ---------- */
function nearHtml(s) {
  const o = origin(s), list = filtered(o);
  if (!list.length) return '';
  return `<section class="bz-sec"><h3>손님 썰 ${list.length}개 <small>가게는 읽기만 해요</small></h3>
    <div class="bz-list">${list.slice(0, 40).map((p) => `<button data-id="${esc(p.id)}"><b>${esc(p.place)}</b><span>${esc(String(p.story || '').slice(0, 60))}</span><em>${p.example ? '<i class="bz-ex">예시</i>' : ''}${esc(catOf(p))} · ${Math.round(distM(p, o))}m · ${ago(p.createdAt)}</em></button>`).join('')}</div></section>`;
}
function bindNear() {
  el.querySelectorAll('.bz-list').forEach((l) => { l.onclick = (e) => { const b = e.target.closest('button[data-id]'); if (!b) return; if (b.dataset.id.startsWith('p_ex_')) return toast('시연용 예시 썰이라 지도에서 열리지 않아요'); const p = store.pin(b.dataset.id); if (p && opts.onOpenPin) { close(); opts.onOpenPin(p); } }; });
}

/* ---------- 광고 ---------- */
function adStatsHtml(s) {
  const now = Date.now();
  const mine = s.ads.slice().sort((a, b) => b.start - a.start);
  const rows = mine.map((a) => {
    const on = a.end > now, d = Math.floor((Math.min(now, a.end) - a.start) / 86400e3);
    return `<div class="bz-ad ${on ? '' : 'off'}"><div><b>${esc(a.text)}</b><em>반경 ${rname(a.radius)} · 하루 ${won(a.budget)}원 · ${on ? `${Math.ceil((a.end - now) / 86400e3)}일 남음` : '끝남'}</em><em>손님이 눌러 봄 ${won(a.clicks || 0)}번 · 길찾기 ${won(a.routes || 0)}번</em></div><span>${won(reach(a.budget, Math.min(d, a.days)))}<small>노출(예시)</small></span></div>`;
  }).join('');
  // 진행 중 광고의 날마다 노출(예시): 하루 예산 ÷ 단가를 근처 썰의 요일 분포로 나눠 그린다(가정)
  const live = mine.find((a) => a.end > now);
  let chart = '';
  let funnel = '';
  if (live) funnel = `<div class="bz-kpi"><div><b>${won(reach(live.budget, Math.min(Math.floor((now - live.start) / 86400e3), live.days)))}</b><span>노출(예시)</span></div><div><b>${won(live.clicks || 0)}</b><span>광고 눌러 봄</span></div><div><b>${won(live.routes || 0)}</b><span>길찾기 누름</span></div></div><p class="bz-small">눌러 봄·길찾기는 이 기기에서 실제로 센 수예요(시제품이라 서버 집계 없음).</p>`;
  if (live) {
    const wd = Array(7).fill(1); nearPins(s.shop).forEach((p) => wd[new Date(p.createdAt).getDay()]++);
    const tot = wd.reduce((a, b) => a + b, 0), per = reach(live.budget, 1);
    const days = Array.from({ length: live.days }, (_, i) => { const t = live.start + i * 86400e3; return t > now ? 0 : Math.round(per * 7 * wd[new Date(t).getDay()] / tot); });
    chart = `<section class="bz-sec"><h3>진행 중 광고, 날마다 노출(예시)</h3>${bars(days, days.map((_, i) => [i, i + 1 + '일']).filter((_, i) => live.days <= 7 || i % 2 === 0), { h: 70, hi: -2, unit: '날마다 노출' })}</section>`;
  }
  if (!mine.length) return `<div class="bz-sh"><b>내 광고</b><span>아직 없어요</span></div><div class="bz-empty">광고 핀을 만들면 근처 사람들 지도에<br>‘광고’ 표시가 붙은 가게 핀이 떠요.</div>`;
  return `<div class="bz-sh"><b>내 광고</b><span>${mine.filter((a) => a.end > now).length}개 진행 중</span></div>${funnel}${chart}<div class="bz-ads">${rows}</div>${live ? '<button class="bz-ghost" id="bz-see">사람들 지도에서 내 광고 보기</button>' : ''}`;
}
function adFormHtml(s) {
  return `<div class="bz-prev"><div class="adpin sm"><i>광고</i><b>${esc(cut(s.shop.name, 8))}</b></div><p>사람들 지도에는 ‘광고’ 표시와 가게 이름만 작게 떠요. 손님이 누르면 아래 한 줄·사진·길찾기 버튼이 담긴 광고 카드가 올라와요.</p></div>
    <label class="bz-f"><span>한 줄(40자)</span><input id="bz-text" maxlength="40" placeholder="예: 오늘 소개팅 끝났으면 창가 자리 비어 있어요"></label>
    <div class="bz-f"><span>대표 사진(선택, 1장)</span><label class="bz-phpick" id="bz-phl"><input type="file" accept="image/*" id="bz-ph" hidden><span id="bz-phs">사진 고르기</span></label></div>
    <div class="bz-f"><span>보일 반경</span><div class="bz-chips" id="bz-r">${RADII.map(([v, t], i) => `<button data-v="${v}" class="${i === 1 ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <div class="bz-f"><span>기간</span><div class="bz-chips" id="bz-d">${DAYS.map((v, i) => `<button data-v="${v}" class="${i === 1 ? 'on' : ''}">${v}일</button>`).join('')}</div></div>
    <div class="bz-f"><span>하루 예산</span><div class="bz-chips" id="bz-b">${BUDGET.map((v, i) => `<button data-v="${v}" class="${i === 1 ? 'on' : ''}">${won(v)}원</button>`).join('')}</div></div>
    <div class="bz-sum" id="bz-sum"></div>
    <button class="big" id="bz-go">광고 시작하기</button>
    <p class="bz-small">시제품이라 결제는 되지 않고 이 기기에만 저장돼요. 노출 수는 1,000번 노출에 ${won(CPM)}원으로 계산한 추정이에요.</p>`;
}
function bindAdStats(s) {
  // 사람들 지도로 나가 가게 자리(광고 핀)를 보여 준다
  const see = $('#bz-see');
  // 가게 주인이 미리 보는 것이라 눌러 봄 수에는 세지 않는다(preview)
  if (see) see.onclick = () => { const sp = s.shop; close(); opts.map?.()?.setView([sp.lat, sp.lng], 16); setTimeout(() => { const a = activeAd(); if (a) openAd(a, { preview: true, onNear: (p) => opts.map?.()?.setView([p.lat, p.lng], 17) }); }, 350); };
}
function bindAdForm(done) {
  const pick = { r: 500, d: 7, b: 10000 };
  const sum = () => { $('#bz-sum').innerHTML = `<span>총 ${won(pick.b * pick.d)}원</span><span>예상 노출 약 ${won(reach(pick.b, pick.d))}번</span>`; };
  [['#bz-r', 'r'], ['#bz-d', 'd'], ['#bz-b', 'b']].forEach(([sel, k]) => {
    $(sel).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; pick[k] = +b.dataset.v; el.querySelectorAll(sel + ' button').forEach((x) => x.classList.toggle('on', x === b)); sum(); };
  });
  let photo = null;
  $('#bz-ph').onchange = async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const lb = $('#bz-phs'); lb.textContent = '사진 줄이는 중…';
    try { photo = await prepareImage(f, 720); $('#bz-phl').style.backgroundImage = `url(${photo})`; $('#bz-phl').classList.add('has'); lb.textContent = '다른 사진'; }
    catch { photo = null; lb.textContent = '사진 고르기'; toast('이 사진은 열 수 없어요'); }
  };
  sum();
  $('#bz-go').onclick = () => {
    const text = $('#bz-text').value.trim(); if (!text) { toast('광고 한 줄을 적어 주세요'); $('#bz-text').focus(); return; }
    const st = load(), start = Date.now();
    const ad = { id: 'ad' + start, text, radius: pick.r, days: pick.d, budget: pick.b, start, end: start + pick.d * 86400e3, clicks: 0, routes: 0 };
    st.ads.push(photo ? { ...ad, photo } : ad);
    if (!save(st)) { st.ads[st.ads.length - 1] = ad; if (!save(st)) return toast('이 기기 저장 공간이 가득 찼어요'); toast('사진이 커서 빼고 저장했어요'); }
    done(); toast('광고를 시작했어요(시제품: 결제 없음)');
  };
}

/* ---------- 내 가게 ---------- */
function shopHtml(s) {
  const sp = s.shop;
  return `<div class="bz-sh"><b>손님에게 보이는 가게 카드</b></div>
    <div class="bz-pcard"><span class="bz-av">${esc(Array.from(sp.name)[0])}</span><b>${esc(sp.name)}</b><em>${esc(sp.kind)}${sp.area ? ' · ' + esc(sp.area) : ''}</em><p>${esc(sp.line || '한 줄 소개가 아직 없어요')}</p><span class="bz-tag">근처 썰 ${nearPins(sp, 500).length}개</span></div>
    <label class="bz-f"><span>한 줄 소개</span><input id="bz-line2" maxlength="30" value="${esc(sp.line || '')}"></label>
    <button class="big" id="bz-save">저장하기</button>
    <button class="bz-ghost danger" id="bz-del">가게 지우기</button>
    ${sp.demo ? '<p class="bz-small">지금은 예시 가게예요. 지우면 내 가게를 새로 등록할 수 있어요.</p>' : ''}`;
}
function bindShop(shut) {
  $('#bz-save').onclick = () => { const st = load(); st.shop.line = $('#bz-line2').value.trim(); save(st); shut(); home(); toast('저장했어요'); };
  $('#bz-del').onclick = () => { save({ shop: null, ads: [] }); opts.map?.()?.clearGroup('biz'); mode = 'area'; setup(); toast('가게를 지웠어요'); };
}
