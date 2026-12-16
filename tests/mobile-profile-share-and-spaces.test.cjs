const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {profileShareUrl}=require('../src/lib/share-links.cjs');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');

test('profiles can be shared, own or someone else\'s, with a link that has a preview card',()=>{
 const screen=read('app/social/[username]/index.tsx');
 assert.equal((screen.match(/testID="share-profile"/g)||[]).length,2);
 assert.match(screen,/Share\.share\(\{message:profileShareUrl\(name\)\}\)/);
 assert.equal(profileShareUrl('TMF14'),'https://api.jynlosports.com/api/share/profiles/TMF14');
 assert.equal(profileShareUrl('Blas Manuel'),'https://api.jynlosports.com/api/share/profiles/Blas%20Manuel');
});

test('older usernames with a space (e.g. "Blas Manuel") open, instead of "Utilizador inválido"',()=>{
 const screen=read('app/social/[username]/index.tsx');
 const pattern=screen.match(/const name=typeof username==='string'&&\/(.+?)\/\.test\(username\)/)[1];
 const re=new RegExp(pattern);
 for(const ok of ['Blas Manuel','TMF14','joao.silva','a'])assert.equal(re.test(ok),true,ok);
 for(const bad of [' x','x ','a/b','',"a'b"])assert.equal(re.test(bad),false,bad);
});

test('community admins see pending join requests at a glance (badge on ⚙ and a banner), not only inside Gerir',()=>{
 const screen=read('app/communities/[id].tsx');
 assert.match(screen,/testID="join-requests-badge"/);
 assert.match(screen,/testID="join-requests-banner"/);
 assert.match(screen,/onPress=\{\(\)=>setActiveSection\('MANAGE'\)\}/);
 // Invited people can accept or refuse from Convites.
 const invites=read('app/communities/invites.tsx');
 assert.match(invites,/respondCommunityInvite\(inviteId,action,auth\.token,auth\.username\)/);
});

test('the feed shows "Convites para ti" (games and communities) with Aceitar/Recusar until answered',()=>{
 const home=read('app/(tabs)/index.tsx');
 assert.match(home,/<InvitesForYouCard\/>/);
 const card=read('src/components/InvitesForYouCard.tsx');
 assert.match(card,/pendingSessionInvites\(token,username\)/);
 assert.match(card,/myCommunityInvites\(token,username\)/);
 assert.match(card,/answerSessionInvite\(row\.invite\.sessionId,row\.invite\.id,accept,auth\.token,auth\.username\)/);
 assert.match(card,/respondCommunityInvite\(row\.invite\.id,accept\?'accept':'reject',auth\.token,auth\.username\)/);
 // An accepted game must be confirmed by the server before the invite disappears.
 assert.match(card,/confirmedSessionJoin\(response\)/);
});

test('people search (e.g. to invite to a community) keeps older usernames with a space',()=>{
 const api=read('src/lib/social-relations-api.ts');
 const m=api.match(/export async function searchPeople[\s\S]*?\.test\(p\.username\)/)[0];
 const re=new RegExp(m.match(/&&\/(\^.+?\$)\/\.test\(p\.username\)/)[1]);
 assert.equal(re.test('Blas Manuel'),true);
 assert.equal(re.test('TMF14'),true);
 assert.equal(re.test(' x'),false);
 assert.equal(re.test('a/b'),false);
});

test('PT · EN · ES is easy to find, like on the website: account menu and welcome screen',()=>{
 assert.match(read('src/components/AccountMenu.tsx'),/<LanguageQuickSwitch\/>/);
 assert.match(read('app/welcome.tsx'),/<LanguageQuickSwitch /);
 assert.match(read('src/components/LanguageSwitch.tsx'),/setLanguage\(o\.value\)/);
});

test('usernames with accents and spaces (e.g. "Vasco Coração") can be followed, opened and invited',()=>{
 const api=read('src/lib/social-relations-api.ts');
 const re=new RegExp(api.match(/if\(!\/(\^\[a-zA-Z0-9_\.@\\u00C0.+?\$)\/\.test\(cleaned\)\)/)[1]);
 for(const ok of ['Vasco Coração','Blas Manuel','joão.silva','TMF14'])assert.equal(re.test(ok),true,ok);
 for(const bad of [' x','x ','a/b','a?b','a#b'])assert.equal(re.test(bad),false,bad);
 assert.equal(profileShareUrl('Vasco Coração'),'https://api.jynlosports.com/api/share/profiles/Vasco%20Cora%C3%A7%C3%A3o');
});
