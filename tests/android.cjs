// Pruebas sobre un AVD desechable. No opera sobre teléfonos físicos.
const { execFileSync } = require('node:child_process');
const { join } = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const serial = process.env.ANDROID_SERIAL;
if (!/^emulator-\d+$/.test(serial)) throw Error('Selecciona el AVD de prueba mediante ANDROID_SERIAL');
const tool = join(
  process.env.ANDROID_HOME,
  'platform-tools',
  process.platform === 'win32' ? 'adb.exe' : 'adb',
);
const app = process.env.SERIALSCAN_VARIANT === 'next' ? 'cl.serialscan.mobile.next' : 'cl.serialscan.mobile';
const folder = 'build/e2e';
fs.mkdirSync(folder, { recursive: true });
function adb(...args) {
  return execFileSync(tool, ['-s', serial, ...args], {
    windowsHide: true,
    timeout: 35000,
    maxBuffer: 8 * 1024 * 1024,
  });
}
function shell(...args) {
  return adb('shell', ...args)
    .toString()
    .trim();
}
function pause(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}
function screen() {
  pause(650);
  shell('uiautomator', 'dump', '/sdcard/ss.xml');
  const xml = shell('cat', '/sdcard/ss.xml');
  const nodes = Array.from(xml.matchAll(/<node (.*?)>/g), (m) =>
    Object.fromEntries(Array.from(m[1].matchAll(/([\w-]+)="([^"]*)"/g), (a) => [a[1], a[2]])),
  );
  return nodes.filter((n) => n.text || n['content-desc'] || n.class.endsWith('EditText'));
}
const name = (n) => n['content-desc'] || n.text || 'Campo';
function find(pattern) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const list = screen();
    const n = list.find((o) => pattern.test(name(o)));
    if (n) return n;
    if (attempt === 2)
      throw Error('No aparece ' + pattern + ' en ' + list.map(name).join(' | ').slice(0, 900));
  }
}
function tap(pattern) {
  const n = find(pattern),
    [l, t, r, b] = n.bounds.match(/\d+/g).map(Number);
  shell('input', 'tap', Math.floor((l + r) / 2), Math.floor((t + b) / 2));
  console.log('Toque', name(n));
}
function capture(tag) {
  fs.writeFileSync(join(folder, tag + '.png'), adb('exec-out', 'screencap', '-p'));
}
function type(value) {
  if (!/^[A-Za-z0-9-]+$/.test(value)) throw Error('Entrada de prueba no válida');
  shell('input', 'text', value);
}
function start() {
  shell('am', 'force-stop', app);
  console.log(shell('am', 'start', '-W', '-n', app + '/cl.serialscan.mobile.MainActivity'));
  pause(1800);
  if (screen().some(n => /Tu inventario en SerialScan/.test(name(n)))) {
    for (let i = 0; i < 8 && !screen().some(n => /^Continuar$/.test(name(n))); i++)
      shell('input', 'swipe', '540', '1750', '540', '580', '350');
    tap(/^Continuar$/);
  }
}
function manual(value) {
  tap(/Ingreso manual|^Manual$/i);
  find(/Código de barras/);
  type(value);
  pause(450);
  tap(/^Continuar$/);
}
function seed() {
  tap(/^Escanear código$/);
  tap(/Notebook/);
  tap(/Don.t allow|DENY|No permitir|Denegar/i);
  original();
}
function original() {
  manual('00027031');
  find(/Registro exitoso/);
  const code = name(find(/^NB-/));
  fs.writeFileSync(join(folder, 'original.txt'), code);
  capture('01-original');
  console.log('Original', code);
}
function migration() {
  const code = fs.readFileSync(join(folder, 'original.txt'), 'utf8');
  start();
  assert.ok(name(find(/^NB-/)).startsWith(code));
  capture('02-inicio');
  tap(/^NB-/);
  find(/Detalle del registro/);
  shell('input', 'swipe', '540', '1750', '540', '640', '340');
  find(/00027031/);
  capture('03-detalle');
  console.log('Código y serie preservados tras actualizar');
}
function receive(ext) {
  assert.ok(['xlsx', 'csv', 'pdf', 'json', 'ssbackup'].includes(ext));
  pause(1400);
  if(screen().some(n=>/Exportar sin cifrado/.test(name(n)))) {
    tap(/^Continuar$/i);
    pause(950);
  }
  if(screen().some(n=>name(n)==='Prueba local')){
    capture('archivo-'+ext);
    tap(/^Prueba local$/);
    pause(950);
  }
  const bytes = adb('exec-out', 'run-as', 'cl.serialscan.testreceiver', 'cat', 'files/last');
  const text = bytes.toString('utf8');
  if (ext === 'xlsx') {
    const sheet = require('fflate').unzipSync(bytes);
    assert.match(Buffer.from(sheet['xl/sharedStrings.xml']).toString(), /000123456789/);
  } else if (ext === 'pdf') {
    assert.match(text, /^%PDF-/);
    assert.match(text, /%%EOF/);
  } else if (ext === 'csv') {
    assert.match(text, /"000123456789"/);
  } else if (ext === 'json') {
    const data = JSON.parse(text);
    assert.equal(data.registrations.length, 1);
    assert.equal(data.registrations[0].barcode, '000123456789');
  } else {
    assert.ok(bytes.length > 250);
    assert.ok(!text.includes('000123456789'));
  }
  console.log('Contenido verificado', ext, bytes.length, 'bytes');
  fs.writeFileSync(join(folder, 'inventario.' + ext), bytes);
}
for (const arg of process.argv.slice(2)) {
  const [op, v] = arg.split(':');
  switch (op) {
    case 'receive':
      receive(v);
      break;
    case 'original':
      original();
      break;
    case 'seed':
      seed();
      break;
    case 'upgrade':
      migration();
      break;
    case 'start':
      start();
      break;
    case 'capture':
      capture(v);
      break;
    case 'manual':
      manual(v);
      break;
    case 'tap':
      tap(new RegExp(v, 'i'));
      break;
    case 'text':
      type(v);
      break;
    case 'wait':
      pause(Number(v));
      break;
    case 'back':
      shell('input', 'keyevent', '4');
      break;
    case 'scroll':
      shell('input', 'swipe', '540', '1750', '540', '580', '350');
      break;
    case 'down':
      shell('input', 'swipe', '540', '500', '540', '1700', '350');
      break;
    case 'check':
      console.log('Encontrado', name(find(new RegExp(v, 'i'))));
      break;
    case 'list':
      for (const n of screen()) console.log(name(n), n.bounds);
      break;
    default:
      throw Error(op);
  }
}
