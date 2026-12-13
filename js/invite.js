// 친구 초대: 카카오톡으로 초대하기(feed 카드, 버튼 '친구 되기') / 링크 복사. 카톡이 안 되면 링크 복사로 대신한다.
import { store } from './store.js';
import { toast, copyText, shareBase } from './ui.js';
import { config } from './config.js';
import { sendKakao } from './kakaoshare.js';

export const inviteUrl = () => `${shareBase()}?c=${store.me().code}`;
export async function inviteCopy() { toast((await copyText(inviteUrl())) ? '친구 초대 링크를 복사했어요' : '복사하지 못했어요'); }
export async function inviteKakao() {
  const a = store.account(), name = (a && a.name) || store.me().nick || '친구';
  const ok = await sendKakao({ title: `${name}님이 얍에서 친구 신청을 보냈어요`, description: '우리 동네 썰 지도에서 서로 핀을 봐요', url: inviteUrl(), imageUrl: `${config.APP_URL}/og.png?v=3`, buttonTitle: '친구 되기' });
  if (!ok) inviteCopy();
}
