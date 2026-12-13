// 카카오톡으로 핀 보내기: 카카오 JavaScript SDK(공식, 버전 고정·integrity)를 처음 누를 때만 불러와 feed 템플릿으로 보낸다.
// 키는 지도와 같은 JavaScript 키(config.kakaoKey). 카카오 개발자 콘솔 '앱 > 플랫폼 키 > JavaScript 키 > JavaScript SDK 도메인'에 사이트 주소가 등록돼 있어야 한다.
// 실패하면 false 를 돌려주고, 부르는 쪽이 시스템 공유(링크 공유)로 대신한다.
import { config } from './config.js';

const SRC = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js';
const SRI = 'sha384-DKYJZ8NLiK8MN4/C5P2dtSmLQ4KwPaoqAfyA/DfmEc1VDxu4yyC7wy6K1Hs90nka';
let loading = null;
function load() {
  if (window.Kakao) return Promise.resolve(window.Kakao);
  return loading || (loading = new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = SRC; s.integrity = SRI; s.crossOrigin = 'anonymous'; s.async = true;
    const t = setTimeout(() => { loading = null; no(new Error('timeout')); }, 8000);
    s.onload = () => { clearTimeout(t); window.Kakao ? ok(window.Kakao) : (loading = null, no(new Error('no sdk'))); };
    s.onerror = () => { clearTimeout(t); loading = null; no(new Error('load')); };
    document.head.appendChild(s);
  }));
}

// { title, description, url, imageUrl }: url 은 열었을 때 갈 핀 링크
export async function sendKakao({ title, description, url, imageUrl, buttonTitle = '썰 보러 가기' }) {
  try {
    const K = await load();
    if (!config.kakaoKey) return false;
    if (!K.isInitialized()) K.init(config.kakaoKey);
    const link = { mobileWebUrl: url, webUrl: url };
    K.Share.sendDefault({
      objectType: 'feed',
      content: { title, description, imageUrl, imageWidth: 1200, imageHeight: 630, link },
      buttons: [{ title: buttonTitle, link }],
    });
    return true;
  } catch { return false; }
}
