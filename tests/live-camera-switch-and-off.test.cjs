'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const {chooseVideoStageTracks}=require('../src/lib/video-stage-layout.cjs');

test('a camera that was switched off leaves the stage instead of freezing on its last frame',()=>{
 const on={participant:{isLocal:false},publication:{isMuted:false}};
 const off={participant:{isLocal:false},publication:{isMuted:true}};
 const self={participant:{isLocal:true},publication:{isMuted:true}};
 assert.equal(chooseVideoStageTracks([off]).dominant,null);
 assert.equal(chooseVideoStageTracks([self,on]).dominant,on);
 assert.equal(chooseVideoStageTracks([self,on]).previews.length,0);
 assert.match(read('app/communities/[id]/live/[eventId].tsx'),/filter\(track=>!track\.publication\.isMuted\)/);
});

test('switching camera restarts the track (applyConstraints cannot change camera on Android)',()=>{
 assert.match(read('src/lib/camera-flip.ts'),/await track\.restartTrack\(\{facingMode\}\)/);
 for(const f of ['app/live/[id].tsx','src/features/direct-call-screen.tsx']){
  const s=read(f);
  assert.match(s,/switchLocalCamera\(room,/);
  assert.doesNotMatch(s,/applyConstraints/);
 }
});
