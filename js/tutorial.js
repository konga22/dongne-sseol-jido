// 처음 연 사람에게 한 번만 보여 주는 사용법(4장). 손가락으로 넘기고, 건너뛸 수 있다. 내 정보의 '사용법 다시 보기'로 다시 연다.
import { $, esc } from './ui.js';
import { pinSvg } from './pins.js';
import { LIVE_HOURS } from './live.js';

const KEY = 'dss:v1:tutorial';
export const tutorialSeen = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return true; } };   // 저장을 못 하는 환경이면 계속 뜨지 않게 본 것으로 친다
const mark = () => { try { localStorage.setItem(KEY, '1'); } catch { /* 못 적어도 이번 한 번은 닫힌다 */ } };

const SLIDES = [
  { art: `<div class="t-map"><i></i><i></i><i></i><span class="t-pin">${pinSvg('썰')}</span><span class="t-tag">시흥대로268번길 · 강아지</span></div>`,
    h: '지도에 꽂힌 핀은<br>동네에 남은 추억 썰이에요', p: '핀을 눌러 그 동네 사람이 남긴 이야기를 읽어 보세요.' },
  { art: '<div class="t-map"><i></i><i></i><i></i><span class="t-cross"></span><span class="t-btn">+ 여기에 썰 꽂기</span></div>',
    h: '지도 가운데에 내 썰을 꽂아요', p: '카카오로 로그인하면 올릴 수 있어요. 이름 없이 익명으로 올릴 수도 있어요.' },
  { art: `<div class="t-map dark"><i></i><i></i><i></i><span class="t-live"><b></b><em>${LIVE_HOURS}시간 남음</em></span></div>`,
    h: `지금은 내 근처 사진이에요`, p: `지금 찍은 사진이 ${LIVE_HOURS}시간 동안만 지도에 남고 사라져요.` },
  { art: '<div class="t-talk"><span class="t-bubble">여기 아직도 있네요</span><span class="t-heart"><svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg></span></div>',
    h: '핀마다 댓글 한 줄, 하트 한 번', p: '로그인하면 마음에 남은 핀에 댓글과 좋아요를 남길 수 있어요.' },
];

let el = null, idx = 0, onDone = null;
function build() {
  el = $('#tut');
  if (el) return;
  el = document.createElement('section'); el.id = 'tut'; el.className = 'full-panel'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '사용법');
  el.innerHTML = `<button class="t-skip" id="tut-skip">건너뛰기</button>
    <div class="t-slides" id="tut-sl">${SLIDES.map((s, i) => `<article aria-label="${i + 1}/${SLIDES.length}"><div class="t-art">${s.art}</div><h2>${s.h}</h2><p>${esc(s.p)}</p></article>`).join('')}</div>
    <div class="t-dots" id="tut-dots" aria-hidden="true">${SLIDES.map(() => '<i></i>').join('')}</div>
    <button class="big t-next" id="tut-next">다음</button>`;
  $('#phone').appendChild(el);
  const sl = $('#tut-sl');
  const show = (i) => { idx = i; [...$('#tut-dots').children].forEach((d, k) => d.classList.toggle('on', k === i)); $('#tut-next').textContent = i === SLIDES.length - 1 ? '시작하기' : '다음'; };
  let lock = 0;   // '다음'으로 넘기는 동안(부드럽게 스크롤 중)에는 스크롤 위치로 쪽 번호를 되돌리지 않는다
  sl.addEventListener('scroll', () => { if (Date.now() < lock) return; const i = Math.round(sl.scrollLeft / sl.clientWidth); if (i !== idx) show(i); }, { passive: true });
  $('#tut-next').onclick = () => {
    if (idx >= SLIDES.length - 1) return close();
    const n = idx + 1; show(n); lock = Date.now() + 700;
    sl.scrollTo({ left: n * sl.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  $('#tut-skip').onclick = close;
  addEventListener('keydown', (e) => { if (el.classList.contains('open') && e.key === 'Escape') close(); });
  el._show = show;
}
function close() { if (!el || !el.classList.contains('open')) return; el.classList.remove('open'); mark(); const f = onDone; onDone = null; f && f(); }
export function openTutorial(done) {
  build(); onDone = done || null; el.classList.add('open');
  const sl = $('#tut-sl'); sl.scrollLeft = 0; el._show(0); setTimeout(() => $('#tut-next').focus({ preventScroll: true }), 50);
}
export const tutorialOpen = () => !!el && el.classList.contains('open');
