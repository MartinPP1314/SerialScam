import { Alert } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import * as Picker from 'expo-document-picker';
import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import { strToU8, strFromU8 } from 'fflate';
import { engine } from './engine';
import { toByteArray } from 'base64-js';
import { InputError, localDay } from '../core/model';
import type { Store, Summary } from '../core/store';

export type Extension = 'csv' | 'xlsx' | 'pdf' | 'json';
const mime = {
  json: 'application/json',
  csv: 'text/csv',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf: 'application/pdf',
  ssbackup: 'application/octet-stream',
};
async function share(file: File, ext: keyof typeof mime) {
  if (!(await Sharing.isAvailableAsync()))
    throw new InputError('Este dispositivo no permite compartir archivos.');
  await Sharing.shareAsync(file.uri, { mimeType: mime[ext], dialogTitle: 'Guardar o compartir' });
}
export async function exportFile(store: Store, rows: Summary[], ext: Extension) {
  if (!rows.length) throw new InputError('No hay registros para exportar.');
  const approved = await new Promise<boolean>((resolve) =>
    Alert.alert(
      'Exportar sin cifrado',
      'Revisa el destinatario. El archivo contiene información del inventario.' +
        (ext === 'json'
          ? ' El JSON también incluye fotos de los registros seleccionados, configuración, categorías y destinos.'
          : ''),
      [
        { text: 'Cancelar', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Continuar', onPress: () => resolve(true) },
      ],
      { cancelable: false },
    ),
  );
  if (!approved) return;
  const file = new File(Paths.cache, 'SerialScan-' + localDay() + '-' + Date.now() + '.' + ext);
  const data =
    ext === 'json'
      ? await store.portable(rows)
      : await engine.process<string>({ op: 'export', format: ext, rows });
  if (ext === 'pdf') {
    const { uri } = await Print.printToFileAsync({ html: data });
    new File(uri).move(file);
  } else file.write(ext === 'xlsx' ? toByteArray(data) : data);
  await share(file, ext);
}
export async function backupKey() {
  return (await AESEncryptionKey.generate()).encoded('hex');
}
export async function backup(store: Store, secret: string) {
  const key = await AESEncryptionKey.import(secret, 'hex');
  const sealed = await aesEncryptAsync(strToU8(await store.portable()), key);
  const file = new File(Paths.cache, 'SerialScan-' + Date.now() + '.ssbackup');
  file.write(await sealed.combined());
  await share(file, 'ssbackup');
}
export async function restore(store: Store, secret: string) {
  if (secret && !/^[a-f\d]{64}$/i.test(secret))
    throw new InputError('Pega la clave de 64 caracteres que guardaste al crear la copia.');
  const result = await Picker.getDocumentAsync({ copyToCacheDirectory: true });
  if (result.canceled) return;
  const source = new File(result.assets[0].uri);
  try {
    if (!source.size || source.size > 32 * 1024 * 1024)
      throw new InputError('La copia está vacía o supera 32 MB.');
    if (!secret) return store.restore(await source.text());
    let data: string;
    try {
      const key = await AESEncryptionKey.import(secret, 'hex');
      data = strFromU8(await aesDecryptAsync(AESSealedData.fromCombined(await source.bytes()), key));
    } catch {
      throw new InputError('La clave no corresponde a la copia o el archivo está dañado.');
    }
    return store.restore(data);
  } finally {
    try {
      if (source.uri.startsWith(Paths.cache.uri.replace(/\/$/, '') + '/') && source.exists) source.delete();
    } catch {}
  }
}
