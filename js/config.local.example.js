// 이 파일을 js/config.local.js 로 복사해서 값을 채운다. config.local.js 는 git에 올리지 않는다(.gitignore).
// 여기에는 공개(publishable) 키만 넣는다. service_role·secret 키는 어디에도 넣지 않는다.
export default {
  supabaseUrl: 'https://<프로젝트>.supabase.co',
  supabasePublishableKey: 'sb_publishable_...',
  // CARTO 키를 받으면 아래 두 줄로 타일을 바꾼다(지금은 OSM 유지)
  // tileUrl: 'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?api_key=...',
};
