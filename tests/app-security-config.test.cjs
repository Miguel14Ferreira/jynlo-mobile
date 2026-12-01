'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const app=require('../app.json').expo;
test('release builds: HTTPS only on iPhone and no Android backup of app data',()=>{
 assert.equal(app.ios.infoPlist.NSAppTransportSecurity.NSAllowsArbitraryLoads,false);
 assert.equal(app.android.allowBackup,false);
});
