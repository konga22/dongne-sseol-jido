// 바꾸기 쉬운 주소 모음. 키가 필요한 값은 config.local.js(저장소에 안 올림)에서 덮어쓴다. 출처·약관은 docs/출처와_약관.md
export const config = {
  tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttr: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  searchUrl: 'https://nominatim.openstreetmap.org',
  koreaGeoUrl: 'vendor/kostat/skorea_municipalities_geo_simple.json',
  maxZoom: 17,
  // 지도: 'kakao'(기본) | 'leaflet'(OSM 타일). 카카오 JavaScript 키는 공개 키(도메인 제한)라 저장소에 둬도 된다. 등록 도메인 밖에서는 자동으로 leaflet으로 간다.
  mapEngine: 'kakao',
  kakaoKey: '1a773572e07f68a59e0d4a9518692745',
  // 주소는 이 한 곳에서만 바꾼다. APP_URL: 공유 링크·QR·로그인 기본 되돌아오기 주소, SHARE_URL: 사람에게 보이는·복사되는 링크, APP_LABEL: 카드 속 주소 글자.
  // 시험 서버(localhost)에서는 쓰지 않는다. 예전 주소(얍.kro.kr·퓨니코드·pages.dev)로 열어도 앱은 그대로 동작한다.
  APP_URL: 'https://yapmap.kro.kr',
  SHARE_URL: 'https://yapmap.kro.kr',
  APP_LABEL: 'yapmap.kro.kr',
  // 발표 슬라이드(ppt/) 안 시연 앱이 위치를 못 받을 때 열 대체 좌표 '위도,경도'. 발표장 좌표로 바꾸려면 이 한 줄만 고친다(기본: 홍대).
  PPT_FALLBACK: '37.55630,126.92360',
  appHosts: ['yapmap.kro.kr', 'xn--kg5b.kro.kr', '얍.kro.kr', 'dongne-sseol-jido.pages.dev'],
  // 로그인(카카오)에서 되돌아올 수 있는 주소(Supabase Redirect URL 에 등록된 것). 지금 열린 주소가 여기 있으면 그 주소로 돌아와 로그인 저장소가 같다.
  loginHosts: ['yapmap.kro.kr', 'xn--kg5b.kro.kr'],
};
try { const m = await import('./config.local.js'); Object.assign(config, m.default || {}); } catch { /* 없으면 기본값 */ }
