'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const app=require('../app.json').expo;
const dir=path.join(__dirname,'..','targets','notification-service');
test('iPhone: notification extension adds the sender photo to message alerts',()=>{
 assert.ok(app.plugins.includes('@bacons/apple-targets'));
 assert.match(app.ios.appleTeamId,/^[A-Z0-9]{10}$/);
 const config=require(path.join(dir,'expo-target.config.js'))();
 assert.equal(config.type,'notification-service');
 const swift=fs.readFileSync(path.join(dir,'NotificationService.swift'),'utf8');
 assert.match(swift,/class NotificationService: UNNotificationServiceExtension/);
 assert.match(swift,/senderAvatar/);
 assert.match(swift,/url\.scheme == "https"/,'only https photos');
 assert.match(swift,/serviceExtensionTimeWillExpire/,'always delivers the alert even if the photo is slow');
});
