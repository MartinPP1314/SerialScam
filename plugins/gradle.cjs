// RN 0.83's toolchain resolver uses an API removed in Gradle 9.
const { withAndroidManifest, withDangerousMod, withGradleProperties } = require('expo/config-plugins');
const { join } = require('node:path');
const fs = require('node:fs/promises');
module.exports = (config) => {
  config = withAndroidManifest(config, (cfg) => {
    cfg.modResults.manifest.application[0].$['android:usesCleartextTraffic'] = 'false';
    return cfg;
  });
  config = withGradleProperties(config, (cfg) => {
    const jvm = cfg.modResults.find((item) => item.type === 'property' && item.key === 'org.gradle.jvmargs');
    if (jvm) jvm.value = jvm.value.replace('MaxMetaspaceSize=512m', 'MaxMetaspaceSize=1024m');
    return cfg;
  });
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const file = join(cfg.modRequest.platformProjectRoot, 'gradle/wrapper/gradle-wrapper.properties');
      const original = await fs.readFile(file, 'utf8');
      await fs.writeFile(file, original.replace('gradle-9.0.0-bin.zip', 'gradle-8.14.6-bin.zip'));
      return cfg;
    },
  ]);
};
