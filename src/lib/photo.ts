import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Picker from 'expo-image-picker';

import { tell } from './ask';
import { MEDAL_SIDE, SIDE, square, type Use } from './face-data';

/** Let someone choose or take a photo and get back a small square one, as base64. Empty when they change their mind. */
export async function getPhoto(from: 'library' | 'camera', use: Use = 'face'): Promise<string> {
  const side = use === 'face' ? SIDE : MEDAL_SIDE;
  if (from === 'camera' && !(await Picker.requestCameraPermissionsAsync()).granted) {
    tell('The camera is off', 'Turn it on for Race Crew in your iPhone’s Settings, or choose a photo you already have.');
    return '';
  }
  // The iPhone lets them move and zoom the square first. It hands over this one photo and nothing else.
  const options = { mediaTypes: ['images' as const], allowsEditing: true, aspect: [1, 1] as [number, number] };
  const got = await (from === 'camera' ? Picker.launchCameraAsync({ ...options, cameraType: use === 'face' ? Picker.CameraType.front : Picker.CameraType.back }) : Picker.launchImageLibraryAsync(options));
  const photo = got.assets?.[0];
  if (!photo) return '';
  const small = await ImageManipulator.manipulate(photo.uri).crop(square(photo.width, photo.height, use)).resize({ width: side, height: side }).renderAsync();
  // A new file, so where and when the photo was taken is not in it.
  const { base64 } = await small.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });
  return base64 ?? '';
}
