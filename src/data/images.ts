import { File, Paths } from 'expo-file-system';
export function discardTemporary(uri: string) {
  try {
    const file = new File(uri);
    if (file.uri.startsWith(Paths.cache.uri.replace(/\/$/, '') + '/') && file.exists) file.delete();
  } catch {
    /* La caché también puede haber sido vaciada por Android. */
  }
}
import { scanFromURLAsync, type BarcodeType } from 'expo-camera';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { engine } from './engine';
import { InputError } from '../core/model';

export const barcodeTypes: BarcodeType[] = [
  'code128',
  'code39',
  'ean13',
  'ean8',
  'upc_a',
  'upc_e',
  'qr',
  'datamatrix',
  'pdf417',
  'itf14',
];
export type Picture = { uri: string; width: number; height: number };
async function jpeg(pic: Picture, max: number) {
  const ctx = ImageManipulator.manipulate(pic.uri);
  if (Math.max(pic.width, pic.height) > max)
    ctx.resize(pic.width > pic.height ? { width: max } : { height: max });
  const image = await ctx.renderAsync();
  const compressed = await image.saveAsync({
    format: SaveFormat.JPEG,
    compress: max > 1000 ? 0.92 : 0.68,
    base64: true,
  });
  discardTemporary(compressed.uri);
  if (!compressed.base64) throw new InputError('No se pudo procesar la fotografía.');
  return compressed.base64;
}
export async function photo(pic: Picture) {
  return 'data:image/jpeg;base64,' + (await jpeg(pic, 960));
}
export async function fromImage(pic: Picture) {
  const results = await scanFromURLAsync(pic.uri, barcodeTypes).catch(() => []);
  if (results.length > 1) throw new InputError('La foto incluye varios códigos. Encuadra solo uno.');
  if (results[0]?.data) return results[0];
  return engine.process<{ data: string; type: string }>({ op: 'decode', jpeg: await jpeg(pic, 1800) });
}
