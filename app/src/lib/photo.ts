import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

const SIZE = 256;

/** Ouvre les photos du téléphone et rend un carré léger, ou null si la personne annule. */
export async function pickPhoto(): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1, exif: false });
  if (r.canceled) return null;
  const { uri } = r.assets[0];
  // Dimensions lues sur l'image décodée (orientation de l'appareil photo déjà appliquée).
  const full = await ImageManipulator.manipulate(uri).renderAsync();
  const side = Math.min(full.width, full.height);
  const small = await ImageManipulator.manipulate(uri)
    .crop({ originX: Math.floor((full.width - side) / 2), originY: Math.floor((full.height - side) / 2), width: side, height: side })
    .resize({ width: SIZE, height: SIZE })
    .renderAsync();
  // La nouvelle image ne garde ni le lieu ni la date de la prise de vue.
  const out = await small.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });
  return `data:image/jpeg;base64,${out.base64}`;
}
