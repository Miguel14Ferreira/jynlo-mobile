const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('theme switch on the home screen: one button that flips the mode, same as the website, restarting to apply',()=>{
 const c=read('src/components/ThemeQuickSwitch.tsx');
 assert.match(c,/return wantLight===deviceLight\?'system':\(wantLight\?'light':'dark'\)/);
 assert.match(c,/saveThemeChoice\(nextThemeChoice\(IS_LIGHT,Appearance\.getColorScheme\(\)==='light'\)\)/);
 assert.match(c,/reloadAppAsync\('theme'\)/);
 assert.doesNotMatch(c,/<Modal/);
 assert.match(read('app/(tabs)/index.tsx'),/<ThemeQuickSwitch color=\{WHITE\} style=\{styles\.headerCircle\}\/>/);
});
