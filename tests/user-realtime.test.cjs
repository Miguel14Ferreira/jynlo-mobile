'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8');
test('app screens update live from one shared connection',()=>{
 const live=read('src/lib/user-realtime.ts');
 assert.match(live,/NOTIFICATIONS_CHANGED/);assert.match(live,/INBOX_INVALIDATED/);
 assert.match(live,/type:'AUTH',token/);
 for(const f of ['app/(tabs)/messages.tsx','app/notifications.tsx','app/messages/requests.tsx','src/lib/use-unread-messages.ts'])
  assert.match(read(f),/onUserEvents\(/,f);
});
test('a chat from an accepted message request offers Seguir (following back makes friends)',()=>{
 const chat=read('app/messages/[peer].tsx');
 assert.match(chat,/acceptedMessagePeers\(/);
 assert.match(chat,/changeFollow\(peer,true/);
 assert.match(chat,/t\('Seguir \+'\)/);
});
