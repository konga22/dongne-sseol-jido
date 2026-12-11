import { store } from './store.js';
import { $, toast, copyText, shareUrl } from './ui.js';
import { BODY, GLYPHS } from './pins.js';
import { KOREA_VIEW } from './geo.js';

const INK = '#25221E', PAPER = '#F2F0EA', ACC = '#FF5A36', SUB = '#6B655C', SOFT = '#E4E0D6';
const el = $('#cardview');
el.innerHTML = '<div class="bar" style="color:#F2F0EA"><h2>공유 카드</h2><button id="cv-x" style="color:#F2F0EA">닫기</button></div><div class="pic" id="cv-pic"></div><div class="btns"><button class="sec" id="cv-save">저장</button><button class="big" id="cv-share">공유하기</button></div>';
let blob = null, link = '';
$('#cv-x').onclick = () => { el.classList.remove('open'); };
$('#cv-save').onclick = () => { if (!blob) return; const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '동네썰지도.png'; a.click(); copyText(link); toast('저장했어요. 링크도 복사했어요'); };
$('#cv-share').onclick = async () => {
  if (!blob) return; copyText(link);
  const f = new File([blob], '동네썰지도.png', { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], url: link }); return; } } catch { return; }
  $('#cv-save').click();
};

export async function openCard(kind, data) {
  $('#cv-pic').innerHTML = '<span style="color:#F2F0EA">카드 만드는 중</span>'; blob = null; el.classList.add('open');
  link = kind === 'story' ? shareUrl(data.id) : location.origin + location.pathname;
  try {
    const c = kind === 'story' ? await storyCard(data) : await trailCard(data);
    blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const u = URL.createObjectURL(blob); $('#cv-pic').innerHTML = `<img alt="공유 카드 미리보기" src="${u}">`;
  } catch { $('#cv-pic').innerHTML = '<span style="color:#F2F0EA">카드를 만들지 못했어요. 다시 눌러 주세요.</span>'; }
}

function drawPin(g, x, y, s, emotion) {
  g.save(); g.translate(x - 18 * s, y - 44 * s); g.scale(s, s);
  g.fillStyle = ACC; g.fill(new Path2D(BODY));
  (GLYPHS[emotion] || []).forEach((e) => { const p = new Path2D(e.d);
    if (e.t === 'fill') { g.fillStyle = INK; g.fill(p); } else { g.strokeStyle = e.t === 'cut' ? ACC : INK; g.lineWidth = 1.9; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(p); } });
  g.restore();
}
function lines(g, text, maxW, maxLines) {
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
const FONT = "'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', sans-serif";
function footer(g) {
  g.fillStyle = INK; g.font = `700 48px ${FONT}`; g.textBaseline = 'alphabetic'; g.fillText('동네 썰 지도', 80, 1440);
  g.fillStyle = SUB; g.font = `500 36px ${FONT}`; g.fillText((location.host + location.pathname).replace(/\/$/, '').slice(0, 30), 80, 1500);
  try {
    const q = qrcode(0, 'M'); q.addData(link); q.make(); const n = q.getModuleCount(), px = Math.floor(150 / n);
    g.fillStyle = '#fff'; g.fillRect(846, 1366, 168, 168); g.fillStyle = INK;
    const ox = 855 + (150 - px * n) / 2, oy = 1375 + (150 - px * n) / 2;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(ox + c * px, oy + r * px, px, px);
  } catch { /* QR 실패해도 카드는 나간다 */ }
}
function base() { const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const g = c.getContext('2d'); g.fillStyle = PAPER; g.fillRect(0, 0, 1080, 1920); g.fillStyle = ACC; g.beginPath(); g.arc(540, 110, 14, 0, 7); g.fill(); return [c, g]; }

function loadImg(src, cors) { return new Promise((res) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; const t = setTimeout(() => res(null), 4500); i.onload = () => { clearTimeout(t); res(i); }; i.onerror = () => { clearTimeout(t); res(null); }; i.src = src; }); }
async function drawTiles(g, lat, lng) {
  const z = 17, n = 2 ** 17, r = Math.PI / 180;
  const wx = ((lng + 180) / 360) * n * 256, wy = ((1 - Math.log(Math.tan(lat * r) + 1 / Math.cos(lat * r)) / Math.PI) / 2) * n * 256;
  const L = wx - 540, T = wy - 280, jobs = [];
  for (let tx = Math.floor(L / 256); tx <= Math.floor((L + 1080) / 256); tx++) for (let ty = Math.floor(T / 256); ty <= Math.floor((T + 560) / 256); ty++)
    jobs.push(loadImg(`https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`, true).then((im) => ({ im, x: tx * 256 - L, y: 270 + ty * 256 - T })));
  const got = await Promise.all(jobs); let ok = 0;
  g.save(); g.beginPath(); g.rect(0, 270, 1080, 560); g.clip();
  got.forEach((t) => { if (t.im) { g.drawImage(t.im, t.x, t.y); ok++; } });
  if (ok) { g.fillStyle = 'rgba(242,240,234,.4)'; g.fillRect(0, 270, 1080, 560); }
  g.restore(); return ok > 0;
}
async function storyCard(p) {
  const [c, g] = base(); let tag = false;
  const wide = p.story.length > 70; // 길면 첫 문장만
  let story = p.story; if (wide) { const m = story.match(/^.{8,70}?[.!?。]/s); story = m ? m[0] : story.slice(0, 70) + '…'; }
  if (p.photo) {
    const im = await loadImg(p.photo, false);
    if (im) { g.save(); g.beginPath(); g.rect(0, 270, 1080, 560); g.clip(); const k = Math.max(1080 / im.width, 560 / im.height); g.drawImage(im, (1080 - im.width * k) / 2, 270 + (560 - im.height * k) / 2, im.width * k, im.height * k); g.restore(); tag = true; }
  } else tag = await drawTiles(g, p.lat, p.lng);
  if (tag) { const gr = g.createLinearGradient(0, 690, 0, 830); gr.addColorStop(0, 'rgba(242,240,234,0)'); gr.addColorStop(1, PAPER); g.fillStyle = gr; g.fillRect(0, 690, 1080, 141); }
  drawPin(g, p.photo && tag ? 1000 : 540, p.photo && tag ? 810 : 550, p.photo && tag ? 2 : 3.2, p.emotion);
  g.fillStyle = INK; g.textBaseline = 'alphabetic'; g.font = `700 32px ${FONT}`;
  g.fillText(lines(g, `${p.emotion} · ${p.place}`, 920, 1)[0], 80, 918);
  g.font = `500 56px ${FONT}`; lines(g, story, 920, 4).forEach((l, i) => g.fillText(l, 80, 1030 + i * 87));
  footer(g); return c;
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
