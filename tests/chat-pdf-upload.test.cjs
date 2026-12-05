const untranslate=require('./untranslate.cjs');
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>untranslate(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));

test('PDF picker uses app cache and explicit send confirmation',()=>{
 const composer=read('src/components/ChatPdfComposer.tsx');
 assert.match(composer,/DocumentPicker\.getDocumentAsync/);
 assert.match(composer,/type:Object\.values\(DOCUMENT_TYPES\)\.map\(d=>d\.mime\),copyToCacheDirectory:true,multiple:false/);
 assert.match(composer,/checkPdfAsset\(asset\)/);
 assert.match(composer,/Confirmar envio do documento/);
 assert.match(composer,/sendChatPdf\(target,token,asset,sentReplyId\)/);
 assert.match(composer,/blocked\.current=true/);
 assert.match(composer,/if\(!active\.current\|\|generation\.current!==version\)\{cleanup\(asset\);return;\}/);
 assert.match(composer,/if\(file\.exists\)file\.delete\(\)/);
});
test('PDF API uses private authenticated scoped endpoints and signed PDF bytes',()=>{
 const api=read('src/lib/chat-pdf-attachment.ts');
 assert.match(api,/\/api\/chat\/me\//);
 assert.match(api,/encodeURIComponent\(peer\)/);
 assert.match(api,/\/messages\/attachments/);
 assert.match(api,/\/attachments\/batch/);
 assert.match(api,/target\.kind!=='chat'&&target\.kind!=='feed'/);
 assert.match(api,/Number\.isSafeInteger\(numeric\)/);
 assert.match(api,/documentKind\(asset\.name\)/);
 assert.match(api,/asset\.size>kind\.max/);
 assert.match(api,/bytes\[0\]!==37/);
 assert.match(api,/bytes\[4\]!==45/);
 assert.match(api,/form\.append\(target\.scope==='team'\|\|target\.scope==='private'\?'files':'file'/);
 assert.match(api,/Authorization:'Bearer '\+token/);
 assert.match(api,/credentials:'omit',redirect:'error'/);
 assert.match(api,/controller\.abort\(\)/);
 assert.match(api,/target\.scope==='team'\|\|target\.scope==='private'\?result\.attachments/);
 assert.match(api,/result\.attachmentMimeType!==documentKind\(asset\.name\)\?\.mime/);
 assert.doesNotMatch(api,/\/media\//);
});

test('PDF sending integrated in private, community and session chats only when permitted',()=>{
 const cases=[
  ['app/messages/[peer].tsx',"scope:'direct'"],
  ['src/components/CommunityChatPanel.tsx',"scope:'community'"],
  ['src/components/SessionChatPanel.tsx',"scope:'session'"]
 ];
 for(const [file,scope] of cases){
  const src=read(file);
  assert.match(src,/ChatPdfComposer/);
  assert.ok(src.includes(scope));
  assert.match(src,/token=\{auth\.token\}/);
  assert.match(src,/onSent=\{async\(sentReplyId\)=>\{/);
 }
 const session=read('src/components/SessionChatPanel.tsx');
 assert.match(session,/enabled=\{!closed&&!sending&&!uploading&&!pendingWrites\.current\.has\(id\+'\|'\+auth\.token\)\}/);
 assert.match(session,/replyId=\{reply\?\.id\}/);
 const pkg=JSON.parse(read('package.json'));
 assert.equal(pkg.dependencies['expo-document-picker'],'~58.0.4');
});
