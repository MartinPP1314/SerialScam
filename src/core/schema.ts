import type { DB } from './store';
import type { Engine } from './engine';
export function migrate(db: DB, core: Engine) {
  db.execSync('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
  db.withTransactionSync(() => {
    const version = db.getFirstSync<{ user_version: number }>('PRAGMA user_version')!.user_version;
    const scripts = core.run<string[]>({ op: 'migrate', version });
    if (!scripts.length) return;
    const count = () => db.getFirstSync<{ n: number }>('SELECT count(*) n FROM registrations')!.n;
    const before = version ? count() : 0;
    for (const sql of scripts) db.execSync(sql);
    if (count() !== before || db.getFirstSync('PRAGMA foreign_key_check'))
      throw Error('Migración incompleta');
  });
}
