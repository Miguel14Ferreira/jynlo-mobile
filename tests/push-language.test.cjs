'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('o dispositivo envia a língua da app no registo push',()=>{
 const push=read('src/lib/mobile-push.ts');
 // The server writes the lock-screen text in pt, en or es.
 assert.match(push,/language:currentLanguage\(\)[,}]/);
 assert.match(push,/export async function refreshPushLanguage/);
 // Never prompts or registers a device that was not already registered for this account.
 assert.match(push,/!==username\.toLowerCase\(\)\)return;/);
 assert.match(push,/if\(!\(await Notifications\.getPermissionsAsync\(\)\)\.granted\)return;/);
 const layout=read('app/_layout.tsx');
 assert.match(layout,/<PushLanguageSync\/>/);
 assert.match(layout,/void refreshPushLanguage\(auth\.username,auth\.token\)/);
});
test('notificações: regista sempre que a permissão existe e nunca pede a frio (ecrã de introdução ou momento de jogo)',()=>{
 const push=read('src/lib/mobile-push.ts');
 assert.match(push,/export async function keepPushRegistered/);
 assert.match(push,/current\.canAskAgain===false/);
 assert.doesNotMatch(push,/REASK_MS/);
 assert.match(push,/CONTEXT_ASK_MS=3\*24\*60\*60\*1000/);
 assert.match(push,/export async function pushIntroNeeded/);
 // Never takes over a device registered to another account.
 assert.match(push,/if\(other&&other!==username\.toLowerCase\(\)\)return 'skipped';/);
 const layout=read('app/_layout.tsx');
 assert.match(layout,/<PushAutoOptIn\/>/);
 assert.match(layout,/first-steps/);
 assert.match(layout,/if\(await pushIntroNeeded\(username\)\)router\.push\('\/notifications-intro'\)/);
 assert.match(layout,/pushDeliveryReady\(token\)\.then\(ready=>\{if\(ready\)void keepPushRegistered/);
 assert.match(layout,/state==='active'/);
 assert.match(read('app/(tabs)/index.tsx'),/<PushOffBanner\/>/);
});

test('pede notificações no momento certo: entrar, criar jogo, aceitar convite',()=>{
 assert.match(read('app/sessions/[id].tsx'),/offerPushAfter\('join'/);
 assert.match(read('app/sessions/create.tsx'),/offerPushAfter\('create'/);
 assert.match(read('src/components/InvitesForYouCard.tsx'),/offerPushAfter\('invite'/);
 const intro=read('app/notifications-intro.tsx');
 assert.match(intro,/Linking\.openSettings\(\)/);
 assert.match(intro,/markPushIntroShown/);
});
