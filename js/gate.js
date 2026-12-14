// 로그인 관문. 둘러보기는 로그인 없이, 핀을 올리거나(내 핀 고치기·지우기·친구 기능도) 할 때는 카카오 로그인이 필요하다.
// 로그인 안 된 채 올리기를 누르면 쓰던 글·위치·사진을 이 기기에 보관한 뒤 카카오로 보내고, 돌아오면 같은 화면을 되살린다.
import { store } from './store.js';
import { confirmBox } from './actions.js';
import { toast } from './ui.js';

const DK = 'dss:v1:draft', DAY = 24 * 3600e3;
// 서버가 꺼져 있거나 못 붙었을 때(store.account()가 null)는 로그인할 곳이 없으므로 막지 않는다.
export const needsLogin = () => { const a = store.account(); return !!a && !a.kakao; };

// 사진은 크기가 커서 localStorage 대신 IndexedDB(js 안 작은 도우미)에 둔다. 실패해도 글·위치·종류·익명 여부는 localStorage 에 무조건 남긴다.
const idb = (mode, fn) => new Promise((res, rej) => {
  const o = indexedDB.open('dss-draft', 1);
  o.onupgradeneeded = () => o.result.createObjectStore('p');
  o.onerror = () => rej(o.error);
  o.onsuccess = () => { const t = o.result.transaction('p', mode), r = fn(t.objectStore('p')); t.oncomplete = () => { o.result.close(); res(r && r.result); }; t.onerror = () => rej(t.error); };
});
// 보관: 글·위치 등은 먼저 동기로 저장하고, 사진은 IndexedDB 에 넣는다. 사진을 못 넣었으면 false 를 돌려준다(글은 남음).
export async function saveDraft(d) {
  const { photo, ...rest } = d; let photoOk = true;
  try { localStorage.setItem(DK, JSON.stringify({ ...rest, hasPhoto: !!photo, ts: Date.now() })); } catch { return null; }
  if (photo) { try { await idb('readwrite', (st) => st.put(photo, 'photo')); } catch { photoOk = false; } }
  if (!photoOk) { try { const x = JSON.parse(localStorage.getItem(DK)); x.hasPhoto = false; localStorage.setItem(DK, JSON.stringify(x)); } catch {} }
  return photoOk;
}
export async function takeDraft() {   // 하루 넘은 것은 버린다. 꺼내 쓴 뒤에는 글과 사진 모두 지운다.
  let d = null; try { d = JSON.parse(localStorage.getItem(DK) || 'null'); } catch {}
  localStorage.removeItem(DK);
  let photo = null;
  if (d && d.hasPhoto) { try { photo = await idb('readonly', (st) => st.get('photo')); } catch {} }
  try { await idb('readwrite', (st) => st.delete('photo')); } catch {}
  return d && Date.now() - d.ts < DAY ? { ...d, photo: photo || null } : null;
}
export const hasDraft = () => { try { return !!localStorage.getItem(DK); } catch { return false; } };

// 댓글·좋아요 때문에 로그인하러 간 핀. 돌아오면 그 핀을 다시 연다(한 시간 안에서만).
const BK = 'dss:v1:backpin';
export function takeBackPin() {
  let d = null; try { d = JSON.parse(localStorage.getItem(BK) || 'null'); } catch {}
  try { localStorage.removeItem(BK); } catch {}
  return d && Date.now() - d.ts < 3600e3 ? d.id : null;
}

const go = () => store.linkKakao().catch(() => toast('카카오로 가지 못했어요. 잠시 뒤 다시 해 보세요', 3600));
// why: '핀을 올리려면' 같은 이유 앞부분. draft 가 있으면 보관하고, 확인창에서 계속을 누르면 카카오로 간다.
export function askLogin({ why, draft, onNo, back }) {
  confirmBox({
    title: '카카오로 로그인해 주세요',
    body: draft ? `${why} 로그인이 필요해요. 쓰던 글·위치·사진은 보관해 두고, 돌아오면 이어서 올릴 수 있어요. 익명으로 올리면 이름·프로필은 다른 사람에게 보이지 않아요.` : `${why} 로그인이 필요해요. 지금까지 올린 핀은 그대로 이어져요.`,
    ok: '카카오로 계속하기', no: '나중에', onNo, img: 'img/scene/login.jpg',   // 새 디자인: 해 질 녘 골목 사진(Gemini 이미지, 사람·글자 없음)
    onOk: async () => {
      if (back) { try { localStorage.setItem(BK, JSON.stringify({ id: back, ts: Date.now() })); } catch {} }   // 로그인 뒤 이 핀으로 돌아온다
      if (draft) {
        const r = await saveDraft(draft);
        if (r === null) return toast('쓰던 내용을 보관하지 못했어요. 올린 뒤에 다시 해 주세요', 3600);
        if (r === false) toast('사진은 보관하지 못했어요. 돌아와서 다시 골라 주세요', 3600);
      }
      go();
    },
  });
}
