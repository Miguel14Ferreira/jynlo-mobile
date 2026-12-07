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
