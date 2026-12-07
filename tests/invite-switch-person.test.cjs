const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','app','sessions','[id].tsx'),'utf8');
test('an invite opened on a friend\'s signed-in phone can sign out and sign up someone else',()=>{
  assert.match(src,/switchInvitedPerson/);
  assert.match(src,/Terminar sessão e inscrever outra pessoa/);
  assert.match(src,/auth\.logout\(\)\.finally\(\(\)=>router\.replace\(\{pathname:'\/sessions\/\[id\]',params:\{id:String\(id\),guest:guestToken\}\}\)\)/);
});
