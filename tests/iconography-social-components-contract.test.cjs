const untranslate=require('./untranslate.cjs');
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>untranslate(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));

test('profile gallery uses unified vector icons for locations and engagement',()=>{
 const s=read('src/components/ProfilePosts.tsx');
 // Square 3-column grid: likes, comments and place are shown when the post opens.
 assert.ok(s.includes('name="gallery"'),'gallery');
 assert.ok(read('src/components/VideoCover.tsx').includes('name="play"'),'play');
 assert.doesNotMatch(s,/⌖|♡|▤/);
});
test('Story location stickers keep the label with a vector pin',()=>{
 const s=read('src/components/StoryDetailsView.tsx');
 assert.match(s,/name="location"/);
 assert.match(s,/numberOfLines=\{2\}/);
 assert.doesNotMatch(s,/⌖/);
});
test('post editor has an icon close control and preserves native accessibility label',()=>{
 const s=read('src/components/PostEditSheet.tsx');
 assert.match(s,/<CloseIconButton onPress=\{close\} label="Fechar edição da publicação"/);
 assert.match(s,/<CloseIconButton onPress=\{close\} label="Fechar edição da publicação"/);
 assert.doesNotMatch(s,/style=\{styles.closeText\}>✕/);
});
