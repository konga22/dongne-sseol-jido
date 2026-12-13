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
  // 실제 공개 주소(한글 주소 얍.kro.kr의 퓨니코드). 공유 링크·9:16 카드 QR·주소 글자에 쓴다. 시험 서버(localhost)에서는 쓰지 않는다.
  APP_URL: 'https://xn--kg5b.kro.kr',
  // 사람에게 보이는·복사되는 공유 링크용 한글 주소(브라우저가 같은 사이트의 퓨니코드로 바꿔 연다). 로그인 되돌아오기 주소·QR·링크 미리보기(og)는 APP_URL(퓨니코드)을 그대로 쓴다.
  SHARE_URL: 'https://얍.kro.kr',
  APP_LABEL: '얍.kro.kr',
  appHosts: ['xn--kg5b.kro.kr', '얍.kro.kr', 'dongne-sseol-jido.pages.dev'],
};
try { const m = await import('./config.local.js'); Object.assign(config, m.default || {}); } catch { /* 없으면 기본값 */ }
