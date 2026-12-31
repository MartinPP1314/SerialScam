// Reproducible list of source paths. Never include local credentials, caches or native signing files.
const fs = require('node:fs');
const { zipSync, unzipSync } = require('fflate');
const entries = {};
const roots = [
  'Cargo.toml',
  'Cargo.lock',
  'engine',
  'Android-Studio.cmd',
  'android/.gitignore',
  'android/app/build.gradle',
  'android/app/proguard-rules.pro',
  'android/app/src',
  'android/build.gradle',
  'android/settings.gradle',
  'android/gradle.properties',
  'android/gradlew',
  'android/gradlew.bat',
  'android/gradle',
  'docs',
  'app',
  'assets',
  'src',
  'modules',
  'tests',
  'plugins',
  'scripts',
  'supabase',
  'app.json',
  'android-next.json',
  'eas.json',
  'tsconfig.json',
  '.env.example',
  '.gitignore',
  '.prettierrc.json',
  'package.json',
  'package-lock.json',
  'README.md',
];
function add(path) {
  const stat = fs.lstatSync(path);
  if (stat.isDirectory()) {
    if (/\/(build|\.gradle|\.cxx)$/.test(path)) return;
    for (const name of fs.readdirSync(path).sort()) add(path + '/' + name);
  } else if (
    stat.isFile() &&
    !/(?:\.(jks|keystore|log|p12|p8|pem|db|so|a|dll)|local\.properties)$/i.test(path)
  ) {
    entries['SerialScan/' + path] = new Uint8Array(fs.readFileSync(path));
  }
}
roots.forEach(add);
const data = zipSync(entries);
const check = unzipSync(data);
for (const [path, content] of Object.entries(entries)) {
  if (!Buffer.from(content).equals(check[path])) throw new Error(path);
}
fs.mkdirSync('build', { recursive: true });
fs.writeFileSync(`build/SerialScan-${require('../android-next.json').version}-fuentes.zip`, data);
console.log(Object.keys(check).length, 'archivos verificados');
