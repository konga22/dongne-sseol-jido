// 얍 비즈니스 예시 상권(2026-12-17, 사용자 "실제로 카페 있을 만한 곳에 더미 데이터 넣고 비즈니스에 어떻게 뜨는지").
// 카페가 몰린 실제 거리 세 곳 둘레에 손님 썰처럼 보이는 예시 썰을 만든다. 서버·일반 지도에는 넣지 않고 비즈니스 화면 계산에만 섞는다.
// 모두 source '예시'로 표시하고, 목록에서도 '예시' 꼬리표를 단다. 가게 이름은 지어낸 것(실제 가게가 아니다).
// 같은 날 열면 늘 같은 썰이 나오게 씨앗이 있는 난수로 만든다.

export const AREAS = [
  {
    key: 'mangwon', area: '망원동', street: '망원 카페거리', lat: 37.5559, lng: 126.9049,
    shop: { name: '오후세시 커피', kind: '카페', line: '한강공원 가는 길, 창가 자리 많은 작은 카페' },
    // 주말 오후·한강 가는 길 산책 손님이 많은 동네
    hours: [[13, 17, 5], [17, 20, 3], [10, 13, 2], [20, 23, 1]], weekend: 2.2,
    places: ['망원시장 입구', '한강공원 가는 길', '포은로 골목 카페 창가', '망원유수지 벤치', '골목 끝 테라스', '빵집 앞 줄', '망원한강공원 잔디'],
  },
  {
    key: 'yeonnam', area: '연남동', street: '연남 경의선숲길', lat: 37.5612, lng: 126.9233,
    shop: { name: '숲길 로스터리', kind: '카페', line: '숲길 바로 앞, 원두 직접 볶는 2층 카페' },
    // 저녁·밤 약속 손님이 많은 동네
    hours: [[18, 22, 5], [14, 18, 3], [22, 24, 2], [11, 14, 1]], weekend: 1.6,
    places: ['경의선숲길 잔디', '연남 골목 계단', '숲길 끝 벤치', '2층 카페 창가', '홍대입구역 3번 출구', '골목 소품샵 앞', '숲길 철길 자리'],
  },
  {
    key: 'seongsu', area: '성수동', street: '성수 연무장길', lat: 37.5432, lng: 127.0565,
    shop: { name: '붉은벽돌 베이커리', kind: '디저트', line: '연무장길 붉은 벽돌 건물 1층, 소금빵이 대표' },
    // 평일 점심 직장인 + 주말 줄 서는 동네
    hours: [[12, 14, 5], [15, 18, 4], [18, 21, 2], [10, 12, 1]], weekend: 1.9,
    places: ['연무장길 붉은 벽돌 앞', '팝업 줄 선 골목', '서울숲 입구', '공장 개조 카페 2층', '성수역 4번 출구', '뚝섬역 가는 길', '골목 안 루프톱'],
  },
];

// 종류별 예시 글(카페·동네 손님이 쓸 만한 말). [종류, 글]
const LINES = [
  ['설렘·이별', '창가 자리에서 소개팅했는데 커피 다 식을 때까지 얘기했다. 다음 주에 또 보기로 함.'],
  ['설렘·이별', '여기서 처음 고백 받았다. 아메리카노 맛이 기억 안 남.'],
  ['설렘·이별', '헤어지고 처음 혼자 온 카페. 같은 자리 앉았는데 생각보다 괜찮았다.'],
  ['설렘·이별', '맞은편에 앉은 사람이랑 같은 책 읽고 있어서 설렜다. 말은 못 걸었음.'],
  ['꿀팁', '2층 안쪽 자리 콘센트 있음. 와이파이도 빨라서 카공하기 딱.'],
  ['꿀팁', '오후 3시 지나면 줄 거의 없음. 소금빵은 그 전에 다 나가니 주의.'],
  ['꿀팁', '테이크아웃 컵 가져가면 300원 깎아 줌. 사장님이 먼저 말 안 해 줌.'],
  ['꿀팁', '주말엔 오픈런 추천. 11시 넘으면 대기 40분.'],
  ['힐링', '노을 질 때 창가에 앉아 있으면 아무 생각이 안 난다. 여기가 내 충전소.'],
  ['힐링', '비 오는 날 여기서 라테 마시면서 빗소리 듣는 게 이번 주 유일한 낙.'],
  ['힐링', '산책하다 들른 카페에서 강아지가 발 밑에서 잠들었다. 평화 그 자체.'],
  ['힐링', '혼자 와서 일기 쓰기 좋은 조용한 자리. 음악 소리가 작아서 좋다.'],
  ['흑역사', '주문할 때 이름 잘못 불러서 남의 커피 들고 나갈 뻔. 직원분이 뛰어오심.'],
  ['흑역사', '카페에서 이어폰 빠진 줄 모르고 영상 소리 크게 틀었다. 다들 봤다.'],
  ['흑역사', '소개팅 상대 앞에서 크림 라테 엎었다. 그래도 웃어 줘서 고마웠음.'],
  ['썰', '사장님이 단골이라고 쿠키 하나 더 주셨다. 이 동네 살길 잘했다.'],
  ['썰', '옆자리 사람들 창업 회의하는 거 들었는데 아이템이 꽤 좋았다.'],
  ['썰', '팝업 줄 서다가 앞사람이랑 친해져서 같이 밥까지 먹었다.'],
  ['썰', '여기서 과제 밤새고 첫차 탔던 날. 아직도 그 케이크 맛 기억남.'],
  ['잡담', '오늘 날씨 미쳤다. 테라스 자리 다 찼음.'],
  ['잡담', '시즌 메뉴 나왔길래 마셔 봤는데 생각보다 달다.'],
  ['잡담', '여기 원두 이름이 너무 길어서 주문할 때마다 웃김.'],
  ['스냅', '창가 햇빛 들어오는 시간'],
  ['스냅', '오늘 라테 아트 하트 실패작'],
  ['스냅', '골목 줄 선 사람들'],
];

function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
// 가중치 있는 시간대에서 시각 하나
function hourOf(r, hours) {
  const tot = hours.reduce((n, h) => n + h[2], 0); let x = r() * tot;
  for (const [a, b, w] of hours) { if ((x -= w) <= 0) return a + Math.floor(r() * (b - a)); }
  return hours[0][0];
}

let cache = null, cacheDay = '';
// 예시 썰 전체(세 거리 × 약 46개). 하루에 한 번 만든다(날짜가 바뀌면 '최근 7일'이 맞게 다시)
export function demoPins() {
  const day = new Date().toDateString();
  if (cache && cacheDay === day) return cache;
  const out = [], now = Date.now();
  AREAS.forEach((A, ai) => {
    const r = rng(1217 + ai * 977), cos = Math.cos(A.lat * Math.PI / 180);
    const n = 46;
    for (let i = 0; i < n; i++) {
      // 거리 한가운데(가게 자리)에 몰리고 멀어질수록 적게: 반지름 0~700m, 제곱근 분포보다 안쪽으로 치우치게
      const dist = 700 * Math.pow(r(), 1.35), ang = r() * Math.PI * 2;
      // 길을 따라 길쭉하게(거리 모양): 한 축은 1.6배, 다른 축은 0.7배
      const dx = Math.cos(ang) * dist * 1.25, dy = Math.sin(ang) * dist * .62;
      // 최근 8주, 요즘일수록 많게(이번 주 > 8주 전)
      const daysAgo = Math.floor(56 * Math.pow(r(), 1.7));
      const d = new Date(now - daysAgo * 86400e3);
      const wk = (d.getDay() + 6) % 7;   // 0=월
      // 주말 가중: 평일이 뽑히면 일부를 주말로 옮긴다
      if (wk < 5 && r() < 1 - 1 / A.weekend) d.setDate(d.getDate() + (5 - wk) + (r() < .5 ? 0 : 1));
      if (d.getTime() > now) d.setDate(d.getDate() - 7);
      d.setHours(hourOf(r, A.hours), Math.floor(r() * 60), 0, 0);
      if (d.getTime() > now) d.setDate(d.getDate() - 1);
      const [cat, story] = pick(r, LINES);
      out.push({
        id: `p_ex_${A.key}_${i}`, authorId: 'u_example', nick: '예시 손님', kind: cat === '스냅' ? '지금' : '썰', expiresAt: null, source: '예시',
        place: pick(r, A.places), emotion: cat === '스냅' ? null : cat, story,
        lat: A.lat + dy / 111320, lng: A.lng + dx / (111320 * cos), likes: Math.floor(r() * r() * 14),
        photo: null, visibility: '모두 공개', createdAt: d.getTime(), example: true,
      });
    }
  });
  cache = out; cacheDay = day;
  return out;
}
// 지금 지도 가운데에서 가장 가까운 예시 거리
export function nearestArea(c) {
  if (!c) return AREAS[0];
  return AREAS.map((a) => [a, Math.hypot(a.lat - c.lat, (a.lng - c.lng) * Math.cos(a.lat * Math.PI / 180))]).sort((x, y) => x[1] - y[1])[0][0];
}
