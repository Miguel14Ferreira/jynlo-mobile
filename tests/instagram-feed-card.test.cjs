const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync('src/components/InstagramBanner.tsx','utf8');
const visible=new Function(src.match(/const CARD_PAUSE_MS=[^\n]*\n/)[0]+src.match(/export function instagramCardVisible[\s\S]*?\n}\n/)[0]
 .replace('export function instagramCardVisible(stored:string|null,now:number):boolean','function instagramCardVisible(stored,now)')+'return instagramCardVisible;')();
const cover=fs.readFileSync('src/components/VideoCover.tsx','utf8');
test('Instagram card: hidden after following, back a month after closing',()=>{
 const now=Date.UTC(2027,0,1),day=86400000;
 assert.equal(visible(null,now),true);
 assert.equal(visible('followed',now),false);
 assert.equal(visible(String(now-5*day),now),false);
 assert.equal(visible(String(now-31*day),now),true);
 assert.match(fs.readFileSync('app/(tabs)/index.tsx','utf8'),/\{index===4\?<InstagramFeedCard\/>:null\}/);
});
test('profile grid shows a still from the video with ▶ and its length',()=>{
 const fmt=new Function(cover.match(/export function formatVideoLength[\s\S]*?\n}\n/)[0].replace('export function formatVideoLength(seconds:number):string','function formatVideoLength(seconds)')+'return formatVideoLength;')();
 assert.equal(fmt(6.2),'0:06');assert.equal(fmt(72),'1:12');assert.equal(fmt(0),'');
 assert.match(cover,/generateThumbnailsAsync/);
 assert.match(fs.readFileSync('src/components/ProfilePosts.tsx','utf8'),/<VideoCover uri=\{preview\} token=\{token\}\/>/);
});
