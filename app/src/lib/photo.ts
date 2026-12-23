import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

const SIZE = 256, WORK = 1600;

export type Picture = { uri: string; width: number; height: number };
export type Square = { x: number; y: number; side: number };

/** Ouvre les photos du téléphone ; rend une copie prête à cadrer, ou null si la personne annule. */
export async function pickPhoto(): Promise<Picture | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, exif: false });
  if (r.canceled) return null;
  const { uri } = r.assets[0];
  // Copie réduite, avec l'orientation de l'appareil photo déjà appliquée : l'aperçu et le découpage concordent.
  let image = await ImageManipulator.manipulate(uri).renderAsync();
  if (Math.max(image.width, image.height) > WORK) {
    image = await ImageManipulator.manipulate(uri).resize(image.width > image.height ? { width: WORK } : { height: WORK }).renderAsync();
  }
  const copy = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 });
  return { uri: copy.uri, width: copy.width, height: copy.height };
}

/** Découpe le carré choisi et rend une photo légère, sans le lieu ni la date de la prise de vue. */
export async function cutPhoto(p: Picture, sq: Square): Promise<string> {
  const side = Math.max(1, Math.min(Math.round(sq.side), p.width, p.height));
  const inside = (v: number, max: number) => Math.min(Math.max(0, Math.round(v)), max - side);
  const small = await ImageManipulator.manipulate(p.uri)
    .crop({ originX: inside(sq.x, p.width), originY: inside(sq.y, p.height), width: side, height: side })
    .resize({ width: SIZE, height: SIZE })
    .renderAsync();
  const out = await small.saveAsync({ format: SaveFormat.JPEG, compress: 0.75, base64: true });
  return `data:image/jpeg;base64,${out.base64}`;
}
