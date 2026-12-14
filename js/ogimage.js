// 핀별 링크 미리보기 그림(1200×630): 오른쪽에 그 동네 지도 조각 + 핀, 왼쪽 미색 바탕에 카테고리·장소·큰 첫 문장·'얍'.
// 좌표가 그대로 드러나지 않게 지도는 동네 단위(확대 수준 16, 9:16 카드의 17보다 넓게)로 보이고, 핀도 저장된 값(이미 100m 흔든 값)으로 그린다.
// 타일을 하나도 못 받으면 null(그림 없이 두고 기본 미리보기를 쓴다). 사진은 넣지 않는다.
import { drawTiles, drawPin, lines, FONT, INK, ACC, SUB } from './card.js';
import { normCat } from './cats.js';
import { LIVE_NAME, cut } from './ui.js';

const BG = '#F6F2EA', W = 1200, H = 630, MAPX = 470;

// JPEG: 200KB 안쪽이 되도록 품질을 낮춰 가며 굽는다
async function toJpeg(c) {
  for (const q of [0.85, 0.78, 0.7]) {
    const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', q));
    if (b && (b.size <= 200 * 1024 || q === 0.7)) return b;
  }
  return null;
}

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
  if (story.length > 70) { const m = story.match(/^.{8,70}?[.!?。]/s); story = m ? m[0] : cut(story, 70) + '…'; }
  if (!story) story = p.kind === '지금' ? '방금 올라온 스냅' : '추억 썰이 올라왔어요';
  let fs = 40, ls = [story];
  for (let f = 72; f >= 40; f -= 4) { g.font = `700 ${f}px ${FONT}`; const l = lines(g, story, 470, 6); if (l.length <= 5 && (l.length - 1) * f * 1.4 + f <= 350) { fs = f; ls = l; break; } }
  if (fs === 40) { g.font = `700 40px ${FONT}`; ls = lines(g, story, 470, 5); }
  const lh = fs * 1.4, h = (ls.length - 1) * lh + fs, top = 150 + (360 - h) / 2;
  g.fillStyle = INK; g.font = `700 ${fs}px ${FONT}`; ls.forEach((l, i) => g.fillText(l, 64, top + fs * 0.82 + i * lh));
  g.fillStyle = ACC; g.font = `800 56px ${FONT}`; g.fillText('얍', 64, 574);
  return toJpeg(c);
}

// 친구만 보이는 핀의 미리보기 그림: 공개 버킷에 올라가므로 내용(글·장소 이름·정확한 위치)이 드러나지 않게 그린다.
// 동네 단위로 넓게(확대 14) 지도를 보여 주고, 핀 대신 큰 동그라미(원 중심은 핀 위치에서 일부러 벗어나게 그때그때 어긋나 있다)만 둔다. 글은 '친구에게만 보이는 썰'·'로그인하고 보기'뿐.
export async function renderOgFriends(p) {
  try { await document.fonts.ready; } catch { /* 글꼴을 기다리지 못해도 그린다 */ }
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = BG; g.fillRect(0, 0, W, H);
  // 지도 가운데(=핀 자리)도 그림마다 어긋나게 둔다: 지도를 가로 ±100px·세로 ±100px 무작위로 밀어 그린다(오른쪽 칸 밖은 잘라 낸다).
  const WB = W - MAPX + 200, tx = MAPX - 200 + Math.random() * 200, py = H / 2 + (Math.random() * 200 - 100), px = tx + WB / 2;
  g.save(); g.beginPath(); g.rect(MAPX, 0, W - MAPX, H); g.clip(); g.translate(tx, 0);
  const ok = await drawTiles(g, p.lat, p.lng, 0, H, py, WB, 14);
  g.restore();
  if (!ok) return null;
  const fade = g.createLinearGradient(MAPX, 0, MAPX + 150, 0); fade.addColorStop(0, BG); fade.addColorStop(1, 'rgba(246,242,234,0)');
  g.fillStyle = fade; g.fillRect(MAPX, 0, 150, H);
  const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 40, cx = px + Math.cos(a) * d, cy = py + Math.sin(a) * d;   // 원 중심도 핀 자리에서 30~70px 벗어나게(핀은 원 안에 있다)
  g.beginPath(); g.arc(cx, cy, 130, 0, Math.PI * 2); g.fillStyle = 'rgba(255,46,91,.16)'; g.fill(); g.lineWidth = 5; g.strokeStyle = ACC; g.stroke();
  g.textBaseline = 'alphabetic'; g.fillStyle = INK; g.font = `700 64px ${FONT}`;
  g.fillText('친구에게만', 64, 250); g.fillText('보이는 썰', 64, 330);
  g.fillStyle = SUB; g.font = `600 36px ${FONT}`; g.fillText('로그인하고 보기', 64, 400);
  g.fillStyle = ACC; g.font = `800 56px ${FONT}`; g.fillText('얍', 64, 574);
  return toJpeg(c);
}
