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

test('a follow request opens «Convites e pedidos», which lists the pending requests',()=>{
 const {notificationDestination}=require('../src/lib/notification-route.cjs');
 assert.deepEqual(notificationDestination({type:'SOCIAL_FOLLOW_REQUEST',relatedUsername:'ana'}),{kind:'invites'});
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
