// 바꾸기 쉬운 주소 모음. 키가 필요한 값은 config.local.js(저장소에 안 올림)에서 덮어쓴다. 출처·약관은 docs/출처와_약관.md
export const config = {
  tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttr: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
  searchUrl: 'https://nominatim.openstreetmap.org',
  koreaGeoUrl: 'https://cdn.jsdelivr.net/gh/southkorea/southkorea-maps@master/kostat/2013/json/skorea_municipalities_geo_simple.json',
  maxZoom: 17,
};
try { const m = await import('./config.local.js'); Object.assign(config, m.default || {}); } catch { /* 없으면 기본값 */ }
