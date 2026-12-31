import { test } from 'node:test';
import assert from 'node:assert/strict';
import bwip from 'bwip-js/node';
import { PNG } from 'pngjs';
import { encode } from 'jpeg-js';
import { engine } from './engine';
for (const [bcid, text] of [
  ['code128', '000123456789'],
  ['code39', '00ABC123'],
  ['ean13', '5901234123457'],
  ['ean8', '96385074'],
  ['upca', '036000291452'],
  ['upce', '04252614'],
  ['qrcode', '000148'],
  ['datamatrix', '001234'],
  ['pdf417', '0001289'],
  ['interleaved2of5', '000123456789'],
]) {
  test('Decodifica los píxeles de un JPEG ' + bcid, async () => {
    const png = await bwip.toBuffer({
      bcid,
      text,
      scale: 4,
      padding: 12,
      backgroundcolor: 'FFFFFF',
      includetext: false,
    });
    const jpg = encode(PNG.sync.read(png), 95).data;
    const actual = await engine.process<{ data: string; type: string }>({
      op: 'decode',
      jpeg: Buffer.from(jpg).toString('base64'),
    });
    assert.equal(actual.data, text);
    assert.ok(actual.type);
  });
}
