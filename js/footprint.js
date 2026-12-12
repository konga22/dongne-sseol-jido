import { normCat } from './cats.js';
import { store } from './store.js';
import { $, esc, toast } from './ui.js';
import { loadKorea, featureAt, KOREA_VIEW } from './geo.js';
import { openCard } from './card.js';
import { confirmBox } from './actions.js';

const el = $('#fp');
el.innerHTML = '<div class="bar"><h2>내 발자국</h2><button id="fp-x">닫기</button></div><div class="mapbox" id="fp-map"></div><div class="sum" id="fp-sum"></div>';
let onClose = null, onOpen = null;
$('#fp-x').onclick = () => { el.classList.remove('open'); onClose && onClose(); };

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
    mine.forEach((p) => { const f = featureAt(features, p.lat, p.lng); if (f) hit.set(f.code, f); });
    const codes = new Set(hit.keys());
    map.innerHTML = `<svg viewBox="0 0 ${KOREA_VIEW.w.toFixed(0)} ${KOREA_VIEW.h.toFixed(0)}" role="img" aria-label="내가 핀을 꽂은 시군구가 색칠된 대한민국 지도">${features.map((f) => `<path d="${f.d}"${codes.has(f.code) ? ' class="on"' : ''}/>`).join('')}</svg>`;
    const names = [...hit.values()].map((f) => f.name).join(' · ');
    const rows = store.myPins().filter((p) => p.kind !== '지금');
    const gone = store.myPins().filter((p) => p.kind === '지금' && p.expiresAt <= Date.now() && p.photo);
    const byDay = new Map(); gone.forEach((p) => { const d = new Date(p.createdAt), k = `${d.getMonth() + 1}월 ${d.getDate()}일`; (byDay.get(k) || byDay.set(k, []).get(k)).push(p); });
    const goneHtml = byDay.size ? `<div class="mh">내가 찍은 지금 (사라진 사진)</div>${[...byDay].map(([k, a]) => `<div class="day"><span>${k}</span><div class="strip">${a.map((p) => `<img src="${esc(p.photo)}" alt="${k}에 찍은 사진">`).join('')}</div></div>`).join('')}` : '';
    const nc = rows.reduce((n, p) => n + store.othersComments(p.id), 0);
    sum.innerHTML = `<div class="num">올해 추억 남긴 곳<b>${codes.size}</b>개 동네</div><div class="names">${esc(names || '아직 꽂은 핀이 없어요. 첫 핀을 꽂아 보세요.')}</div><div class="mine"><div class="mh">내가 꽂은 썰 (댓글 ${nc})</div>${rows.map((p) => `<button data-id="${p.id}"><span>${esc(p.place)}</span><em>${esc(normCat(p.emotion))}${store.othersComments(p.id) ? ' · 댓글 ' + store.othersComments(p.id) : ''}</em></button>`).join('') || '<div class="mh">아직 없어요</div>'}${goneHtml}</div><button class="big" id="fp-save">9:16 내 발자국 저장</button>${acctHtml()}`;
    bindAcct(sum);
    $('.mine', sum).onclick = (e) => { const b = e.target.closest('button'); if (b && b.dataset.id && onOpen) { el.classList.remove('open'); onOpen(store.pin(b.dataset.id)); } };
    store.markSeen();
    $('#fp-save').onclick = () => openCard('trail', { features, codes, count: codes.size });
  } catch {
    map.innerHTML = '<div style="text-align:center"><p>지도를 불러오지 못했어요</p><button class="btn-p" id="fp-retry">다시 시도</button></div>';
    $('#fp-retry').onclick = () => openFootprint(o);
  }
}

// 계정 줄: 익명이면 카카오로 이어서 쓰기를 권하고, 연결돼 있으면 상태와 로그아웃을 보여 준다. 서버가 꺼져 있으면 보이지 않는다.
function acctHtml() {
  const a = store.account(); if (!a) return '';
  if (a.kakao) return `<div class="acct"><span>카카오로 연결됨 · <b>${esc(a.name || store.me().nick || '')}</b></span><button id="ac-out">로그아웃</button></div>`;
  return '<div class="acct"><span>다른 폰에서도 내 핀을 이어 보려면</span><button id="ac-in">카카오로 이어서 쓰기</button></div>';
}
function bindAcct(root) {
  const fail = () => toast('카카오로 연결하지 못했어요. 잠시 뒤 다시 해 보세요');
  const inn = $('#ac-in', root); if (inn) inn.onclick = () => { inn.disabled = true; inn.textContent = '카카오로 가는 중'; store.linkKakao().catch(() => { fail(); inn.disabled = false; inn.textContent = '카카오로 이어서 쓰기'; }); };
  const out = $('#ac-out', root); if (out) out.onclick = () => confirmBox({
    title: '로그아웃할까요?', body: '로그아웃하면 이 폰에서는 내 핀이 보이지 않아요. 같은 카카오로 다시 들어오면 그대로 돌아와요.', ok: '로그아웃',
    onOk: () => store.logout().catch(() => toast('로그아웃하지 못했어요')),
  });
}
