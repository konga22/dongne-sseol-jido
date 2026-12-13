// Supabase 연결(라이브러리 없이 fetch만 씀). js/config.local.js 에 supabaseUrl·supabasePublishableKey 가 있을 때만 켜진다.
// 공개(publishable) 키와 로그인한 사용자 토큰만 쓴다. service_role·secret 키는 쓰지 않는다.
// 주의: 서버 값이 아직 없어 실제 서버로는 시험하지 못했다(2026-12-12 기준). 값이 오면 점검표 '서버' 항목을 눌러서 확인한다.
import { config } from './config.js';
import { appBase, toast } from './ui.js';

// 주소에 ?local=1 을 붙이면 서버를 끄고 이 기기 저장(가짜 시험 데이터 포함)만 쓴다. 서버가 막힌 발표장 대비·시험용.
export const enabled = !!(config.supabaseUrl && config.supabasePublishableKey) && !new URLSearchParams(location.search).get('local');
const URL_ = (config.supabaseUrl || '').replace(/\/$/, '');
const KEY = config.supabasePublishableKey;
const SK = 'dss:v1:session';
let session = null;

const j = async (r) => { if (!r.ok) { const t = await r.text().catch(() => ''); const e = new Error(`HTTP ${r.status}`); e.body = t; throw e; } const t = await r.text(); return t ? JSON.parse(t) : null; };
const H = (extra = {}) => ({ apikey: KEY, Authorization: `Bearer ${session?.access_token || KEY}`, 'Content-Type': 'application/json', ...extra });
const to = (ms) => AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined;

/* ---------- 카카오 로그인(선택) ----------
   익명으로 쓰는 사람이 원하면 같은 사용자(uid)에 카카오를 붙인다(linkIdentity). 이미 다른 사용자에 붙은 카카오면 그 사용자로 들어간다(로그인).
   카카오로 갔다 돌아오면 주소 조각에 #access_token=… 또는 #error=… 가 붙어 있다. 모듈이 읽히자마자 처리하고 주소를 정리한다(핀 링크는 복구). */
const RET = 'dss:v1:authret', INT = 'dss:v1:authintent';
const takeCallback = () => {
  const out = { intent: null, kind: null };
  try {
    const hp = new URLSearchParams(location.hash.replace(/^#/, '')), qp = new URLSearchParams(location.search);
    const tok = hp.get('access_token'), err = hp.get('error_code') || hp.get('error') || qp.get('error_code') || qp.get('error');
    if (!tok && !err && !qp.get('code')) return out;
    // 예전 로그인 때의 #access_token(이미 만료)이 사파리 탭 복원·뒤로 가기로 다시 실려 온 것: 알림 없이 버리고 주소만 정리한다.
    const exp = +hp.get('expires_at'), stale = !!tok && exp > 0 && exp < Date.now() / 1000;
    if (stale) { const ret0 = sessionStorage.getItem(RET); sessionStorage.removeItem(RET); ['error', 'error_code', 'error_description', 'code'].forEach((k) => qp.delete(k)); history.replaceState(null, '', location.pathname + (qp.toString() ? '?' + qp : '') + (ret0 || '#/')); return out; }
    out.intent = sessionStorage.getItem(INT) || 'login'; sessionStorage.removeItem(INT);
    if (tok) {
      const now = Math.floor(Date.now() / 1000), life = +hp.get('expires_in') || 3600;
      out.session = { access_token: tok, refresh_token: hp.get('refresh_token'), token_type: 'bearer', expires_in: life, expires_at: +hp.get('expires_at') || now + life };
      out.kind = 'ok';
    } else out.kind = /exists|already/i.test(err || '') ? 'exists' : /denied|cancel/i.test(err || qp.get('error_description') || '') ? 'denied' : 'error';
    const ret = sessionStorage.getItem(RET); sessionStorage.removeItem(RET);
    ['error', 'error_code', 'error_description', 'code'].forEach((k) => qp.delete(k));
    history.replaceState(null, '', location.pathname + (qp.toString() ? '?' + qp : '') + (ret || '#/'));
  } catch { out.kind = out.kind || 'error'; }
  return out;
};
export const callback = enabled ? takeCallback() : { intent: null, kind: null };
const goAuth = (intent) => {
  sessionStorage.setItem(INT, intent);
  if (/^#\/핀\//.test(decodeURIComponent(location.hash))) sessionStorage.setItem(RET, location.hash); else sessionStorage.removeItem(RET);
};
// 로그인에서 되돌아올 주소: 지금 열린 주소가 등록된 로그인 주소면 그 주소(같은 주소로 돌아와야 로그인 저장소가 같다), 아니면(pages.dev·시험 주소 등) 기본 APP_URL. 시험 주소(localhost)는 지금 주소 그대로.
// 카카오 로그인 화면은 다른 페이지 안(iframe, 예: 발표 자료 4장)에서 열리지 않는다(카카오가 막음). 그 안이면 바깥 창을 통째로 보낸다.
const goTop = (url) => { try { if (window.top !== window) { window.top.location.href = url; return; } } catch { /* 다른 주소에 끼워졌으면 그냥 이 창에서 */ } location.href = url; };
const redirect = () => encodeURIComponent((config.loginHosts || []).includes(location.hostname) ? location.origin + '/' : appBase());
// 홈 화면 앱(standalone)에서 카카오로 나가면 카카오톡·사파리로 넘어갔다가 홈 화면 앱으로 못 돌아오는 일이 있다.
// 나가기 전에 한 번만 안내하고, 나간 시각(AW)을 적어 둔다. 다시 앱이 보일 때 저장소에 카카오 세션이 생겨 있으면 로그인된 것으로 이어 간다.
const AW = 'dss:v1:authwait', AH = 'dss:v1:authhint';
const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const kakaoOf = (s) => !!s && !!s.user && ((s.user.app_metadata?.providers || []).includes('kakao') || (s.user.identities || []).some((i) => i.provider === 'kakao'));
const waitAge = () => { let w = 0; try { w = +localStorage.getItem(AW) || 0; } catch {} return w ? Date.now() - w : -1; };
async function beforeAuth() {
  try { localStorage.setItem(AW, String(Date.now())); } catch {}
  if (!standalone()) return;
  let seen = false; try { seen = localStorage.getItem(AH) === '1'; localStorage.setItem(AH, '1'); } catch {}
  if (seen) return;
  toast('카카오톡으로 넘어가면, 로그인 후 홈 화면의 얍을 다시 눌러 주세요', 3200);
  await new Promise((r) => setTimeout(r, 2600));
}
async function finishCallback() {
  if (!callback.session) return;
  let kept = null; try { kept = JSON.parse(localStorage.getItem(SK) || 'null'); } catch {}   // 돌아오기 전에 저장돼 있던 세션
  try {
    session = callback.session;
    session.user = await j(await fetch(`${URL_}/auth/v1/user`, { headers: H(), signal: to(8000) }));
    localStorage.setItem(SK, JSON.stringify(session));
  } catch {
    session = null;
    // 이미 카카오로 로그인돼 있던 세션이 있으면(auth()가 갱신해 계속 쓴다) 알림 없이 넘어간다. 저장된 세션이 없거나 익명이면 로그인 실패로 알린다.
    if (kept && kept.refresh_token && kept.user && ((kept.user.app_metadata?.providers || []).includes('kakao') || (kept.user.identities || []).some((i) => i.provider === 'kakao'))) callback.kind = null; else callback.kind = 'error';
  }
}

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
  lat: r.lat, lng: r.lng, color: r.pin_color || null, circle: r.circle, visibility: r.visibility, source: r.source, likes: r.like_count ?? r.likes ?? 0, anon: r.anon !== false,
  editedAt: r.edited_at ? Date.parse(r.edited_at) : null, expiresAt: r.expires_at ? Date.parse(r.expires_at) : null, createdAt: Date.parse(r.created_at),
});

export const remote = enabled ? {
  userId: () => session?.user?.id,
  callback,
  admin: false,    // 어드민 여부(서버 rpc/dongne_is_admin이 정한다. 로그인한 뒤 init에서 한 번 묻는다)
  profile: null,   // 서버에 있는 내 사용자 행(다른 기기에서 로그인했을 때 닉네임·친구 코드를 이어받는다)
  // 로그인 상태: anon=익명, kakao=카카오 연결됨, name=카카오에서 받은 이름(있을 때만)
  account() {
    const u = session?.user, um = u?.user_metadata || {};
    const kakao = !!(u && (u.app_metadata?.providers || []).includes('kakao') || (u?.identities || []).some((i) => i.provider === 'kakao'));
    const anon = !u || (u.is_anonymous !== false && !kakao);
    return { anon, kakao, admin: !anon && remote.admin === true, name: um.name || um.nickname || um.preferred_username || um.full_name || null };
  },
  // 익명 사용자에 카카오를 붙인다(핀·댓글 그대로). 카카오 동의 화면으로 이동한다.
  async linkKakao() {
    await auth(); goAuth('link'); await beforeAuth();
    const r = await j(await fetch(`${URL_}/auth/v1/user/identities/authorize?provider=kakao&redirect_to=${redirect()}&skip_http_redirect=true`, { headers: H(), signal: to(10000) }));
    goTop(r.url);
  },
  // 이미 카카오가 붙은 사용자로 들어간다(다른 기기). 이 기기의 익명 데이터는 보이지 않게 된다.
  async loginKakao() { goAuth('login'); await beforeAuth(); goTop(`${URL_}/auth/v1/authorize?provider=kakao&redirect_to=${redirect()}`); },
  // 앱이 다시 보일 때: 로그인하러 나갔다 온 뒤(1시간 안) 저장소에 카카오 세션이 생겼는데 이 화면은 아직 모르면 true
  loginReturned() {
    const a = waitAge(); if (a < 0) return false;
    if (a > 3600e3) { try { localStorage.removeItem(AW); } catch {} return false; }
    let s = null; try { s = JSON.parse(localStorage.getItem(SK) || 'null'); } catch {}
    return kakaoOf(s) && !kakaoOf(session);
  },
  async logout() {
    try { await fetch(`${URL_}/auth/v1/logout?scope=local`, { method: 'POST', headers: H(), signal: to(5000) }); } catch { /* 서버가 안 받아도 이 기기에서는 나간다 */ }
    session = null; localStorage.removeItem(SK);
  },
  async init(me) {
    await finishCallback();
    await auth();
    // 로그인하러 나갔다가 홈 화면 앱을 다시 눌러 들어온 경우(돌려받은 주소 조각이 없어도): 카카오 세션이 있으면 로그인된 것으로 알리고 쓰던 글·핀으로 이어 간다.
    { const a = waitAge(); if (a >= 0) { try { localStorage.removeItem(AW); } catch {} if (a < 3600e3 && !callback.kind && kakaoOf(session)) { callback.kind = 'ok'; callback.intent = callback.intent || 'login'; } } }
    const id = session.user.id;
    // 내 사용자 행이 없으면 만든다(닉네임은 처음 꽂을 때 정해지므로 임시값으로 먼저 만들고 setNick 때 고친다)
    const have = await rest(`dongne_users?id=eq.${id}&select=id,code,nick`);
    remote.profile = have[0] || null;
    if (!have.length) {
      // 이 기기에 남은 친구 코드가 이미 다른 사용자 것이면(세션이 사라진 뒤 새 익명으로 들어온 경우) 서버가 중복(409)으로 거절한다. 새 코드로 다시 만든다.
      let code = me.code;
      for (let i = 0; ; i++) {
        try { await rest('dongne_users', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ id, nick: me.nick || '동네주민', code }) }); break; }
        catch (e) { if (i >= 3 || e.message !== 'HTTP 409') throw e; code = Math.random().toString(36).slice(2, 10).toUpperCase(); }
      }
      if (code !== me.code) remote.profile = { id, code, nick: null };
    }
    remote.admin = false;
    remote.syncProfile().catch(() => { /* 서버 함수가 아직 없어도 앱은 그대로 */ });
    if (!remote.account().anon) { try { remote.admin = (await rest('rpc/dongne_is_admin', { method: 'POST', body: '{}' })) === true; } catch { /* 못 물으면 일반 사용자로 */ } }
    return id;
  },
  async pull() {
    const [pins, comments, reports, mine] = await Promise.all([
      rest('dongne_visible_pins?select=*&order=created_at.desc&limit=1000'),
      rest('dongne_comments?select=*&order=created_at.asc&limit=3000'),
      rest('dongne_reports?select=pin_id,user_id,created_at&limit=3000'),
      rest(`dongne_likes?select=pin_id&user_id=eq.${session.user.id}&limit=3000`),   // 내가 좋아요 한 핀: 하트 상태는 서버 값이 기준(이 기기 저장값은 지워지거나 사용자가 바뀌면 사라진다)
    ]);
    return {
      myLikes: mine.map((x) => x.pin_id),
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
  // 초대 코드 수락: 서버 함수만 친구 표에 양쪽 행을 넣는다(로그인한 사용자만)
  inviteInfo: async (code) => (await rest('rpc/dongne_invite_info', { method: 'POST', body: JSON.stringify({ p_code: code }) }))[0] || null,
  friendList: () => rest('rpc/dongne_friend_list', { method: 'POST', body: '{}' }),
  removeFriend: (id) => rest('rpc/dongne_remove_friend', { method: 'POST', body: JSON.stringify({ p_friend: id }) }),
  // 카카오에서 받은 이름·사진을 서버에 올린다(친구 목록·신청 카드에 보이는 값). 바뀌었을 때만.
  async syncProfile() {
    const u = session?.user, um = u?.user_metadata || {}, a = remote.account(); if (a.anon || !a.kakao) return;
    // 카카오가 http:// 주소를 줄 때가 있다. 카카오 사진 서버(kakaocdn.net)는 https 도 되므로 https 로 바꿔 올린다(서버는 https 만 받는다).
    const name = a.name || '', av = String(um.avatar_url || um.picture || '').replace(/^http:\/\//i, 'https://'), key = u.id + '|' + name + '|' + av;
    let last = null; try { last = JSON.parse(localStorage.getItem('dss:v1:pf') || 'null'); } catch { /* 옛 형식이면 다시 올린다 */ }
    if (last && last.key === key && Date.now() - last.at < 24 * 3600e3) return;   // 같은 값이면 하루에 한 번만(서버 값이 비었을 때 스스로 채워지게 하루 뒤엔 다시)
    await rest('rpc/dongne_set_profile', { method: 'POST', body: JSON.stringify({ p_name: name, p_avatar: av }) });
    localStorage.setItem('dss:v1:pf', JSON.stringify({ key, at: Date.now() }));
  },
  acceptInvite: (code) => rest('rpc/dongne_accept_invite', { method: 'POST', body: JSON.stringify({ p_code: code }) }),
  async friendCount() { return (await rest(`dongne_friends?select=friend_id&user_id=eq.${session.user.id}`)).length; },
  async setNick(nick) { await rest(`dongne_users?id=eq.${session.user.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ nick }) }); },
  async uploadPhoto(dataUrl, id, suffix = '') {
    const blob = await (await fetch(dataUrl)).blob();
    const path = `pins/${crypto.randomUUID()}.jpg`;   // 경로에 사용자 id를 넣지 않는다(지우기는 서버가 올린 사람으로 판단)
    await j(await fetch(`${URL_}/storage/v1/object/dongne-photos/${path}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'image/jpeg' }, body: blob, signal: to(20000) }));
    return path;
  },
  async addPin(p) {
    const path = p.photo && p.photo.startsWith('data:') ? await remote.uploadPhoto(p.photo, p.id) : null;
    try {
      await rest('dongne_pins', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({
        id: p.id, nick: p.nick || '동네주민', kind: p.kind, place: p.place, emotion: p.emotion, story: p.story || '', photo_path: path, lat: p.lat, lng: p.lng,
        pin_color: p.color || null, circle: p.circle, anon: p.anon !== false, visibility: p.visibility || '모두 공개', source: p.source || '사용자', expires_at: p.expiresAt ? new Date(p.expiresAt).toISOString() : null }) });
    } catch (e) { if (path) remote.removeFile(path).catch(() => {}); throw e; }   // 행 넣기가 실패하면 먼저 올린 사진을 지운다(쓰이지 않는 사진이 남지 않게)
  },
  // 내 핀 수정(글·종류·사진, 서버 트리거가 나머지 변경을 막는다). 사진을 바꾸면 새 사진을 먼저 올리고, 행 고치기가 성공한 뒤 옛 파일을 지운다.
  // 행 고치기가 실패하면 새 파일을 도로 지우고 던진다(옛 사진 그대로). photo: undefined=그대로, null=빼기, 'data:'=새 사진. 새 사진 주소(없으면 null)를 돌려준다.
  async editPin(p, fields, photo) {
    const patch = { ...fields }; let newPath = null;
    if ('color' in patch) { patch.pin_color = patch.color || null; delete patch.color; }
    if (photo) { newPath = await remote.uploadPhoto(photo, p.id, '-' + Date.now().toString(36)); patch.photo_path = newPath; }
    else if (photo === null) patch.photo_path = null;
    try { await rest(`dongne_pins?id=eq.${p.id}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(patch) }); }
    catch (e) { if (newPath) remote.removeFile(newPath).catch(() => {}); throw e; }
    if (photo !== undefined && p.photo) { const m = p.photo.match(/dongne-photos\/(.+)$/); if (m) remote.removeFile(m[1]).catch(() => {}); }
    return newPath ? photoUrl(newPath) : null;
  },
  // 핀별 미리보기 그림(공개 버킷 dongne-og, 파일 이름 '<핀id>.jpg'). 올리기는 덮어쓰기. 지우기는 없어도 조용히 지나간다.
  async putOg(id, blob) {
    const r = await fetch(`${URL_}/storage/v1/object/dongne-og/${id}.jpg`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }, body: blob, signal: to(20000) });
    if (!r.ok) { const e = new Error('HTTP ' + r.status); e.body = await r.text().catch(() => ''); throw e; }
  },
  async removeOg(id) {
    const r = await fetch(`${URL_}/storage/v1/object/dongne-og/${id}.jpg`, { method: 'DELETE', headers: { apikey: KEY, Authorization: `Bearer ${session.access_token}` }, signal: to(10000) });
    if (!r.ok && r.status !== 404 && r.status !== 400) { const e = new Error('HTTP ' + r.status); e.body = await r.text().catch(() => ''); throw e; }
  },
  ogUrl: (id, v) => `${URL_}/storage/v1/object/public/dongne-og/${id}.jpg${v ? '?v=' + v : ''}`,
  async removeFile(path) {
    const r = await fetch(`${URL_}/storage/v1/object/dongne-photos/${path}`, { method: 'DELETE', headers: { apikey: KEY, Authorization: `Bearer ${session.access_token}` }, signal: to(10000) });
    if (!r.ok && r.status !== 404) { const e = new Error('HTTP ' + r.status); e.body = await r.text().catch(() => ''); throw e; }
  },
  async deletePin(p) {
    await remote.removeOg(p.id).catch(() => {});   // 행을 지우면 올린 사람 판별이 안 되니 그림을 먼저(실패해도 핀 삭제는 계속)
    const m = p.photo && p.photo.match(/dongne-photos\/(.+)$/);
    if (m) { const r = await fetch(`${URL_}/storage/v1/object/dongne-photos/${m[1]}`, { method: 'DELETE', headers: { apikey: KEY, Authorization: `Bearer ${session.access_token}` }, signal: to(10000) }); if (!r.ok && r.status !== 404) { const e = new Error('HTTP ' + r.status); e.body = await r.text().catch(() => ''); throw e; } }
    await rest(`dongne_pins?id=eq.${p.id}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
  },
  // 어드민 전용(서버 함수가 어드민인지 검사한다): 신고 들어온 핀(숨겨진 것 포함) / 어느 핀이든 삭제 / 신고 지우기
  async adminReports() {
    const l = await rest('rpc/dongne_admin_reports', { method: 'POST', body: '{}' });
    return l.map((r) => ({ ...fromRow(r), reportCount: Number(r.report_count) || 0, lastReportAt: r.last_report_at ? Date.parse(r.last_report_at) : null, hidden: !!r.hidden }));
  },
  async adminDeletePin(id) {
    const path = await rest('rpc/dongne_admin_delete_pin', { method: 'POST', body: JSON.stringify({ p_pin: id }) });
    if (path) await remote.removeFile(path).catch(() => { /* 핀은 이미 지워졌다. 사진 파일만 남는 경우라 조용히 */ });
    await remote.removeOg(id).catch(() => {});
  },
  adminClearReports: (id) => rest('rpc/dongne_admin_clear_reports', { method: 'POST', body: JSON.stringify({ p_pin: id }) }),
  addComment: (c) => rest('dongne_comments', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ id: c.id, pin_id: c.pinId, nick: c.nick || '동네주민', text: c.text }) }),
  like: (pinId, on) => on
    ? rest('dongne_likes', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ pin_id: pinId }) })
    : rest(`dongne_likes?pin_id=eq.${pinId}&user_id=eq.${session.user.id}`, { method: 'DELETE' }),
  report: (pinId) => rest('dongne_reports', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify({ pin_id: pinId }) }),
} : null;
