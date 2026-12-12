// 화면 점검용(배포 안 함): 보이는 글자의 대비(4.5:1, 큰 글자 3:1)와 가로로 삐져나온 요소를 센다.
// 사용: await import('/tools/audit.js'); window.__audit('#phone')
window.__audit = function (rootSel) {
  const root = document.querySelector(rootSel) || document.body;
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(parseFloat); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const over = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
  const bgOf = (el) => { const layers = []; let e = el; while (e && e !== document.documentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= .99) break; } e = e.parentElement; }
    let acc = layers.length && layers[layers.length - 1].a >= .99 ? layers.pop() : { r: 255, g: 255, b: 255, a: 1 }; while (layers.length) acc = over(layers.pop(), acc); return acc; };
  const vis = (el) => { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false; let e = el; while (e) { const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) < .05) return false; e = e.parentElement; } return true; };
  const bad = [], seen = new Set(), w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())) { const t = n.textContent.trim(); if (!t) continue; const el = n.parentElement; if (!el || seen.has(el)) continue; seen.add(el); if (!vis(el)) continue;
    const cs = getComputedStyle(el), fg = parse(cs.color); if (!fg) continue; const bg = bgOf(el), f = over(fg, bg), L1 = lum(f), L2 = lum(bg), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
    const size = parseFloat(cs.fontSize), need = size >= 18 || (size >= 14 && parseInt(cs.fontWeight) >= 700) ? 3 : 4.5;
    if (ratio < need) bad.push({ t: t.slice(0, 16), ratio: +ratio.toFixed(2), need, size, cls: (el.className || el.tagName) + '' }); }
  const clip = []; root.querySelectorAll('*').forEach((el) => { if (!vis(el)) return; const r = el.getBoundingClientRect(); if (r.right > innerWidth + 1 || r.left < -1) { const cs = getComputedStyle(el.parentElement || el); if (!/(auto|scroll)/.test(cs.overflowX) && !el.closest('.cards,#chips,.leaflet-container,.pin-wrap,#fp .mine')) clip.push((el.className || el.tagName) + ''); } });
  return { contrast: bad.slice(0, 12), clip: [...new Set(clip)].slice(0, 8) };
};
