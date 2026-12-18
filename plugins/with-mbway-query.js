// Android 11+ hides other apps unless the manifest names them. Listing MB WAY
// lets "Copiar número e abrir o MB WAY" open the app itself instead of its Play Store page.
const {withAndroidManifest} = require('expo/config-plugins');

const MBWAY = 'pt.sibs.android.mbway';

module.exports = function withMbwayQuery(config) {
  return withAndroidManifest(config, cfg => {
    const manifest = cfg.modResults.manifest;
    manifest.queries = manifest.queries || [{}];
    const queries = manifest.queries[0];
    queries.package = queries.package || [];
    if (!queries.package.some(p => p.$ && p.$['android:name'] === MBWAY)) {
      queries.package.push({$: {'android:name': MBWAY}});
    }
    return cfg;
  });
};
