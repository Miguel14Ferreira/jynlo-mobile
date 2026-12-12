'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('chat videos play inside the message; full screen only on request', ()=>{
  const a=read('src/components/SecureChatAttachment.tsx');
  assert.match(a,/if\(!auto&&!isVoice\(mime\)&&!isVideo\(mime\)\)setExpanded\(true\);/);
  assert.match(a,/<InlineVideo uri=\{uri\} autoPlay=\{!seenFull\}/);
  const v=read('src/components/ChatInlineVideo.tsx');
  assert.match(v,/nativeControls=\{false\}/);
  assert.match(v,/testID="chat-inline-video-fullscreen"/);
  assert.doesNotMatch(v,/mediaRequestSource|Authorization/);
});

test('full-screen chat video keeps its controls above the Android navigation buttons', ()=>{
  const a=read('src/components/SecureChatAttachment.tsx');
  assert.match(a,/<SafeAreaView edges=\{\['top','bottom','left','right'\]\} style=\{styles\.videoModal\}>/);
  assert.match(a,/statusBarTranslucent navigationBarTranslucent>/);
  assert.doesNotMatch(a,/videoClose:\{position:'absolute'/);
});
