const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { join } = require('node:path');
const { createHash } = require('node:crypto');
const { version, versionCode } = require('../android-next.json');
const stable = require('../app.json').expo;
assert.match(version, /^\d+\.\d+\.\d+-(alpha|beta|rc)\.\d+$/);
assert.ok(
  Number.isSafeInteger(versionCode) && versionCode > stable.android.versionCode,
  'Revisa el código de compilación de Next',
);
const apk = 'android/app/build/outputs/apk/next/app-next.apk';
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (!sdk) throw Error('Define ANDROID_HOME con la ruta del SDK de Android.');
const tools = join(sdk, 'build-tools', '36.0.0');
const run = (cmd, ...args) =>
  execFileSync(cmd, args, { encoding: 'utf8', windowsHide: true, maxBuffer: 8 * 1024 * 1024 });
const tool = (name) => join(tools, name + (process.platform === 'win32' ? '.exe' : ''));
const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin', 'java') : 'java';
run(java, '-jar', join(tools, 'lib', 'apksigner.jar'), 'verify', apk);
run(tool('zipalign'), '-c', '-P', '16', '4', apk);
const badging = run(tool('aapt'), 'dump', 'badging', apk);
const manifest = run(tool('aapt'), 'dump', 'xmltree', apk, 'AndroidManifest.xml');
const files = new Set(run(tool('aapt'), 'list', apk).split(/\r?\n/));
assert.ok(
  badging.includes(
    "package: name='cl.serialscan.mobile.next' versionCode='" +
      versionCode +
      "' versionName='" +
      version +
      "'",
  ),
);
assert.ok(badging.includes("application-label:'SerialScan Next'"));
assert.ok(files.has('assets/index.android.bundle'));
for (const abi of ['arm64-v8a', 'armeabi-v7a', 'x86_64'])
  assert.ok(files.has('lib/' + abi + '/libserialscan.so'), 'Falta motor para ' + abi);
assert.match(manifest, /android:scheme.*="serialscan-next"/);
assert.doesNotMatch(manifest, /android:scheme.*="serialscan"/);
for (const field of ['usesCleartextTraffic', 'allowBackup'])
  assert.match(manifest, new RegExp('android:' + field + '.*0x0\\s*$', 'm'));
assert.doesNotMatch(
  badging,
  /application-debuggable|android\.permission\.(RECORD_AUDIO|READ_MEDIA_IMAGES|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE)/,
);
fs.mkdirSync('build', { recursive: true });
const target = 'build/SerialScan-Next-' + version + '-' + versionCode + '.apk';
const digest = (path) => createHash('sha256').update(fs.readFileSync(path)).digest('hex');
const sha = digest(apk);
fs.copyFileSync(apk, target);
assert.equal(digest(target), sha);
fs.writeFileSync(target + '.sha256', sha + '  ' + target.split('/').pop() + '\n');
console.log('APK de evaluación verificado', target, sha);
