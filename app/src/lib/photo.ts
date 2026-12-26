import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

// Côté enregistré : petit pour le profil, grand pour une rubrique dont l'image couvre tout un bandeau.
const SIZE = 256, WORK = 1600;
export const LIST_SIZE = 720;
const LIMIT = 290000; // le serveur refuse au-delà de 300 000 caractères

export type Picture = { uri: string; width: number; height: number };
export type Square = { x: number; y: number; side: number };

/** Ouvre les photos du téléphone ou l'appareil photo ; rend une copie prête à l'emploi, ou null si la personne annule. */
export async function pickPhoto(camera = false): Promise<Picture | null> {
  if (camera && Platform.OS !== 'web' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return null;
  const open = camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const r = await open({ mediaTypes: ['images'], quality: 1, exif: false });
  if (r.canceled) return null;
  let { uri } = r.assets[0];
  // Un logo à fond transparent deviendrait noir en JPEG : on le pose d'abord sur du blanc.
  if (Platform.OS === 'web' && r.assets[0].mimeType !== 'image/jpeg') uri = await onWhite(uri);
  // Copie réduite, avec l'orientation de l'appareil photo déjà appliquée : l'aperçu et le découpage concordent.
  let image = await ImageManipulator.manipulate(uri).renderAsync();
  if (Math.max(image.width, image.height) > WORK) {
    image = await ImageManipulator.manipulate(uri).resize(image.width > image.height ? { width: WORK } : { height: WORK }).renderAsync();
  }
  const copy = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.92 });
  return { uri: copy.uri, width: copy.width, height: copy.height };
}

function onWhite(uri: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onerror = reject;
    img.onload = () => {
      const k = Math.min(1, WORK / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.92));
    };
    img.src = uri;
  });
}

/** Découpe le carré choisi et rend une photo légère, sans le lieu ni la date de la prise de vue. */
export async function cutPhoto(p: Picture, sq: Square, size = SIZE): Promise<string> {
  // Le carré peut dépasser d'une image large ou haute (logo montré en entier) : on ne garde que ce qu'elle couvre.
  const span = (from: number, max: number) => {
    const start = Math.min(Math.max(0, Math.round(from)), max - 1);
    return { start, length: Math.max(1, Math.min(Math.round(from + sq.side), max) - start) };
  };
  const x = span(sq.x, p.width), y = span(sq.y, p.height);
  // Jamais agrandie au-delà de ce que la photo d'origine contient.
  const side = Math.max(SIZE, Math.min(size, Math.max(x.length, y.length)));
  const small = await ImageManipulator.manipulate(p.uri)
    .crop({ originX: x.start, originY: y.start, width: x.length, height: y.length })
    .resize(x.length >= y.length ? { width: side } : { height: side })
    .renderAsync();
  let data = '';
  // Une image très détaillée est un peu plus compressée pour rester sous la limite.
  for (const compress of [0.75, 0.55, 0.35]) {
    const out = await small.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
    data = `data:image/jpeg;base64,${out.base64}`;
    if (data.length <= LIMIT) break;
  }
  return data;
}

/** Un bon de réduction : gardé en entier et assez grand pour que le code-barres reste lisible. */
export async function couponPhoto(p: Picture): Promise<string> {
  let data = '';
  for (const [side, compress] of [[1400, 0.8], [1400, 0.6], [1100, 0.6], [800, 0.5]]) {
    const work = ImageManipulator.manipulate(p.uri);
    if (Math.max(p.width, p.height) > side) work.resize(p.width > p.height ? { width: side } : { height: side });
    const out = await (await work.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
    data = `data:image/jpeg;base64,${out.base64}`;
    if (data.length <= 690000) break;
  }
  return data;
}
