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
