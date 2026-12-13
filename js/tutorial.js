// 처음 연 사람에게 한 번만 보여 주는 사용법(4장). 손가락으로 넘기고, 건너뛸 수 있다. 내 정보의 '사용법 다시 보기'로 다시 연다.
import { $, esc, LIVE_NAME } from './ui.js';
import { pinSvg } from './pins.js';
import { LIVE_HOURS } from './live.js';

// 사용법 두 벌: 기본(처음 연 때 한 번) / 스냅 전용(스냅을 처음 누를 때 한 번). 저장을 못 하는 환경이면 계속 뜨지 않게 본 것으로 친다.
const K = { base: 'dss:v1:tutorial', snap: 'dss:v1:tutorial-snap', hint: 'dss:v1:snaphint' };
const seen = (k) => { try { return localStorage.getItem(K[k]) === '1'; } catch { return true; } };
const mark = (k) => { try { localStorage.setItem(K[k], '1'); } catch { /* 못 적어도 이번 한 번은 닫힌다 */ } };
export const tutorialSeen = () => seen('base');
export const snapTutorialSeen = () => seen('snap');

const BASE = [
  { art: `<div class="t-map"><i></i><i></i><i></i><span class="t-pin">${pinSvg('썰')}</span><span class="t-tag">시흥대로268번길 · 강아지</span></div>`,
    h: '지도에 꽂힌 핀은<br>동네에 남은 추억 썰이에요', p: '핀을 눌러 그 동네 사람이 남긴 이야기를 읽어 보세요. 먹색 핀은 친구가 남긴 핀이에요.' },
  { art: '<div class="t-map"><i></i><i></i><i></i><span class="t-cross"></span><span class="t-btn">+ 여기에 썰 꽂기</span></div>',
    h: '지도 가운데에 내 썰을 꽂아요', p: '카카오로 로그인하면 올릴 수 있어요. 이름 없이 익명으로 올릴 수도 있어요.' },
  { art: `<div class="t-map dark"><i></i><i></i><i></i><span class="t-live"><b></b><em>${LIVE_HOURS}시간 남음</em></span></div>`,
    h: `${LIVE_NAME}은 지금 이 순간의 사진이에요`, p: '내 근처에서 방금 찍은 사진이 지도에 잠깐 남아요.' },
  { art: '<div class="t-talk"><span class="t-bubble">여기 아직도 있네요</span><span class="t-heart"><svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg></span></div>',
    h: '핀마다 댓글 한 줄, 하트 한 번', p: '로그인하면 마음에 남은 핀에 댓글과 좋아요를 남길 수 있어요.' },
];
const SNAP = [
  { art: '<div class="t-map dark"><i></i><i></i><i></i><span class="t-cam"><b></b></span></div>',
    h: '그 자리에서 바로 찍은 사진만', p: '앨범 사진은 올릴 수 없어요. 지금 서 있는 곳에서 찍어야 해요.' },
  { art: `<div class="t-map dark"><i></i><i></i><i></i><span class="t-live"><b></b><em>${LIVE_HOURS}시간 남음</em></span></div>`,
    h: `${LIVE_HOURS}시간 뒤에는 사라져요`, p: '핀에 남은 시간이 보여요. 사라질 때가 가까워지면 눈에 띄게 바뀌어요.' },
  { art: `<div class="t-map dark"><i></i><i></i><i></i><span class="t-tabs"><u>추억 썰</u><u class="on">${LIVE_NAME}</u></span><span class="t-btn">+ ${LIVE_NAME} 찍기</span></div>`,
    h: `내 근처 ${LIVE_NAME}은 위에서 봐요`, p: `위쪽 ${LIVE_NAME} 탭에서 근처 사진을 보고, 아래 버튼으로 내가 찍어요.` },
];

// ---------- 홈 화면에 추가(앱처럼 쓰기) 안내: 직접 그린 선 그림 + 포인트색 동그라미. 이미 홈 화면 앱이거나 PC·인앱 브라우저면 넣지 않는다 ----------
const UA = () => navigator.userAgent, INAPP = /KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp|DaumApps|Line\/|; wv\)|FB_IAB/i;
export function installKind() {
  if (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches) return null;
  const u = UA(); if (INAPP.test(u)) return null;
  if (/iPhone|iPod/.test(u) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(u)) return 'ios';
  if (/Android/.test(u) && /Chrome\//.test(u) && !/SamsungBrowser|EdgA|OPR\//.test(u)) return 'android';
  return null;
}
const G = '#D5D8DE', GF = '#F4F5F7', GB = '#C4C8D0';
const svg = (inner) => `<svg class="t-svg" viewBox="0 0 320 300" role="img" aria-hidden="true">${inner}</svg>`;
const frame = `<rect x="80" y="8" width="160" height="284" rx="26" fill="${GF}" stroke="${G}" stroke-width="2"/>`;
const bars = (y) => [0, 1, 2].map((i) => `<rect x="100" y="${y + i * 16}" width="${i === 1 ? 90 : 120}" height="8" rx="4" fill="${GB}"/>`).join('');
const ring = (x, y, w, h, r) => `<rect class="ac" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const sheetRow = (y, label) => label
  ? `<rect x="102" y="${y + 8}" width="24" height="24" rx="6" fill="${GF}" stroke="${G}" stroke-width="2"/><path d="M114 ${y + 14}v12M108 ${y + 20}h12" stroke="#111317" stroke-width="2.4" stroke-linecap="round"/><text x="132" y="${y + 25}" font-size="12.5" font-weight="700" fill="#111317">${label}</text>`
  : `<rect x="104" y="${y + 6}" width="28" height="28" rx="7" fill="${GF}"/><rect x="144" y="${y + 16}" width="${60 + (y % 3) * 14}" height="8" rx="4" fill="${GB}"/>`;
const ART = {
  iosShare: svg(`${frame}${bars(40)}<rect x="100" y="104" width="120" height="70" rx="12" fill="#E3EBDD"/><rect x="88" y="238" width="144" height="42" rx="21" fill="#fff" stroke="${G}" stroke-width="2"/>
    <path d="M110 259l-6 6 6 6" fill="none" stroke="${GB}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M153 262v11h14v-11M160 267v-14M155 258l5-5 5 5" fill="none" stroke="#111317" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="192" y="254" width="12" height="12" rx="3" fill="none" stroke="${GB}" stroke-width="2.4"/><rect x="212" y="254" width="12" height="12" rx="3" fill="none" stroke="${GB}" stroke-width="2.4"/>
    <circle class="ac" cx="160" cy="259" r="19"/>`),
  iosMenu: svg(`${frame}<rect x="92" y="60" width="136" height="224" rx="20" fill="#fff" stroke="${G}" stroke-width="2"/><rect x="144" y="68" width="32" height="5" rx="2.5" fill="${GB}"/>
    ${sheetRow(84)}${sheetRow(126)}${sheetRow(168, '홈 화면에 추가')}${sheetRow(210)}${ring(98, 166, 124, 44, 12)}`),
  home: svg(`${frame}${[0, 1, 2].map((r) => [0, 1, 2].map((c) => (r === 1 && c === 1) ? '' : `<rect x="${100 + c * 44}" y="${48 + r * 62}" width="36" height="36" rx="9" fill="${G}"/>`).join('')).join('')}
    <rect x="144" y="110" width="36" height="36" rx="9" class="icon"/><text x="162" y="135" text-anchor="middle" font-size="18" font-weight="800" class="icont">얍</text><circle class="ac" cx="162" cy="128" r="30"/>
    <rect x="100" y="238" width="120" height="38" rx="19" fill="#fff" stroke="${G}" stroke-width="2"/>`),
  chrome: svg(`${frame}<rect x="90" y="20" width="140" height="34" rx="17" fill="#fff" stroke="${G}" stroke-width="2"/><rect x="104" y="33" width="70" height="8" rx="4" fill="${GB}"/>
    <circle cx="211" cy="31" r="2.6" fill="#111317"/><circle cx="211" cy="37" r="2.6" fill="#111317"/><circle cx="211" cy="43" r="2.6" fill="#111317"/>${bars(80)}<rect x="100" y="146" width="120" height="70" rx="12" fill="#E3EBDD"/><circle class="ac" cx="211" cy="37" r="20"/>`),
  chromeMenu: svg(`${frame}<rect x="108" y="18" width="126" height="168" rx="14" fill="#fff" stroke="${G}" stroke-width="2"/>
    ${[0, 1, 3, 4].map((i) => `<rect x="120" y="${36 + i * 30}" width="${70 + (i % 2) * 20}" height="8" rx="4" fill="${GB}"/>`).join('')}<text x="120" y="${36 + 2 * 30 + 8}" font-size="13" font-weight="700" fill="#111317">홈 화면에 추가</text>${ring(112, 86, 118, 34, 10)}`),
};
function installSlides() {
  const k = installKind(); if (!k) return [];
  const home = { art: ART.home, h: '홈 화면에 얍이 생겨요', p: '앱처럼 바로 열려요. 설치도 가입도 필요 없어요.' };
  if (k === 'ios') return [
    { art: ART.iosShare, h: '공유 버튼을 눌러요', p: '사파리 아래 막대에 있어요. ⋯ 버튼 안에 있을 수도 있어요.' },
    { art: ART.iosMenu, h: '홈 화면에 추가를 골라요', p: '메뉴를 위로 올리면 나와요. 추가를 누르면 끝이에요.' }, home];
  return [
    { art: ART.chrome, h: '⋮ 버튼을 눌러요', p: '크롬 오른쪽 위에 있어요.' },
    { art: ART.chromeMenu, h: '홈 화면에 추가를 골라요', p: '추가를 누르면 끝이에요.' }, home];
}

let el = null, idx = 0, onDone = null, deck = BASE, deckKey = 'base', then = null;
function build() {
  el = $('#tut');
  if (el) return;
  el = document.createElement('section'); el.id = 'tut'; el.className = 'full-panel'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '사용법');
  el.innerHTML = '<button class="t-skip" id="tut-skip">건너뛰기</button><div class="t-slides" id="tut-sl"></div><div class="t-dots" id="tut-dots" aria-hidden="true"></div><button class="big t-next" id="tut-next">다음</button>';
  $('#phone').appendChild(el);
  const sl = $('#tut-sl');
  let lock = 0;   // '다음'으로 넘기는 동안(부드럽게 스크롤 중)에는 스크롤 위치로 쪽 번호를 되돌리지 않는다
  sl.addEventListener('scroll', () => { if (Date.now() < lock) return; const i = Math.round(sl.scrollLeft / sl.clientWidth); if (i !== idx) show(i); }, { passive: true });
  $('#tut-next').onclick = () => {
    if (idx >= deck.length - 1) return close(true);
    const n = idx + 1; show(n); lock = Date.now() + 700;
    sl.scrollTo({ left: n * sl.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  $('#tut-skip').onclick = () => close(false);
  addEventListener('keydown', (e) => { if (el.classList.contains('open') && e.key === 'Escape') close(false); });
}
function show(i) { idx = i; [...$('#tut-dots').children].forEach((d, k) => d.classList.toggle('on', k === i)); $('#tut-next').textContent = i === deck.length - 1 ? '시작하기' : '다음'; }
// finished: 마지막 장의 '시작하기'로 끝냈는지(건너뛰기와 구분)
function close(finished) {
  if (!el || !el.classList.contains('open')) return;
  el.classList.remove('open'); mark(deckKey);
  const f = onDone, nx = then; onDone = null; then = null;
  if (finished && nx) return nx();   // 다시 보기: 기본 다음에 스냅
  f && f(finished);
}
function openDeck(key, slides, done, next) {
  build(); deck = slides; deckKey = key; onDone = done || null; then = next || null; el.classList.add('open');
  $('#tut-sl').innerHTML = slides.map((s, i) => `<article aria-label="${i + 1}/${slides.length}"><div class="t-art">${s.art}</div><h2>${s.h}</h2><p>${esc(s.p)}</p></article>`).join('');
  $('#tut-dots').innerHTML = slides.map(() => '<i></i>').join('');
  const sl = $('#tut-sl'); sl.scrollLeft = 0; show(0); setTimeout(() => $('#tut-next').focus({ preventScroll: true }), 50);
}
// done(finished): 닫힌 뒤 부른다. all=true 면 기본을 끝까지 본 뒤 스냅 사용법도 이어서 보여 준다(내 정보 '사용법 다시 보기').
export const openTutorial = (done, all) => openDeck('base', BASE.concat(installSlides()), done, all ? () => openDeck('snap', SNAP, done) : null);
export const openSnapTutorial = (done) => openDeck('snap', SNAP, done);
export const tutorialOpen = () => !!el && el.classList.contains('open');

/* ---------- 상단 '스냅' 버튼 강조(기본 사용법을 끝까지 본 뒤 한 번) ---------- */
export const snapHintSeen = () => seen('hint');
export function showSnapHint() {
  const btn = $('#mode [data-m="지금"]'); if (!btn || seen('hint') || seen('snap')) return;
  mark('hint');
  const ph = $('#phone').getBoundingClientRect(), r = btn.getBoundingClientRect(), pad = 5;
  const o = document.createElement('div'); o.id = 'snaphint'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', `${LIVE_NAME}을 눌러 보세요`);
  const cx = r.left - ph.left + r.width / 2;
  o.innerHTML = `<i class="ring" style="left:${r.left - ph.left - pad}px;top:${r.top - ph.top - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px"></i>
    <span class="say" style="left:${Math.min(Math.max(cx, 96), ph.width - 96)}px;top:${r.bottom - ph.top + pad + 14}px">${LIVE_NAME}을 눌러 보세요</span>`;
  $('#phone').appendChild(o);
  requestAnimationFrame(() => o.classList.add('on'));
  o.onclick = (e) => {
    const inBtn = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;   // 강조된 버튼을 누르면 그대로 눌린 것으로 한다
    o.classList.remove('on'); setTimeout(() => o.remove(), 200); if (inBtn) btn.click();
  };
}
