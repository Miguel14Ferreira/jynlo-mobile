const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');
test('game chat details show the game date and open the game page',()=>{
 const panel=fs.readFileSync('src/components/SessionChatPanel.tsx','utf8');
 const group=fs.readFileSync('src/components/GroupChatDetails.tsx','utf8');
 const details=fs.readFileSync('src/components/ConversationDetails.tsx','utf8');
 assert.match(panel,/when=\{gameInfo\?\.when\|\|null\}/);
 assert.match(panel,/onWhenPress=\{embedded\?undefined:/);
 assert.match(panel,/label:t\('Jogo'\)/);
 assert.match(group,/onSubtitlePress=\{when&&onWhenPress/);
 assert.match(details,/accessibilityRole="link"/);
});
