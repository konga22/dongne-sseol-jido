// 핀별 링크 https://<도메인>/p/<핀id>: 카톡·인스타 같은 미리보기 수집기에는 그 핀의 제목·소개를 담은 작은 HTML을 주고,
// 사람이 열면 곧바로 앱(/#/핀/<id>)으로 보낸다. 핀을 못 찾거나 비공개·숨김·만료면 기본 미리보기로 첫 화면에 보낸다.
// Supabase 주소·공개(publishable) 키는 Pages 환경 변수(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)가 있으면 그것을, 없으면 사이트가 이미 내려주는 js/config.local.js 에서 읽는다.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DEFAULT_DESC = '얍! 우리 동네 썰을 지도에 꽂고, 친구 동네 썰을 구경해요.';

async function supa(env, request) {
  if (env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY) return { url: env.SUPABASE_URL.replace(/\/$/, ''), key: env.SUPABASE_PUBLISHABLE_KEY };
  try {
    const r = await (env.ASSETS ? env.ASSETS.fetch(new URL('/js/config.local.js', request.url)) : fetch(new URL('/js/config.local.js', request.url)));
    const t = await r.text();
    const url = /supabaseUrl:\s*'([^']+)'/.exec(t), key = /supabasePublishableKey:\s*'([^']+)'/.exec(t);
    if (url && key) return { url: url[1].replace(/\/$/, ''), key: key[1] };
  } catch { /* 설정을 못 읽으면 기본 미리보기 */ }
  return null;
}

async function preview(env, request, id) {
  const s = await supa(env, request); if (!s) return null;
  try {
    const r = await fetch(`${s.url}/rest/v1/rpc/dongne_pin_preview`, {
      method: 'POST', headers: { apikey: s.key, Authorization: `Bearer ${s.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_id: id }), signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return null;
    const rows = await r.json();
    return Array.isArray(rows) && rows[0] ? { row: rows[0], s } : null;
  } catch { return null; }
}

export async function onRequestGet({ params, request, env }) {
  const origin = new URL(request.url).origin;
  const id = String(params.id || '');
  const got = UUID.test(id) ? await preview(env, request, id) : null;
  const row = got && got.row;
  let title = '얍', desc = DEFAULT_DESC, go = '/';
  if (row && row.visibility === '친구만') {
    title = '친구만 볼 수 있는 썰이 왔어요'; desc = '로그인하고 친구면 볼 수 있어요 · 얍';
    go = `/#/${encodeURIComponent('핀')}/${id}`;
  } else if (row) {
    const first = String(row.story || '').trim();
    title = first ? `[${row.place}] "${first}"` : `[${row.place}] ${row.kind === '지금' ? '스냅' : '추억 썰'}이 올라왔어요`;
    const kindName = row.kind === '지금' ? '스냅' : '썰';
    desc = `${row.emotion && row.emotion !== kindName ? row.emotion + ' · ' : ''}${kindName} · 얍에서 보기`;
    go = `/#/${encodeURIComponent('핀')}/${id}`;
  }
  const page = row ? `${origin}/p/${id}` : origin + '/';
  // 핀별 그림이 올라가 있으면 그 공개 주소(바뀐 시각을 ?v= 로 붙여 고치면 새로 받게), 없으면 기본 그림
  const image = row && row.has_og ? `${got.s.url}/storage/v1/object/public/dongne-og/${id}.jpg?v=${Number(row.og_v) || 0}` : `${origin}/og.png?v=3`;
  const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:locale" content="ko_KR">
<meta property="og:url" content="${esc(page)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${esc(go)}">
<script>location.replace(${JSON.stringify(go)});</script>
</head><body><a href="${esc(go)}">얍에서 보기</a></body></html>`;
  return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex' } });
}
