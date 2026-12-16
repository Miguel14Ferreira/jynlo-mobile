const untranslate=require('./untranslate.cjs');
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>untranslate(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('session details contain the real chat; the community chat opens full screen',()=>{
 const session=read('app/sessions/[id].tsx'),community=read('app/communities/[id].tsx');
 assert.match(session,/import SessionChatPanel from/);
 assert.match(session,/<SessionChatPanel embedded organizer=\{owner\}\/>/);
 assert.doesNotMatch(session,/title="Abrir chat do jogo"/);
 assert.match(community,/router\.push\(\{pathname:'\/communities\/\[id\]\/chat'/);
 assert.doesNotMatch(community,/title="Abrir chat da comunidade"/);
});
test('old deep links still render exactly the same chat component',()=>{
 assert.match(read('app/sessions/[id]/chat.tsx'),/<SessionChatPanel\/>/);
 assert.match(read('app/communities/[id]/chat.tsx'),/<CommunityChatPanel\/>/);
});
test('inline chats have independently scrollable history and show earlier messages on demand',()=>{
 assert.match(read('src/components/CommunityChatPanel.tsx'),/<ScrollView ref=\{inlineHistoryRef\} style=\{embedded\?\[styles\.inlineHistory,keyboardVisible&&styles\.inlineHistoryKeyboard\]:styles\.historyScroll\}/);
 for(const name of ['Session']){
  const src=read('src/components/'+name+'ChatPanel.tsx');
  assert.match(src,/\{(\(loading\|\|entries\.length>0\|\|closed\)&&)?<ScrollView ref=\{inlineHistoryRef\} style=\{embedded\?\[styles.inlineHistory,keyboardVisible&&styles.inlineHistoryKeyboard\]:styles\.fullHistory\} nestedScrollEnabled/);
  assert.match(src,/setHistoryLimit\(count=>count\+40\)/);
  // Fixed, bounded height (resized in the redesign) so the page keeps scrolling.
  assert.match(src,/inlineHistory:\{height:\d+,maxHeight:\d+,/);
  assert.match(src,/return embedded\?<View style=\{styles.inline\}>/);
 }
});
test('inline composer uses icon-only actions with accessible names',()=>{
 for(const name of ['Session','Community']){
  const src=read('src/components/'+name+'ChatPanel.tsx');
  assert.match(src,/accessibilityLabel="Selecionar fotografias ou vídeos"/);
  assert.match(src,/accessibilityLabel="Abrir câmara"/);
  assert.match(src,/accessibilityLabel="Partilhar localização atual"/);
  assert.match(src,/name="gallery"/);
  assert.match(src,/name="camera"/);
  assert.match(src,/name="location"/);
  assert.match(src,/accessibilityLabel=\{muted\?'Ativar avisos deste chat':'Silenciar avisos deste chat'\}/);
  assert.match(src,/<ChatPdfComposer compact/);
  assert.match(src,/name="send"/);
 }
 const pdf=read('src/components/ChatPdfComposer.tsx');
 assert.match(pdf,/accessibilityLabel="Anexar documento"/);
 assert.match(pdf,/name="document"/);
 assert.match(pdf,/compact\?\(selected\?styles.compactExpanded:styles.compactPanel\)/);
});
test('chat scopes remain backed by their own access-authorized APIs',()=>{
 const session=read('src/components/SessionChatPanel.tsx');
 const community=read('src/components/CommunityChatPanel.tsx');
 assert.match(session,/sessionChatHistory\(id,auth.token\)/);
 assert.match(community,/communityMessages\(id,auth.token,auth.username\)/);
 assert.match(session,/closed/);
 assert.match(community,/accessRevoked/);
});

test('inline history follows new messages only while near latest items',()=>{
 for(const name of ['Session','Community']){
  const src=read('src/components/'+name+'ChatPanel.tsx');
  assert.match(src,/const inlineNearBottom=useRef\(false\)/);
  assert.match(src,/onScroll=\{event=>\{const \{contentOffset,layoutMeasurement,contentSize\}=event.nativeEvent/);
  assert.match(src,/inlineNearBottom\.current=contentOffset\.y\+layoutMeasurement\.height>=contentSize\.height-90/);
  assert.match(src,/onContentSizeChange=\{\(_width,height\)=>\{[\s\S]*?if\(inlineNearBottom\.current\)inlineHistoryRef\.current\?\.scrollToEnd/);
  assert.match(src,/inlineNearBottom\.current=false;setHistoryLimit\(count=>count\+40\)/);
 }
});

test('readers get an explicit new-message shortcut without losing older scroll position',()=>{
 for(const name of ['Session','Community']){
  const source=read('src/components/'+name+'ChatPanel.tsx');
  assert.match(source,/const previousLatestMessageId=useRef\(0\)/);
  assert.match(source,/const \[unseenBelow,setUnseenBelow\]=useState\(false\)/);
  assert.match(source,/latest>previousLatestMessageId\.current&&previousLatestMessageId\.current>0&&!inlineNearBottom\.current/);
  assert.match(source,/unseenBelow\?<Pressable accessibilityRole="button" accessibilityLabel="Ver mensagens novas"/);
  assert.match(source,/inlineHistoryRef\.current\?\.scrollToEnd\(\{animated:true\}\)/);
  assert.match(source,/if\(inlineNearBottom\.current\)\{[\s\S]*?setUnseenBelow\(false\)/);
  assert.match(source,/previousLatestMessageId\.current=0;setUnseenBelow\(false\)/);
 }
});
