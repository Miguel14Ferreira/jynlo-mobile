const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('the home feed shows "Pessoas para conhecer" like the web sidebar, with follow, dismiss and "Ver todos"',()=>{
 const home=read('app/(tabs)/index.tsx');
 assert.match(home,/<PeopleToMeetRail\/>/);
 const rail=read('src/components/PeopleToMeetRail.tsx');
 assert.match(rail,/peopleSuggestions\(auth\.token\)/);
 assert.match(rail,/slice\(0,8\)/);
 assert.match(rail,/changeFollow\(s\.username,true,auth\.token\)/);
 assert.match(rail,/dismissPeopleSuggestion\(s\.username,auth\.token\)/);
 assert.match(rail,/router\.push\('\/people'\)/);
 // Never an empty box, and nothing for visitors.
 assert.match(rail,/if\(!auth\.token\|\|people\.length===0\)return null;/);
});
