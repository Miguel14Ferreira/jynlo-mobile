const test=require('node:test');const assert=require('node:assert/strict');const fs=require('fs');const path=require('path');
const {localizeServerText,genericNotificationText}=require('../src/lib/server-text-i18n.cjs');
test('server notices are translated to English and Spanish, keeping the names',()=>{
 assert.equal(localizeServerText('@Davidfut pediu para te seguir.','en'),'@Davidfut asked to follow you.');
 assert.equal(localizeServerText('popsspaghetti comentou a tua publicação.','es'),'@popsspaghetti ha comentado tu publicación.');
 assert.equal(localizeServerText('Como correu o teu jogo?','en'),'How did your game go?');
 assert.equal(localizeServerText('Chamada perdida de monicagomes.','es'),'Llamada perdida de monicagomes.');
});
test('Portuguese, unknown texts and chat previews stay as they are',()=>{
 assert.equal(localizeServerText('@Davidfut pediu para te seguir.','pt'),null);
 assert.equal(localizeServerText('Jogas amanhã?','en'),null);
 assert.equal(genericNotificationText('CHAT_MESSAGE','message','en'),null);
 assert.ok(genericNotificationText('SESSION_REMINDER','subject','es'));
});
test('the notifications screen uses the translation and the web keeps the same table',()=>{
 const p=fs.readFileSync(path.join(__dirname,'../app/notifications.tsx'),'utf8');
 assert.match(p,/const subject=serverText\(n,'subject'\)\|\|'Jynlo';/);
 assert.match(p,/return localizeServerText\(text,lang\)\?\?genericNotificationText\(n\.type,part,lang\)\?\?text;/);
});

test('«Marcar como lida» on several conversations sends one request, not one per conversation at once',()=>{
 const m=fs.readFileSync(path.join(__dirname,'../app/(tabs)/messages.tsx'),'utf8');
 assert.match(m,/void markConversationsRead\(rows,token\)/);
 assert.doesNotMatch(m,/Promise\.allSettled\(rows\.map\(r=>markConversationRead/);
 const api=fs.readFileSync(path.join(__dirname,'../src/lib/conversation-prefs-api.ts'),'utf8');
 assert.match(api,/'\/api\/messages\/inbox\/read-all'/);
});

test('Stories: the place opens the map, the place search is full screen and the like button is one row',()=>{
 const home=fs.readFileSync(path.join(__dirname,'../app/(tabs)/index.tsx'),'utf8');
 assert.match(home,/onOpenLocation=\{label=>\{pauseProgress\(\);openPlace\(label,\(\)=>setPaused\(false\)\);\}\}/);
 assert.match(home,/onPress=\{\(\)=>void toggleLike\(\)\} style=\{\[styles\.storyEngagementAction,styles\.storyActionWithIcon\]\}/);
 assert.match(home,/<LocationPickerModal visible=\{locationPicker==='story'\}/);
 assert.match(home,/<LocationPickerModal visible=\{locationPicker==='post'\}/);
 assert.doesNotMatch(home,/accessibilityLabel=\{t\('Localização da Story'\)\}\n\s*maxLength=\{160\}/);
 const picker=fs.readFileSync(path.join(__dirname,'../src/components/LocationPickerModal.tsx'),'utf8');
 assert.match(picker,/<TextInput autoFocus/);
 assert.match(picker,/keyboardShouldPersistTaps="handled"/);
 const {placeMapsUrl}=(()=>{const src=fs.readFileSync(path.join(__dirname,'../src/lib/open-place.ts'),'utf8');assert.match(src,/google\.com\/maps\/search\/\?api=1&query=/);return {placeMapsUrl:null};})();
});
