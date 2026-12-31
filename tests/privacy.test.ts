import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, draft, reading } from './db';
import { notice, validCloud, validNotice, requestUrl, rights } from '../src/core/privacy';
test('Solo se admiten avisos completos y conexiones HTTPS con clave publicable', () => {
  const example = {
    ...notice,
    controller: 'Prueba',
    address: 'Oficina',
    email: 'datos@example.org',
    policy: 'https://example.org/politica',
    basis: 'prueba',
    retention: 'prueba',
  };
  assert.ok(validNotice(example));
  assert.equal(validNotice({ ...example, email: 'a@example.org?bcc=x' }), false);
  assert.equal(validNotice({ ...example, policy: 'http://example.org' }), false);
  for (const right of rights) assert.ok(decodeURIComponent(requestUrl(right, example)!).includes(right));
  assert.equal(requestUrl('otro', example), null);
  const key = 'sb_publishable_01234567890123456789';
  assert.ok(validCloud('https://example.org', key));
  for (const url of ['http://example.org', 'https://user@example.org', 'https://example.org?token=a'])
    assert.equal(validCloud(url, key), false);
  for (const value of ['sb_secret_01234567890123456789', 'jwt', ''])
    assert.equal(validCloud('https://example.org', value), false);
});
test('Las copias no autorizan sincronización ni fotos en el destino', () => {
  const a = open(),
    b = open();
  try {
    a.s.changeSettings({ auto_sync: 1, save_photographs: 1 });
    a.s.setMeta('auth:test', 'sesion-privada');
    a.s.setMeta('cloudPermission', 'marca-privada');
    const file = a.s.backup();
    assert.doesNotMatch(file, /sesion-privada|marca-privada/);
    b.s.restore(file);
    assert.equal(b.s.settings().auto_sync, 0);
    assert.equal(b.s.settings().save_photographs, 0);
  } finally {
    a.close();
    b.close();
  }
});
test('Solo se purga la versión vigente en papelera local y se conserva el contador', () => {
  const { s, close } = open();
  try {
    const r = s.register(draft, reading).record;
    assert.throws(() => s.purgeLocal(r.id, r.edit_id));
    s.edit(r.id, { deleted_at: s.now() });
    assert.throws(() => s.purgeLocal(r.id, r.edit_id));
    const current = s.registration(r.id)!;
    s.purgeLocal(r.id, current.edit_id);
    assert.ok(!s.registration(r.id));
    assert.doesNotMatch(s.backup(), new RegExp(r.id));
    const next = s.register(draft, reading).record;
    assert.notEqual(next.generated_serial, r.generated_serial);
    s.edit(next.id, { deleted_at: s.now() });
    s.setMeta('owner', 'vinculado');
    assert.throws(() => s.purgeLocal(next.id, s.registration(next.id)!.edit_id), /coordinada/);
    assert.ok(s.registration(next.id));
  } finally {
    close();
  }
});
