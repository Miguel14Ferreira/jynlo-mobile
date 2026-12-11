const untranslate=require('./untranslate.cjs');
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const eas=JSON.parse(untranslate(fs.readFileSync(path.join(root,'eas.json'),'utf8')));
const app=JSON.parse(untranslate(fs.readFileSync(path.join(root,'app.json'),'utf8'))).expo;
test('TestFlight is a store-signed iOS build, separate from Android diagnostics',()=>{
 const ios=eas.build['ios-testflight'];
 assert.equal(ios.distribution,'store');
 assert.equal(ios.environment,'production');
 assert.ok(!Object.prototype.hasOwnProperty.call(ios.env,'EXPO_PUBLIC_JYNLO_API_URL'),
  'Use the configured production API from EAS production environment, not hardcoded preview');
 assert.equal(ios.env.JYNLO_REQUIRE_REAL_API,'1');
 assert.ok(!('JYNLO_ANDROID_DIAGNOSTIC_NO_R8' in ios.env));
 assert.equal(eas.build.diagnostic.android.buildType,'apk');
 assert.equal(eas.build.diagnostic.env.JYNLO_ANDROID_DIAGNOSTIC_NO_R8,'1');
 assert.equal(app.ios.bundleIdentifier,'com.jynlo.app');
 assert.equal(app.version,'1.6.56');
 assert.equal(app.ios.infoPlist.CFBundleDevelopmentRegion,'pt-PT','App Store must list Portuguese, not English, as the main language');
 assert.equal(app.ios.buildNumber,'5');
 assert.equal(app.android.versionCode,114,'Update 1.6.32 (89 was 1.6.31; 88 was 1.6.30; 87 was 1.6.29; 86 was 1.6.28; 85 was 1.6.27; 84 was 1.6.26; 83 was 1.6.25; 82 was 1.6.24; 81 was 1.6.23; 80 was 1.6.22; 79 was 1.6.21; 78 was 1.6.20; 77 was 1.6.19; 76 was 1.6.18; 75 was 1.6.17; 74 was 1.6.16; 73 was 1.6.15; 72 was 1.6.14; 71 was 1.6.13; 70 was 1.6.12; 69 was 1.6.11; 68 was 1.6.10; 67 was 1.6.9; 66 was 1.6.8; 65 was 1.6.7; 64 was 1.6.6; 63 was 1.6.5; 62 was 1.6.4; 61 was 1.6.3; 60 was 1.6.2; 59 was 1.6.1; 58 was 1.6.0; 57 was 1.5.9; 56 was 1.5.8; 55 was 1.5.7; 54 was 1.5.6; 53 was 1.5.5; 52 was 1.5.4; 51 was 1.5.3; 50 was 1.5.2; 49 was 1.5.1; 48 was 1.5.0; 47 was 1.4.9; 46 was 1.4.8; 45 was 1.4.7; 44 was 1.4.6; 43 was 1.4.5; 42 was 1.4.4; 41 was 1.4.3; 39 was 1.4.1; 38 was 1.4.0; 37 was 1.3.9; 36 was 1.3.8; 35 was 1.3.7; 34 was 1.3.6; 33 was 1.3.5; 32 was 1.3.4; 31 was 1.3.3; 30 was 1.3.2; 29 was 1.3.1; 28 was 1.3.0; 27 was 1.2.9; 26 was 1.2.8; 25 was 1.2.7; 24 was 1.2.6; 23 was 1.2.5; 22 was 1.2.4; 21 was 1.2.3; 20 was 1.2.2; 19 was 1.2.1; 18 was 1.2.0; 17 was 0.18.2; 14 was the first closed testing build)');
 assert.ok(Object.prototype.hasOwnProperty.call(eas.submit,'ios-testflight'));
});

test('iOS TestFlight blocks preview API without asking for Android Maps/Firebase secrets',()=>{
 const {spawnSync}=require('node:child_process');
 const script=path.join(root,'scripts/verify-release.cjs');
 const run=url=>spawnSync(process.execPath,[script],{
  encoding:'utf8',env:{...process.env,EAS_BUILD_PROFILE:'ios-testflight',
    EXPO_PUBLIC_JYNLO_API_URL:url,JYNLO_REQUIRE_REAL_API:'1',
    GOOGLE_SERVICES_JSON:'',JYNLO_GOOGLE_MAPS_ANDROID_API_KEY:''}
 });
 for(const url of ['','https://desporto24-preview-api.onrender.com','https://staging-api.example.org']){
  const rejected=run(url);
  assert.notEqual(rejected.status,0,url||'missing production API');
  assert.match(rejected.stderr,/BUILD BLOQUEADO/);
 }
 const valid=run('https://api.d24sports.com');
 assert.equal(valid.status,0,valid.stderr);
 assert.match(valid.stdout,/OK \(api\)/);
});

test('Codemagic iOS workflow uses production API credentials and signs only validated builds',()=>{
 const yaml=untranslate(fs.readFileSync(path.join(root,'codemagic.yaml'),'utf8'));
 const start=yaml.indexOf('  jynlo-ios-testflight:');
 const stop=yaml.indexOf('\n# Diagnostic-only:',start);
 assert.ok(start>=0&&stop>start,'Missing isolated Codemagic TestFlight workflow');
 const ios=yaml.slice(start,stop);
 assert.match(ios,/app_store_connect: apple/);
 assert.match(ios,/distribution_type: app_store/);
 assert.match(ios,/bundle_identifier: com\.jynlo\.app/);
 assert.match(ios,/groups:\s*\n\s*- jynlo_play_release/);
 assert.match(ios,/EAS_BUILD_PROFILE: "ios-testflight"/);
 assert.match(ios,/node scripts\/verify-release\.cjs/);
 assert.match(ios,/npm run typecheck/);
 assert.match(ios,/npm run test:all/);
 assert.match(ios,/xcode-project use-profiles/);
 assert.match(ios,/xcode-project build-ipa/);
 assert.doesNotMatch(ios,/EXPO_PUBLIC_JYNLO_API_URL: "https:\/\/desporto24-preview-api\.onrender\.com"/);
 assert.match(ios,/submit_to_testflight: false/);
 assert.match(ios,/submit_to_app_store: false/);
});
