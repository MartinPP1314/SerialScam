import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync, unlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { open, draft, reading } from './db';
import { engine } from './engine';
import { defaultId } from '../src/core/store';
import { synchronize } from '../src/core/sync';
import { PNG } from 'pngjs';
import { encode } from 'jpeg-js';
const file = () => join(tmpdir(), randomUUID() + '.db');

test('Actualización del esquema 1, papelera, fotos, secuencia, preferencias y respaldo anterior', () => {
  const path = file(),
    db = new DatabaseSync(path),
    date = '2025-05-22T03:54:23.000Z',
    id = randomUUID(),
    edit = randomUUID();
  db.exec(readFileSync('engine/sql/001.sql', 'utf8'));
  db.prepare("insert into categories values(?,?,?,'laptop',1,?,?,?,0,'pending')").run(
    defaultId(0),
    'Portátil',
    'LT',
    date,
    date,
    edit,
  );
  db.prepare(
    "insert into registrations values(?,?,NULL,'A','B','00000002','code39','LT-2025-00422','data:image/jpeg;base64,YQ==','nota','En uso','pending',?,?,?,?,0)",
  ).run(id, defaultId(0), date, date, date, edit);
  db.exec(
    "update settings set dark_mode=1; insert into serial_sequences(id,year,last_number,range_end) values('cloud-2026',2026,105,120);",
  );
  const original = JSON.parse(JSON.stringify(db.prepare('select * from registrations').get()));
  const backup = JSON.stringify({
    version: 1,
    owner: null,
    categories: db.prepare('select * from categories').all(),
    destination_devices: [],
    registrations: [original],
    settings: db.prepare('select * from settings').get(),
  });
  db.close();
  const updated = open(path),
    s = updated.s;
  assert.deepEqual({ ...s.registration(id) }, { ...original, manufacturer_serial: null });
  assert.equal(s.list({ trash: true }).length, 1);
  assert.equal(s.settings().dark_mode, 1);
  assert.equal(s.remaining(), 15);
  assert.equal(s.categories()[0].name, 'Portátil');
  assert.equal(s.register(draft, reading).record.generated_serial, 'LT-2026-000106');
  updated.close();
  const second = open(path);
  assert.equal(second.s.list().length, 1);
  assert.deepEqual({ ...second.s.registration(id) }, { ...original, manufacturer_serial: null });
  second.close();
  unlinkSync(path);
  const restored = open();
  restored.s.restore(backup);
  assert.equal(restored.s.registration(id)?.barcode, '00000002');
  assert.equal(restored.s.registration(id)?.manufacturer_serial, null);
  restored.close();
});
test('Se rechaza una base futura sin degradarla ni borrar datos', () => {
  const path = file(),
    db = new DatabaseSync(path);
  db.exec('pragma user_version=99');
  db.close();
  assert.throws(() => open(path), /reciente/);
  const check = new DatabaseSync(path);
  assert.equal(check.prepare('PRAGMA user_version').get()?.user_version, 99);
  check.close();
  unlinkSync(path);
});
test('Serie de fabricante, UUID y serie interna bloquean duplicados incluso con otra unidad', async () => {
  const { s } = open();
  const r = s.register({ ...draft, manufacturer_serial: ' 00aBC ' }, reading).record;
  for (const code of [r.generated_serial, r.id, '00ABC']) {
    const outcome = s.register(draft, { ...reading, barcode: code }, true);
    assert.equal(outcome.kind, 'duplicate');
    assert.equal(outcome.unique, true);
  }
  assert.equal(
    s.register({ ...draft, manufacturer_serial: '00ABC' }, { ...reading, barcode: '2' }, true).record.id,
    r.id,
  );
  const b = s.register({ ...draft, manufacturer_serial: '00XYZ' }, reading, true).record;
  assert.notEqual(r.id, b.id);
  assert.throws(() => s.edit(b.id, { manufacturer_serial: '00abc' }));
  assert.equal(s.list({ query: '00xyz' })[0].barcode, reading.barcode);
  const metrics = await s.statistics({});
  assert.deepEqual(
    [metrics.total, metrics.month, metrics.week, metrics.today, metrics.pending, metrics.duplicates],
    [2, 2, 2, 2, 2, 4],
  );
  s.edit(r.id, { deleted_at: s.now() });
  assert.equal((await s.statistics({})).total, 1);
  assert.equal((await s.statistics({ from: '2026-03-01' })).total, 0);
  assert.equal((await s.statistics({ to: '2026-02-28' })).groups[0].n, 1);
});
test('Plantilla de serie, año, piso local y JSON selectivo sin credenciales', async () => {
  const { s } = open();
  s.changeSettings({
    company: 'SC',
    serial_year: 2030,
    first_number: 99,
    serial_format: 'N.P_Y',
    serial_length: 5,
  });
  const a = s.register(draft, reading).record;
  assert.match(a.generated_serial, /^SC\.00099-L[A-Z0-9]{25}\.NB_2030$/);
  assert.equal(s.meta('lastCategory'), draft.category_id);
  s.setMeta('auth:private', 'sesión privada');
  s.changeSettings({ first_number: 1 });
  const b = s.register(draft, { ...reading, barcode: '0002' }).record;
  assert.match(b.generated_serial, /^SC\.00100-L/);
  const json = await s.portable(s.list({ query: '00048379' }));
  assert.ok(!json.includes('sesión privada'));
  const other = open().s;
  other.restore(json);
  other.restore(json);
  assert.equal(other.list().length, 1);
  assert.equal(other.registration(a.id)?.generated_serial, a.generated_serial);
  assert.throws(() => other.restore(json.replace('"version":2', '"version":5')));
  const broken = JSON.parse(json);
  broken.registrations.push(broken.registrations[0]);
  assert.throws(() => other.restore(JSON.stringify(broken)));
  assert.equal(other.list().length, 1);
});
test('Un cierre forzado tras incrementar el contador revierte el alta', () => {
  const path = file(),
    a = open(path);
  a.s.lease(2026, 41, 50);
  a.close();
  const child = spawnSync(
    process.execPath,
    [
      '-e',
      `const db=new (require('node:sqlite').DatabaseSync)(process.argv[1]);db.exec("begin immediate;update serial_sequences set last_number=41;");process.exit(42)`,
      path,
    ],
    { windowsHide: true },
  );
  assert.equal(child.status, 42);
  const b = open(path);
  assert.equal(b.s.remaining(), 10);
  assert.equal(b.s.register(draft, reading).record.generated_serial, 'NB-2026-000041');
  b.close();
  unlinkSync(path);
});
test('SQLITE_FULL no deja un registro parcial ni consume la serie', () => {
  const { s } = open();
  s.lease(2026, 10, 20);
  const pages = s.db.getFirstSync<{ page_count: number }>('pragma page_count')!.page_count;
  s.db.execSync('pragma max_page_count=' + pages);
  assert.throws(
    () => s.register(draft, { ...reading, image_url: 'data:image/jpeg;base64,' + 'A'.repeat(500000) }),
    /full/i,
  );
  assert.equal(s.remaining(), 11);
  assert.equal(s.counts().total, 0);
});
test('Una respuesta de otra fila no confirma la sincronización', async () => {
  const { s } = open(),
    user = randomUUID();
  s.setMeta('owner', user);
  s.register(draft, reading);
  await assert.rejects(
    synchronize(s, {
      user,
      async reserve() {
        return { first_number: 1, last_number: 1000 };
      },
      async changes() {
        return [];
      },
      async save(_, row) {
        return { ...row, id: randomUUID(), sync_status: 'synced', rev: 1 };
      },
    }),
    /confirmó/,
  );
  assert.equal(s.pending(), 1);
  assert.equal(s.meta('lastSync'), undefined);
});
test('JPEG vacío, corrupto y etiqueta tapada no registran lecturas', () => {
  const img = PNG.sync.read(readFileSync('tests/fixtures/code128.png'));
  img.data.fill(255, Math.floor(img.width * 0.17) * 4, Math.floor(img.width * img.height * 0.98) * 4);
  for (const jpeg of ['', 'AAAA', Buffer.from(encode(img, 85).data).toString('base64')])
    assert.throws(() => engine.run({ op: 'decode', jpeg }), /legible/);
});
test('100 lecturas consecutivas, 10.000 altas, búsquedas, paginación y estadísticas', async () => {
  const { s } = open(),
    serials = new Set<string>(),
    start = performance.now();
  for (let i = 0; i < 10000; i++) {
    const value = { ...reading, barcode: String(i).padStart(10, '0') };
    const item = s.register(draft, value);
    serials.add(item.record.generated_serial);
    if (i < 100) assert.equal(s.register(draft, value).kind, 'duplicate');
  }
  assert.equal(serials.size, 10000);
  const ms = performance.now() - start,
    times = [];
  for (let i = 0; i < 10; i++) {
    const t = performance.now(),
      r = await s.page({ query: '0000009999' }, 80);
    times.push(performance.now() - t);
    assert.equal(r.total, 1);
    assert.equal(r.rows[0].barcode, '0000009999');
  }
  assert.equal((await s.page({ order: 'oldest' }, 80, 80)).rows[0].barcode, '0000000080');
  const stats = await s.statistics({});
  assert.equal(stats.duplicates, 100);
  assert.equal(stats.total, 10000);
  assert.equal(stats.last.length, 5);
  console.log(
    'SQLite en Windows. Altas (ms)',
    ms.toFixed(1),
    'Búsquedas (ms)',
    times.map((x) => x.toFixed(1)).join(', '),
  );
});

test('Inventario de Android v2 conserva destino, series, fotos y preferencias en dos aperturas', () => {
  const path = file(),
    db = new DatabaseSync(path),
    id = randomUUID(),
    dest = randomUUID(),
    cat = defaultId(0);
  const date = '2026-02-28T10:00:00.000Z';
  db.exec(readFileSync('engine/sql/001.sql', 'utf8'));
  db.exec(readFileSync('engine/sql/002.sql', 'utf8'));
  db.prepare("INSERT INTO categories VALUES(?, 'Notebook','NB','laptop',1,?,?,?,0,'seed')").run(
    cat,
    date,
    date,
    cat,
  );
  db.prepare("INSERT INTO destination_devices VALUES(?,'Equipo de prueba','Mesa A',1,?,?,?,0,'pending')").run(
    dest,
    date,
    date,
    randomUUID(),
  );
  db.prepare(
    `INSERT INTO registrations VALUES(?,?,?,'Marca','M','000123','code128','NB-2026-000100','data:image/jpeg;base64,YQ==','Prueba','En uso','pending',?,?,NULL,?,0,'FAB-100')`,
  ).run(id, cat, dest, date, date, randomUUID());
  db.exec(`INSERT INTO serial_sequences(id,year,last_number,range_end) VALUES('cloud-2026',2026,100,150);
 UPDATE settings SET dark_mode=1, save_photographs=1, auto_sync=0;
 INSERT INTO metadata VALUES('privacyDefaults','1');`);
  const original = JSON.parse(JSON.stringify(db.prepare('SELECT * FROM registrations').get()));
  db.close();
  for (let i = 0; i < 2; i++) {
    const { s, close } = open(path);
    try {
      assert.deepEqual({ ...s.registration(id) }, original);
      assert.equal(s.destinations().find((d) => d.id === dest)?.name, 'Equipo de prueba');
      assert.equal(s.settings().save_photographs, 1);
      assert.equal(s.settings().dark_mode, 1);
      assert.equal(s.settings().auto_sync, 0);
      assert.equal(s.remaining(), 50);
      assert.equal(s.list().length, 1);
      if (i === 1) assert.equal(s.register(draft, reading).record.generated_serial, 'NB-2026-000101');
    } finally {
      close();
    }
  }
  unlinkSync(path);
});
