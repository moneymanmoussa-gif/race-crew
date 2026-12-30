import { launchImageLibraryAsync } from 'expo-image-picker';

import { MEDAL_SIDE, SIDE, square, type Use } from './face-data';

/** Browser preview only: the browser asks for the photo and shrinks it. */
export async function getPhoto(_from: 'library' | 'camera', use: Use = 'face'): Promise<string> {
  const side = use === 'face' ? SIDE : MEDAL_SIDE;
  const photo = (await launchImageLibraryAsync({ mediaTypes: ['images'] })).assets?.[0];
  if (!photo) return '';
  const image = new Image();
  image.src = photo.uri;
  await image.decode();
  const { originX, originY, width, height } = square(image.naturalWidth, image.naturalHeight, use);
  const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!;
  canvas.width = canvas.height = side;
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(image, originX, originY, width, height, 0, 0, side, side);
  return canvas.toDataURL('image/jpeg', 0.75).split(',')[1];
}
