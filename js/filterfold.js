// 새 디자인(redesign, 12/15 Gemini 회의 028): 위 둘째 줄 칩 7개(전체/친구 + 종류 6개)를 칩 하나 `전체 · 필터 ▾`로 접는다.
// 누르면 원래 칩 줄이 그 아래로 펼쳐지고, 칩을 하나 고르면 다시 접힌다. 원래 칩 코드(main.js)는 그대로 쓴다.
const $ = (s) => document.querySelector(s);
const chips = $('#chips'), top = $('#topbar');
const btn = document.createElement('button');
btn.id = 'filterbtn'; btn.className = 'glass'; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'chips');
top.append(btn);
const live = () => document.documentElement.dataset.mode === '지금';
function label() {
  const scope = chips.querySelector('#scope .sc.on')?.textContent || '전체';
  const on = [...chips.querySelectorAll('#emos .chip.on')].map((b) => b.textContent);
  const what = live() ? '동네' : on.length ? (on.length > 1 ? `${on[0]} 외 ${on.length - 1}` : on[0]) : '필터';
  btn.innerHTML = `<span>${scope}</span><i>·</i><span class="${on.length ? 'hot' : ''}">${what}</span><em>${chips.classList.contains('open') ? '▴' : '▾'}</em>`;
  btn.classList.toggle('set', scope !== '전체' || on.length > 0);
}
const open = (v) => { chips.classList.toggle('open', v); btn.setAttribute('aria-expanded', String(v)); label(); };
btn.onclick = () => open(!chips.classList.contains('open'));
chips.addEventListener('click', (e) => { if (e.target.closest('button')) setTimeout(() => open(false), 160); });
new MutationObserver(label).observe(chips, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
new MutationObserver(() => { open(false); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
document.addEventListener('pointerdown', (e) => { if (chips.classList.contains('open') && !e.target.closest('#chips, #filterbtn')) open(false); });
label();
