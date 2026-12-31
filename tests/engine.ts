import koffi from 'koffi';
import { resolve } from 'node:path';
import { Engine } from '../src/core/engine';
const lib = koffi.load(
  resolve(
    process.env.CARGO_TARGET_DIR || 'target',
    'debug',
    process.platform === 'win32' ? 'serialscan.dll' : 'libserialscan.so',
  ),
);
const invoke = lib.func('void *serialscan_call(const char *raw)');
const free = lib.func('void serialscan_free(void *raw)');
function run(input: string) {
  const ptr = invoke(input);
  if (!ptr) throw Error('Motor no disponible');
  try {
    return koffi.decode(ptr, 'char', -1) as string;
  } finally {
    free(ptr);
  }
}
export const engine = new Engine({
  run,
  async process(input) {
    return run(input);
  },
});
