const untranslate=require('./untranslate.cjs');
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const home=untranslate(fs.readFileSync(path.join(__dirname,'../app/(tabs)/index.tsx'),'utf8'));
const tabs=untranslate(fs.readFileSync(path.join(__dirname,'../app/(tabs)/_layout.tsx'),'utf8'));

// The home became the social feed with "Próximos jogos" (PR #26). The earlier
// hero with quick actions was removed on purpose; these tests guard the current home.
test('Jynlo mobile home greets the player by name (the logo stays on the app icon and the welcome screens)',()=>{
 assert.match(home,/myFirstName\|\|auth\.username/);
 assert.match(home,/greetingDay\(\)/);
});
test('mobile home actions resolve to screens already registered in Expo Router',()=>{
 assert.match(home,/router\.push\(auth\.token\?'\/live':'\/login'\)/);
 assert.match(home,/router\.push\('\/notifications'\)/);
 assert.match(home,/<AccountMenu style=\{styles\.headerAvatar\}>/);
 const menu=fs.readFileSync(path.join(__dirname,'..','src/components/AccountMenu.tsx'),'utf8');
 assert.match(menu,/pathname:'\/social\/\[username\]',params:\{username:auth.username\}/);
 assert.match(menu,/auth\.token\?setOpen\(true\):router\.push\('\/login'\)/);
 assert.match(menu,/t\('Terminar sessão'\)/);
 for(const name of ['explore','profile'])assert.match(tabs,new RegExp('name="'+name+'"'));
 // Communities is a stack screen (app/communities/index.tsx), registered in the root layout.
 assert.ok(fs.existsSync(path.join(__dirname,'..','app/communities/index.tsx')));
});
test('home shows the Stories rail first, then the next game and league, then the feed',()=>{
 assert.match(home,/import \{HomeUpNext\} from '\.\.\/\.\.\/src\/features\/home-up-next'/);
 assert.ok(home.indexOf('styles.storiesCard')>=0&&home.indexOf('styles.storiesCard')<home.indexOf('<HomeUpNext/>'));
 // Publishing is in the ＋ menu («Publicação»), not a «Em que estás a pensar?» box on Início.
 assert.doesNotMatch(home,/Em que estás a pensar\?/);
});
test('quick actions are accessible without blocking or replacing the existing Stories, feed or post interactions',()=>{
 assert.match(home,/visibleStoryGroups\.length\|\|visibleLives\.length\|\|auth\.token\?<ScrollView horizontal/);
 assert.match(home,/accessibilityLabel="Criar a minha story" onPress=\{\(\)=>requireLogin\(\)&&openStoryComposer\(\)\}/);
 assert.match(home,/ListHeaderComponent=\{Header\(\)\}/);
 assert.match(home,/renderItem=\{\(\{item,index\}\)=><FeedItemKey id=\{feedListKey\(item,index\)\}><View style=\{styles\.feedCardWrap\}>/);
 assert.match(home,/style=\{styles\.postActions\}/);
});
