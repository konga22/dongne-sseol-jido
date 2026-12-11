import { $, esc } from './ui.js';
import { searchPlace, areaName } from './geo.js';

const el = $('#find');
el.innerHTML = `<div class="bar"><h2>동네 찾기</h2><button id="f-x">닫기</button></div>
  <form class="sbox" id="f-form"><input class="inp" id="f-q" maxlength="40" placeholder="동네·학교·역 이름" aria-label="동네 찾기"><button class="btn-p">찾기</button></form>
  <div class="areas" id="f-areas" hidden></div><div class="msg" id="f-msg"></div><div class="res" id="f-res"></div>`;
let pick = null;
export function openFind({ auto, onPick, areas = [] }) {
  pick = onPick; $('#f-res').innerHTML = '';
  const box = $('#f-areas'); box.hidden = !areas.length;
  box.innerHTML = areas.length ? '<div class="lab">지금 썰이 있는 동네</div>' + areas.map((a, i) => `<button class="chip" data-i="${i}">썰 ${a.n}개 모인 곳</button>`).join('') : '';
  box.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const a = areas[+b.dataset.i]; closeFind(); pick && pick({ lat: a.lat, lng: a.lng }); };
  areas.forEach((a, i) => areaName(a.lat, a.lng).then((n) => { const b = box.querySelector(`[data-i="${i}"]`); if (n && b) b.textContent = `${n} · 썰 ${a.n}개`; }));
  $('#f-msg').textContent = auto ? '위치를 받지 못했어요. 가고 싶은 동네를 찾아 주세요.' : '';
  el.classList.add('open'); setTimeout(() => $('#f-q').focus(), 250);
}
export const closeFind = () => el.classList.remove('open');
$('#f-x').onclick = closeFind;
$('#f-form').onsubmit = async (e) => {
  e.preventDefault();
  const q = $('#f-q').value.trim(); if (!q) return;
  const msg = $('#f-msg'), res = $('#f-res'); res.innerHTML = ''; msg.textContent = '찾는 중';
  try {
    const rs = await searchPlace(q);
    if (!rs.length) { msg.textContent = '찾는 곳이 없어요. 다른 이름으로 찾아 보세요.'; return; }
    msg.textContent = '';
    res.innerHTML = rs.map((r, i) => `<button data-i="${i}"><b>${esc(r.name || r.display_name.split(',')[0])}</b><span>${esc(r.display_name)}</span></button>`).join('');
    res.onclick = (ev) => { const b = ev.target.closest('button'); if (!b) return; const r = rs[+b.dataset.i]; closeFind(); pick && pick({ lat: +r.lat, lng: +r.lon }); };
  } catch { msg.textContent = '연결이 불안정해요. 잠시 뒤에 다시 찾아 주세요.'; }
};
