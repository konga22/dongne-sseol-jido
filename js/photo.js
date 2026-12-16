// 올리기 전에 긴 변 1080px JPEG로 다시 만든다. 다시 만들면 사진 속 위치 정보(EXIF GPS)가 사라진다. 지금 24시간 카메라에서 뜬 한 장도 이 함수를 지난다.
export async function prepareImage(blobOrFile, max = 1080) {   // max: 긴 변(광고 대표 사진은 720)
  let bmp;
  try { bmp = await createImageBitmap(blobOrFile, { imageOrientation: 'from-image' }); }
  catch {
    bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(blobOrFile); });
  }
  const w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight, k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}
