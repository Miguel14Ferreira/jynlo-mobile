'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
// expo-secure-store rejects keys with anything but letters, digits, ".", "-" and "_".
test('hidden feed preferences use a key SecureStore accepts',()=>{
 const s=fs.readFileSync(path.join(__dirname,'..','src/lib/feed-visibility-store.ts'),'utf8');
 const body=s.slice(s.indexOf('function storageKey'),s.indexOf('\n}',s.indexOf('function storageKey')));
 assert.doesNotMatch(body,/':'/);
 assert.match(body,/replace\(\/\[\^a-z0-9\._-\]\/g,'_'\)/);
 const key='jynlo.hidden-feed.v2.'+'Ana@Silva'.toLowerCase().replace(/[^a-z0-9._-]/g,'_')+'.'+3;
 assert.match(key,/^[A-Za-z0-9._-]+$/);
});

test('community table opens on the current season, like the website',()=>{
 const s=fs.readFileSync(path.join(__dirname,'..','app/communities/[id]/results.tsx'),'utf8');
 assert.match(s,/const current=next\.activeSeasonId\?\?next\.selectedSeasonId/);
 assert.match(s,/seasonId===null&&!seasonPicked\.current/);
});

test('story photo editor: zoom, mirror and drawing are flattened before upload',()=>{
 const editor=fs.readFileSync(path.join(__dirname,'..','src/components/StoryPhotoEditor.tsx'),'utf8');
 assert.match(editor,/scaleX:mirrored\?-1:1/);
 assert.match(editor,/captureRef\(canvas\.current/);
 const feed=fs.readFileSync(path.join(__dirname,'..','app/(tabs)/index.tsx'),'utf8');
 assert.match(feed,/storyPhotoEditor\.current\?\.edited\(\)/);
 assert.match(feed,/scrollEnabled=\{!storyEditing\}/);
});

test('story stickers: parsed safely and sent with the Story',()=>{
 const api=fs.readFileSync(path.join(__dirname,'..','src/lib/social-feed-api.ts'),'utf8');
 assert.match(api,/stickers:JSON\.stringify\(stickers\.slice\(0,8\)\)/);
 const layer=fs.readFileSync(path.join(__dirname,'..','src/components/StoryStickers.tsx'),'utf8');
 assert.match(layer,/export function parseStickers/);
 assert.match(layer,/catch\{return \[\];\}/);
});

test('story polls and questions: vote, answer privately, author sees answers',()=>{
 const api=fs.readFileSync(path.join(__dirname,'..','src/lib/social-feed-api.ts'),'utf8');
 assert.match(api,/\/stickers\/'\+index\+'\/vote'/);
 assert.match(api,/\/stickers\/'\+index\+'\/answer'/);
 const feed=fs.readFileSync(path.join(__dirname,'..','app/(tabs)/index.tsx'),'utf8');
 assert.match(feed,/onVote:\(i,option\)=>\{if\(!token\|\|ownStory\)return;/);
 assert.match(feed,/answersOpen!==null&&ownStory/);
});

test('saved posts and share by message',()=>{
 const api=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','src/lib/social-feed-api.ts'),'utf8');
 assert.match(api,/'\/api\/feed\/posts\/'\+savedPostId\(postId\)\+'\/save'/);
 assert.match(api,/https:\/\/jynlosports\.com\/menu\/profiles\//);
 const screen=fs.readFileSync(path.join(__dirname,'..','app/feed-saved.tsx'),'utf8');
 assert.match(screen,/savedFeedPosts\(auth\.token\)/);
});
test('Ver todos opens Sugestões para ti with a reason, Seguir and ✕',()=>{
 const screen=fs.readFileSync(path.join(__dirname,'..','app/people.tsx'),'utf8');
 assert.match(screen,/useState<Tab>\('suggestions'\)/);
 assert.match(screen,/suggestionReasonText\(s,t\)/);
 assert.match(screen,/changeFollow\(s\.username,true,auth\.token\)/);
 assert.match(screen,/dismissPeopleSuggestion\(s\.username,auth\.token\)/);
 const api=fs.readFileSync(path.join(__dirname,'..','src/lib/social-relations-api.ts'),'utf8');
 assert.match(api,/'\/api\/people\/suggestions\?limit=30'/);
 assert.match(api,/\/api\/people\/suggestions\/\$\{encodeURIComponent\(username\)\}\/dismiss/);
});
test('profile shows Seguir outside the ⋯ menu (following each other = friends)',()=>{
 const s=fs.readFileSync(path.join(__dirname,'..','app/social/[username]/index.tsx'),'utf8');
 const relation=s.slice(s.indexOf('Seguir on top'),s.indexOf("title={t('Convidar para jogo')}"));
 assert.match(relation,/onRelationPress/);
 assert.match(s,/function onRelationPress[\s\S]{0,400}toggle\(\)/);
 assert.doesNotMatch(relation,/toggleFriend\(\)/);
 assert.match(s,/friendshipState\(name,auth\.token\)/);
 const menu=s.slice(s.indexOf('styles.safetyRow'));
 assert.doesNotMatch(menu.slice(0,800),/toggle\(\)/);
});
test('non-members see the community preview',()=>{
 const s=fs.readFileSync(path.join(__dirname,'..','app/communities/[id].tsx'),'utf8');
 assert.match(s,/!role&&auth\.token&&!loading\?<CommunityPreviewCard communityId=\{id\} token=\{auth\.token\}\/>/);
 const card=fs.readFileSync(path.join(__dirname,'..','src/components/CommunityPreviewCard.tsx'),'utf8');
 assert.match(card,/O local e o chat ficam disponíveis quando entrares\./);
});
test('choosing a community fills its usual venue unless the organiser already chose a place',()=>{
 const s=fs.readFileSync(path.join(__dirname,'..','app/sessions/create.tsx'),'utf8');
 assert.match(s,/function applyCommunityPlace\(c:CommunityGroup\)/);
 assert.match(s,/const venueId=c\.defaultVenueId;/);
 assert.match(s,/venueDetails\(venueId,auth\.token\)/);
 assert.match(s,/useVenue\(v,c\)/);
 assert.match(s,/const userPlace=autoPlace\.current===null&&/);
 assert.ok((s.match(/applyCommunityPlace\(/g)||[]).length>=3,'used on tap and on preselection');
});
test('organiser can mark everyone as paid and undo only those',()=>{
 const s=fs.readFileSync(path.join(__dirname,'..','src/components/SessionPaymentsPanel.tsx'),'utf8');
 assert.match(s,/confirmManyPayments\(sessionId,batch,true,token\)/);
 assert.match(s,/confirmManyPayments\(sessionId,undo,false,token\)/);
 const api=fs.readFileSync(path.join(__dirname,'..','src/lib/session-payments-api.ts'),'utf8');
 assert.match(api,/base\(id\)\+'\/players\/batch'/);
});
