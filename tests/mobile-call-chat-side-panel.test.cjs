const untranslate=require('./untranslate.cjs');
'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>untranslate(fs.readFileSync(path.join(__dirname,'..',p),'utf8'));

test('in-call chat stays inside the mounted LiveKit room as a sheet over the video',()=>{
 const call=read('src/features/direct-call-screen.tsx');
 assert.match(call,/import CallChatSidePanel from '\.\.\/components\/CallChatSidePanel'/);
 assert.match(call,/\[showChat,setShowChat\]=useState\(false\)/);
 assert.match(call,/label="Abrir chat da chamada"/);
 assert.match(call,/accessibilityLabel="Ocultar chat da chamada"/);
 assert.match(call,/<CallChatSidePanel peer=\{peer\} self=\{self\} token=\{token\} visible wide=\{false\} typing=\{typingInChat\}\/>/);
 assert.match(call,/chatSheet:\{position:'absolute'/);
 assert.match(call,/<MediaControls media=\{session\.media\} cameraStartsOff=\{!cameraOnJoin\} peer=\{peer\} self=\{auth\.username\|\|''\} token=\{auth\.token\}/);
 assert.match(call,/const \[muted,setMuted\]=useState\(false\)/);
});
test('in-call chat uses real authenticated direct messages and realtime invalidations',()=>{
 const panel=read('src/components/CallChatSidePanel.tsx');
 assert.match(panel,/directChatHistory\(peer,token\)/);
 assert.match(panel,/sendDirectChat\(peer,body,token\)/);
 assert.match(panel,/confirmedDirectChatSend\(confirmed,self,peer,body(,null)?\)/);
 assert.match(panel,/observeDirectChat\(\{peer,self,token,onInvalidated:/);
 assert.match(panel,/setInterval\(\(\)=>\{/);
 assert.match(panel,/setMessages\(current=>current\.some\(m=>m\.id===confirmed\.id\)/);
 assert.match(panel,/void load\(version,true\)/);
 assert.doesNotMatch(panel,/await load\(version,true\)/);
 assert.match(panel,/onContentSizeChange=\{\(\)=>\{/);
 assert.match(panel,/O servidor não confirmou a mensagem/);
});
test('call chat revokes old account messages and never fabricates call-only history',()=>{
 const panel=read('src/components/CallChatSidePanel.tsx');
 assert.match(panel,/const identity=peer\+'\|'\+self\+'\|'\+token/);
 assert.match(panel,/generation\.current!==version\|\|owner\.current!==identity/);
 assert.match(panel,/\[401,403,404,410\]\.includes\(e\.status\)/);
 assert.match(panel,/setMessages\(\[\]\);setDraft\(''\);recentlyConfirmed\.current\.clear\(\);setAccessRevoked\(true\)/);
 assert.match(panel,/if\(!visible\|\|owner\.current!==identity\|\|accessRevoked\|\|sendLock\.current/);
 assert.match(panel,/const rows=await directChatHistory/);
 assert.doesNotMatch(panel,/markDirectRead\(/);
});


test('closing and reopening the call chat never releases an unconfirmed server POST',()=>{
 const panel=read('src/components/CallChatSidePanel.tsx');
 assert.ok(panel.includes('const pendingSend=useRef<{identity:string;request:number}|null>(null)'));
 assert.ok(panel.includes('sendLock.current=pendingSend.current?.identity===identity'));
 assert.ok(panel.includes('pendingSend.current={identity,request}'));
 assert.ok(panel.includes('if(pendingSend.current?.request===request)pendingSend.current=null'));
 assert.ok(panel.includes('if(owner.current!==actor)return'));
 assert.ok(panel.includes("setDraft(current=>current.trim()===body?'':current)"));
});
test('uncertain in-call messages cannot be duplicated before explicit history confirmation',()=>{
 const panel=read('src/components/CallChatSidePanel.tsx');
 assert.ok(panel.includes("import {uncertainChatSend} from '../lib/chat-send-uncertainty.cjs'"));
 assert.ok(panel.includes('uncertainSendRef.current?.identity===identity&&uncertainSendRef.current.body===body)return'));
 assert.ok(panel.includes('if(uncertainChatSend(e))'));
 assert.ok(panel.includes('uncertainSendRef.current=uncertain;setUncertainSend(uncertain)'));
 assert.ok(panel.includes('Este envio não foi confirmado'));
 assert.ok(panel.includes('Já confirmei no histórico · Permitir novo envio'));
 assert.ok(panel.includes('uncertainSend?.identity===identity&&uncertainSend.body===draft.trim()'));
});

test('the call chat respects server deletions while retaining recent acknowledged sends',()=>{
 const panel=read('src/components/CallChatSidePanel.tsx');
 assert.match(panel,/const recentlyConfirmed=useRef\(new Map<number,\{message:DirectChatEntry;at:number\}>\(\)\)/);
 assert.match(panel,/const serverIds=new Set<number>\(\)/);
 assert.match(panel,/if\(serverIds\.has\(id\)\|\|now-entry\.at>45_000\)/);
 assert.match(panel,/recentlyConfirmed\.current\.set\(confirmed\.id,\{message:confirmed,at:Date\.now\(\)\}\)/);
 assert.match(panel,/recentlyConfirmed\.current\.clear\(\);setAccessRevoked\(true\)/);
 assert.match(panel,/readOwner\.current!==identity\+'\|'\+version/);
 assert.doesNotMatch(panel,/for\(const row of \[\.\.\.current,\.\.\.rows\]\)/);
});

test('phone calls keep the chat composer above the keyboard without leaving the LiveKit room',()=>{
 const call=read('src/features/direct-call-screen.tsx');
 const panel=read('src/components/CallChatSidePanel.tsx');
 assert.match(call,/const typingInChat=showChat&&keyboardOpen/);
 assert.match(call,/const sheetBottom=keyboardOpen&&keyboardTop!=null\?Math\.max\(0,frame\.y\+frame\.height-keyboardTop\):0/);
 assert.match(call,/bottom:sheetBottom/);
 assert.match(panel,/narrow:\{flex:1,minHeight:240\}/);
 assert.match(panel,/Na chamada/);
 assert.match(panel,/style=\{\[styles\.history,typing&&!wide&&styles\.historyTyping\]\}/);
});

test('in-call chat keeps the reader in place and signals new messages without forced scrolling',()=>{
 const panel=read('src/components/CallChatSidePanel.tsx');
 assert.ok(panel.includes('const nearBottom=useRef(true),firstHistoryPositionPending=useRef(true)'));
 assert.ok(panel.includes('const [unseenBelow,setUnseenBelow]=useState(false)'));
 assert.ok(panel.includes('latest>previousLatestMessageId.current'));
 assert.ok(panel.includes('!nearBottom.current&&!firstHistoryPositionPending.current'));
 assert.ok(panel.includes('onScroll={event=>{'));
 assert.ok(panel.includes('if(firstHistoryPositionPending.current)return;'));
 assert.ok(panel.includes('nearBottom.current=contentOffset.y+layoutMeasurement.height>=contentSize.height-90'));
 assert.ok(panel.includes('if(nearBottom.current)setUnseenBelow(false)'));
 assert.ok(panel.includes('}else if(nearBottom.current){'));
 assert.ok(panel.includes('accessibilityLabel="Ir para as mensagens novas da chamada"'));
 assert.ok(panel.includes('Novas mensagens · Ver mais recentes'));
 assert.ok(panel.includes('list.current?.scrollToEnd({animated:true})'));
 assert.ok(panel.includes('previousLatestMessageId.current=0;setUnseenBelow(false)'));
 assert.ok(!panel.includes('onContentSizeChange={()=>list.current?.scrollToEnd'));
});

test('in-call private history and composer are isolated before account-switch effects run',()=>{
 const panel=read('src/components/CallChatSidePanel.tsx');
 assert.ok(panel.includes('const sameConversation=owner.current===identity'));
 assert.ok(panel.includes('const visibleMessages=sameConversation?messages:[]'));
 assert.ok(panel.includes("const visibleDraft=sameConversation?draft:''"));
 assert.ok(panel.includes("const visibleError=sameConversation?error:''"));
 assert.ok(panel.includes("const visibleSyncWarning=sameConversation?syncWarning:''"));
 assert.ok(panel.includes('visibleMessages.map(message=>'));
 assert.ok(panel.includes('!loading&&visibleMessages.length===0'));
 assert.ok(panel.includes('if(!visible||owner.current!==identity||accessRevoked'));
 assert.ok(panel.includes('value={visibleDraft}'));
 assert.ok(panel.includes('editable={sameConversation&&!sending&&!accessRevoked}'));
 assert.ok(panel.includes('disabled={!sameConversation||sending||accessRevoked'));
 assert.ok(panel.includes('sameConversation&&unseenBelow?'));
 assert.ok(panel.includes('sameConversation&&uncertainSend?.identity===identity'));
 assert.ok(!panel.includes('{messages.map(message=>'));
});

test('a video call can be answered with the camera off',()=>{
 const call=read('src/features/direct-call-screen.tsx');
 assert.match(call,/Atender com câmara/);
 assert.match(call,/void answer\(true,false\);/);
 assert.match(call,/video=\{session\.media==='video'&&cameraOnJoin\}/);
 assert.match(call,/useState\(media==='voice'\|\|cameraStartsOff\)/);
});
