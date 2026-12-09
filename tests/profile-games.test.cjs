const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('profile «Jogos» opens the games list (same endpoints as the website)',()=>{
 const api=read('src/lib/profile-games-api.ts');
 assert.match(api,/\/api\/profile-games\/\$\{encodeURIComponent\(username\)\}/);
 assert.match(api,/'\/api\/profile-games\/me\/visibility',\{token,method:'PUT',body:\{show\}\}/);
 assert.match(read('app/social/[username]/index.tsx'),/pathname:'\/social\/\[username\]\/games'/);
 const screen=read('app/social/[username]/games.tsx');
 assert.match(screen,/pathname:'\/sessions\/\[id\]'/,'a game opens its summary (teams, players, result)');
 assert.match(screen,/data\?\.own\?<View style=\{styles\.switchRow\}>/,'only the owner sees the switch');
});
