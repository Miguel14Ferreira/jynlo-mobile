const test=require('node:test');const assert=require('node:assert');
const fs=require('fs');const path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('every chat swaps «send» for the voice-note microphone while the box is empty',()=>{
 for(const f of ['src/components/SessionChatPanel.tsx','src/components/CommunityChatPanel.tsx','app/messages/[peer].tsx',
  'app/groups/[id].tsx','src/components/SportsTeamContentPanel.tsx'])
  assert.match(read(f),/<ChatVoiceComposer target=\{\{scope:'(session|community|direct|private|team)'/,f);
});

test('voice notes are mono AAC in MPEG-4, sent as audio/mp4, at most two minutes',()=>{
 const c=read('src/components/ChatVoiceComposer.tsx'),lib=read('src/lib/chat-voice-attachment.ts');
 assert.match(c,/numberOfChannels:1,bitRate:64000/);
 assert.match(c,/requestRecordingPermissionsAsync\(\)/);
 assert.match(lib,/VOICE_MAX_MS=2\*60_000/);
 assert.match(lib,/type:'audio\/mp4'/);
 assert.match(lib,/privatePdfEndpoint\(target\)/);
});

test('a follow request opens the profile of who asked; old notices without a name open «Convites e pedidos»',()=>{
 const {notificationDestination}=require('../src/lib/notification-route.cjs');
 assert.deepEqual(notificationDestination({type:'SOCIAL_FOLLOW_REQUEST',relatedUsername:'ana'}),{kind:'social-profile',peer:'ana'});
 assert.deepEqual(notificationDestination({type:'SOCIAL_FOLLOW_REQUEST'}),{kind:'invites'});
 assert.match(read('app/communities/invites.tsx'),/<FollowRequestsList token=\{auth\.token\}\/>/);
});

test('voice notes play like WhatsApp: seekable bar, time and speed; no repeated file label',()=>{
 const p=read('src/components/SecureChatAttachment.tsx');
 assert.match(p,/onResponderMove=\{e=>scrub\(e\.nativeEvent\.locationX\)\}/);
 assert.match(p,/player\.setPlaybackRate\(next\)/);
 const {isAutoAttachmentLabel}=require('../src/lib/chat-attachments-core.cjs');
 assert.equal(isAutoAttachmentLabel('\u{1F4CE} voice-note-1.m4a',['voice-note-1.m4a']),true);
 assert.equal(isAutoAttachmentLabel('Olha isto',['foto.jpg']),false);
});

test('«Precisam de ti» picks soon, open games short of 1 to 4 players',()=>{
 const {pickNeedPlayers}=require('../src/lib/need-players-core.cjs');
 const now=Date.parse('2026-12-05T12:00:00Z'),at=h=>new Date(now+h*3600000).toISOString();
 const g=(id,h,p,m,extra={})=>({id,gameDate:at(h),participantCount:p,maxParticipants:m,status:'OPEN',...extra});
 const out=pickNeedPlayers([g(1,5,8,10),g(2,2,9,10),g(3,100,8,10),g(4,3,2,10),g(5,4,9,10,{joinedByViewer:true}),g(6,0.2,9,10)],now);
 assert.deepEqual(out.map(s=>s.id),[2,1]);
});

test('follow requests are answered on the notice: accept turns it into a new follower, decline removes it',()=>{
 const p=read('app/notifications.tsx');
 assert.match(p,/n\.type==='SOCIAL_FOLLOW_REQUEST'&&n\.relatedUsername\?<View style=\{styles\.followActions\}>/);
 assert.match(p,/await decideFollowRequestFrom\(auth\.token,peer,accept\)/);
 assert.match(p,/if\(!accept\)\{setItems\(old=>old\.filter\(n=>n\.id!==item\.id\)\);return;\}/);
 assert.match(p,/type:'SOCIAL_NEW_FOLLOWER',subject:'Novo seguidor'/);
 assert.match(p,/status===404\)\{void load\(\);return;\}/);
 assert.match(p,/t\('Seguir de volta'\)/);
 const api=read('src/lib/profile-privacy-api.ts');
 assert.match(api,/\/api\/profile\/privacy\/me\/requests\/from\/\$\{encodeURIComponent\(username\)\}\/\$\{accept\?'accept':'reject'\}/);
});

test('administrators can withdraw a game straight from the game summary (no hidden «Gerir» page needed)',()=>{
 const v=read('src/components/SessionSummaryView.tsx');
 assert.match(v,/\{onAdminWithdraw&&!owner&&\(s\.status==='OPEN'\|\|s\.status==='FULL'\)\?<Pressable/);
 assert.match(v,/t\('Retirar jogo \(administração\)'\)/);
 assert.match(read('app/sessions/[id].tsx'),/onAdminWithdraw=\{isAdmin&&!owner\?withdraw:undefined\}/);
});
