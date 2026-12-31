const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('«A tua liga» card is in the app feed, like on the site',()=>{
 const card=fs.readFileSync('src/components/MyLeagueCard.tsx','utf8');
 assert.match(card,/'\/api\/communities\/my-league'/);
 assert.match(card,/v&&v\.position>0\?v:null/);
 assert.match(card,/pathname:'\/communities\/\[id\]\/results'/);
 assert.match(fs.readFileSync('app/(tabs)/index.tsx','utf8'),/<DuePaymentsCard\/>\n    <MyLeagueCard\/>/);
});
