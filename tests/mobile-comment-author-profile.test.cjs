'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
test('in the feed comments sheet, the name and photo open the author profile', ()=>{
  const s=fs.readFileSync(path.join(__dirname,'../app/(tabs)/index.tsx'),'utf8');
  const hits=s.match(/onPress=\{\(\)=>\{closeComments\(\);router\.push\(\{pathname:'\/social\/\[username\]',params:\{username:c\.authorUsername\}\}\);\}\}/g)||[];
  assert.equal(hits.length,2);
});
