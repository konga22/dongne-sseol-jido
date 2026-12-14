// 새 디자인(redesign, 12/15 Gemini 회의 028): 내 발자국 = 손으로 돌리는 로우폴리 3D 한반도.
// 시·군·구 251곳(통계청 경계, geo.js)을 각진 판으로 세우고, 내가 핀을 꽂은 곳만 체리 로즈 기둥으로 솟게 한다(16 + 핀 1개당 8, 최대 64 — 서울 구는 면적이 작아 Gemini 안 6·36보다 높여야 보인다).
// 플랫 셰이딩, 방향광 1 + 주변광 1, 손가락으로 끌면 돌고(관성), 기둥을 누르면 이름 · 썰 수. 움직임이 멈추면 그리기도 멈춘다.
// WebGL이 없으면 null을 돌려주고 footprint.js가 예전 SVG 지도를 그린다.
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const X0 = 124.5, Y1 = 38.7, K = 100, CX = Math.cos(36.5 * Math.PI / 180);
const proj = ([lo, la]) => [(lo - X0) * CX * K, (Y1 - la) * K];

export async function mountKorea3D(box, { features, counts, onTap }) {
  let THREE;
  try {
    THREE = await import('three');
    const t = document.createElement('canvas');
    if (!(t.getContext('webgl2') || t.getContext('webgl'))) throw new Error('webgl');
  } catch { return null; }
  box.innerHTML = '';
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const cv = renderer.domElement; cv.className = 'k3d'; cv.setAttribute('role', 'img');
  const mine = [...counts.keys()].length;
  cv.setAttribute('aria-label', `내가 핀을 꽂은 시군구 ${mine}곳이 솟아 있는 대한민국 입체 지도. 끌어서 돌려 볼 수 있어요.`);
  const tip = document.createElement('div'); tip.className = 'k3d-tip'; tip.hidden = true;
  const hint = document.createElement('div'); hint.className = 'k3d-hint'; hint.textContent = '끌어서 돌려 보기';
  box.append(cv, tip, hint);

  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 1.55));
  const sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.position.set(-200, 420, 260); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 6000);
  const world = new THREE.Group(); scene.add(world);    // 돌리는 판
  const css = (n, d) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d;
  const grey = new THREE.MeshLambertMaterial({ color: 0xE6E8EC, flatShading: true });
  const rose = new THREE.MeshLambertMaterial({ color: new THREE.Color(css('--accent', '#FF2E5B')), flatShading: true });
  const BASE = 4, pillars = [], meshes = [], border = [];
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const f of features) {
    const n = counts.get(f.code) || 0, h = n ? Math.min(64, BASE + 12 + 8 * n) : BASE;
    const shapes = [];
    for (const poly of f.polys) {
      const pts = poly[0].map((pt) => { const [x, y] = proj(pt); minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); return new THREE.Vector2(x, -y); });
      if (pts.length < 3) continue;
      const sh = new THREE.Shape(pts);
      poly.slice(1).forEach((hole) => sh.holes.push(new THREE.Path(hole.map((pt) => { const [x, y] = proj(pt); return new THREE.Vector2(x, -y); }))));
      shapes.push(sh);
      // 윗면 경계선(이웃 구와 구분)
      for (let i = 0; i < poly[0].length - 1; i++) { const [ax, ay] = proj(poly[0][i]), [bx, by] = proj(poly[0][i + 1]); border.push(ax, h + .15, ay, bx, h + .15, by); }
    }
    if (!shapes.length) continue;
    const geo = new THREE.ExtrudeGeometry(shapes, { depth: h, bevelEnabled: false, curveSegments: 1 });
    const m = new THREE.Mesh(geo, n ? rose : grey);
    m.rotation.x = -Math.PI / 2;            // 모양의 y(북쪽) → -z(멀리), 밀어낸 방향 → 위
    m.userData = { name: f.name, n, h };
    world.add(m); meshes.push(m);
    if (n) pillars.push(m);
  }
  const lines = new THREE.BufferGeometry(); lines.setAttribute('position', new THREE.Float32BufferAttribute(border, 3));
  const borderLines = new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 }));
  world.add(borderLines);
  // 판 가운데를 돌림 축으로
  const cx = (minX + maxX) / 2, cz = (minY + maxY) / 2, span = Math.max(maxX - minX, maxY - minY);
  world.children.forEach((o) => { o.position.x -= cx; o.position.z -= cz; });

  let W = 0, H = 0, raf = 0, last = 0, alive = true;
  const st = { yaw: -.22, tilt: .82, vy: 0, rise: reduced() ? 1 : 0 };
  function size() {
    W = box.clientWidth; H = box.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); draw();
  }
  function place() {
    const dist = span * .46 / (Math.tan(THREE.MathUtils.degToRad(15)) * Math.min(1, W / H));
    camera.position.set(0, Math.sin(st.tilt) * dist, Math.cos(st.tilt) * dist); camera.lookAt(0, 0, 0);
    world.rotation.y = st.yaw;
    const r = st.rise; pillars.forEach((m) => { m.scale.z = r; });   // 기둥이 '탁' 솟는다(밀어낸 방향 = 모양의 z)
    borderLines.visible = r > .98;
  }
  function draw() { place(); renderer.render(scene, camera); }
  function step(now) {
    raf = 0; if (!alive) return;
    const dt = Math.min(.034, (now - (last || now)) / 1000 || .016); last = now;
    let moving = false;
    if (Math.abs(st.vy) > .0004 && !drag) { st.yaw += st.vy; st.vy *= Math.pow(.88, dt * 60); moving = true; }   // 놓은 뒤 관성
    if (st.rise < 1) { st.t = (st.t || 0) + dt / .55; const t = Math.min(1, st.t); st.rise = t < 1 ? 1 + 1.7 * Math.pow(t - 1, 3) + .7 * Math.pow(t - 1, 2) : 1; moving = t < 1; if (t >= 1) st.rise = 1; }
    draw();
    if (moving) kick(); else last = 0;
  }
  function kick() { if (!raf && alive) raf = requestAnimationFrame(step); }

  // 손가락: 가로로 끌면 돌고 세로로 끌면 기울기(위에서 보기 ↔ 비스듬히)
  let drag = false, px = 0, py = 0, moved = 0, lastDx = 0;
  cv.style.touchAction = 'none';
  cv.addEventListener('pointerdown', (e) => { drag = true; moved = 0; px = e.clientX; py = e.clientY; st.vy = 0; try { cv.setPointerCapture(e.pointerId); } catch { /* 이미 끝난 손가락 */ } hint.hidden = true; });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    st.yaw += dx * .008; lastDx = dx * .008; st.tilt = Math.max(.45, Math.min(1.35, st.tilt - dy * .006)); tip.hidden = true; draw();
  });
  const up = (e) => {
    if (!drag) return; drag = false;
    if (moved < 6) pick(e); else { st.vy = lastDx; kick(); }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { drag = false; });
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  function pick(e) {
    const r = cv.getBoundingClientRect(); v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(v2, camera); const hit = ray.intersectObjects(meshes, false)[0];
    if (!hit) { tip.hidden = true; return; }
    const d = hit.object.userData;
    tip.textContent = d.n ? `${d.name} · 썰 ${d.n}개` : d.name; tip.classList.toggle('on', !!d.n);
    tip.style.left = `${e.clientX - r.left}px`; tip.style.top = `${e.clientY - r.top}px`; tip.hidden = false;
    onTap?.(d);
  }

  const ro = new ResizeObserver(size); ro.observe(box); size(); kick();
  return {
    // 9:16 카드에 지금 돌려 놓은 모습 그대로 쓰도록 한 장 찍어 준다
    snapshot() { draw(); return cv.toDataURL('image/png'); },
    dispose() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); world.traverse((o) => o.geometry?.dispose()); [grey, rose, borderLines.material].forEach((m) => m.dispose()); renderer.dispose(); renderer.forceContextLoss(); cv.remove(); tip.remove(); hint.remove(); },
  };
}
