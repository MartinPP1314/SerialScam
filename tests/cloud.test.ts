import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { open, draft, reading } from './db';
import { synchronize, conflicts, resolve, type Remote } from '../src/core/sync';
import type { Row } from '../src/core/model';

test('Migración PostgreSQL, RLS, dos clientes, concurrencia, reintento y conflicto', async () => {
  const pg = new PGlite();
  const user = randomUUID(),
    other = randomUUID();
  try {
    await pg.exec(`create role anon;create role authenticated;create schema auth;
   create table auth.users(id uuid primary key);
   insert into auth.users values ('${user}'),('${other}');
   create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
   grant usage on schema auth to authenticated;`);
    await pg.exec(readFileSync('supabase/migrations/001_serialscan.sql', 'utf8'));
    await pg.exec(readFileSync('supabase/migrations/002_serialscan.sql', 'utf8'));
    await pg.exec(`set role authenticated;set test.uid='${user}'`);
    const transform = (r: Row) => JSON.parse(JSON.stringify(r)) as Row;
    const remote: Remote = {
      user,
      async reserve(year) {
        const row = (
          await pg.query<{ first_number: number; last_number: number }>(
            'select * from public.reserve_serials($1)',
            [year],
          )
        ).rows[0];
        return row;
      },
      async changes(kind, cursor) {
        return (
          await pg.query<Row>(`select * from ${kind} where rev>$1 order by rev limit 4`, [cursor])
        ).rows.map(transform);
      },
      async save(kind, r) {
        const { rev, sync_status, ...values } = r;
        const cols = Object.keys(values);
        const sql =
          rev === 0
            ? `insert into ${kind} (${cols}) values(${cols.map((_, i) => '$' + (i + 1))}) on conflict do nothing`
            : `update ${kind} set ${cols.map((k, i) => k + '=$' + (i + 1))} where id=$1 and rev=${rev}`;
        const saved = await pg.query<Row>(sql + ' returning *', Object.values(values));
        return transform(
          saved.rows[0] ?? (await pg.query<Row>(`select * from ${kind} where id=$1`, [r.id])).rows[0],
        );
      },
    };
    const a = open().s,
      b = open().s;
    for (const s of [a, b]) s.setMeta('owner', user);
    await Promise.all([a, b].map((s) => synchronize(s, remote)));
    const local = a.register(draft, reading).record;
    const concurrent = b.register(draft, reading).record;
    assert.equal(local.generated_serial, 'NB-2026-000001');
    assert.equal(concurrent.generated_serial, 'NB-2026-001001');
    const failAfterCommit: Remote = {
      ...remote,
      async save(k, r) {
        await remote.save(k, r);
        throw Error('Sin conexión');
      },
    };
    await assert.rejects(synchronize(a, failAfterCommit), /Sin conexión/);
    assert.equal(a.pending(), 1);
    await synchronize(b, remote);
    await synchronize(a, remote);
    assert.equal(a.pending(), 0);
    assert.equal(a.list().length, 2);
    assert.equal(b.list().length, 2);
    a.edit(local.id, { brand: 'A' });
    b.edit(local.id, { brand: 'B' });
    await synchronize(a, remote);
    await synchronize(b, remote);
    const issue = conflicts(b)[0];
    assert.equal(issue.id, local.id);
    assert.equal(b.registration(local.id)?.brand, 'B');
    resolve(b, issue.kind, issue.id, true, issue.server.rev);
    assert.equal(b.registration(local.id)?.brand, 'A');
    b.edit(local.id, { deleted_at: b.now() });
    await synchronize(b, remote);
    await synchronize(a, remote);
    assert.equal(a.list({ trash: true }).length, 1);
    assert.equal(a.list().length, 1);
    const device = { ...draft, manufacturer_serial: 'A-000001' };
    const left = a.register(device, { ...reading, barcode: '000004' }).record;
    const right = b.register(device, { ...reading, barcode: '000005' }).record;
    await synchronize(a, remote);
    await assert.rejects(synchronize(b, remote), /misma serie/);
    assert.equal(b.registration(right.id)?.sync_status, 'pending');
    assert.equal(b.registration(left.id), null);
    b.edit(right.id, { manufacturer_serial: 'A-000002' });
    await synchronize(b, remote);
    await synchronize(a, remote);
    assert.equal(a.list({ query: 'A-000002' }).length, 1);
    assert.equal(b.list({ query: 'A-000001' }).length, 1);
    await assert.rejects(pg.exec("update registrations set generated_serial='ABC'"));
    await assert.rejects(pg.exec('delete from registrations'));
    await pg.exec(`set test.uid='${other}'`);
    for (const table of ['registrations', 'categories', 'serial_sequences']) {
      assert.equal((await pg.query('select * from ' + table)).rows.length, 0);
    }
    await assert.rejects(
      pg.exec(
        `insert into destination_devices(owner_id,id,name,description,active,created_at,updated_at,edit_id) values ('${user}',gen_random_uuid(),'Otro','',1,now(),now(),gen_random_uuid())`,
      ),
    );
    await assert.rejects(synchronize(a, { ...remote, user: other }));
  } finally {
    await pg.close();
  }
});

test('Una edición posterior a la solicitud queda pendiente hasta el próximo envío', async () => {
  const { s } = open();
  const user = randomUUID();
  s.setMeta('owner', user);
  s.lease(2026, 1, 1000);
  const item = s.register(draft, reading).record;
  let revision = 0;
  const remote: Remote = {
    user,
    async reserve() {
      throw new Error('El rango existente sigue vigente');
    },
    async changes() {
      return [];
    },
    async save(kind, row) {
      if (kind === 'registrations' && row.rev === 0) {
        s.edit(item.id, { observations: 'Cambio durante la solicitud' });
      }
      return { ...row, rev: ++revision, sync_status: 'synced' };
    },
  };
  await synchronize(s, remote);
  assert.equal(s.pending(), 1);
  assert.equal(s.registration(item.id)?.observations, 'Cambio durante la solicitud');
  assert.equal(conflicts(s).length, 0);
  await synchronize(s, remote);
  assert.equal(s.pending(), 0);
});
