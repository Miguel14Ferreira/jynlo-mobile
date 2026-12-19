const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');
test('Story: the editor opens first and the camera opens on top (photo never disappears on Android)',()=>{
 const home=fs.readFileSync('app/(tabs)/index.tsx','utf8');
 const open=home.slice(home.indexOf('function openStoryComposer'),home.indexOf('function closeStoryComposer'));
 assert.match(open,/setStoryComposer\(true\)/);
 assert.doesNotMatch(open,/pickMedia\(/);
 const cam=fs.readFileSync('src/components/StoryCameraCapture.tsx','utf8');
 assert.match(cam,/void capture\(true\)/);
 assert.match(cam,/onCancel\?\.\(\)/);
});
