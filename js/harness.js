// 시험 전용(?harness=1일 때만 main.js가 불러온다). tools/devices.html(부모 창)과 postMessage로만 말하고,
// 일반 사용에는 어떤 영향도 주지 않는다. 시험 핀은 항상 source='시험용', 장소 앞에 '반영시험 '을 붙여 나중에 한 번에 지운다.
import { store } from './store.js';
import { config } from './config.js';

const send = (m) => parent.postMessage({ app: 'dss', me: store.me().id, t: Date.now(), ...m }, '*');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const snapshot = () => ({ pins: store.pins().filter((p) => !store.isHidden(p)).map((p) => ({ id: p.id, kind: p.kind })), comments: store.pins().length ? commentIds() : [] });
function commentIds() { const ids = []; store.pins().forEach((p) => store.comments(p.id).forEach((c) => ids.push(c.id))); return ids; }
const read = (why) => send({ type: 'read', why, ...snapshot() });

// 내가 한 일의 시각을 부모에 알린다(저장 요청을 보낸 시각).
const addPin0 = store.addPin.bind(store), addComment0 = store.addComment.bind(store), report0 = store.report.bind(store);
store.addPin = (p) => { const r = addPin0({ ...p, source: '시험용', place: '반영시험 ' + (p.place || '') }); send({ type: 'act', kind: r.kind === '지금' ? 'live' : 'pin', id: r.id }); return r; };
store.addComment = (pinId, text) => { const r = addComment0(pinId, text); send({ type: 'act', kind: 'comment', id: r.id, pinId }); return r; };
store.report = (pinId) => { const r = report0(pinId); send({ type: 'act', kind: 'report', id: pinId }); return r; };

const poll0 = store.poll.bind(store);
store.poll = async () => { const r = await poll0(); read('poll'); return r; };   // 앱이 스스로 읽은 때마다 부모에 알린다
const D = () => window.__dss;
const $ = (s) => document.querySelector(s);
async function waitFor(fn, ms = 8000) { const t0 = Date.now(); for (;;) { const v = fn(); if (v) return v; if (Date.now() - t0 > ms) throw new Error('시간 초과'); await sleep(100); } }
function photo(col, txt) { const c = document.createElement('canvas'); c.width = 720; c.height = 900; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 720, 900); g.fillStyle = '#fff'; g.font = '56px sans-serif'; g.fillText(txt, 100, 450); return c.toDataURL('image/jpeg', 0.8); }

const cmds = {
  async refresh() { await store.refresh(); D().render(); read('refresh'); return {}; },
  async addMemory({ n, lat, lng }) { const p = await store.addPin({ kind: '썰', place: '메모 ' + n, emotion: '힐링', story: '반영 시험 ' + n, lat: lat ?? 37.4008, lng: lng ?? 126.9312, visibility: '모두 공개', photo: photo('#2E86C1', '썰 ' + n) }); return { id: p.id }; },
  async addLiveUI() {
    const before = store.myPins().length;
    $('#mode [data-m="지금"]').click(); await sleep(300);
    $('#btn-plus').click();
    const shot = await waitFor(() => { const b = $('#lv-shot'); return b && !b.disabled ? b : null; }, 10000); shot.click();
    const save = await waitFor(() => { const b = $('#lv-save'); return b && !b.disabled ? b : null; }, 6000); save.click();
    await waitFor(() => store.myPins().length > before, 10000);
    return { id: store.myPins()[0].id };
  },
  async comment({ pinId, text }) { const c = await store.addComment(pinId, text); return { id: c.id }; },
  async report({ pinId }) { return { ok: store.report(pinId) }; },
  async cleanup() {
    const s = JSON.parse(localStorage.getItem('dss:v1:session') || 'null'); if (!s) return { deleted: 0 };
    const r = await fetch(`${config.supabaseUrl}/rest/v1/dongne_pins?author_id=eq.${s.user.id}&source=eq.%EC%8B%9C%ED%97%98%EC%9A%A9&place=like.%EB%B0%98%EC%98%81%EC%8B%9C%ED%97%98*`, { method: 'DELETE', headers: { apikey: config.supabasePublishableKey, Authorization: 'Bearer ' + s.access_token, Prefer: 'return=representation' } });
    return { deleted: (await r.json()).length, status: r.status };
  },
  async state() { return snapshot(); },
};

addEventListener('message', async (e) => {
  if (e.source !== parent || !e.data || e.data.app !== 'dss-cmd') return;
  const { id, cmd, args } = e.data;
  try { send({ type: 'done', id, result: await cmds[cmd](args || {}) }); } catch (err) { send({ type: 'done', id, error: String(err && err.message || err) }); }
});
store.ready.then(() => { send({ type: 'hello' }); read('start'); });
