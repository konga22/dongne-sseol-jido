// 얍 비즈니스: 같은 앱이 버튼 하나로 '가게 사장님 화면'으로 바뀐다(당근 비즈니스처럼).
// 사용자 지시(2026-12-16): "얍 비즈니스를 누르면 UI/UX가 비즈니스로 바뀐다. 우리는 썰로 사람들 데이터를 모으고,
// 그걸 이용한 비즈니스 페이지가 따로 있어야 한다. 데이터로 할 수 있는 걸 시각화로 제공한다."
// 그래서: 지도는 그대로 두고 썰 핀 대신 '썰이 몰린 곳' 육각 칸 + 가게 반경 고리를 깔고,
// 아래 패널은 상권(그래프) · 손님 썰 · 광고 · 내 가게. 그래프는 전부 지금 지도에 있는 진짜 썰로 계산한다.
// 시제품: 가게·광고는 이 기기에만 저장(서버 표 없음), 결제 없음. 광고 노출 수만 '예시'로 밝힌다.
import { store } from './store.js';
import { $, esc, ago, toast } from './ui.js';
import { distM } from './geo.js';
import { normCat } from './cats.js';

const KEY = 'dss:v1:biz';
const KINDS = ['카페', '식당', '술집', '디저트', '옷·소품', '학원·스터디', '기타'];
const RADII = [[300, '300m'], [500, '500m'], [1000, '1km']];
const DAYS = [3, 7, 14];
const BUDGET = [5000, 10000, 30000];
const CPM = 3000;        // 1,000번 노출에 3,000원(가정)
const DEMO = { name: '오후세시 커피', kind: '카페', line: '한강공원 가는 길, 창가 자리 많은 작은 카페', lat: 37.5556, lng: 126.8988, area: '망원동', demo: true };
const ACC = '#FF2E5B', GREY = '#D5D8DE', INK = '#111317';

let el = null, tab = 'area', opts = {}, R = 500;
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { shop: null, ads: [] }; } catch { return { shop: null, ads: [] }; } };
const save = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const won = (n) => n.toLocaleString('ko-KR');
const reach = (budget, days) => Math.round(budget / CPM * 1000) * days;
export const bizOn = () => document.documentElement.dataset.biz === '1';
const rname = (r) => (r >= 1000 ? r / 1000 + 'km' : r + 'm');

function nearPins(shop, r = R) {
  return store.pins().filter((p) => !store.isHidden(p) && distM(p, shop) <= r && !(p.expiresAt && p.expiresAt < Date.now()))
    .sort((a, b) => distM(a, shop) - distM(b, shop));
}
// 일반 지도에 띄울 광고 핀(이 기기에서 만든 진행 중 광고 하나). map.js가 부른다
export function activeAd() {
  const s = load(); if (!s.shop) return null;
  const now = Date.now(); const a = s.ads.filter((x) => x.end > now).sort((x, y) => y.start - x.start)[0];
  return a ? { ...a, shop: s.shop } : null;
}

export function openBiz(o = {}) {
  opts = o;
  if (!el) {
    el = document.createElement('section');
    el.id = 'biz'; el.setAttribute('aria-label', '얍 비즈니스');
    $('#phone').appendChild(el);
    // 위 띠·아래 패널에서 시작한 누름이 지도로 새지 않게(가운데 빈 곳은 지도를 그대로 움직인다)
    ['click', 'mousedown', 'touchstart', 'pointerdown', 'wheel', 'dblclick'].forEach((t) => el.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
  }
  tab = 'area'; document.documentElement.dataset.biz = '1'; el.classList.add('open');
  draw(); focusShop();
}
function close() {
  el.classList.remove('open'); delete document.documentElement.dataset.biz;
  opts.map?.()?.clearGroup('biz');
  opts.onClose && opts.onClose();
}
function focusShop() {
  const s = load(), m = opts.map?.(); if (!m) return;
  if (s.shop) m.offsetView(s.shop.lat, s.shop.lng, matchMedia('(min-width:1024px)').matches ? .5 : .24, R >= 1000 ? 14 : R >= 500 ? 15 : 16, false);
  drawMap();
}

/* ---------- 지도: 썰이 몰린 곳(육각 칸) + 가게 + 반경 고리 ---------- */
export function drawMap() {
  const m = opts.map?.(); if (!m || !bizOn()) return;
  m.clearGroup('pins'); m.clearGroup('biz');
  const s = load(); if (!s.shop) return;
  const sp = s.shop, cos = Math.cos(sp.lat * Math.PI / 180);
  const p0 = m.latLngToContainerPoint([sp.lat, sp.lng]), p1 = m.latLngToContainerPoint([sp.lat, sp.lng + 100 / (111320 * cos)]);
  const pxm = Math.abs(p1.x - p0.x) / 100;       // 1m가 몇 px인지
  const S = R >= 1000 ? 120 : R >= 500 ? 80 : 55;  // 육각 칸 크기(m, 가운데에서 꼭짓점까지)
  const cells = new Map();
  for (const p of nearPins(sp, R)) {
    const x = (p.lng - sp.lng) * 111320 * cos, y = (p.lat - sp.lat) * 111320;
    const q = (Math.sqrt(3) / 3 * x - y / 3) / S, r = (2 / 3 * y) / S;      // 뾰족한 위 육각, 축 좌표(y는 북쪽이 +)
    let rx = Math.round(q), rz = Math.round(r); const ry = Math.round(-q - r);
    const dx = Math.abs(rx - q), dz = Math.abs(rz - r), dy = Math.abs(ry + q + r);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (!(dy > dz)) rz = -rx - ry;
    const k = rx + ',' + rz; cells.set(k, (cells.get(k) || 0) + 1);
  }
  const max = Math.max(1, ...cells.values());
  const w = Math.sqrt(3) * S * pxm, h = 2 * S * pxm;
  for (const [k, n] of cells) {
    const [q, r] = k.split(',').map(Number);
    const x = S * Math.sqrt(3) * (q + r / 2), y = S * 1.5 * r;
    m.addOverlay({ lat: sp.lat + y / 111320, lng: sp.lng + x / (111320 * cos), group: 'biz', w, h, ax: w / 2, ay: h / 2, z: 2,
      html: `<div class="bzhex" style="width:${w.toFixed(1)}px;height:${h.toFixed(1)}px;--a:${(.22 + .6 * n / max).toFixed(2)}">${w > 26 ? `<b>${n}</b>` : ''}</div>` });
  }
  const d = 2 * R * pxm;
  m.addOverlay({ lat: sp.lat, lng: sp.lng, group: 'biz', w: d, h: d, ax: d / 2, ay: d / 2, z: 1, html: `<div class="bzring" style="width:${d}px;height:${d}px"><span>${rname(R)}</span></div>` });
  m.addOverlay({ lat: sp.lat, lng: sp.lng, group: 'biz', w: 140, h: 40, ax: 70, ay: 40, z: 30, html: `<div class="bzshop"><b>${esc(sp.name)}</b></div>` });
}

function draw() {
  const s = load();
  const top = `<div class="bz-top"><b class="bz-wm">얍<i>비즈니스</i></b><button id="bz-x">얍으로 돌아가기</button></div>`;
  if (!s.shop) { el.innerHTML = top + `<div class="bz-sheet tall"><div class="bz-body">${setupHtml()}</div></div>`; bindSetup(); }
  else {
    el.innerHTML = top + `<div class="bz-sheet"><div class="bz-body" id="bz-body">${({ area: areaHtml, near: nearHtml, ad: adHtml, shop: shopHtml })[tab](s)}</div>
      <nav class="bz-tabs">${[['area', '상권'], ['near', '손님 썰'], ['ad', '광고'], ['shop', '내 가게']].map(([k, t]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</nav></div>`;
    el.querySelector('.bz-tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { tab = b.dataset.t; draw(); } };
    ({ area: bindArea, near: bindNear, ad: bindAd, shop: bindShop })[tab](s);
  }
  $('#bz-x').onclick = close;
}

/* ---------- 처음: 가게 등록 ---------- */
function setupHtml() {
  return `<h2 class="bz-h">우리 가게 근처에서<br>어떤 이야기가 쌓이는지 보세요</h2>
    <p class="bz-p">얍에는 동네 사람들이 직접 꽂은 썰이 쌓여요. 가게를 등록하면 그 썰로 근처 상권(언제·무슨 이야기·어디에 몰리는지)을 그래프로 보고, ‘광고’ 표시 핀을 반경 안에 띄울 수 있어요.</p>
    <label class="bz-f"><span>가게 이름</span><input id="bz-name" maxlength="20" placeholder="예: 오후세시 커피"></label>
    <div class="bz-f"><span>업종</span><div class="bz-chips" id="bz-kind">${KINDS.map((k, i) => `<button data-k="${k}" class="${i === 0 ? 'on' : ''}">${k}</button>`).join('')}</div></div>
    <label class="bz-f"><span>한 줄 소개</span><input id="bz-line" maxlength="30" placeholder="손님에게 보일 한 줄(30자)"></label>
    <p class="bz-small">가게 위치는 지금 지도 가운데로 정해요.</p>
    <button class="big" id="bz-make">가게 등록하기</button>
    <button class="bz-ghost" id="bz-demo">예시 가게로 둘러보기</button>
    <p class="bz-small">시제품이라 가게와 광고는 이 기기에만 저장되고 결제는 되지 않아요.</p>`;
}
function bindSetup() {
  let kind = KINDS[0];
  $('#bz-kind').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; kind = b.dataset.k; el.querySelectorAll('#bz-kind button').forEach((x) => x.classList.toggle('on', x === b)); };
  $('#bz-make').onclick = () => {
    const name = $('#bz-name').value.trim(); if (!name) { toast('가게 이름을 적어 주세요'); $('#bz-name').focus(); return; }
    const c = (opts.center && opts.center()) || DEMO;
    save({ shop: { name, kind, line: $('#bz-line').value.trim(), lat: c.lat, lng: c.lng, area: '' }, ads: [] }); tab = 'area'; draw(); focusShop(); toast('가게를 등록했어요');
  };
  $('#bz-demo').onclick = () => {
    const end = Date.now() + 4 * 86400e3;
    // 예시 가게는 지금 보는 지도 가운데에 둔다. 가운데 근처에 썰이 3개 미만이면 썰이 가장 몰린 핀 자리로 옮긴다(그래프가 바로 그려지게)
    let c = (opts.center && opts.center()) || DEMO;
    if (nearPins(c, 500).length < 3) {
      const all = store.pins().filter((p) => !store.isHidden(p));
      const best = all.map((p) => [p, nearPins(p, 500).length]).sort((x, y) => y[1] - x[1])[0];
      if (best && best[1] >= 3) c = { lat: best[0].lat + .0004, lng: best[0].lng + .0004 };
    }
    save({ shop: { ...DEMO, lat: c.lat, lng: c.lng, area: c === DEMO ? DEMO.area : '' }, ads: [{ id: 'demo-ad', text: '오늘 소개팅 끝났으면 창가 자리 비어 있어요', radius: 500, days: 7, budget: 10000, start: end - 7 * 86400e3, end, demo: true }] });
    tab = 'area'; draw(); focusShop();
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
const radChips = () => `<div class="bz-chips" id="bz-rr">${RADII.map(([v, t]) => `<button data-v="${v}" class="${v === R ? 'on' : ''}">반경 ${t}</button>`).join('')}</div>`;
function areaHtml(s) {
  const sp = s.shop, list = nearPins(sp), now = Date.now();
  if (!list.length) return `${radChips()}<div class="bz-empty">반경 안에 아직 썰이 없어요.<br>반경을 넓히거나, 가게 앞에서 손님에게 얍을 알려 보세요.</div>`;
  const wk = list.filter((p) => now - p.createdAt < 7 * 86400e3).length;
  const likes = list.reduce((n, p) => n + (p.likes || 0), 0);
  const hr = Array(24).fill(0); list.forEach((p) => hr[new Date(p.createdAt).getHours()]++);
  let bi = 0, bs = -1; for (let i = 0; i < 24; i++) { const v = hr[i] + hr[(i + 1) % 24] + hr[(i + 2) % 24]; if (v > bs) { bs = v; bi = i; } }
  const hname = (x) => (x < 6 ? '새벽' : x < 12 ? '오전' : x < 18 ? '오후' : '저녁');
  const wd = Array(7).fill(0); list.forEach((p) => wd[(new Date(p.createdAt).getDay() + 6) % 7]++);
  const wdn = ['월', '화', '수', '목', '금', '토', '일'], wmax = wd.indexOf(Math.max(...wd));
  const cat = new Map(); list.forEach((p) => { const k = p.kind === '지금' ? '스냅' : normCat(p.emotion); cat.set(k, (cat.get(k) || 0) + 1); });
  const cats = [...cat].sort((a, b) => b[1] - a[1]);
  const shades = [ACC, '#3A3F48', '#7A818D', '#A9AEB8', '#CDD1D7', '#E4E6EA', '#EFF0F2'];
  const tr = Array(8).fill(0); list.forEach((p) => { const k = Math.floor((now - p.createdAt) / (7 * 86400e3)); if (k < 8) tr[7 - k]++; });
  const tmax = Math.max(1, ...tr), pts = tr.map((v, i) => [(i / 7 * 296 + 12).toFixed(1), (66 - v / tmax * 56).toFixed(1)]);
  const kw = words(list), kmax = kw.length ? kw[0][1] : 1;
  const places = [...list.reduce((m, p) => m.set(p.place, (m.get(p.place) || []).concat(p)), new Map())].sort((a, b) => b[1].length - a[1].length).slice(0, 3);
  return `${radChips()}
    <div class="bz-kpi"><div><b>${list.length}</b><span>반경 안 썰</span></div><div><b>${wk}</b><span>최근 7일</span></div><div><b>${likes}</b><span>공감</span></div></div>
    <section class="bz-sec"><h3>${hname(bi)} ${bi % 12 || 12}시~${(bi + 3) % 12 || 12}시에 썰이 가장 많이 꽂혀요</h3>${bars(hr, [[0, '0시'], [6, '6시'], [12, '12시'], [18, '18시'], [23, '23시']], { hi: -2, unit: '시간대별 썰 수' })}</section>
    <section class="bz-sec"><h3>${wdn[wmax]}요일에 가장 많아요</h3>${bars(wd, wdn.map((t, i) => [i, t]), { h: 60, hi: wmax, unit: '요일별 썰 수' })}</section>
    <section class="bz-sec"><h3>근처 썰의 ${Math.round(cats[0][1] / list.length * 100)}%가 '${esc(cats[0][0])}'</h3>
      <div class="bz-stack">${cats.map(([k, n], i) => `<i style="flex:${n};background:${shades[Math.min(i, 6)]}"></i>`).join('')}</div>
      <div class="bz-legend">${cats.slice(0, 5).map(([k, n], i) => `<span><i style="background:${shades[Math.min(i, 6)]}"></i>${esc(k)} ${Math.round(n / list.length * 100)}%</span>`).join('')}</div></section>
    ${kw.length ? `<section class="bz-sec"><h3>손님 썰에 자주 나온 말</h3><div class="bz-kw">${kw.map(([w, n], i) => `<div><span>${esc(w)}</span><i style="width:${(n / kmax * 100).toFixed(0)}%;background:${i ? GREY : ACC}"></i><em>${n}</em></div>`).join('')}</div></section>` : ''}
    <section class="bz-sec"><h3>8주 동안 반경 안 썰</h3><svg class="bz-chart" viewBox="0 0 320 84" role="img" aria-label="주별 썰 수"><polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === 7 ? 4.5 : 2.5}" fill="${i === 7 ? ACC : INK}"/>`).join('')}<text x="12" y="82">8주 전</text><text x="308" y="82" text-anchor="end">이번 주 ${tr[7]}개</text></svg></section>
    <section class="bz-sec"><h3>썰이 몰린 곳</h3><div class="bz-list">${places.map(([pl, ps]) => `<button data-id="${esc(ps[0].id)}"><b>${esc(pl)}</b><em>썰 ${ps.length}개 · 가게에서 ${Math.round(distM(ps[0], sp))}m</em></button>`).join('')}</div></section>
    <p class="bz-small">지금 지도에 있는 썰 ${list.length}개로 계산했어요. 지도 위 육각 칸이 진할수록 썰이 많이 꽂힌 곳이에요.</p>`;
}
function bindArea() {
  $('#bz-rr').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; R = +b.dataset.v; draw(); focusShop(); };
  bindNear();
}

/* ---------- 손님 썰(진짜 핀) ---------- */
function nearHtml(s) {
  const list = nearPins(s.shop);
  return `<h2 class="bz-h2">우리 가게 근처 썰 <small>반경 ${rname(R)} · ${list.length}개</small></h2>
    <p class="bz-small">동네 사람들이 직접 꽂은 썰이에요. 가게는 읽기만 하고, 썰에 광고 댓글을 달 수는 없어요.</p>
    <div class="bz-list">${list.length ? list.slice(0, 40).map((p) => `<button data-id="${esc(p.id)}"><b>${esc(p.place)}</b><span>${esc(String(p.story || '').slice(0, 60))}</span><em>${p.kind === '지금' ? '스냅' : esc(normCat(p.emotion))} · ${Math.round(distM(p, s.shop))}m · ${ago(p.createdAt)}</em></button>`).join('')
      : '<div class="bz-empty">아직 근처에 꽂힌 썰이 없어요.</div>'}</div>`;
}
function bindNear() {
  el.querySelectorAll('.bz-list').forEach((l) => { l.onclick = (e) => { const b = e.target.closest('button[data-id]'); if (!b) return; const p = store.pin(b.dataset.id); if (p && opts.onOpenPin) { close(); opts.onOpenPin(p); } }; });
}

/* ---------- 광고 ---------- */
function adHtml(s) {
  const now = Date.now();
  const mine = s.ads.slice().sort((a, b) => b.start - a.start);
  const rows = mine.map((a) => {
    const on = a.end > now, d = Math.floor((Math.min(now, a.end) - a.start) / 86400e3);
    return `<div class="bz-ad ${on ? '' : 'off'}"><div><b>${esc(a.text)}</b><em>반경 ${rname(a.radius)} · 하루 ${won(a.budget)}원 · ${on ? `${Math.ceil((a.end - now) / 86400e3)}일 남음` : '끝남'}</em></div><span>${won(reach(a.budget, Math.min(d, a.days)))}<small>노출(예시)</small></span></div>`;
  }).join('');
  // 진행 중 광고의 날마다 노출(예시): 하루 예산 ÷ 단가를 근처 썰의 요일 분포로 나눠 그린다(가정)
  const live = mine.find((a) => a.end > now);
  let chart = '';
  if (live) {
    const wd = Array(7).fill(1); nearPins(s.shop).forEach((p) => wd[new Date(p.createdAt).getDay()]++);
    const tot = wd.reduce((a, b) => a + b, 0), per = reach(live.budget, 1);
    const days = Array.from({ length: live.days }, (_, i) => { const t = live.start + i * 86400e3; return t > now ? 0 : Math.round(per * 7 * wd[new Date(t).getDay()] / tot); });
    chart = `<section class="bz-sec"><h3>진행 중 광고, 날마다 노출(예시)</h3>${bars(days, days.map((_, i) => [i, i + 1 + '일']).filter((_, i) => live.days <= 7 || i % 2 === 0), { h: 70, hi: -2, unit: '날마다 노출' })}</section>`;
  }
  return `${chart}${rows ? `<h2 class="bz-h2">내 광고</h2><div class="bz-ads">${rows}</div>${live ? '<button class="bz-ghost" id="bz-see">사람들 지도에서 내 광고 보기</button>' : ''}` : ''}
    <h2 class="bz-h2">광고 핀 만들기</h2>
    <div class="bz-prev"><div class="adpin"><i>광고</i><b>${esc(s.shop.name)}</b><span id="bz-pl">한 줄을 적으면 여기 보여요</span></div><p>사람들 지도에는 이렇게 보여요. 썰 핀과 섞이지 않게 늘 ‘광고’ 표시가 붙어요.</p></div>
    <label class="bz-f"><span>한 줄(40자)</span><input id="bz-text" maxlength="40" placeholder="예: 오늘 소개팅 끝났으면 창가 자리 비어 있어요"></label>
    <div class="bz-f"><span>보일 반경</span><div class="bz-chips" id="bz-r">${RADII.map(([v, t], i) => `<button data-v="${v}" class="${i === 1 ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    <div class="bz-f"><span>기간</span><div class="bz-chips" id="bz-d">${DAYS.map((v, i) => `<button data-v="${v}" class="${i === 1 ? 'on' : ''}">${v}일</button>`).join('')}</div></div>
    <div class="bz-f"><span>하루 예산</span><div class="bz-chips" id="bz-b">${BUDGET.map((v, i) => `<button data-v="${v}" class="${i === 1 ? 'on' : ''}">${won(v)}원</button>`).join('')}</div></div>
    <div class="bz-sum" id="bz-sum"></div>
    <button class="big" id="bz-go">광고 시작하기</button>
    <p class="bz-small">시제품이라 결제는 되지 않고 이 기기에만 저장돼요. 노출 수는 1,000번 노출에 ${won(CPM)}원으로 계산한 추정이에요.</p>`;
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
  const see = $('#bz-see');
  if (see) see.onclick = () => { const sp = s.shop; close(); opts.map?.()?.setView([sp.lat, sp.lng], 16); };
}

/* ---------- 내 가게 ---------- */
function shopHtml(s) {
  const sp = s.shop;
  return `<h2 class="bz-h2">손님에게 보이는 가게 카드</h2>
    <div class="bz-pcard"><span class="bz-av">${esc(Array.from(sp.name)[0])}</span><b>${esc(sp.name)}</b><em>${esc(sp.kind)}${sp.area ? ' · ' + esc(sp.area) : ''}</em><p>${esc(sp.line || '한 줄 소개가 아직 없어요')}</p><span class="bz-tag">근처 썰 ${nearPins(sp, 500).length}개</span></div>
    <label class="bz-f"><span>한 줄 소개</span><input id="bz-line2" maxlength="30" value="${esc(sp.line || '')}"></label>
    <button class="big" id="bz-save">저장하기</button>
    <button class="bz-ghost danger" id="bz-del">가게 지우기</button>
    ${sp.demo ? '<p class="bz-small">지금은 예시 가게예요. 지우면 내 가게를 새로 등록할 수 있어요.</p>' : ''}`;
}
function bindShop() {
  $('#bz-save').onclick = () => { const st = load(); st.shop.line = $('#bz-line2').value.trim(); save(st); draw(); toast('저장했어요'); };
  $('#bz-del').onclick = () => { save({ shop: null, ads: [] }); opts.map?.()?.clearGroup('biz'); tab = 'area'; draw(); toast('가게를 지웠어요'); };
}
