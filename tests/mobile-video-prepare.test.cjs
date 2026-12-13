'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('big phone videos are reduced to ~720p MP4 before upload, without location metadata', ()=>{
  const lib=read('src/lib/video-prepare.ts');
  assert.match(lib,/COMPRESS_FROM_BYTES=6\*1024\*1024/);
  assert.match(lib,/compressionMethod:'manual',maxSize:1280,bitrate:2_000_000,\n   preserveMetadata:false/);
  assert.match(lib,/catch\{return null;\}/,'a failure keeps the original file');
  const home=read('app/(tabs)/index.tsx');
  assert.match(home,/if\(kind==='video'&&needsCompression\(size,mime\)\)\{/);
  assert.match(home,/t\('A preparar o vídeo…'\)/);
  assert.match(home,/storyTooLong\(asset\.duration\)/);
});

test('in-app camera records at 720p', ()=>{
  assert.match(read('src/components/JynloCamera.tsx'),/videoQuality="720p" videoBitrate=\{2_500_000\}/);
});

test('Android backup stays off even with libraries that ask for it', ()=>{
  assert.match(read('app.config.js'),/'\.\/plugins\/with-allow-backup-replace'/);
  assert.match(read('plugins/with-allow-backup-replace.js'),/tools:replace/);
  assert.match(read('app.json'),/"allowBackup": false/);
});
