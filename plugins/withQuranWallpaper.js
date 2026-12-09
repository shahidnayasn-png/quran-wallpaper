const { withDangerousMod, withAndroidManifest } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

function withQuranFonts(config) {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const srcFontsDir = path.join(projectRoot, 'src', 'assets', 'fonts');
      const androidFontsDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'assets',
        'fonts'
      );

      if (fs.existsSync(srcFontsDir)) {
        fs.mkdirSync(androidFontsDir, { recursive: true });
        for (const file of fs.readdirSync(srcFontsDir)) {
          if (file.endsWith('.ttf')) {
            fs.copyFileSync(path.join(srcFontsDir, file), path.join(androidFontsDir, file));
          }
        }
      }
      return modConfig;
    },
  ]);
}

function withQuranPermissions(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;
    if (!manifest['uses-permission']) {
      manifest['uses-permission'] = [];
    }
    const requiredPerms = [
      'android.permission.SET_WALLPAPER',
      'android.permission.SET_WALLPAPER_HINTS',
      'android.permission.RECEIVE_BOOT_COMPLETED',
      'android.permission.FOREGROUND_SERVICE',
      'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
      'android.permission.POST_NOTIFICATIONS',
    ];
    for (const perm of requiredPerms) {
      const exists = manifest['uses-permission'].some(
        (entry) => entry.$ && entry.$['android:name'] === perm
      );
      if (!exists) {
        manifest['uses-permission'].push({ $: { 'android:name': perm } });
      }
    }
    return modConfig;
  });
}

module.exports = function withQuranWallpaper(config) {
  config = withQuranFonts(config);
  config = withQuranPermissions(config);
  return config;
};
