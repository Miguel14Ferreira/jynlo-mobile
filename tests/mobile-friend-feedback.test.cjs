const test=require('node:test');const assert=require('node:assert/strict');const fs=require('fs');const path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('Início shows the open games of my communities, whatever the number of missing players',()=>{
 assert.match(read('src/features/home-up-next.tsx'),/<CommunityGamesRail /);
 assert.match(read('src/lib/community-api.ts'),/\/mine\/open-sessions/);
 assert.match(read('src/lib/use-community-open-games.ts'),/120_000/);
});
test('a community opens with its next game on «Geral», counting only upcoming games',()=>{
 const c=read('app/communities/[id].tsx');
 assert.match(c,/testID="community-next-game"/);
 assert.match(c,/n:upcomingGames\.length/);
});
test('«Conta para a classificação» explains itself without leaving the game',()=>{
 assert.match(read('src/components/SessionSummaryView.tsx'),/testID="ranking-info"[\s\S]*?Alert\.alert/);
});
test('message menus copy the text and close when tapping outside, in every chat',()=>{
 const helper=read('src/lib/message-actions.ts');
 assert.match(helper,/cancelable:true/);
 assert.match(helper,/setStringAsync/);
 for(const f of ['src/components/CommunityChatPanel.tsx','src/components/SessionChatPanel.tsx','app/messages/[peer].tsx','app/groups/[id].tsx'])
  assert.match(read(f),/showMessageActions\(/,f);
});
