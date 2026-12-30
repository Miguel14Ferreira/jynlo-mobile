const untranslate=require('./untranslate.cjs');
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=name=>untranslate(fs.readFileSync(path.join(__dirname,'..',name),'utf8'));

test('post videos loop, start muted while on screen, tap for sound, hold to pause',()=>{
 const video=read('src/components/FeedVideo.tsx');
 assert.match(video,/const insta=!story&&!fill;/);
 assert.match(video,/p\.loop=insta;/);
 assert.match(video,/if\(insta\)\{p\.muted=true;/);
 assert.match(video,/const shouldPlay=insta&&onScreen&&screenFocused&&!held;/);
 assert.match(video,/onPress=\{\(\)=>setSoundOn\(!soundOn\)\} onLongPress=\{\(\)=>setHeld\(true\)\} onPressOut=\{\(\)=>setHeld\(false\)\}/);
 assert.match(video,/enterFullscreen/);
 // Chat videos keep the full player controls.
 assert.match(video,/nativeControls=\{!story&&!insta\}/);
});

test('only the post most visible in the feed plays',()=>{
 const feed=read('app/(tabs)/index.tsx');
 assert.match(feed,/<FeedFocusContext\.Provider value=\{activeVideoPost\}>/);
 assert.match(feed,/viewabilityConfig=\{FEED_VIDEO_VIEWABILITY\} onViewableItemsChanged=\{onViewableFeed\}/);
 assert.match(feed,/itemVisiblePercentThreshold:60/);
 const focus=read('src/lib/feed-video-focus.tsx');
 const pick=new Function(focus.match(/export function pickActiveKey[\s\S]*?\n}\n/)[0]
  .replace('export function pickActiveKey(viewable:readonly {key?:string|null;isViewable?:boolean}[]):string|null','function pickActiveKey(viewable)')+'return pickActiveKey;')();
 assert.equal(pick([{key:'a',isViewable:true},{key:'b',isViewable:true}]),'a');
 assert.equal(pick([{key:'a',isViewable:false},{key:'b'}]),'b');
 assert.equal(pick([]),null);
});
