const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {CHAT_STICKERS,encodeSticker}=require('../src/lib/chat-stickers.cjs');
test('sticker pack has the new everyday stickers and stays in sync with the site',()=>{
 for(const id of ['paguei','dentro','nao-posso','smash','ponto','bora-correr','valeu'])assert.ok(encodeSticker(id),id);
 assert.equal(CHAT_STICKERS.length,19);
 for(const s of CHAT_STICKERS)assert.match(s.id,/^[a-z0-9-]{1,32}$/);
});
test('stickers can be sent in private, group, game and community chats, with a recognisable icon',()=>{
 for(const f of ['app/messages/[peer].tsx','app/groups/[id].tsx','src/components/SessionChatPanel.tsx','src/components/CommunityChatPanel.tsx']){
  const s=fs.readFileSync(f,'utf8');
  assert.match(s,/<ChatStickerPicker /,f);
  assert.match(s,/accessibilityLabel=\{t\('Enviar um sticker'\)\}[\s\S]{0,260}happy-outline/,f);
  assert.doesNotMatch(s,/pricetag-outline/,f);
 }
});
