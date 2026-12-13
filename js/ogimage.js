// 핀별 링크 미리보기 그림(1200×630): 오른쪽에 그 동네 지도 조각 + 핀, 왼쪽 미색 바탕에 카테고리·장소·큰 첫 문장·'얍'.
// 좌표가 그대로 드러나지 않게 지도는 동네 단위(확대 수준 16, 9:16 카드의 17보다 넓게)로 보이고, 핀도 저장된 값(이미 100m 흔든 값)으로 그린다.
// 타일을 하나도 못 받으면 null(그림 없이 두고 기본 미리보기를 쓴다). 사진은 넣지 않는다.
import { drawTiles, drawPin, lines, FONT, INK, ACC, SUB } from './card.js';
import { normCat } from './cats.js';
import { LIVE_NAME } from './ui.js';

const BG = '#F6F2EA', W = 1200, H = 630, MAPX = 470;

export async function renderOg(p) {
  try { await document.fonts.ready; } catch { /* 글꼴을 기다리지 못해도 그린다 */ }
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = BG; g.fillRect(0, 0, W, H);
  // 지도(오른쪽): 칸 안에서 핀이 가운데보다 약간 아래에 오게
  g.save(); g.translate(MAPX, 0);
  const ok = await drawTiles(g, p.lat, p.lng, 0, H, H / 2 - 30, W - MAPX, 16);
  g.restore();
  if (!ok) return null;
  const fade = g.createLinearGradient(MAPX, 0, MAPX + 150, 0); fade.addColorStop(0, BG); fade.addColorStop(1, 'rgba(246,242,234,0)');
  g.fillStyle = fade; g.fillRect(MAPX, 0, 150, H);
  drawPin(g, MAPX + (W - MAPX) / 2 + 20, H / 2 + 30, 3.4, p.emotion, p.color);
  // 글(왼쪽)
  const kind = p.kind === '지금' ? LIVE_NAME : normCat(p.emotion);
  g.textBaseline = 'alphabetic'; g.fillStyle = SUB; g.font = `600 32px ${FONT}`;
  g.fillText(lines(g, `${kind} · ${p.place}`, 470, 1)[0], 64, 92);
  let story = String(p.story || '').replace(/\s+/g, ' ').trim();
  if (story.length > 70) { const m = story.match(/^.{8,70}?[.!?。]/s); story = m ? m[0] : story.slice(0, 70) + '…'; }
  if (!story) story = p.kind === '지금' ? '방금 올라온 스냅' : '추억 썰이 올라왔어요';
  let fs = 40, ls = [story];
  for (let f = 72; f >= 40; f -= 4) { g.font = `700 ${f}px ${FONT}`; const l = lines(g, story, 470, 6); if (l.length <= 5 && (l.length - 1) * f * 1.4 + f <= 350) { fs = f; ls = l; break; } }
  if (fs === 40) { g.font = `700 40px ${FONT}`; ls = lines(g, story, 470, 5); }
  const lh = fs * 1.4, h = (ls.length - 1) * lh + fs, top = 150 + (360 - h) / 2;
  g.fillStyle = INK; g.font = `700 ${fs}px ${FONT}`; ls.forEach((l, i) => g.fillText(l, 64, top + fs * 0.82 + i * lh));
  g.fillStyle = ACC; g.font = `800 56px ${FONT}`; g.fillText('얍', 64, 574);
  // JPEG: 200KB 안쪽이 되도록 품질을 낮춰 가며 굽는다
  for (const q of [0.85, 0.78, 0.7]) {
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
    if (b && (b.size <= 200 * 1024 || q === 0.7)) return b;
  }
  return null;
}
