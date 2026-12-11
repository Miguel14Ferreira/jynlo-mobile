'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('group chats (community, game, team) open «Detalhes» like private chats', ()=>{
  assert.match(read('src/components/CommunityChatPanel.tsx'),/<GroupChatDetails visible=\{detailsOpen\}[^>]*kind="community"/);
  assert.match(read('src/components/SessionChatPanel.tsx'),/<GroupChatDetails visible=\{detailsOpen\}[^>]*kind="session"/);
  assert.match(read('app/teams/[id].tsx'),/<GroupChatDetails visible=\{teamDetailsOpen\}[^>]*kind="team"/);
  const d=read('src/components/GroupChatDetails.tsx');
  assert.match(d,/conversationMembers\(kind,String\(id\),token\)/);
  assert.match(d,/pathname:'\/social\/\[username\]'/);
  assert.match(d,/filter\(m=>!!m\.username\)/);
});
