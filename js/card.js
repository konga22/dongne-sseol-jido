import { store } from './store.js';
import { $, toast, copyText, shareUrl, qrPinUrl, shareBase, passed, appBase, appLabel, LIVE_NAME, cut } from './ui.js';
import { BODY, GLYPHS } from './pins.js';
import { normCat } from './cats.js';
import { KOREA_VIEW } from './geo.js';
import { textOn } from './admin.js';

export const INK = '#111317', PAPER = '#FFFFFF', ACC = '#FF2E5B', SUB = '#6B7280', SOFT = '#F4F5F7';
const el = $('#cardview');
el.innerHTML = '<div class="bar" style="color:#F3F4F6"><h2>공유 카드</h2><button id="cv-x" style="color:#F3F4F6">닫기</button></div><div class="pic" id="cv-pic"></div><div class="btns"><button class="sec" id="cv-save">저장</button><button class="big" id="cv-share">공유하기</button></div>';
let blob = null, link = '', qrLink = '';   // link: 사람에게 보이는·복사되는(한글) 링크, qrLink: QR 안 주소(퓨니코드가 카메라 인식에 확실)
// 카드가 열려 있는 동안 상태바 색(theme-color)을 카드 바탕과 같게 해서, 사파리가 위쪽에 깔아 주는 막이 회색→검정 띠로 보이지 않게 한다.
const tc = () => document.querySelector('meta[name=theme-color]');
let tcPrev = '';
const closeCard = () => { el.classList.remove('open'); if (tcPrev) { tc().content = tcPrev; tcPrev = ''; } };
$('#cv-x').onclick = closeCard;
const inApp = () => /KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp|DaumApps|Line\/|; wv\)|FB_IAB/i.test(navigator.userAgent);
// 저장: 카톡 인앱은 길게 눌러 저장 안내, 터치 기기는 시스템 공유창을 이미지만(url 없이) 열어 '이미지 저장'으로 사진첩에 넣고, PC는 파일로 내려받는다.
const touch = () => matchMedia('(pointer: coarse)').matches;
$('#cv-save').onclick = async () => {
  if (!blob) return;
  if (inApp()) { copyText(link); toast('카드를 길게 눌러 사진에 저장하세요. 링크는 복사했어요'); return; }
  const f = new File([blob], '얍.png', { type: 'image/png' });
  if (touch() && navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '얍.png'; a.click(); copyText(link); toast('저장했어요. 링크도 복사했어요');
};
$('#cv-share').onclick = async () => {
  if (!blob) return; copyText(link);
  const f = new File([blob], '얍.png', { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], url: link }); return; } } catch { return; }
  $('#cv-save').click();
};

export async function openCard(kind, data) {
  $('#cv-pic').innerHTML = '<span style="color:#F3F4F6">카드 만드는 중</span>'; blob = null; el.classList.add('open'); if (!tcPrev) { tcPrev = tc().content; tc().content = '#111317'; }
  link = kind === 'story' || kind === 'live' ? shareUrl(data.id) : shareBase();
  qrLink = kind === 'story' || kind === 'live' ? qrPinUrl(data.id) : appBase();
  try {
    const c = kind === 'story' ? await storyCard(data) : kind === 'live' ? await liveCard(data) : await trailCard(data);
    blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const u = URL.createObjectURL(blob); $('#cv-pic').innerHTML = `<img alt="공유 카드 미리보기" src="${u}">`;
  } catch { $('#cv-pic').innerHTML = '<span style="color:#F3F4F6">카드를 만들지 못했어요. 다시 눌러 주세요.</span>'; }
}

export function drawPin(g, x, y, s, emotion, color) {
  const body = color || ACC, on = (color && textOn(color)) || INK;
  g.save(); g.translate(x - 18 * s, y - 44 * s); g.scale(s, s);
  g.fillStyle = body; g.fill(new Path2D(BODY));
  (GLYPHS[normCat(emotion)] || []).forEach((e) => { const p = new Path2D(e.d);
    if (e.t === 'fill') { g.fillStyle = on; g.fill(p); } else { g.strokeStyle = e.t === 'cut' ? body : on; g.lineWidth = 1.9; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(p); } });
  g.restore();
}
export function lines(g, text, maxW, maxLines) {
  const out = []; let cur = '';
  const push = () => { out.push(cur.trimEnd()); cur = ''; };
  for (const para of text.split('\n')) {
    for (const w of para.split(/(?<=\s)/)) {           // 낱말 단위로 줄을 바꾸고, 한 낱말이 한 줄보다 길 때만 글자 단위로 자른다
      if (g.measureText((cur + w).trimEnd()).width <= maxW) { cur += w; continue; }
      if (cur) push();
      if (g.measureText(w.trimEnd()).width <= maxW) { cur = w; continue; }
      for (const ch of w) { if (g.measureText(cur + ch).width > maxW) push(); cur += ch; }
    }
    if (cur) push();
  }
  if (out.length > maxLines) { out.length = maxLines; let l = out[maxLines - 1]; while (g.measureText(l + '…').width > maxW) l = l.slice(0, -1); out[maxLines - 1] = l + '…'; }
  return out;
}
export const FONT = "'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', sans-serif";
function footer(g) {
  g.fillStyle = INK; g.font = `800 80px ${FONT}`; g.textBaseline = 'alphabetic'; g.fillText('얍', 80, 1440);
  g.fillStyle = SUB; g.font = `500 36px ${FONT}`; g.fillText(appLabel(), 80, 1500);
  try {
    const q = qrcode(0, 'M'); q.addData(qrLink); q.make(); const n = q.getModuleCount(), px = Math.floor(150 / n);
    g.fillStyle = '#fff'; g.fillRect(846, 1366, 168, 168); g.fillStyle = INK;
    const ox = 855 + (150 - px * n) / 2, oy = 1375 + (150 - px * n) / 2;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(ox + c * px, oy + r * px, px, px);
  } catch { /* QR 실패해도 카드는 나간다 */ }
}
function base(dot = true) { const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d'); g.fillStyle = PAPER; g.fillRect(0, 0, 1080, 1920); if (dot) { g.fillStyle = ACC; g.beginPath(); g.arc(540, 110, 14, 0, 7); g.fill(); } return [c, g]; }

function loadImg(src, cors) { return new Promise((res) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; const t = setTimeout(() => res(null), 4500); i.onload = () => { clearTimeout(t); res(i); }; i.onerror = () => { clearTimeout(t); res(null); }; i.src = src; }); }
// 지도 띠: (0, y0)~(1080, y0+h) 칸에 OSM 타일을 깔고 lat,lng가 칸 안 세로 cy에 오게 한다. 타일을 하나도 못 받으면 옅은 회색 칸(대체 그림)을 깔고 false.
// 같은 타일을 여러 번 받지 않게 기억한다(미리보기 그림을 한꺼번에 만들 때 이웃한 핀의 타일이 겹친다). 못 받은 것(null)은 기억하지 않는다.
const tileCache = new Map();
const tile = (url) => { const c = tileCache.get(url); if (c) return c; const p = loadImg(url, true).then((im) => { if (!im) tileCache.delete(url); return im; }); tileCache.set(url, p); return p; };
export async function drawTiles(g, lat, lng, y0 = 270, h = 560, cy = 280, W = 1080, z = 17) {
  const n = 2 ** z, r = Math.PI / 180;
  const wx = ((lng + 180) / 360) * n * 256, wy = ((1 - Math.log(Math.tan(lat * r) + 1 / Math.cos(lat * r)) / Math.PI) / 2) * n * 256;
  const L = wx - W / 2, T = wy - cy, jobs = [];
  for (let tx = Math.floor(L / 256); tx <= Math.floor((L + W) / 256); tx++) for (let ty = Math.floor(T / 256); ty <= Math.floor((T + h) / 256); ty++)
    jobs.push(tile(`https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`).then((im) => ({ im, x: tx * 256 - L, y: y0 + ty * 256 - T })));
  const got = await Promise.all(jobs); let ok = 0;
  g.save(); g.beginPath(); g.rect(0, y0, W, h); g.clip();
  g.fillStyle = SOFT; g.fillRect(0, y0, W, h);
  got.forEach((t) => { if (t.im) { g.drawImage(t.im, t.x, t.y); ok++; } });
  if (ok) { g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(0, y0, W, h); }
  g.restore(); return ok > 0;
}
async function storyCard(p) {
  const [c, g] = base(false); let tag = false;
  const wide = p.story.length > 70; // 길면 첫 문장만
  let story = p.story; if (wide) { const m = story.match(/^.{8,70}?[.!?。]/s); story = m ? m[0] : cut(story, 70) + '…'; }
  // 위 1100px: 사진이 있으면 사진이 가로로 꽉(맨 위부터), 사진이 없거나 못 불러오면 지도. 그 아래 글·로고·QR 배치는 둘이 같다(사진 없는 카드 기준).
  let im = null; if (p.photo) im = await loadImg(p.photo, /^https?:/.test(p.photo));
  const fade = () => { const gr = g.createLinearGradient(0, 940, 0, 1100); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, PAPER); g.fillStyle = gr; g.fillRect(0, 940, 1080, 161); };
  if (im) {
    const k = Math.max(1080 / im.width, 1100 / im.height); g.save(); g.beginPath(); g.rect(0, 0, 1080, 1100); g.clip();
    g.drawImage(im, (1080 - im.width * k) / 2, (1100 - im.height * k) / 2, im.width * k, im.height * k); g.restore(); fade();
    // 지도 조각: 사진 오른쪽 아래에 둥근 작은 지도(핀 가운데). 타일을 못 받으면 칸 없이 둔다.
    const t = document.createElement('canvas'); t.width = 1080; t.height = 400; const ok = await drawTiles(t.getContext('2d'), p.lat, p.lng, 0, 400, 200);
    if (ok) {
      const S = 280, X = 740, Y = 770, R = 40;
      g.save(); g.shadowColor = 'rgba(17,19,23,.28)'; g.shadowBlur = 24; g.shadowOffsetY = 6; g.fillStyle = PAPER; g.beginPath(); g.roundRect(X - 8, Y - 8, S + 16, S + 16, R + 8); g.fill(); g.restore();
      g.save(); g.beginPath(); g.roundRect(X, Y, S, S, R); g.clip(); g.drawImage(t, 540 - S / 2, 200 - S / 2, S, S, X, Y, S, S); g.restore();
      drawPin(g, X + S / 2, Y + S / 2 + 14, 1.7, p.emotion, p.color);
    }
  } else {
    // 사진 없는 썰: 지도가 사진 자리를 차지한다. 맨 위(0)부터 1100px까지 지도를 깔고 핀을 가운데에(위쪽 흰 칸·점 없음).
    tag = await drawTiles(g, p.lat, p.lng, 0, 1100, 560);
    if (tag) fade();
    else { g.fillStyle = SUB; g.font = `600 34px ${FONT}`; g.textAlign = 'center'; g.fillText(lines(g, p.place, 800, 1)[0], 540, 740); g.textAlign = 'left'; }   // 타일을 못 받으면 옅은 칸 + 핀 + 동네 이름
    drawPin(g, 540, 640, 3.6, p.emotion, p.color);
  }
  g.fillStyle = INK; g.textBaseline = 'alphabetic'; g.font = `700 36px ${FONT}`;
  g.fillText(lines(g, `${normCat(p.emotion)} · ${p.place}`, 920, 1)[0], 80, 1170);
  // 본문: 짧을수록 크게(92px까지), 길면 56px. 줄 수가 영역(1220~1620) 안에 들어가는 가장 큰 글자를 고른다. 짧아서 남는 자리는 위아래로 나눠 가운데에 둔다.
  let fs = 56, ls = [];
  for (let f = 92; f >= 52; f -= 4) { g.font = `600 ${f}px ${FONT}`; const l = lines(g, story, 920, 6); if ((l.length - 1) * f * 1.45 + f <= 400 && l.length <= 4) { fs = f; ls = l; break; } }
  if (!ls.length) { fs = 52; g.font = `500 ${fs}px ${FONT}`; ls = lines(g, story, 920, 4); }
  const lh = fs * 1.45, h = (ls.length - 1) * lh + fs, top = 1220 + (400 - h) / 2;
  g.fillStyle = INK; ls.forEach((l, i) => g.fillText(l, 80, top + fs * 0.82 + i * lh));
  g.save(); g.translate(0, 300); footer(g); g.restore();
  return c;
}
// 지금 카드: 지금 모드의 어두운 바탕 + 주황 하나, 사진이 주인공(4:5)
async function liveCard(p) {
  const D = '#0F1115', T = '#F3F4F6', S = '#9CA3AF';
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d');
  g.fillStyle = D; g.fillRect(0, 0, 1080, 1920); g.fillStyle = ACC; g.beginPath(); g.arc(540, 100, 14, 0, 7); g.fill();
  const X = 80, Y = 170, W = 920, H = 1150;
  g.save(); g.beginPath(); g.roundRect(X, Y, W, H, 36); g.clip(); g.fillStyle = '#1A1D24'; g.fillRect(X, Y, W, H);
  const im = p.photo ? await loadImg(p.photo, /^https?:/.test(p.photo)) : null;
  if (im) { const k = Math.max(W / im.width, H / im.height); g.drawImage(im, X + (W - im.width * k) / 2, Y + (H - im.height * k) / 2, im.width * k, im.height * k); }
  g.restore();
  g.lineWidth = 10; g.strokeStyle = ACC; g.beginPath(); g.roundRect(X, Y, W, H, 36); g.stroke();
  g.textBaseline = 'alphabetic'; g.fillStyle = T; g.font = `700 52px ${FONT}`; g.fillText(lines(g, p.place, 920, 1)[0], 80, 1408);
  g.font = `500 44px ${FONT}`; lines(g, p.story || '', 920, 2).forEach((l, i) => g.fillText(l, 80, 1486 + i * 66));
  g.fillStyle = ACC; g.font = `700 40px ${FONT}`; g.fillText(passed(p) === '방금' ? '방금 찍음' : passed(p).replace(' 전', ' 전 찍음'), 80, 1640);
  g.fillStyle = T; g.font = `800 64px ${FONT}`; g.fillText('얍 · ' + LIVE_NAME, 80, 1760);
  g.fillStyle = S; g.font = `500 32px ${FONT}`; g.fillText(appLabel(), 80, 1815);
  try {
    const q = qrcode(0, 'M'); q.addData(qrLink); q.make(); const n = q.getModuleCount(), px = Math.floor(150 / n);
    g.fillStyle = '#fff'; g.fillRect(826, 1680, 174, 174); g.fillStyle = '#0F1115';
    const ox = 838 + (150 - px * n) / 2, oy = 1692 + (150 - px * n) / 2;
    for (let r = 0; r < n; r++) for (let cc = 0; cc < n; cc++) if (q.isDark(r, cc)) g.fillRect(ox + cc * px, oy + r * px, px, px);
  } catch { /* QR 실패해도 카드는 나간다 */ }
  return c;
}
async function trailCard({ features, codes, count }) {
  const [c, g] = base(); const k = 880 / KOREA_VIEW.w;
  g.save(); g.translate(100, 330); g.scale(k, k);
  features.forEach((f) => { g.fillStyle = codes.has(f.code) ? ACC : SOFT; g.fill(new Path2D(f.d)); g.strokeStyle = PAPER; g.lineWidth = 0.3; g.stroke(new Path2D(f.d)); });
  g.restore();
  g.fillStyle = INK; g.font = `500 44px ${FONT}`; g.fillText('올해 추억 남긴 곳', 80, 1180);
  g.font = `700 150px ${FONT}`; g.fillText(String(count), 80, 1320);
  const w = g.measureText(String(count)).width; g.font = `700 48px ${FONT}`; g.fillText('개 동네', 100 + w, 1320);
  footer(g); return c;
}
