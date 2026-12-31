const { execFileSync } = require('node:child_process');
const { join, resolve } = require('node:path');
const { copyFileSync, mkdirSync, existsSync } = require('node:fs');
const platforms = {
  'arm64-v8a': 'aarch64-linux-android',
  'armeabi-v7a': 'armv7-linux-androideabi',
  x86_64: 'x86_64-linux-android',
  x86: 'i686-linux-android',
};
const ndk = process.env.ANDROID_NDK_HOME || join(process.env.ANDROID_HOME, 'ndk', '27.1.12297006');
const host = { win32: 'windows', linux: 'linux' }[process.platform];
const clang = join(
  ndk,
  'toolchains',
  'llvm',
  'prebuilt',
  host + '-x86_64',
  'bin',
  host === 'windows' ? 'clang.exe' : 'clang',
);
const targetDir = resolve(process.env.CARGO_TARGET_DIR || 'target');
if (!existsSync(clang)) throw Error('No se encontró Clang en el NDK configurado.');
for (const abi of process.argv[2].split(',')) {
  const triple = platforms[abi];
  if (!triple) throw Error('Arquitectura no compatible: ' + abi);
  const target = 'CARGO_TARGET_' + triple.toUpperCase().replaceAll('-', '_');
  const android = triple.replace('armv7-', 'armv7a-') + '24';
  execFileSync(
    process.env.SERIALSCAN_CARGO || 'cargo',
    [
      'rustc',
      '--locked',
      '--release',
      '-p',
      'serialscan',
      '--lib',
      '--crate-type',
      'cdylib',
      '--target',
      triple,
    ],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        [target + '_LINKER']: clang,
        [target + '_RUSTFLAGS']:
          '-C link-arg=--target=' +
          android +
          ' -C link-arg=-Wl,-z,max-page-size=16384 -C link-arg=-Wl,-soname,libserialscan.so',
      },
    },
  );
  const dir = join(process.argv[3], abi);
  mkdirSync(dir, { recursive: true });
  copyFileSync(join(targetDir, triple, 'release', 'libserialscan.so'), join(dir, 'libserialscan.so'));
}
