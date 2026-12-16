const test=require('node:test');const assert=require('node:assert/strict');const fs=require('fs');const path=require('path');
const {notificationDestination}=require('../src/lib/notification-route.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('«As equipas estão feitas» opens the game',()=>{
 assert.deepEqual(notificationDestination({type:'SESSION_TEAMS_READY',sessionId:42}),{kind:'session',id:'42'});
});
test('the game shows the player their own team',()=>{
 const code=read('app/sessions/[id].tsx');
 assert.match(code,/testID="my-team"/);
 assert.match(code,/Ficaste na Equipa A/);
});
test('plain chat messages stay out of Notificações, message requests stay in',()=>{
 assert.match(read('app/notifications.tsx'),/item\.type==='CHAT_MESSAGE'&&item\.subject!=='Pedido de mensagem'/);
});
