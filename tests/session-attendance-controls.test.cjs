const untranslate=require('./untranslate.cjs');
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>untranslate(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));

test('attendance uses authenticated existing endpoint with only allowed states',()=>{
 const api=read('src/lib/api.ts');
 assert.match(api,/export async function recordSessionAttendance/);
 assert.match(api,/\/api\/sessions\/\$\{sessionId\}\/participants\/\$\{participantId\}\/attendance/);
 assert.match(api,/token,method:'PUT',body:\{status\}/);
 assert.match(api,/status:'ATTENDED'\|'NO_SHOW'/);
 assert.match(api,/if\(DEMO_MODE\|\|!token\)/);
 assert.match(api,/Number\.isSafeInteger\(participantId\)/);
});
