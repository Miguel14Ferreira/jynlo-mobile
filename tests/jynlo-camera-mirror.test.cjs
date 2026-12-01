'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
test('selfies are saved as seen: the app camera mirrors the front camera and every screen uses it',()=>{
 const cam=fs.readFileSync(path.join(root,'src/components/JynloCamera.tsx'),'utf8');
 assert.match(cam,/mirror=\{facing==='front'\}/);
 assert.match(fs.readFileSync(path.join(root,'app/_layout.tsx'),'utf8'),/<JynloCameraHost\/>/);
 const grep=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?grep(path.join(d,e.name)):/\.tsx?$/.test(e.name)?[path.join(d,e.name)]:[]);
 for(const f of [...grep(path.join(root,'app')),...grep(path.join(root,'src'))])
  assert.ok(!fs.readFileSync(f,'utf8').includes('launchCameraAsync'),f+' still opens the phone camera app');
});
