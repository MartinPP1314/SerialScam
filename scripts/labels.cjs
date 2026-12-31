// Hoja imprimible fuera del código incluido por Metro.
const bwip = require('bwip-js/node');
const { writeFileSync, mkdirSync } = require('node:fs');
const values = [
  ['code128', '000123456789'],
  ['code39', '00ABC123'],
  ['ean13', '5901234123457'],
  ['ean8', '96385074'],
  ['upca', '036000291452'],
  ['upce', '04252614'],
  ['qrcode', '000148'],
  ['datamatrix', '001234'],
  ['pdf417', '0001289'],['interleaved2of5','000123456789'],
];
async function labels() {
  mkdirSync('tests/fixtures', { recursive: true });
  const blocks = [];
  for (const [bcid, text] of values) {
    const png = await bwip.toBuffer({ bcid, text, scale: 4, padding: 12, backgroundcolor: 'FFFFFF' });
    writeFileSync('tests/fixtures/' + bcid + '.png', png);
    blocks.push(
      `<section><b>${bcid.toUpperCase()}</b><img src="fixtures/${bcid}.png" alt="${bcid}"><code>${text}</code></section>`,
    );
  }
  writeFileSync(
    'tests/etiquetas.html',
    `<!doctype html><html lang="es"><meta charset="utf-8"><title>SerialScan · Pruebas de lectura</title>
 <style>body{color:#0F172A;margin:24px auto;font:15px system-ui;max-width:820px}h1{color:#2563EB;font-size:24px}main{display:grid;grid-template-columns:1fr 1fr;gap:12px}section{border:1px solid #CBD5E1;border-radius:16px;text-align:center;padding:10px;break-inside:avoid}img{display:block;margin:auto;width:100%;height:112px;object-fit:contain}code{letter-spacing:2px}b{font-size:13px}</style>
 <h1>SerialScan · Pruebas de lectura</h1><p>Usa un inventario de prueba. Cubre los demás códigos al escanear. Comprueba los ceros iniciales.</p><main>${blocks.join('')}</main></html>`,
  );
}
labels();
