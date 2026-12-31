import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { strFromU8, unzipSync } from 'fflate';
import { defaultId } from '../src/core/store';
import { engine } from './engine';
import { open, draft, reading } from './db';
import { decodeEvent } from '../src/core/model';

test('La galería de Android entrega el tipo numérico de ML Kit y la cámara devuelve texto', () => {
  const { s } = open();
  const data = '000123456789';
  const fromGallery = { ...decodeEvent({ type: 1, data }), image_url: null };
  assert.equal(s.register(draft, fromGallery).record.barcode_format, 'code128');
  assert.equal(
    s.register(draft, { ...decodeEvent({ data, type: 'code128' }), image_url: null }).kind,
    'duplicate',
  );
  assert.equal(decodeEvent({ type: 256, raw: '00042', data: '42' }).barcode, '00042');
});

test('Una copia de otra cuenta y una copia incompleta no modifican el inventario', () => {
  const a = open().s;
  const b = open().s;
  a.setMeta('owner', randomUUID());
  a.register(draft, reading);
  assert.throws(() => b.restore(a.backup()));
  b.setMeta('owner', a.meta('owner')!);
  const backup = JSON.parse(a.backup());
  backup.registrations[0].category_id = randomUUID();
  assert.throws(() => b.restore(JSON.stringify(backup)));
  assert.equal(b.list().length, 0);
  assert.equal(b.categories().length, 13);
});

test('Lectura repetida, unidad compartida, papelera y secuencia entre categorías', () => {
  const { s } = open();
  assert.equal(s.categories().length, 13);
  s.lease(2026, 1, 1000);
  const first = s.register(draft, reading).record;
  assert.equal(first.generated_serial, 'NB-2026-000001');
  assert.equal(s.register(draft, reading).kind, 'duplicate');
  assert.equal(s.remaining(), 999);
  assert.equal(s.register(draft, reading, true).record.generated_serial, 'NB-2026-000002');
  s.edit(first.id, { deleted_at: s.now() });
  assert.equal(s.list({ trash: true })[0].barcode, '00048379');
  assert.equal(s.counts().total, 1);
  assert.equal(
    s.register({ ...draft, category_id: defaultId(1) }, { ...reading, barcode: '99' }).record
      .generated_serial,
    'PC-2026-000003',
  );
  s.edit(first.id, { deleted_at: null });
  assert.equal(s.list().length, 3);
  assert.equal(s.counts().today, 3);
  assert.throws(() => s.db.runSync("UPDATE registrations SET barcode='5'"));
  assert.throws(() => s.write('registrations', { ...first, id: randomUUID() }));
});
test('Un fallo revierte el número y el registro, incluso sin red', () => {
  const { s } = open();
  s.lease(2026, 1, 2);
  assert.throws(() => s.register(draft, { ...reading, barcode: '' }));
  assert.equal(s.remaining(), 2);
  assert.equal(s.list().length, 0);
  s.saveCategory({ ...s.categories()[0], prefix: 'W', active: 0 }, draft.category_id);
  assert.throws(() => s.register(draft, reading));
  assert.equal(s.remaining(), 2);
});
test('Dos teléfonos, sin rango, con rango, rango agotado y cambio de año', () => {
  let year = 2026;
  const phones = [
    open(undefined, () => new Date(year, 1, 1)).s,
    open(undefined, () => new Date(year, 1, 1)).s,
  ];
  const ids = new Set<string>();
  phones.forEach((s, i) => {
    for (let k = 0; k < 200; k++) {
      const serial = s.register(draft, reading, true).record.generated_serial;
      assert.match(serial, /^NB-2026-\d{6}-L[A-Z0-9]{25}$/);
      ids.add(serial);
    }
    s.lease(2026, i + 1, i + 1);
    ids.add(s.register(draft, reading, true).record.generated_serial);
    ids.add(s.register(draft, reading, true).record.generated_serial);
  });
  assert.equal(ids.size, 404);
  year++;
  assert.match(phones[0].register(draft, reading, true).record.generated_serial, /^NB-2027-000001-L/);
});
test('Cierre y reapertura real de SQLite, filtros, edición y cambio de formato', () => {
  const path = join(tmpdir(), randomUUID() + '.db');
  const first = open(path),
    s = first.s;
  s.saveDestination({ name: 'Recepción', active: 1, description: 'Entrada' });
  s.saveCategory({ ...s.categories()[0], prefix: 'ABC' }, draft.category_id);
  s.changeSettings({ serial_length: 9, serial_format: 'P_N_Y', dark_mode: 1 });
  s.lease(2026, 35, 40);
  const r = s.register(
    { ...draft, brand: 'Marca', model: 'MH-21', destination_device_id: s.destinations()[0].id },
    reading,
  ).record;
  s.edit(r.id, { status: 'En uso' });
  assert.throws(() => s.edit(r.id, { brand: 'otro' }, r.edit_id));
  first.close();
  const second = open(path);
  try {
    for (const query of ['recepción', 'marca', 'MH-21', 'Notebook', '00048379', 'ABC_000000035_2026']) {
      assert.equal(
        second.s.list({
          query,
          day: '2026-02-28',
          pending: true,
          recent: true,
          status: 'En uso',
          category: draft.category_id,
        }).length,
        1,
      );
    }
    assert.equal(second.s.settings().dark_mode, 1);
    assert.equal(second.s.remaining(), 5);
    assert.equal(second.s.list({ day: '2026-01-20' }).length, 0);
  } finally {
    second.close();
    unlinkSync(path);
  }
});
test('Restauración conserva series y fotos, descarta sesiones y rangos', () => {
  const { s } = open(),
    b = open().s;
  s.lease(2026, 1, 1000);
  s.setMeta('auth:token', 'no incluir');
  const r = s.register(draft, { ...reading, image_url: 'data:image/jpeg;base64,YQ==' }).record;
  const json = s.backup();
  assert.ok(!json.includes('no incluir'));
  b.restore(json);
  b.restore(json);
  assert.equal(b.list().length, 1);
  assert.equal(b.registration(r.id)?.image_url, r.image_url);
  assert.equal(b.remaining(), 0);
  assert.notEqual(b.register(draft, reading, true).record.generated_serial, r.generated_serial);
});
test('Excel conserva texto y CSV neutraliza fórmulas. El PDF escapa contenido', () => {
  const { s } = open();
  s.register({ ...draft, observations: '<script> & "hola"', brand: '=2+2' }, reading);
  const rows = s.list();
  const render = (format: string) => engine.run<string>({ op: 'export', rows, format });
  assert.ok(render('csv').includes('"00048379"'));
  assert.ok(render('csv').includes("'=2+2"));
  assert.ok(!render('pdf').includes('<script>'));
  const files = unzipSync(Buffer.from(render('xlsx'), 'base64'));
  const sheet = strFromU8(files['xl/worksheets/sheet1.xml']);
  const strings = strFromU8(files['xl/sharedStrings.xml']);
  assert.match(strings, /00048379/);
  assert.match(sheet, /<c r="E2" t="s">/);
  assert.ok(!sheet.includes('<f>'));
  assert.ok(strings.includes('&lt;script&gt;'));
});
