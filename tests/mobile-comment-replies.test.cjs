'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {threadComments}=require('../src/lib/comment-threads.cjs');

test('comments are shown as threads, replies right under their comment', ()=>{
  const out=threadComments([{id:1},{id:2},{id:3,parentId:1},{id:4,parentId:9},{id:5,parentId:1}]);
  assert.deepEqual(out.map(c=>[c.id,c.isReply]),[[1,false],[3,true],[5,true],[2,false],[4,false]]);
});

test('feed comments offer «Responder» and send the answered comment', ()=>{
  const s=fs.readFileSync(path.join(__dirname,'../app/(tabs)/index.tsx'),'utf8');
  assert.match(s,/testID="comment-reply"/);
  assert.match(s,/addPostComment\(postId,body,auth\.token,auth\.username,replyTo\?\.id\?\?null\)/);
  const api=fs.readFileSync(path.join(__dirname,'../src/lib/social-feed-api.ts'),'utf8');
  assert.match(api,/body:reply\?\{content:message,parentId:reply\}:\{content:message\}/);
});

test('the post detail screen (from a profile) also threads, replies and reports comments', ()=>{
  const s=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/posts/[postId]/index.tsx'),'utf8');
  assert.match(s,/threadComments\(comments\)/);
  assert.match(s,/addPostComment\(id,original,auth\.token,auth\.username,replyTo\?\.id\?\?null\)/);
  assert.match(s,/testID="post-replying"/);
  assert.match(s,/setReportTarget\(\{kind:'comment'/);
});
