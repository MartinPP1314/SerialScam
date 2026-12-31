import * as SQLite from 'expo-sqlite';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { engine } from './engine';
import { Store } from '../core/store';

export function openStore() {
  const db = SQLite.openDatabaseSync('serialscan.db');
  try {
    const keyName = 'serialscan.db.key.v1';
    let key = SecureStore.getItem(keyName);
    if (!key) {
      key = Array.from(Crypto.getRandomValues(new Uint8Array(32)), (x) =>
        x.toString(16).padStart(2, '0'),
      ).join('');
      SecureStore.setItem(keyName, key, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
    }
    if (!/^[0-9a-f]{64}$/.test(key)) throw new Error('key');
    db.execSync(`PRAGMA key = "x'${key}'";`);
    if (!db.getFirstSync('PRAGMA cipher_version')) throw new Error('SQLCipher');
    return new Store(db, () => Crypto.randomUUID(), engine);
  } catch (e) {
    db.closeSync();
    throw e;
  }
}
