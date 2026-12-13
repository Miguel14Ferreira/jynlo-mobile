// Our app turns Android backup off (privacy: tokens and chats must not be copied to cloud backups).
// A library (TAndroidLame, pulled in by react-native-compressor) declares allowBackup="true";
// tell the manifest merger that ours wins.
const {withAndroidManifest} = require('expo/config-plugins');

module.exports = function withAllowBackupReplace(config) {
  return withAndroidManifest(config, cfg => {
    const manifest = cfg.modResults.manifest;
    manifest.$ = manifest.$ || {};
    manifest.$['xmlns:tools'] = manifest.$['xmlns:tools'] || 'http://schemas.android.com/tools';
    const app = (manifest.application || [])[0];
    if (app) {
      app.$ = app.$ || {};
      const current = (app.$['tools:replace'] || '').split(',').map(s => s.trim()).filter(Boolean);
      if (!current.includes('android:allowBackup')) current.push('android:allowBackup');
      app.$['tools:replace'] = current.join(',');
    }
    return cfg;
  });
};
