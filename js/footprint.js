import { normCat } from './cats.js';
import { store } from './store.js';
import { $, esc, toast, LIVE_NAME } from './ui.js';
import { loadKorea, featureAt, KOREA_VIEW } from './geo.js';
import { openCard } from './card.js';
import { mountKorea3D } from './fp3d.js';
let k3d = null, fpSeq = 0;   // 새 디자인: 3D 한반도(닫을 때 정리)

const el = $('#fp');
el.innerHTML = '<div class="bar"><h2>내 발자국</h2><button id="fp-x">닫기</button></div><div class="mapbox" id="fp-map"></div><div class="sum" id="fp-sum"></div>';
let onClose = null, onOpen = null;
$('#fp-x').onclick = () => { el.classList.remove('open'); k3d?.dispose(); k3d = null; onClose && onClose(); };

export async function openFootprint(o = {}) {
  onClose = o.onClose; onOpen = o.onOpenPin; el.classList.add('open');
  const map = $('#fp-map'), sum = $('#fp-sum');
  map.innerHTML = '<span style="color:var(--sub)">지도를 불러오는 중</span>'; sum.innerHTML = '';
  try {
    const features = await loadKorea();
    const year = new Date().getFullYear(), me = store.me().id;
    // 만료된 핀도 포함해서 읽는다(visiblePins를 거치지 않는다).
    const mine = store.pins().filter((p) => p.authorId === me && new Date(p.createdAt).getFullYear() === year);
    const hit = new Map();
    const counts = new Map();
    mine.forEach((p) => { const f = featureAt(features, p.lat, p.lng); if (f) { hit.set(f.code, f); counts.set(f.code, (counts.get(f.code) || 0) + 1); } });
    const codes = new Set(hit.keys());
    k3d?.dispose(); k3d = null;
    const my = ++fpSeq, made = await mountKorea3D(map, { features, counts }).catch(() => null);
    if (my !== fpSeq || !el.classList.contains('open')) { made?.dispose(); if (my !== fpSeq) return; } else k3d = made;
    if (!k3d) {
      map.innerHTML = `<svg viewBox="0 0 ${KOREA_VIEW.w.toFixed(0)} ${KOREA_VIEW.h.toFixed(0)}" role="img" aria-label="내가 핀을 꽂은 시군구가 색칠된 대한민국 지도">${features.map((f) => `<path d="${f.d}"${codes.has(f.code) ? ' class="on"' : ''}/>`).join('')}</svg>`;
    }
    const names = [...hit.values()].map((f) => f.name).join(' · ');
    const rows = store.myPins().filter((p) => p.kind !== '지금');
    const gone = store.myPins().filter((p) => p.kind === '지금' && p.expiresAt <= Date.now() && p.photo);
    const byDay = new Map(); gone.forEach((p) => { const d = new Date(p.createdAt), k = `${d.getMonth() + 1}월 ${d.getDate()}일`; (byDay.get(k) || byDay.set(k, []).get(k)).push(p); });
    const goneHtml = byDay.size ? `<div class="mh">내가 찍은 ${LIVE_NAME} (사라진 사진)</div>${[...byDay].map(([k, a]) => `<div class="day"><span>${k}</span><div class="strip">${a.map((p) => `<img src="${esc(p.photo)}" alt="${k}에 찍은 사진">`).join('')}</div></div>`).join('')}` : '';
    const nc = rows.reduce((n, p) => n + store.othersComments(p.id), 0);
    sum.innerHTML = `<div class="num">올해 추억 남긴 곳<b>${codes.size}</b>개 동네</div><div class="names">${esc(names || '아직 꽂은 핀이 없어요. 첫 핀을 꽂아 보세요.')}</div><div class="mine"><div class="mh">내가 꽂은 썰 (댓글 ${nc})</div>${rows.map((p) => `<button data-id="${p.id}"><span>${esc(p.place)}</span><em>${esc(normCat(p.emotion))}${store.othersComments(p.id) ? ' · 댓글 ' + store.othersComments(p.id) : ''}</em></button>`).join('') || '<div class="mh">아직 없어요</div>'}${goneHtml}</div><button class="big" id="fp-save">9:16 내 발자국 저장</button>`;
    $('.mine', sum).onclick = (e) => { const b = e.target.closest('button'); if (b && b.dataset.id && onOpen) { el.classList.remove('open'); onOpen(store.pin(b.dataset.id)); } };
    store.markSeen();
    $('#fp-save').onclick = () => openCard('trail', { features, codes, count: codes.size });
  } catch {
    map.innerHTML = '<div style="text-align:center"><p>지도를 불러오지 못했어요</p><button class="btn-p" id="fp-retry">다시 시도</button></div>';
    $('#fp-retry').onclick = () => openFootprint(o);
  }
}

