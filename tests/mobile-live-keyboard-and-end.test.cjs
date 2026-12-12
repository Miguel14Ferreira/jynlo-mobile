'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('live chat composer stays above the keyboard', ()=>{
  const s=read('app/live/[id].tsx');
  assert.match(s,/<KeyboardStickyView offset=\{\{closed:0,opened:insets\.bottom\}\} style=\{styles\.bottomDock\}>/);
  assert.doesNotMatch(s,/KeyboardAvoidingView/);
});

test('host pressing Android back is asked to end the live, not left broadcasting', ()=>{
  const s=read('app/live/[id].tsx');
  assert.match(s,/BackHandler\.addEventListener\('hardwareBackPress',\(\)=>\{if\(endingRef\.current\)return true;end\(\);return true;\}\)/);
});

test('home asks again for lives when it comes back into view', ()=>{
  const s=read('app/(tabs)/index.tsx');
  assert.match(s,/useFocusEffect\(useCallback\(\(\)=>\{\n    if\(!auth\.token\)\{setLivesNow\(\[\]\);return;\}/);
  assert.match(s,/setInterval\(load,15000\)/);
});
