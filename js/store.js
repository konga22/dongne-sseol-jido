// 저장소: 기본은 이 기기(localStorage). js/config.local.js 에 Supabase 값이 있으면 같은 함수를 그대로 쓰되 쓸 때마다 서버에도 보낸다(실패하면 onSyncError).
// 읽기는 늘 메모리(pins·comments)에서 하므로 화면 코드는 서버 여부를 모른다. 서버 쪽은 await store.ready 뒤 pull 한 값으로 메모리를 채운다.
import { remote } from './remote.js';
const K = 'dss:v1:';
const load = (k, d) => { try { const v = localStorage.getItem(K + k); return v ? JSON.parse(v) : d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(K + k, JSON.stringify(v)); return true; } catch { return false; } };
const rid = (p) => p + '_' + Math.random().toString(36).slice(2, 8);

let pins = load('pins', []);
let comments = load('comments', []);
let likes = load('likes', []);       // 내가 좋아요 한 핀 id
let serverLikes = new Set();         // 마지막으로 서버에서 받은 내 좋아요(핀 like_count에 이미 들어 있는 몫)
const takeLikes = (d) => { if (!d.myLikes) return; likes = d.myLikes.slice(); serverLikes = new Set(likes); save('likes', likes); };
let reports = load('reports', []);   // [{pinId, by}]
let me = load('me', null) || { id: rid('u'), nick: null, code: rid('c').toUpperCase() };
let circles = load('circles', [me.code]), friendIds = new Set();
let seen = load('seen', {});   // 내 핀마다 이미 본 댓글 수
let stress = [];
save('me', me);
const nid = (p) => (remote ? crypto.randomUUID() : rid(p));
// 가벼운 쓰기(좋아요·신고·닉네임·초대)는 화면을 먼저 바꾸고 서버에 보낸다. 실패하면 undo로 되돌린다.
// 핀·댓글처럼 남는 글은 이렇게 하지 않고 서버가 받은 뒤에만 확정한다(addPin·addComment).
const sync = (fn, undo) => { if (!remote || store.offline) return; Promise.resolve().then(fn).catch((e) => { console.warn('서버 저장 실패', e, e.body); if (undo) { try { undo(); } catch {} store.onRevert && store.onRevert(); } store.onSyncError && store.onSyncError(/limit/.test(e.body || '') ? 'limit' : 'fail'); }); };
// 한국 안(서버 검사와 같은 범위: 위도 33~39, 경도 124~132)인지
const inKorea = (lat, lng) => Number.isFinite(lat) && Number.isFinite(lng) && lat >= 33 && lat <= 39 && lng >= 124 && lng <= 132;

const NICK_A = ['골목', '새벽', '졸린', '느긋한', '비오는', '옥상', '동네', '말없는'];
const NICK_B = ['고양이', '붕어빵', '가로등', '자전거', '편의점', '벤치', '참새', '우산'];

let cur = { p: 0, c: 0, r: 0 };
const maxAt = (a, f, d) => a.reduce((m, x) => Math.max(m, f(x) || 0), d);
function setCursor() { cur = { p: maxAt(pins, (p) => p.createdAt, 0), c: maxAt(comments, (c) => c.createdAt, 0), r: maxAt(reports, (r) => r.at, 0) }; }
// 미리보기 그림을 만들 핀: 만료되지 않은 것. 모두 공개 핀은 글·동네가 든 그림, 친구만 핀은 내용 없는 그림(글·장소 이름·정확한 위치 없음)으로 그린다.
const ogWanted = (p) => !(p.expiresAt && p.expiresAt <= Date.now());
const ogDraw = async (p) => { const m = await import('./ogimage.js'); return (p.visibility || '모두 공개') === '모두 공개' ? m.renderOg(p) : m.renderOgFriends(p); };
// 올리거나 고친 핀의 미리보기 그림을 뒤에서 맞춘다(만료된 핀은 지움). 실패해도 핀 저장에는 영향 없다(기본 미리보기가 나온다).
async function syncOg(p) {
  try {
    if (!ogWanted(p)) { await remote.removeOg(p.id); return; }
    const b = await ogDraw(p); if (b) await remote.putOg(p.id, b);
  } catch { /* 조용히: 그림이 없으면 기본 미리보기 */ }
}
export const store = {
  remote: !!remote,
  ogUrl: (id, v) => (remote ? remote.ogUrl(id, v) : null),
  onSyncError: null,
  // 서버가 켜져 있으면 로그인(익명)하고 서버 값으로 메모리를 채운다. 실패하면 이 기기 저장으로 계속 쓴다.
  ready: remote ? (async () => {
    try {
      const id = await remote.init(me);
      if (me.id !== id) {   // 다른 사용자로 바뀜(처음 접속·카카오 로그인·로그아웃 뒤): 이 기기에 남은 좋아요·본 댓글 수는 이전 사용자 것이라 비운다
        likes = []; seen = {}; save('likes', likes); save('seen', seen);
        me = { ...me, id }; save('me', me);
      }
      const pf = remote.profile;   // 서버에 있는 내 정보를 이어받는다(다른 기기에서 같은 카카오로 들어왔을 때)
      if (pf) { me = { ...me, nick: pf.nick && pf.nick !== '동네주민' ? pf.nick : me.nick, code: pf.code || me.code }; save('me', me); if (!circles.includes(me.code)) { circles.push(me.code); save('circles', circles); } }
      const d = await remote.pull();
      pins = d.pins; comments = d.comments; reports = d.reports; takeLikes(d); setCursor();
      if (!remote.account().anon) { try { await store.friends(); } catch { /* 친구 목록을 못 받아도 핀은 보인다 */ } }   // 친구 칩이 목록을 안 열어도 되도록 시작 때 한 번
    } catch (e) { console.warn('서버에 연결하지 못했어요. 이 기기 저장으로 계속해요.', e); store.offline = true; }
  })() : Promise.resolve(),
  offline: false,
  async refresh() { if (!remote || store.offline) return; const d = await remote.pull(); pins = d.pins; comments = d.comments; reports = d.reports; takeLikes(d); setCursor(); },
  // 주기 읽기: 새로 생긴 핀·댓글·신고만 받아 메모리에 합친다. 반환: 바뀐 것(없으면 null).
  async poll() {
    if (!remote || store.offline) return null;
    const d = await remote.pullSince(cur);
    const hadP = new Set(pins.map((p) => p.id)), hadC = new Set(comments.map((c) => c.id)), hadR = new Set(reports.map((r) => r.pinId + '|' + r.by));
    const newPins = d.pins.filter((p) => !hadP.has(p.id)), newComments = d.comments.filter((c) => !hadC.has(c.id)), newReports = d.reports.filter((r) => !hadR.has(r.pinId + '|' + r.by));
    pins = pins.concat(newPins); comments = comments.concat(newComments); reports = reports.concat(newReports);
    cur = { p: Math.max(cur.p, maxAt(d.pins, (p) => p.createdAt, 0)), c: Math.max(cur.c, maxAt(d.comments, (c) => c.createdAt, 0)), r: Math.max(cur.r, maxAt(d.reports, (r) => r.at, 0)) };
    return newPins.length || newComments.length || newReports.length ? { newPins, newComments, newReports } : null;
  },
  me: () => me,
  // 친구 수: 서버가 켜져 있으면 서버의 친구 표, 아니면 이 기기에 들어온 초대 코드 수(내 코드 제외)
  async friendCount() { if (remote && !store.offline) { try { return await remote.friendCount(); } catch { return null; } } return circles.filter((c) => c !== me.code).length; },
  // 익명이 아닐 때 핀에 쓰는 이름: 카카오에서 받은 이름, 없으면 앱 닉네임
  postName: () => (remote && remote.account().name) || me.nick || '동네주민',
  // 카카오 로그인(선택). 서버가 꺼져 있으면 쓸 수 없다.
  // 어드민 모드(이 기기에서만 화면을 일반 사용자처럼 보이게 하는 스위치, 서버 권한은 그대로). 기본 켜짐. realAdmin 은 스위치를 보여 줄지 판단하는 실제 어드민 여부.
  adminView: () => { try { return localStorage.getItem('dss:v1:adminView') !== 'off'; } catch { return true; } },
  setAdminView(on) { try { on ? localStorage.removeItem('dss:v1:adminView') : localStorage.setItem('dss:v1:adminView', 'off'); } catch {} },
  account: () => { if (!(remote && !store.offline)) return null; const a = remote.account(); return a && a.admin ? { ...a, realAdmin: true, admin: store.adminView() } : a; },
  linkKakao: () => remote.linkKakao(),
  loginKakao: () => remote.loginKakao(),
  loginResult: () => (remote ? remote.callback : { kind: null }),
  loginReturned: () => !!remote && !store.offline && remote.loginReturned(),
  async logout() {
    await remote.logout();
    ['me', 'circles', 'likes', 'seen'].forEach((k) => localStorage.removeItem(K + k));   // 새 익명 사용자로 시작한다
    location.replace(location.pathname + location.search);
  },
  suggestNick: () => NICK_A[Math.floor(Math.random() * 8)] + NICK_B[Math.floor(Math.random() * 8)],
  setNick(n) { me.nick = n; save('me', me); sync(() => remote.setNick(n)); },
  circles: () => circles,
  isFriendAuthor: (id) => friendIds.has(id),
  // 초대 코드로 친구 지도에 들어간다. 화면용 목록은 바로, 서버 친구 맺기는 로그인한 뒤에(로그인 전이면 코드를 보관했다가 로그인 후 처리).
  joinCircle(c) {
    if (!c) return;
    if (remote && !store.offline) { if (c !== me.code) save('invite', c); return; }   // 서버가 있으면 친구 신청 카드에서 [친구 되기]를 눌러야 맺어진다(아래 acceptInvite)
    if (!circles.includes(c)) { circles.push(c); save('circles', circles); }
  },
  // 친구 신청(초대 코드): 보관 → 카드에 보일 정보 → 수락/나중에
  pendingInvite: () => (remote && !store.offline ? load('invite', null) : null),
  inviteInfo: (c) => remote.inviteInfo(c),
  dismissInvite() { localStorage.removeItem(K + 'invite'); },
  async acceptInvite(c) {
    await remote.acceptInvite(c); localStorage.removeItem(K + 'invite');
    await store.friends().catch(() => {}); await store.refresh().catch(() => {});
  },
  // 친구 목록. 친구 지도('친구' 범위)가 쓰는 친구 코드도 함께 맞춘다.
  async friends() {
    const l = await remote.friendList();
    friendIds = new Set(l.map((f) => f.friend_id));
    circles = [me.code].concat(l.map((f) => f.code).filter(Boolean)); save('circles', circles);   // 서버 친구 목록이 기준(끊은 친구는 빠진다)
    return l;
  },
  async removeFriend(id, code) { await remote.removeFriend(id); if (code) { circles = circles.filter((x) => x !== code); save('circles', circles); } await store.refresh().catch(() => {}); },

  pins: () => (stress.length ? pins.concat(stress) : pins),
  pin: (id) => store.pins().find((p) => p.id === id) || null,
  isHidden: (p) => reports.filter((r) => r.pinId === p.id).length >= (p.source === '운영진' ? 10 : 3),
  async addPin(p) {
    const anon = p.anon !== false;   // 익명(기본)이면 작성자는 '익명', 아니면 카카오 닉네임
    const pin = { id: nid('p'), authorId: me.id, nick: anon ? '익명' : store.postName(), anon, kind: '썰', expiresAt: null, source: '사용자', circle: me.code, createdAt: Date.now(), ...p };
    if (pin.kind === '지금' && !pin.expiresAt) pin.expiresAt = Date.now() + 72 * 3600e3;   // 서버 규칙과 같다: 지금은 만료 시각이 꼭 있다
    if (!store.isAdmin()) { delete pin.color; if (pin.source === '운영진') pin.source = '사용자'; }   // 핀 색·운영진 사연은 어드민만(서버도 거절한다)
    if (!inKorea(pin.lat, pin.lng)) throw new Error('range');   // 서버가 어차피 거절하는 범위: 보내기 전에 막는다
    // 서버가 켜져 있으면 서버에 먼저 넣고(사진도 그때 올림, 실패하면 올린 사진을 지움), 성공한 뒤에만 화면·이 기기에 넣는다. 실패하면 던진다(핀은 어디에도 남지 않는다).
    const online = remote && !store.offline;
    if (online) { await remote.addPin(pin); syncOg(pin); }   // 핀이 서버에 들어간 뒤 미리보기 그림을 뒤에서 만든다(기다리지 않는다)
    pins.push(pin);
    if (!save('pins', pins) && !online) { pins.pop(); throw new Error('storage'); }   // 서버에는 이미 들어갔다면 이 기기 저장 실패는 화면에 영향이 없다(다음에 서버에서 다시 받는다)
    return pin;
  },
  inKorea,
  isAdmin: () => !!(store.account() && store.account().admin),
  // 저장 실패를 사용자에게 보일 문장으로(글·사진은 작성 화면에 그대로 남는다)
  errText(e) {
    const b = (e && e.body) || '', m = (e && e.message) || '';
    if (m === 'range' || /lat_check|lng_check/.test(b)) return '한국 안에서만 꽂을 수 있어요';
    if (m === 'storage') return '저장 공간이 부족해요. 사진을 빼고 다시 해 보세요';
    if (/daily pin limit/.test(b)) return '오늘은 핀을 5개까지 꽂을 수 있어요. 내일 다시 올려 주세요';
    if (/daily comment limit/.test(b)) return '오늘은 댓글을 20개까지 남길 수 있어요';
    if (m === 'already' || /duplicate key|23505/.test(b)) return '이미 올라간 것 같아요. 목록을 새로 불러와 확인해 주세요';
    if (e && (e.name === 'TimeoutError' || e.name === 'AbortError' || e instanceof TypeError || /Failed to fetch|NetworkError|Load failed/.test(m))) return '인터넷 연결을 확인하고 다시 눌러 주세요. 쓰던 내용은 그대로예요';
    return '서버에 저장하지 못했어요. 잠시 뒤 다시 눌러 주세요. 쓰던 내용은 그대로예요';
  },

  isMine: (p) => p.authorId === me.id,
  // 내 핀 수정: 추억 썰은 글+종류+사진, 지금은 한 줄+사진(다시 찍기). 위치는 못 바꾼다. f.photo: undefined=그대로, null=빼기, 'data:…'=새 사진.
  // 서버가 켜져 있으면 서버에서 먼저 고치고(실패하면 던짐, 화면 데이터는 그대로) 성공한 뒤 메모리·저장을 바꾼다.
  async editPin(id, f) {
    const p = pins.find((x) => x.id === id); if (!p || p.authorId !== me.id) return null;
    const next = p.kind === '지금' ? { story: f.story } : { story: f.story, emotion: f.emotion };
    if (p.kind !== '지금' && f.color !== undefined && store.isAdmin()) next.color = f.color || null;   // 핀 색 수정은 어드민만
    let photo = f.photo === undefined ? p.photo : f.photo;
    if (remote && !store.offline) { const url = await remote.editPin(p, next, f.photo); if (f.photo !== undefined) photo = url; syncOg({ ...p, ...next }); }
    const old = { story: p.story, emotion: p.emotion, photo: p.photo, editedAt: p.editedAt, color: p.color };
    Object.assign(p, next, { photo, editedAt: Date.now() });
    if (!save('pins', pins)) { Object.assign(p, old); throw new Error('storage'); }
    return p;
  },
  // 삭제: 서버가 켜져 있으면 서버(사진 파일 포함)에서 먼저 지우고, 실패하면 화면 데이터는 그대로 둔다(던진 오류를 화면이 보여 준다).
  async deletePin(id) {
    const p = pins.find((x) => x.id === id); if (!p || p.authorId !== me.id) return false;
    if (remote && !store.offline) await remote.deletePin(p);
    pins = pins.filter((x) => x.id !== id); comments = comments.filter((c) => c.pinId !== id); likes = likes.filter((x) => x !== id); reports = reports.filter((r) => r.pinId !== id);
    save('pins', pins); save('comments', comments); save('likes', likes); save('reports', reports);
    return true;
  },

  // 어드민: 신고 들어온 핀 목록(숨겨진 핀 포함). 시트가 store.pin(id)을 쓰므로 목록에서 연 핀은 메모리에 끼워 둔다(다음 새로 불러오기 때 서버 기준으로 돌아간다).
  async adminReports() { return remote && !store.offline ? remote.adminReports() : []; },
  adoptPin(p) { if (!pins.some((x) => x.id === p.id)) pins = pins.concat(p); },
  // 어드민: 지금 보이는 모든 공개 핀의 미리보기 그림을 다시 만든다(이미 있는 핀용). onStep(done, total, failed) 로 진행을 알린다. 한 번에 하나씩, 타일 서버에 부담이 가지 않게 사이를 둔다.
  async rebuildOgAll(onStep) {
    if (!(remote && !store.offline && store.isAdmin())) return null;
    const list = store.pins().filter((p) => ogWanted(p)); let done = 0, failed = 0;
    for (const p of list) {
      try { const b = await ogDraw(p); if (!b) throw new Error('tiles'); await remote.putOg(p.id, b); } catch { failed++; }
      done++; onStep && onStep(done, list.length, failed);
      await new Promise((r) => setTimeout(r, 400));
    }
    return { total: list.length, failed };
  },
  async adminDeletePin(id) {
    await remote.adminDeletePin(id);
    pins = pins.filter((x) => x.id !== id); comments = comments.filter((c) => c.pinId !== id); likes = likes.filter((x) => x !== id); reports = reports.filter((r) => r.pinId !== id);
    save('likes', likes); return true;
  },
  async adminClearReports(id) { await remote.adminClearReports(id); reports = reports.filter((r) => r.pinId !== id); },
  comments: (pinId) => comments.filter((c) => c.pinId === pinId),
  myComment: (pinId) => comments.find((c) => c.pinId === pinId && c.authorId === me.id) || null,
  async addComment(pinId, text) {
    // 서버의 (핀id, 작성자id) 유니크 제약과 같은 규칙: 두 번째는 거절한다.
    if (store.myComment(pinId)) throw new Error('already');
    const c = { id: nid('m'), pinId, authorId: me.id, nick: me.nick, text, createdAt: Date.now() };
    const online = remote && !store.offline;
    if (online) await remote.addComment(c);   // 서버가 받은 뒤에만 화면에 넣는다
    comments.push(c);
    if (!save('comments', comments) && !online) { comments.pop(); throw new Error('storage'); }
    return c;
  },

  isLiked: (pinId) => likes.includes(pinId),
  likeCount: (p) => (p.likes || 0) + (likes.includes(p.id) ? 1 : 0) - (serverLikes.has(p.id) ? 1 : 0),   // 서버 숫자에 이미 든 내 좋아요는 두 번 세지 않는다
  toggleLike(pinId) {
    const before = likes;
    likes = likes.includes(pinId) ? likes.filter((x) => x !== pinId) : likes.concat(pinId);
    save('likes', likes);
    const on = likes.includes(pinId);
    sync(() => remote.like(pinId, on), () => { likes = before; save('likes', likes); });
  },

  reported: (pinId) => reports.some((r) => r.pinId === pinId && r.by === me.id),
  report(pinId) {
    if (store.reported(pinId)) return false;
    const r = { pinId, by: me.id };
    reports.push(r);
    save('reports', reports);
    sync(() => remote.report(pinId), () => { reports = reports.filter((x) => x !== r); save('reports', reports); });
    return true;
  },

  mockCenter: () => load('mockCenter', null),
  hasMocks: () => pins.some((p) => p.source === '시험용'),
  clearMocks() {
    pins = pins.filter((p) => p.source !== '시험용');
    comments = comments.filter((c) => !String(c.authorId).startsWith('u_mock'));
    save('pins', pins); save('comments', comments); save('mockCenter', null);
  },
  myPins: () => pins.filter((p) => p.authorId === me.id).sort((a, b) => b.createdAt - a.createdAt),
  othersComments: (pinId) => comments.filter((c) => c.pinId === pinId && c.authorId !== me.id).length,
  newCommentCount() { return store.myPins().reduce((n, p) => n + Math.max(0, store.othersComments(p.id) - (seen[p.id] || 0)), 0); },
  markSeen() { store.myPins().forEach((p) => { seen[p.id] = store.othersComments(p.id); }); save('seen', seen); },
  clearMine() { pins = pins.filter((p) => p.authorId !== me.id); save('pins', pins); },

  // 시험용 사연: 처음 열린 동네 주변에 만든다. 모두 source='시험용'이라 한 조건으로 지울 수 있다.
  seedMocks(c) {
    if (remote && !store.offline) return;   // 서버가 켜져 있으면 이 기기 시험용은 만들지 않는다(서버 시험용은 SQL로 넣고 지운다)
    if (store.hasMocks()) return;
    save('mockCenter', c);
    const M = (dx, dy) => [c.lat + dy / 111320, c.lng + dx / (111320 * Math.cos(c.lat * Math.PI / 180))];
    const ph = (t, col) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="${col}"/><text x="400" y="310" font-size="40" text-anchor="middle" fill="#111317" font-family="sans-serif">${t}</text></svg>`);
    const rows = [
      ['이 근처 벤치', '이별', -380, 120, '여기서 마지막으로 손잡고 걸었던 길. 지금은 혼자 지나가도 괜찮아졌다.', 6],
      ['정문 앞 골목', '썸', -210, -260, '이 골목 끝에서 답장 기다리다 배터리가 1%가 됐다. 그래도 걔는 왔다.', 3],
      ['도서관 앞 계단', '흑역사', 60, 210, '발표 중에 마이크 켜진 줄 모르고 혼잣말했다. 강의실 전체가 들었다.', 9],
      ['육교 아래', '대학', 250, 40, '첫 수강신청 실패하고 여기서 울다가 선배가 컵라면을 사줬다.', 14],
      ['편의점 앞 테이블', '힐링', 120, -330, '노을 질 때 여기 앉으면 시험 점수가 별로 안 중요해진다.', 21],
      ['버스정류장', '썸', -40, -40, '같은 버스를 3주째 타는 사람이 있다. 오늘 처음 눈이 마주쳤다.', 2],
      ['작은 공원 그네', '이별', 330, 290, '그네 타면서 통화로 헤어졌다. 그네는 죄가 없다.', 30],
      ['학생식당 뒤', '흑역사', -300, 330, '같은 조 사람인 줄 알고 모르는 교수님께 팀플 얘기를 한참 했다.', 5],
      ['캠퍼스 분수대', '대학', 20, 420, '입학식 날 여기서 찍은 사진, 지금 보니 표정이 너무 긴장했다.', 48],
      ['동네 빵집 앞', '힐링', -150, 260, '빵집 아저씨가 식빵 끝을 항상 덤으로 준다. 이 동네 사는 이유.', 12],
      ['건널목 모퉁이', '썸', 400, -120, '신호 바뀌길 기다리다 처음으로 번호를 물어봤다.', 17],
      ['옥상 정원', '힐링', -60, 80, '시험기간에 몰래 올라와 하늘만 봤다. 아무도 몰랐다.', 8],
      ['낡은 문구점', '대학', -430, -90, '과제 프린트 마감 3분 전에 여기서 살았다. 사장님이 영웅.', 26],
      ['언덕 위 놀이터', '이별', 180, -150, '이사 가는 날 마지막으로 앉아 본 자리.', 70],
    ];
    rows.forEach(([place, emotion, dx, dy, story, h], i) => {
      const [lat, lng] = M(dx, dy);
      pins.push({ id: 'p_mock' + i, authorId: 'u_mock', nick: '동네주민', kind: '썰', expiresAt: null, source: '시험용',
        circle: me.code, place, emotion, lat, lng, story, likes: (i * 3) % 7,
        photo: i === 2 ? ph('시험용 사진', '#D1D5DB') : i === 4 ? ph('시험용 사진', '#E5E7EB') : null,
        visibility: i === 5 || i === 9 ? '친구만' : '모두 공개', createdAt: Date.now() - h * 3600e3 });
    });
    comments.push({ id: 'm_mock0', pinId: 'p_mock0', authorId: 'u_mock1', nick: '느긋한참새', text: '그 길 나도 알아요. 괜찮아지는 날 와요.', createdAt: Date.now() - 3600e3 });
    comments.push({ id: 'm_mock1', pinId: 'p_mock2', authorId: 'u_mock2', nick: '졸린가로등', text: '저는 줌 수업에서 같은 일 있었어요 ㅋㅋ', createdAt: Date.now() - 7200e3 });
    // 내 발자국 시연용: 내가 꽂은 것으로 보이는 다른 도시 핀 4개(시험용 표시)
    [['종로 골목', '대학', 37.5700, 126.9830], ['해운대 모래사장', '힐링', 35.1587, 129.1604], ['애월 해안도로', '썸', 33.4630, 126.3120], ['강릉 안목해변', '이별', 37.7719, 128.9476]].forEach(([place, emotion, lat, lng], i) => {
      pins.push({ id: 'p_trail' + i, authorId: me.id, nick: me.nick, kind: '썰', expiresAt: null, source: '시험용', circle: me.code, place, emotion, lat, lng,
        story: '시험용 발자국 데이터입니다.', likes: 0, photo: null, visibility: '모두 공개', createdAt: Date.now() - (i + 1) * 86400e3 });
    });
    comments.push({ id: 'm_mock2', pinId: 'p_trail0', authorId: 'u_mock3', nick: '느긋한참새', text: '시험용 댓글: 거기 저도 가 봤어요.', createdAt: Date.now() - 1800e3 });
    save('pins', pins); save('comments', comments);
  },
  // 지금 모드 시험용: 남은 시간이 제각각인 지금 핀 6개 + 내가 찍었다가 이미 사라진 사진 5장(내 발자국 날짜별 줄용).
  seedLive(c) {
    if (remote && !store.offline) return;
    if (pins.some((p) => p.kind === '지금' && p.source === '시험용')) return;
    const M = (dx, dy) => [c.lat + dy / 111320, c.lng + dx / (111320 * Math.cos(c.lat * Math.PI / 180))];
    const ph = (t, col) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="${col}"/><text x="300" y="410" font-size="44" text-anchor="middle" fill="#111317" font-family="sans-serif">${t}</text></svg>`);
    const cols = ['#D1D5DB', '#E5E7EB', '#CBD5C0', '#D8C4B8', '#C9CED6', '#E3CFA8'];
    [[-300, 150, '정문 앞 줄', 70], [120, 250, '붕어빵 트럭', 44], [-80, -200, '비 온 뒤 골목', 20], [260, -60, '옥상 노을', 9], [-420, -120, '도서관 불 켜짐', 2], [60, 40, '공사 가림막', 0.4]].forEach(([dx, dy, cap, hLeft], i) => {
      const [lat, lng] = M(dx, dy), exp = Date.now() + hLeft * 3600e3;
      pins.push({ id: 'p_live' + i, authorId: 'u_mock', nick: '동네주민', kind: '지금', expiresAt: exp, source: '시험용', circle: me.code, place: '스냅 ' + (i + 1), emotion: null, lat, lng, story: cap, likes: 0,
        photo: ph('시험용 사진 ' + (i + 1), cols[i]), visibility: '모두 공개', createdAt: exp - 72 * 3600e3 });
    });
    [[2, 14], [2, 18], [4, 9], [7, 12], [9, 20]].forEach(([daysAgo, hour], i) => {
      const t = Date.now() - daysAgo * 86400e3; const d = new Date(t); d.setHours(hour, 10, 0, 0); const created = d.getTime();
      const [lat, lng] = M(-200 + i * 90, 300 - i * 40);
      pins.push({ id: 'p_gone' + i, authorId: me.id, nick: me.nick, kind: '지금', expiresAt: created + 72 * 3600e3, source: '시험용', circle: me.code, place: '지난 스냅 ' + (i + 1), emotion: null, lat, lng, story: '',
        likes: 0, photo: ph('시험용 사진', cols[(i + 2) % 6]), visibility: '모두 공개', createdAt: created });
    });
    save('pins', pins);
  },
  // 실제 크기 시험: 메모리에만 둔다(저장 안 함). 주소에 ?stress=200
  addStress(n, c) {
    const E = ['이별', '썸', '흑역사', '대학', '힐링'];
    stress = Array.from({ length: n }, (_, i) => ({
      id: 'p_s' + i, authorId: 'u_mock', nick: '시험용', kind: '썰', expiresAt: null, source: '시험용', circle: me.code,
      place: '시험용 장소 ' + i, emotion: E[i % 5], visibility: '모두 공개', likes: 0, photo: null, story: '시험용 핀 ' + i, createdAt: Date.now(),
      lat: c.lat + (Math.random() - .5) * .03, lng: c.lng + (Math.random() - .5) * .04,
    }));
  },
};
