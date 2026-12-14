// 아래에서 올라오는 액션시트와 삭제 확인창. 색은 모두 토큰(라이트·다크 자동). 삭제 색만 짙은 빨강(--danger)으로 체리 로즈와 구분한다.
import { $, esc } from './ui.js';

const phone = () => $('#phone');
export function layer(html, cls) {
  $('#ovl')?.remove();
  const o = document.createElement('div'); o.id = 'ovl'; o.className = cls; o.innerHTML = html; phone().appendChild(o);
  requestAnimationFrame(() => o.classList.add('on'));
  return o;
}
export function closeOverlay() { const o = $('#ovl'); if (!o) return; o.classList.remove('on'); setTimeout(() => o.remove(), 180); }

// rows: [{label, danger, disabled, onClick} | 'sep']
export function actionSheet(rows, label = '더보기') {
  const html = `<div class="ovl-dim"></div><div class="as" role="dialog" aria-label="${esc(label)}">
    <div class="as-card">${rows.map((r, i) => r === 'sep' ? '<hr>' : `<button class="as-row${r.danger ? ' danger' : ''}" data-i="${i}"${r.disabled ? ' disabled' : ''}>${esc(r.label)}</button>`).join('')}</div>
    <button class="as-card as-cancel" data-cancel>취소</button></div>`;
  const o = layer(html, 'ovl-as');
  o.onclick = (e) => {
    if (e.target.closest('[data-cancel]') || e.target.classList.contains('ovl-dim')) return closeOverlay();
    const b = e.target.closest('.as-row'); if (!b || b.disabled) return;
    closeOverlay(); rows[+b.dataset.i].onClick && rows[+b.dataset.i].onClick();
  };
}

// 삭제 확인창. onConfirm 은 Promise 를 돌려주고, 던지면 창 안에 오류 문구를 보여 주고 닫지 않는다.
export function confirmDelete({ title, body, onConfirm }) {
  const o = layer(`<div class="ovl-dim"></div><div class="dlg" role="alertdialog" aria-label="${esc(title)}"><h3>${esc(title)}</h3><p>${esc(body)}</p><p class="err" id="dl-err" hidden></p>
    <div class="dlg-btns"><button class="dlg-no" data-cancel>취소</button><button class="dlg-del" data-del>삭제</button></div></div>`, 'ovl-dlg');
  let busy = false;
  o.onclick = async (e) => {
    if (busy) return;
    if (e.target.closest('[data-cancel]') || e.target.classList.contains('ovl-dim')) return closeOverlay();
    if (!e.target.closest('[data-del]')) return;
    busy = true; const b = $('[data-del]', o); b.textContent = '지우는 중'; b.disabled = true; $('#dl-err', o).hidden = true;
    try { await onConfirm(); closeOverlay(); }
    catch { busy = false; b.textContent = '삭제'; b.disabled = false; const er = $('#dl-err', o); er.textContent = '지우지 못했어요. 잠시 뒤 다시 해 보세요.'; er.hidden = false; }
  };
}

// 글과 두 버튼이 있는 확인창(삭제가 아닌 일반 확인). ok 를 누르면 닫고 onOk 를 부른다.
export function confirmBox({ title, body, ok, no = '취소', onOk, onNo, img }) {
  const o = layer(`<div class="ovl-dim"></div><div class="dlg${img ? ' dlg--img' : ''}" role="alertdialog" aria-label="${esc(title)}">${img ? `<img class="dlg-img" src="${esc(img)}" alt="">` : ''}<h3>${esc(title)}</h3><p>${esc(body)}</p>
    <div class="dlg-btns"><button class="dlg-no" data-cancel>${esc(no)}</button><button class="dlg-ok" data-ok>${esc(ok)}</button></div></div>`, 'ovl-dlg');
  o.onclick = (e) => {
    if (e.target.closest('[data-cancel]') || e.target.classList.contains('ovl-dim')) { closeOverlay(); onNo && onNo(); return; }
    if (!e.target.closest('[data-ok]')) return;
    closeOverlay(); onOk && onOk();
  };
}
