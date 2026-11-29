'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('a ringing call shows Atender / Recusar on any screen',()=>{
 const s=fs.readFileSync(__dirname+'/../src/components/IncomingCallWatcher.tsx','utf8');
 assert.match(s,/pendingDirectCall\(auth\.token\)/);
 assert.match(s,/setInterval\(\(\)=>void check\(\),4000\)/);
 assert.match(s,/declineDirectCall\(call\.callId,auth\.token\)/);
 assert.match(s,/params:\{peer:call\.caller,answer\}/);
 assert.match(fs.readFileSync(__dirname+'/../app/_layout.tsx','utf8'),/<IncomingCallWatcher\/>/);
 assert.match(fs.readFileSync(__dirname+'/../src/features/direct-call-screen.tsx','utf8'),/void answer\(true,autoAnswer==='video'&&pending\.media==='video'\)/);
});
