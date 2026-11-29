'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {CHAT_STICKERS,encodeSticker,readSticker}=require('../src/lib/chat-stickers.cjs');
test('stickers round-trip and unknown ids stay plain text',()=>{
 assert.equal(readSticker(encodeSticker('golo')).label,'GOLO!');
 assert.equal(encodeSticker('nope'),null);
 assert.equal(readSticker('[JYNLO:STICKER:1]nope'),null);
 for(const s of CHAT_STICKERS)assert.match(s.id,/^[a-z0-9-]{1,32}$/);
});
test('the app pack matches the web pack',()=>{
 const web='../jynlo-web-fe/src/app/shared/chat-stickers/chat-stickers.ts';
 if(!fs.existsSync(require('node:path').join(__dirname,web)))return;
 const source=fs.readFileSync(require('node:path').join(__dirname,web),'utf8');
 for(const s of CHAT_STICKERS)assert.ok(source.includes(`id: '${s.id}'`),s.id);
});
