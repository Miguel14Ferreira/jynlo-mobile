const untranslate=require('./untranslate.cjs');
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>untranslate(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));
test('create sheet starts with core actions, advanced tools require deliberate expansion',()=>{
 const src=read('app/(tabs)/_layout.tsx');
 assert.match(src,/const \[moreOpen,setMoreOpen\]=useState\(false\)/);
 assert.match(src,/accessibilityLabel="Mostrar outras ferramentas de criação"/);
 assert.match(src,/accessibilityState=\{\{expanded:moreOpen\}\}/);
 assert.match(src,/\{moreOpen\?<><Pressable|\{moreOpen\?<>\s*<Pressable/);
 assert.match(src,/setMoreOpen\(false\)/);
 assert.match(src,/action\('session'\)/);assert.match(src,/action\('post'\)/);assert.match(src,/action\('community'\)/);
});
test('unconfigured Android shows a real OpenStreetMap with pins and a card on the pin',()=>{
 const screen=read('app/(tabs)/explore.tsx'),map=read('src/components/OsmSessionMap.tsx');
 assert.match(screen,/NATIVE_MAP_READY\?<Suspense/);
 assert.match(screen,/<OsmSessionMap sessions=\{mappedSessions\}/);
 assert.doesNotMatch(screen,/!NATIVE_MAP_READY\?mappedSessions\.map\(s=><SessionCard/);
 assert.doesNotMatch(screen,/Esta APK não tem o mapa Google configurado/);
 assert.match(map,/tile\.openstreetmap\.org|tilesFor/);
 assert.match(map,/onOpen\(s\.id\)/);
});
