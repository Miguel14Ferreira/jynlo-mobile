const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('reading a chat elsewhere clears its alerts from this phone (like WhatsApp)',()=>{
 const task=read('src/background/call-push-task.ts'),mod=read('src/background/chat-read.ts');
 assert.match(task,/push\.kind==='chat-read'\)\{await dismissConversationAlerts\(push\.conv\)/);
 assert.match(task,/addNotificationReceivedListener/);
 assert.match(mod,/getPresentedNotificationsAsync/);
 assert.match(mod,/dismissNotificationAsync\(n\.request\.identifier\)/);
 // Only that conversation's alerts, never everything.
 assert.match(mod,/alertConversation\(n\.request\?\.content\)!==conv\)continue/);
 const re=new RegExp(mod.match(/\/\^\(direct.*?\$\//)[0].slice(1,-1));
 for(const ok of ['direct:joao.fresco','session:2103','team:7','private:9','community:3'])assert.ok(re.test(ok),ok);
 for(const bad of ['session:abc','other:1','direct:','session:0'])assert.ok(!re.test(bad),bad);
});
test('direct and group chats open «Detalhes» from the name at the top, without the old bars',()=>{
 const direct=read('app/messages/[peer].tsx'),group=read('app/groups/[id].tsx');
 assert.match(direct,/onPress=\{\(\)=>setSafetyOpen\(true\)\} style=\{styles\.peerTap\}/);
 assert.match(direct,/openSignal=\{searchSignal\}/);
 assert.doesNotMatch(direct,/Avisos, bloquear e denunciar/);
 assert.match(group,/<ConversationDetails visible=\{infoOpen\}/);
 assert.match(group,/key:'leave'/);
 assert.match(group,/openSignal=\{searchSignal\}/);
});
test('cancelling a booking asks first (confirmed and paid ones included)',()=>{
 const src=read('app/venue-bookings.tsx');
 assert.match(src,/onPress=\{\(\)=>askCancel\(b\)\}/);
 assert.match(src,/style:'destructive',onPress:\(\)=>\{void cancel\(b\);\}/);
 assert.doesNotMatch(src,/onPress=\{\(\)=>\{void cancel\(b\);\}\}/);
});
test('guests without an account pay by coming back to the invitation (pick their name on another phone)',()=>{
 const pick=read('src/components/GuestPayPick.tsx'),screen=read('app/sessions/[id].tsx'),links=read('src/lib/native-app-links.cjs');
 assert.match(pick,/guest-requests\/unpaid/);
 assert.match(pick,/guest-requests\/pay-by-invite/);
 assert.match(screen,/<GuestPayPick sessionId=\{id\} inviteToken=\{guestToken\}\/>/);
 assert.match(links,/searchParams\.get\('pagar'\)/);
});
