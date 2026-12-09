const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('theme switch on the home screen: the same four choices as the website, restarting to apply',()=>{
 const c=read('src/components/ThemeQuickSwitch.tsx');
 for(const v of ["'system','Automático'","'light','Claro'","'dark','Normal'","'black','Escuro'"])assert.ok(c.includes(v),v);
 assert.match(c,/saveThemeChoice\(choice\)/);
 assert.match(c,/reloadAppAsync\('theme'\)/);
 assert.match(read('app/(tabs)/index.tsx'),/<ThemeQuickSwitch color=\{WHITE\} style=\{styles\.headerCircle\}\/>/);
});
