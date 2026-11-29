'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8');
test('an iPhone call rings on the native call screen from a VoIP push',()=>{
 const center=read('modules/jynlo-call-ringer/ios/CallRingerCenter.swift');
 assert.match(center,/desiredPushTypes = \[\.voIP\]/);
 // iOS requires every VoIP push to report a call to CallKit right away.
 assert.match(center,/didReceiveIncomingPushWith[\s\S]*reportIncoming\(caller: caller, video: video, completion: completion\)/);
 assert.match(center,/reportNewIncomingCall\(with: uuid, update: update\)/);
 assert.match(center,/perform action: CXAnswerCallAction/);
 assert.match(read('modules/jynlo-call-ringer/expo-module.config.json'),/JynloCallRingerAppDelegate/);
 assert.match(read('app.json'),/"UIBackgroundModes": \["audio", "voip", "remote-notification"\]/);
 assert.match(read('src/lib/mobile-push.ts'),/voipToken:Platform\.OS==='ios'\?await waitForVoipToken\(\):null/);
 const watcher=read('src/components/IncomingCallWatcher.tsx');
 assert.match(watcher,/action\.type==='answer'/);
 assert.match(watcher,/!\(nativeCallScreen&&nativeCallRinging\(\)\)/);
});
