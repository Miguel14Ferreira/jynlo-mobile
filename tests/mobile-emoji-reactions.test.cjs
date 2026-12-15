const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {isSingleEmoji,withSkinTone,SKIN_TONES}=require('../src/lib/emoji-utils.cjs');
const {EMOJI_GROUPS}=require('../src/lib/emoji-data.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('any single emoji is a valid reaction, like WhatsApp; text and two emojis are not',()=>{
 for(const e of ['👍','❤️','😂','🖕🏻','🇵🇹','👨‍👩‍👧','🏳️‍🌈','🙏🏽','⚽','1️⃣'])assert.equal(isSingleEmoji(e),true,e);
 for(const e of [null,'','a','ok','1','👍👍','👍 ','<b>','😂a','🇵🇹🇵🇹'])assert.equal(isSingleEmoji(e),false,String(e));
});

test('every emoji in the keyboard, with every skin tone, is accepted',()=>{
 const all=EMOJI_GROUPS.flatMap(g=>g.emojis);
 assert.ok(all.length>1500);
 for(const [emoji,,skin] of all){
  assert.equal(isSingleEmoji(emoji),true,emoji);
  if(skin)for(const tone of SKIN_TONES)assert.equal(isSingleEmoji(withSkinTone(emoji,tone)),true,emoji+tone);
 }
 assert.equal(withSkinTone('🖕','\u{1F3FB}'),'🖕🏻');
});

test('reactions offer ＋ with the full emoji keyboard in every chat, and the composers have an emoji button',()=>{
 for(const file of ['src/components/ChatMessageMenu.tsx','src/components/ChatReactionRow.tsx','src/components/CommunityChatPanel.tsx']){
  const source=read(file);
  assert.match(source,/testID="reaction-more"/,file);
  assert.match(source,/<EmojiCatalog /,file);
 }
 for(const file of ['app/messages/[peer].tsx','app/groups/[id].tsx']){
  const source=read(file);
  assert.match(source,/testID="composer-emoji"/,file);
  assert.match(source,/<EmojiCatalog /,file);
 }
 const api=read('src/lib/chat-reactions-api.ts');
 assert.match(api,/isSingleEmoji\(emoji\)/);
 assert.doesNotMatch(api,/CHAT_REACTION_EMOJIS\.includes/);
});
