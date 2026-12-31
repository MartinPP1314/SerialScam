import { engine } from './engine';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { Store, type DB, defaultId } from '../src/core/store';
import { emptyDraft } from '../src/core/model';
export const draft = { ...emptyDraft, category_id: defaultId(0) };
export const reading = { barcode: '00048379', barcode_format: 'code128', image_url: null };
export function open(path = ':memory:', clock = () => new Date(2026, 1, 28, 12)) {
  const db = new DatabaseSync(path);
  const adapter: DB = {
    execSync(sql) {
      db.exec(sql);
    },
    runSync(sql, ...args) {
      return { changes: Number(db.prepare(sql).run(...args).changes) };
    },
    getFirstSync<T>(sql: string, ...args: (string | number | null)[]) {
      return (db.prepare(sql).get(...args) as T) ?? null;
    },
    getAllSync<T>(sql: string, ...args: (string | number | null)[]) {
      return db.prepare(sql).all(...args) as T[];
    },
    withTransactionSync(fn) {
      db.exec('BEGIN IMMEDIATE');
      try {
        fn();
        db.exec('COMMIT');
      } catch (e) {
        if (db.isTransaction) db.exec('ROLLBACK');
        throw e;
      }
    },
  };
  try {
    return { s: new Store(adapter, randomUUID, engine, clock), close: () => db.close() };
  } catch (e) {
    db.close();
    throw e;
  }
}
