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
