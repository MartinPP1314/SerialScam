// Geometría de la marca en una cuadrícula de 64 puntos y pitido de confirmación.
const { PNG } = require('pngjs');
const { writeFileSync, mkdirSync } = require('node:fs');
mkdirSync('assets', { recursive: true });
for (const standalone of [true, false]) {
  const size = 1024,
    img = new PNG({ width: size, height: size });
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (i - 512) / (standalone ? 16 : 12),
        y = (j - 512) / (standalone ? 16 : 12);
      const bracket =
        (Math.abs(x) >= 18 && Math.abs(x) <= 21 && Math.abs(y) <= 21 && Math.abs(y) > 11) ||
        (Math.abs(y) >= 18 && Math.abs(y) <= 21 && Math.abs(x) <= 21 && Math.abs(x) > 11);
      const bar =
        Math.abs(y) <= 11 &&
        [
          [-14, -11],
          [-9, -7],
          [-5, 0],
          [3, 5],
          [7, 11],
          [13, 14],
        ].some(([l, r]) => x >= l && x < r);
      const c = bracket || bar ? [255, 255, 255, 255] : [37, 99, 235, standalone ? 255 : 0];
      img.data.set(c, (j * size + i) * 4);
    }
  writeFileSync(standalone ? 'assets/icon.png' : 'assets/foreground.png', PNG.sync.write(img));
}
const rate = 44100,
  n = 4410,
  bytes = Buffer.alloc(44 + n * 2);
bytes.write('RIFF');
bytes.writeUInt32LE(bytes.length - 8, 4);
bytes.write('WAVEfmt ', 8);
[16, 0, 1, 1, rate, 0, (rate * 2) % 65536, 1, 2, 16].forEach((v, i) => bytes.writeUInt16LE(v, 16 + i * 2));
bytes.write('data', 36);
bytes.writeUInt32LE(n * 2, 40);
for (let i = 0; i < n; i++)
  bytes.writeInt16LE(
    Math.round(8200 * Math.sin((2 * Math.PI * 1260 * i) / rate) * Math.min(i / 100, 1) * (1 - i / n) ** 2),
    44 + i * 2,
  );
writeFileSync('assets/confirm.wav', bytes);
