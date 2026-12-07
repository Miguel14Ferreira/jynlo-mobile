const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
test('game-day call: organiser → players, player → organiser, only near kick-off, through Jynlo',()=>{
 const v=fs.readFileSync(path.join(__dirname,'../src/components/SessionSummaryView.tsx'),'utf8');
 assert.match(v,/if\(now<kickOff-2\*3600_000\|\|now>kickOff\+3600_000\)return false;/);
 assert.match(v,/return owner\|\|\(!!s\.joined&&!!s\.creatorUsername&&p\.username\.toLowerCase\(\)===s\.creatorUsername\.toLowerCase\(\)\);/);
 assert.match(v,/router\.push\(\{pathname:'\/messages\/call',params:\{peer:p\.username!,media:'voice'\}\}\)/);
});
