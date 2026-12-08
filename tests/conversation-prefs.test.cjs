const test=require('node:test');const assert=require('node:assert');
const {applyConversationPrefs,pinnedCount,prefKey}=require('../src/lib/conversation-prefs-core.cjs');
const item=(kind,id,latestAt)=>({kind,id,latestAt,unreadCount:0});
test('pinned conversations come first, newest pin on top',()=>{
 const items=[item('direct','ana','2026-12-08T10:00:00Z'),item('community','5','2026-12-08T12:00:00Z'),item('direct','Rui','2026-12-01T10:00:00Z')];
 const prefs=[{kind:'direct',id:'rui',pinnedAt:'2026-12-08T09:00:00Z'},{kind:'direct',id:'ana',pinnedAt:'2026-12-08T11:00:00Z'}];
 assert.deepStrictEqual(applyConversationPrefs(items,prefs).visible.map(i=>i.id),['ana','Rui','5']);
 assert.strictEqual(pinnedCount(prefs),2);
});
test('archived conversations move out and come back with a newer message',()=>{
 const prefs=[{kind:'direct',id:'ana',archivedAt:'2026-12-08T11:00:00Z'},{kind:'direct',id:'rui',archivedAt:'2026-12-08T11:00:00Z'}];
 const r=applyConversationPrefs([item('direct','ana','2026-12-08T10:00:00Z'),item('direct','rui','2026-12-08T12:00:00Z')],prefs);
 assert.deepStrictEqual(r.archived.map(i=>i.id),['ana']);
 assert.deepStrictEqual(r.visible.map(i=>i.id),['rui']);
});
test('deleted for me disappears until the other person writes again',()=>{
 const prefs=[{kind:'direct',id:'ana',clearedAt:'2026-12-08T11:00:00Z'}];
 assert.strictEqual(applyConversationPrefs([item('direct','ana','2026-12-08T10:00:00Z')],prefs).visible.length,0);
 assert.strictEqual(applyConversationPrefs([item('direct','ana','2026-12-08T11:30:00Z')],prefs).visible.length,1);
});
test('marked unread is carried to the row',()=>{
 const r=applyConversationPrefs([item('team','7',null)],[{kind:'team',id:'7',markedUnread:true}]);
 assert.strictEqual(r.visible[0].markedUnread,true);
 assert.strictEqual(prefKey('direct','Ana'),'direct:ana');
});
