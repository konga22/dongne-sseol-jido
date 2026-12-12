// Supabase 연결(라이브러리 없이 fetch만 씀). js/config.local.js 에 supabaseUrl·supabasePublishableKey 가 있을 때만 켜진다.
// 공개(publishable) 키와 로그인한 사용자 토큰만 쓴다. service_role·secret 키는 쓰지 않는다.
// 주의: 서버 값이 아직 없어 실제 서버로는 시험하지 못했다(2026-12-12 기준). 값이 오면 점검표 '서버' 항목을 눌러서 확인한다.
import { config } from './config.js';

// 주소에 ?local=1 을 붙이면 서버를 끄고 이 기기 저장(가짜 시험 데이터 포함)만 쓴다. 서버가 막힌 발표장 대비·시험용.
export const enabled = !!(config.supabaseUrl && config.supabasePublishableKey) && !new URLSearchParams(location.search).get('local');
const URL_ = (config.supabaseUrl || '').replace(/\/$/, '');
const KEY = config.supabasePublishableKey;
const SK = 'dss:v1:session';
let session = null;

const j = async (r) => { if (!r.ok) { const t = await r.text().catch(() => ''); const e = new Error(`HTTP ${r.status}`); e.body = t; throw e; } const t = await r.text(); return t ? JSON.parse(t) : null; };
const H = (extra = {}) => ({ apikey: KEY, Authorization: `Bearer ${session?.access_token || KEY}`, 'Content-Type': 'application/json', ...extra });
const to = (ms) => AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined;

async function auth() {
  try { session = JSON.parse(localStorage.getItem(SK) || 'null'); } catch { session = null; }
  const now = Date.now() / 1000;
  if (session && session.expires_at > now + 60) return;
  if (session?.refresh_token) {
    try { session = await j(await fetch(`${URL_}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: H(), body: JSON.stringify({ refresh_token: session.refresh_token }), signal: to(8000) })); localStorage.setItem(SK, JSON.stringify(session)); return; } catch { session = null; }
  }
  // 익명 로그인: 가입 없이 쓰기. 대시보드에서 Anonymous sign-ins 가 켜져 있어야 한다.
  session = await j(await fetch(`${URL_}/auth/v1/signup`, { method: 'POST', headers: H(), body: JSON.stringify({ data: {} }), signal: to(8000) }));
  localStorage.setItem(SK, JSON.stringify(session));
}
const rest = (path, opts = {}) => fetch(`${URL_}/rest/v1/${path}`, { ...opts, headers: H(opts.headers), signal: to(10000) }).then(j);

const photoUrl = (p) => (p ? `${URL_}/storage/v1/object/public/dongne-photos/${p}` : null);
const fromRow = (r) => ({
  id: r.id, authorId: r.author_id, nick: r.nick, kind: r.kind, place: r.place, emotion: r.emotion, story: r.story, photo: photoUrl(r.photo_path),
  lat: r.lat, lng: r.lng, circle: r.circle, visibility: r.visibility, source: r.source, likes: r.like_count ?? r.likes ?? 0,
  editedAt: r.edited_at ? Date.parse(r.edited_at) : null, expiresAt: r.expires_at ? Date.parse(r.expires_at) : null, createdAt: Date.parse(r.created_at),
});

export const remote = enabled ? {
  userId: () => session?.user?.id,
  async init(me) {
    await auth();
    const id = session.user.id;
    // 내 사용자 행이 없으면 만든다(닉네임은 처음 꽂을 때 정해지므로 임시값으로 먼저 만들고 setNick 때 고친다)
    const have = await rest(`dongne_users?id=eq.${id}&select=id,code`);
    if (!have.length) await rest('dongne_users', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ id, nick: me.nick || '동네주민', code: me.code }) });
    return id;
  },
  async pull() {
    const [pins, comments, reports] = await Promise.all([
      rest('dongne_visible_pins?select=*&order=created_at.desc&limit=1000'),
      rest('dongne_comments?select=*&order=created_at.asc&limit=3000'),
      rest('dongne_reports?select=pin_id,user_id,created_at&limit=3000'),
    ]);
    return {
      pins: pins.map(fromRow),
      comments: comments.map((c) => ({ id: c.id, pinId: c.pin_id, authorId: c.author_id, nick: c.nick, text: c.text, createdAt: Date.parse(c.created_at) })),
      reports: reports.map((r) => ({ pinId: r.pin_id, by: r.user_id, at: Date.parse(r.created_at) })),
    };
  },
  // 증분 읽기: 마지막으로 받은 시각 이후에 생긴 것만 받는다(2초 겹쳐 받고 id로 걸러 늦게 확정된 행을 놓치지 않는다).
  async pullSince(c) {
    const f = (ms) => encodeURIComponent(new Date(Math.max(0, ms - 2000)).toISOString());
    const [pins, comments, reports] = await Promise.all([
      rest(`dongne_visible_pins?select=*&created_at=gt.${f(c.p)}&order=created_at.asc&limit=300`),
      rest(`dongne_comments?select=*&created_at=gt.${f(c.c)}&order=created_at.asc&limit=500`),
      rest(`dongne_reports?select=pin_id,user_id,created_at&created_at=gt.${f(c.r)}&limit=500`),
    ]);
    return {
      pins: pins.map(fromRow),
      comments: comments.map((x) => ({ id: x.id, pinId: x.pin_id, authorId: x.author_id, nick: x.nick, text: x.text, createdAt: Date.parse(x.created_at) })),
      reports: reports.map((r) => ({ pinId: r.pin_id, by: r.user_id, at: Date.parse(r.created_at) })),
    };
  },
  async setNick(nick) { await rest(`dongne_users?id=eq.${session.user.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ nick }) }); },
  async uploadPhoto(dataUrl, id, suffix = '') {
    const blob = await (await fetch(dataUrl)).blob();
    const path = `${session.user.id}/${id}${suffix}.jpg`;
    await j(await fetch(`${URL_}/storage/v1/object/dongne-photos/${path}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'image/jpeg' }, body: blob, signal: to(20000) }));
    return path;
  },
  async addPin(p) {
    const path = p.photo && p.photo.startsWith('data:') ? await remote.uploadPhoto(p.photo, p.id) : null;
    await rest('dongne_pins', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({
      id: p.id, nick: p.nick || '동네주민', kind: p.kind, place: p.place, emotion: p.emotion, story: p.story || '', photo_path: path, lat: p.lat, lng: p.lng,
      circle: p.circle, visibility: p.visibility || '모두 공개', source: p.source || '사용자', expires_at: p.expiresAt ? new Date(p.expiresAt).toISOString() : null }) });
  },
  // 내 핀 수정(글·종류·사진, 서버 트리거가 나머지 변경을 막는다). 사진을 바꾸면 새 사진을 먼저 올리고, 행 고치기가 성공한 뒤 옛 파일을 지운다.
  // 행 고치기가 실패하면 새 파일을 도로 지우고 던진다(옛 사진 그대로). photo: undefined=그대로, null=빼기, 'data:'=새 사진. 새 사진 주소(없으면 null)를 돌려준다.
  async editPin(p, fields, photo) {
    const patch = { ...fields }; let newPath = null;
    if (photo) { newPath = await remote.uploadPhoto(photo, p.id, '-' + Date.now().toString(36)); patch.photo_path = newPath; }
    else if (photo === null) patch.photo_path = null;
    try { await rest(`dongne_pins?id=eq.${p.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) }); }
    catch (e) { if (newPath) remote.removeFile(newPath).catch(() => {}); throw e; }
    if (photo !== undefined && p.photo) { const m = p.photo.match(/dongne-photos\/(.+)$/); if (m) remote.removeFile(m[1]).catch(() => {}); }
    return newPath ? photoUrl(newPath) : null;
  },
  async removeFile(path) {
    const r = await fetch(`${URL_}/storage/v1/object/dongne-photos/${path}`, { method: 'DELETE', headers: { apikey: KEY, Authorization: `Bearer ${session.access_token}` }, signal: to(10000) });
    if (!r.ok && r.status !== 404) { const e = new Error('HTTP ' + r.status); e.body = await r.text().catch(() => ''); throw e; }
  },
  async deletePin(p) {
    const m = p.photo && p.photo.match(/dongne-photos\/(.+)$/);
    if (m) { const r = await fetch(`${URL_}/storage/v1/object/dongne-photos/${m[1]}`, { method: 'DELETE', headers: { apikey: KEY, Authorization: `Bearer ${session.access_token}` }, signal: to(10000) }); if (!r.ok && r.status !== 404) { const e = new Error('HTTP ' + r.status); e.body = await r.text().catch(() => ''); throw e; } }
    await rest(`dongne_pins?id=eq.${p.id}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  },
  addComment: (c) => rest('dongne_comments', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ id: c.id, pin_id: c.pinId, nick: c.nick || '동네주민', text: c.text }) }),
  like: (pinId, on) => on
    ? rest('dongne_likes', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ pin_id: pinId }) })
    : rest(`dongne_likes?pin_id=eq.${pinId}&user_id=eq.${session.user.id}`, { method: 'DELETE' }),
  report: (pinId) => rest('dongne_reports', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ pin_id: pinId }) }),
} : null;
