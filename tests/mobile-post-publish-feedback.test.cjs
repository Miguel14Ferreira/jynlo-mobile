const untranslate=require('./untranslate.cjs');
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const feed=untranslate(fs.readFileSync(path.join(__dirname,'../app/(tabs)/index.tsx'),'utf8'));

test('a server-confirmed post is inserted immediately and gets visible feedback',()=>{
 assert.match(feed,/const created=await publishPost\(body,media,actor,username,place,linkedSessionId\?\?undefined\)/);
 assert.match(feed,/recentlyConfirmedPosts\.current=\[/);
 assert.match(feed,/setPosts\(current=>\[created,\.\.\.current\.filter\(item=>item\.postId!==created\.postId\)\]\)/);
 assert.match(feed,/setPublishNotice\('post'\)/);
 assert.match(feed,/Publicação confirmada! Já aparece no teu feed/);
});

test('a server-confirmed story is inserted immediately and gets visible feedback',()=>{
 assert.match(feed,/const created=await publishStory\(body,(?:media|upload),actor,username,selectedCommunityId,geometry,details,appearance,showTime,altText,selectedTeamId(?:,storyStickers)?\)/);
 assert.match(feed,/setOwnStories\(current=>\[created,\.\.\.current\.filter\(item=>item\.id!==created\.id\)\]\)/);
 assert.match(feed,/setPublishNotice\('story'\)/);
 assert.match(feed,/Story confirmada! Já aparece nas tuas Stories/);
});

test('publication success never belongs to another account or survives account switch',()=>{
 assert.match(feed,/if\(feedIdentity\.current===\x60\$\{username\}:\$\{actor\}\x60\)\{/);
 assert.match(feed,/recentlyConfirmedPosts\.current=\[\];recentlyConfirmedStories\.current=\[\];setPublishNotice\(null\)/);
 assert.match(feed,/identityMatches&&publishNotice\?/);
 assert.match(feed,/accessibilityLabel="Fechar confirmação de publicação"/);
});

test('failed uploads keep drafts and show a persistent error on post and story editors',()=>{
 assert.match(feed,/const \[postPublishError,setPostPublishError\]=useState\(''\),\[storyPublishError,setStoryPublishError\]=useState\(''\)/);
 assert.match(feed,/setPostPublishError\(message\)/);
 assert.match(feed,/setStoryPublishError\(message\)/);
 assert.match(feed,/postPublishError\?<View style=\{styles\.postInlineError\} accessibilityRole="alert"/);
 assert.match(feed,/storyPublishError\?<View style=\{styles\.errorBox\} accessibilityRole="alert"/);
 assert.match(feed,/O rascunho continua aqui/);
 assert.match(feed,/postInFlight\.current=true;setPublishing\(true\);setPostPublishError\(''\)/);
 assert.match(feed,/storyInFlight\.current=true;setStoryPublishing\(true\);setStoryPublishError\(''\)/);
});

test('new stories remain visible in the public feed until the server listing catches up',()=>{
 assert.match(feed,/setStories\(current=>\[created,\.\.\.current\.filter\(item=>item\.id!==created\.id\)\]\)/);
 assert.match(feed,/const fresh=recentlyConfirmedStories\.current\.filter\(entry=>/);
 assert.match(feed,/setStories\(\[\.\.\.fresh\.map\(entry=>entry\.item\),\.\.\.received\.filter\(story=>!ids\.has\(story\.id\)\)\]\)/);
});

test('slow media uploads show active progress feedback for posts and Stories',()=>{
 assert.match(feed,/accessibilityState=\{\{disabled:\(!composerMedia\.length&&!composerText\.trim\(\)\)\|\|publishing\|\|!postRetryAcknowledged,busy:publishing\}\}/);
 assert.match(feed,/accessibilityState=\{\{disabled:!storyMedia\|\|storyPublishing\|\|!storyRetryAcknowledged,busy:storyPublishing\}\}/);
 assert.match(feed,/publishing\?<ActivityIndicator color=\{INDIGO\} size="small"\/>:null/);
 assert.match(feed,/storyPublishing\?<ActivityIndicator color=\{INDIGO\} size="small"\/>:null/);
 assert.match(feed,/publishing\?'A enviar…'/);
 assert.match(feed,/A enviar Story…/);
 assert.match(feed,/Mantém este ecrã aberto/);
 assert.match(feed,/Não feches este ecrã até receberes a confirmação/);
 assert.match(feed,/publishProgressHint:\{color:MUTED,fontSize:13,lineHeight:20/);
});

test('published post confirmation offers an authoritatively confirmed deep link',()=>{
 assert.match(feed,/const \[confirmedPostId,setConfirmedPostId\]=useState<number\|null>\(null\)/);
 assert.match(feed,/setConfirmedPostId\(created\.postId\)/);
 assert.match(feed,/publishNotice==='post'&&confirmedPostId!==null/);
 assert.match(feed,/accessibilityLabel="Ver publicação confirmada"/);
 assert.match(feed,/router\.push\(\{pathname:'\/posts\/\[postId\]',params:\{postId:String\(confirmedPostId\)\}\}\)/);
 assert.match(feed,/setPublishNotice\(null\);setConfirmedPostId\(null\)/);
});
