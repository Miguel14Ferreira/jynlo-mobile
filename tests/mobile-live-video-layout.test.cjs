const untranslate=require('./untranslate.cjs');
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>untranslate(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('personal Live video uses a dominant stage and a local PiP preview',()=>{
 const s=read('app/live/[id].tsx');
 assert.match(s,/chooseVideoStageTracks\(tracks\.filter\(isTrackReference\)\)/);
 assert.match(s,/const \{dominant,previews,remaining\}=chooseVideoStageTracks/);
 assert.match(s,/VideoTrack trackRef=\{dominant\} style=\{styles\.video\}/);
 assert.match(s,/previews\.map\(track=>/);
 assert.match(s,/videoPreview:\{position:'absolute'/);
 assert.match(s,/videoStageDimensions\(width,height,expanded\)/);
 assert.match(s,/const split=!!dominant&&previews\.length>0/);
 assert.match(s,/<FloatingReactions items=\{floating\}\/>/);
 assert.match(s,/personalLiveExtras\(token,id\)/);
 assert.match(s,/accessibilityLabel=\{showChat\?'Ocultar chat do direto':'Mostrar chat do direto'\}/);
});
test('personal Live retains publisher moderation, chat restrictions and end confirmation',()=>{
 const s=read('app/live/[id].tsx');
 assert.match(s,/BroadcastControls publisher=\{host\|\|role==='GUEST'\}/);
 assert.match(s,/controls\?\.mutedByHost/);
 assert.match(s,/setPersonalLiveChatEnabled\(auth\.token,id,!controls\.chatEnabled\)/);
 assert.match(s,/decidePersonalLiveGuest\(auth\.token,id,requestId,approve\)/);
 assert.match(s,/Alert\.alert\('Terminar direto\?'/);
 assert.match(s,/endPersonalLive\(auth\.token!,id\)/);
 assert.match(s,/showChat\?<View style=\{styles\.chatOverlay\}/);
 assert.match(s,/setPersonalLiveScore\(auth\.token,id,next\)/);
});
test('private calls show the remote camera full screen with a draggable self-view and safe controls',()=>{
 const s=read('src/features/direct-call-screen.tsx');
 assert.match(s,/chooseVideoStageTracks\(tracks\.filter\(isTrackReference\)\)/);
 assert.match(s,/const main=swapped\?local:remote,pip=sideBySide\|\|gridWithSelf\?null:group\?local:swapped\?remote:local/);
 assert.match(s,/<VideoTrack trackRef=\{main\} style=\{styles\.video\} objectFit="cover"/);
 assert.match(s,/pip:\{position:'absolute'/);
 assert.match(s,/PanResponder\.create/);
 assert.match(s,/nearestCorner\(/);
 assert.match(s,/await room\.localParticipant\.setMicrophoneEnabled\(muted\)/);
 assert.match(s,/await room\.localParticipant\.setCameraEnabled\(cameraOff\)/);
 assert.match(s,/label="Terminar chamada"/);
 assert.match(s,/endDirectCall\(activeSession\.callId,auth\.token\)/);
});
test('group calls: grid for 2+ other people, people count and add up to 6',()=>{
 const s=read('src/features/direct-call-screen.tsx');
 assert.match(s,/const group=remotes\.length>=2/);
 assert.match(s,/remotes\.slice\(0,5\)\.map\(participant=>/);
 assert.match(s,/Chamada de grupo · /);
 assert.match(s,/inviteDirectCallMember\(callId,username,token\)/);
 assert.match(s,/connected&&remotes\.length<5\?/);
 const {gridCell}=(()=>{const src=s.slice(s.indexOf('export function gridCell'));return {gridCell:null,src};})();
 assert.ok(s.includes("const cols=n<=2?1:2,rows=Math.max(1,Math.ceil(n/cols))"));
});

test('responsive stage dimensions stay usable on small and large screens',()=>{
 const {videoStageDimensions}=require('../src/lib/video-stage-layout.cjs');
 for(const [w,h] of [[320,570],[360,640],[390,844],[430,932],[900,1400]]){
  const normal=videoStageDimensions(w,h,false),expanded=videoStageDimensions(w,h,true);
  assert.ok(normal.stageHeight>0&&expanded.stageHeight>0);
  assert.ok(normal.stageHeight<=Math.max(180,h-310));
  assert.ok(expanded.stageHeight<=Math.max(180,h-185));
  assert.ok(expanded.stageHeight>=normal.stageHeight);
  assert.ok(normal.previewWidth<=112&&normal.previewWidth>=76);
  assert.ok(normal.previewHeight>normal.previewWidth);
 }
});
test('camera selection keeps remote video dominant without modifying SDK order',()=>{
 const {chooseVideoStageTracks}=require('../src/lib/video-stage-layout.cjs');
 const local={participant:{isLocal:true},id:'local'};
 const r1={participant:{isLocal:false},id:'remote1'};
 const r2={participant:{isLocal:false},id:'remote2'};
 const r3={participant:{isLocal:false},id:'remote3'};
 const tracks=[local,r1,r2,r3],selection=chooseVideoStageTracks(tracks);
 assert.equal(selection.dominant,r1);
 assert.equal(selection.previews[0],r2);
 assert.equal(selection.previews.length,1);
 assert.equal(selection.remaining,2);
 assert.equal(tracks[0],local);
 assert.equal(chooseVideoStageTracks([local]).dominant,local);
 assert.equal(chooseVideoStageTracks([]).dominant,null);
});
