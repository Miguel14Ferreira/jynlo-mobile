const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('venue team: same endpoints as the website, shown on the venue management screen',()=>{
 const api=read('src/lib/venue-jynlo-api.ts');
 assert.match(api,/\/management\/team`,\{token\}/);
 assert.match(api,/\/management\/team\/claims\/\$\{claimId\}`,\{token,method:'POST',body:\{approve\}\}/);
 assert.match(api,/\/management\/team`,\{token,method:'POST',body:\{username\}\}/);
 assert.match(api,/\/management\/team\/\$\{encodeURIComponent\(username\)\}`,\{token,method:'DELETE'\}/);
 const panel=read('src/components/VenueTeamPanel.tsx');
 assert.match(panel,/team\.members\.length>1\?/,'never offers removing the last member');
 assert.match(panel,/Alert\.alert\(t\('Retirar da equipa\?'\)/,'asks before removing');
 assert.match(read('app/venues/[id]/manage.tsx'),/<VenueTeamPanel venueId=\{venueId\} token=\{auth\.token\}\/>/);
});
