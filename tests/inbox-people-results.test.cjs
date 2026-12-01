const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('Messages search also lists other people ("Mais contas") and opens a chat or message request',()=>{
 const tab=read('app/(tabs)/messages.tsx');
 assert.match(tab,/<InboxPeopleResults term=\{search\}/);
 const comp=read('src/components/InboxPeopleResults.tsx');
 assert.match(comp,/pathname:'\/messages\/request\/\[peer\]'/);
 assert.match(comp,/q\.length<2/);
 const api=read('src/lib/social-relations-api.ts');
 assert.match(api,/export function rankPeople/);
});

test('organiser can cancel the game from the game summary',()=>{
 const view=read('src/components/SessionSummaryView.tsx');
 assert.match(view,/<Button danger title=\{t\('Cancelar jogo'\)\} onPress=\{onCancel\}\/>/);
 assert.match(read('app/sessions/[id].tsx'),/onCancel=\{owner\?cancel:undefined\}/);
});

test('group chats have call buttons that open the call screen in group mode',()=>{
 const bar=read('src/components/GroupCallBar.tsx');
 assert.match(bar,/pathname:'\/messages\/call',params:\{group:kind\+':'\+id,title,media\}/);
 for(const f of ['src/components/CommunityChatPanel.tsx','src/components/SessionChatPanel.tsx','app/groups/[id].tsx','app/teams/[id].tsx'])assert.match(read(f),/<GroupCallBar kind="/);
 const screen=read('src/features/direct-call-screen.tsx');
 assert.match(screen,/joinGroupCall\(group\.kind,group\.id,media,auth\.token\)/);
 assert.match(screen,/leaveGroupCall\(group\.kind,group\.id,auth\.token\)/);
});

test('group chats show who is in them under the name',()=>{
 for(const f of ['src/components/CommunityChatPanel.tsx','src/components/SessionChatPanel.tsx','app/groups/[id].tsx','app/teams/[id].tsx'])assert.match(read(f),/<ConversationMembersLine kind="/);
 assert.match(read('src/lib/direct-call-api.ts'),/export function membersLine/);
});
