import { schemas, tables, InputError, type Table, type Row } from './model';
import type { Store } from './store';

export interface Remote {
  user: string;
  reserve(year: number): Promise<{ first_number: number; last_number: number }>;
  changes(kind: Table, after: number): Promise<Row[]>;
  // Compare and swap. Return current server version on conflict.
  save(kind: Table, local: Row): Promise<Row>;
}
export function conflicts(store: Store) {
  return store.db
    .getAllSync<{ kind: Table; id: string; server: string }>('SELECT * FROM conflicts')
    .map((c) => ({
      ...c,
      server: schemas[c.kind].parse(JSON.parse(c.server)),
      local: store.get(c.kind, c.id)!,
    }));
}
export function resolve(store: Store, kind: Table, id: string, useServer: boolean, expectedRev: number) {
  store.db.withTransactionSync(() => {
    const conflict = conflicts(store).find((c) => c.id === id && c.kind === kind);
    if (!conflict || conflict.server.rev !== expectedRev)
      throw new InputError('El conflicto ha cambiado. Revisa los datos otra vez.');
    const { local, server } = conflict;
    store.write(
      kind,
      useServer
        ? server
        : { ...local, created_at: server.created_at, rev: server.rev, sync_status: 'pending' },
    );
    store.db.runSync('DELETE FROM conflicts WHERE kind=? AND id=?', kind, id);
  });
}
function accept(s: Store, kind: Table, incoming: Row, submitted?: Row) {
  const r = schemas[kind].parse(incoming);
  const local = s.get(kind, r.id);
  if ('manufacturer_serial' in r && r.manufacturer_serial) {
    const other = s.db.getFirstSync<{ generated_serial: string }>(
      'SELECT generated_serial FROM registrations WHERE manufacturer_serial IS NOT NULL AND upper(trim(manufacturer_serial))=upper(trim(?)) AND id<>?',
      r.manufacturer_serial,
      r.id,
    );
    if (other)
      throw new InputError(
        'Dos teléfonos registraron la misma serie de fabricante. Revisa y corrige el dato en ' +
          other.generated_serial +
          ' antes de sincronizar de nuevo. La serie en la nube es ' +
          r.generated_serial +
          '.',
      );
  }
  const summary = (row?: Row | null) =>
    row ? { id: row.id, edit_id: row.edit_id, rev: row.rev, sync_status: row.sync_status } : null;
  const action = s.core.run<string>({
    op: 'sync',
    kind,
    local: summary(local),
    remote: summary(r),
    submitted: summary(submitted),
  });
  if (action === 'skip') return;
  if (!local || action === 'accept') {
    s.write(kind, r);
    s.db.runSync('DELETE FROM conflicts WHERE kind=? AND id=?', kind, r.id);
  } else if (action === 'pending') {
    // Another local change occurred during the request, or the remote row is a default.
    s.write(kind, { ...local, rev: r.rev, created_at: r.created_at, sync_status: 'pending' });
  } else {
    s.db.runSync('INSERT OR REPLACE INTO conflicts VALUES(?,?,?)', kind, r.id, JSON.stringify(r));
    s.write(kind, { ...local, sync_status: 'conflict' });
  }
}
async function pull(s: Store, remote: Remote, kind: Table) {
  const key = 'cursor-' + kind;
  let cursor = Number(s.meta(key) ?? 0);
  for (;;) {
    const batch = await remote.changes(kind, cursor);
    if (!batch.length) return;
    s.db.withTransactionSync(() => {
      for (const row of batch) {
        if (row.rev <= cursor) throw new InputError('Revisión de nube no válida.');
        accept(s, kind, row);
        cursor = row.rev;
      }
      s.setMeta(key, String(cursor));
    });
  }
}
export async function synchronize(s: Store, remote: Remote) {
  if (s.meta('owner') !== remote.user) throw new InputError('La cuenta no corresponde a este inventario.');
  const year = s.settings().serial_year ?? new Date(s.now()).getFullYear();
  if (!s.remaining(year)) {
    const range = await remote.reserve(year);
    s.lease(year, range.first_number, range.last_number);
  }
  for (const kind of tables) {
    await pull(s, remote, kind);
    const queue = s.db.getAllSync<{ id: string }>(
      `SELECT id FROM ${kind} WHERE sync_status IN ('pending','seed')`,
    );
    for (const { id } of queue) {
      const local = s.get(kind, id)!;
      if (local.sync_status !== 'pending' && local.sync_status !== 'seed') continue;
      const r = await remote.save(kind, local);
      s.db.withTransactionSync(() => accept(s, kind, r, local));
    }
  }
  s.setMeta('lastSync', s.now());
}
