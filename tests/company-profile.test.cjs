const test=require('node:test');
const assert=require('node:assert');
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('company profile uses the public endpoint when signed out and the signed-in one otherwise',()=>{
 const api=read('src/lib/company-api.ts');
 assert.match(api,/token\?request<CompanyProfile>\(`\/api\/companies\/profile\/\$\{key\(k\)\}`/);
 assert.match(api,/request<CompanyProfile>\(`\/api\/public\/companies\/profile\/\$\{key\(k\)\}`\)/);
 assert.match(api,/form\.append\('image'/);
 assert.match(api,/\/api\/companies\/following\/posts/);
});

test('company profile screen keeps venues visible and hides posts and members when private',()=>{
 const screen=read('app/companies/public/[id].tsx');
 assert.match(screen,/tab==='venues'\?<>/);
 assert.match(screen,/tab==='posts'&&!c\.locked/);
 assert.match(screen,/tab==='members'&&!c\.locked/);
 assert.match(screen,/'Pedido enviado ✓'/);
});

test('companies appear in search, in the feed and in management',()=>{
 assert.match(read('app/search.tsx'),/Empresas e clubes/);
 assert.match(read('app/(tabs)/index.tsx'),/<CompanyPostsCard\/>/);
 const manage=read('app/companies/[id].tsx');
 assert.match(manage,/\{id:'profile',label:'Perfil'\}/);
 assert.match(manage,/acceptCompanyRequest/);
});

test('company profile strings are translated',()=>{
 const {EN}=require('../src/lib/i18n-en.cjs');
 const {ES}=require('../src/lib/i18n-es.cjs');
 for(const k of ['Novidades das empresas que segues','Esta empresa é privada','Perfil da empresa','Empresas e clubes']){
  assert.ok(EN[k],'EN '+k);assert.ok(ES[k],'ES '+k);
 }
});

test('venue claim can be made on behalf of a company, and managers get the club-profile suggestion',()=>{
 const panel=read('src/components/VenueJynloBooking.tsx');
 assert.match(panel,/t\('Gerir este recinto na Jynlo'\)/);
 assert.match(panel,/companyId:claimCompanyId/);
 assert.match(panel,/status\.companyId===null&&!clubTipHidden/);
 assert.match(read('src/lib/venue-jynlo-api.ts'),/companyId\?:number\|null\}\)=>/);
 const create=read('app/companies/index.tsx');
 assert.match(create,/addCompanyVenue\(c\.id,venueId,auth\.token\)/);
});

test('mentions: suggestions in private chats and the first message, name above @username, preference and routing',()=>{
 assert.match(read('app/messages/[peer].tsx'),/<ChatMentionSuggestions draft=\{draft\}/);
 const req=read('app/messages/request/[peer].tsx');
 assert.match(req,/<ChatMentionSuggestions draft=\{text\}/);
 assert.match(req,/\{fullName\|\|username\}/);
 const {PREFERENCE_TYPES}=require('../src/lib/notification-preferences-core.cjs');
 assert.ok(PREFERENCE_TYPES.includes('CHAT_MENTION'));
 const {notificationDestination}=require('../src/lib/notification-route.cjs');
 assert.deepEqual(notificationDestination({type:'CHAT_MENTION',sportsTeamId:3,relatedUsername:'ana'}),{kind:'team-chat',id:'3'});
});

test('share sheet: several conversations at once, note, copy link and WhatsApp, same endpoints as the web',()=>{
 const sheet=read('src/components/SharePostSheet.tsx');
 assert.match(sheet,/shareSend\(body,selected,token\)/);
 assert.match(sheet,/https:\/\/wa\.me\/\?text=/);
 assert.match(sheet,/Clipboard\.setStringAsync\(link\)/);
 assert.match(read('src/lib/share-api.ts'),/\/api\/share\/targets/);
});

test('falta um: organiser switch on the game screen and the new notice in preferences',()=>{
 const screen=read('app/sessions/[id].tsx');
 assert.match(screen,/Procurar substitutos automaticamente/);
 assert.match(screen,/setAutoFill\(id,value,token\)/);
 assert.match(read('src/lib/spot-fill-api.ts'),/\/auto-fill/);
 const {PREFERENCE_TYPES}=require('../src/lib/notification-preferences-core.cjs');
 assert.ok(PREFERENCE_TYPES.includes('SESSION_SPOT_OPEN'));
});

test('venue page invites whoever runs an unmanaged venue, in both signed-in and signed-out views',()=>{
 const c=read('src/components/VenueJynloBooking.tsx');
 assert.match(c,/offer&&!offer\.managed&&status\.claimStatus!=='REJECTED'/);
 assert.match(c,/!token&&offer&&!offer\.managed/);
 assert.match(c,/sem custos para o recinto/);
 assert.match(read('src/lib/i18n-en.cjs'),/Do you run this venue\?/);
 assert.match(read('src/lib/i18n-es.cjs'),/Gestiona este recinto/);
});

test('venue screen tells players Jynlo bookings are not there yet and shows the number on the call button',()=>{
 const v=read('app/venues/[id].tsx');
 assert.match(v,/jynloBook\?\.venueId===id&&!jynloBook\.accepts/);
 assert.match(v,/callNumber\(booking\.url\)/);
 assert.match(read('src/components/VenueJynloBooking.tsx'),/onOffer\?\.\(o\)/);
 assert.match(read('src/lib/i18n-en.cjs'),/You can't book this venue through Jynlo yet/);
});

test('game screen shows who is playing (faces for signed-in people, only how many for visitors)',()=>{
 // In the «Quem vai» card people actually see (the game summary), not in a hidden legacy block.
 const screen=read('src/components/SessionSummaryView.tsx');
 assert.match(screen,/<WhosGoing sessionId=\{s\.id\}/);
 const c=read('src/components/WhosGoing.tsx');
 assert.match(c,/if\(token&&total>0\)whosGoing/);
 assert.match(c,/Entra para veres quem são/);
 assert.match(read('src/lib/whos-going.ts'),/\/whos-going/);
});

test('visitors see a small map of the game zone (never a pin), same as the web',()=>{
 const m=read('src/components/SessionZoneMiniMap.tsx');
 assert.doesNotMatch(m,/Marker/);
 assert.match(read('app/sessions/[id].tsx'),/<SessionZoneMiniMap latitude=\{preview\.approxLatitude\}/);
});

test('community: «Novo jogo como o último» copies the latest game and goes straight to date and place; cancel shows at once',()=>{
 const c=read('app/communities/[id].tsx');
 assert.match(c,/params:\{communityId:String\(id\),repeatFrom:String\(lastGame\.id\)\}/);
 const create=read('app/sessions/create.tsx');
 assert.match(create,/setStep\(1\);/);
 assert.match(create,/detail\.paymentMethod==='ONLINE'\|\|detail\.paymentMethod==='IN_PERSON'/);
 assert.match(read('app/sessions/[id].tsx'),/\{\.\.\.current,status:'CANCELLED'\}/);
});

test('passwords: at most 72 bytes everywhere, clear message, and after changing it you go back to «Entrar»',()=>{
 const rules=read('src/lib/password-rules.ts');
 assert.match(rules,/PASSWORD_MAX_BYTES=72/);
 assert.match(rules,/c<0x80\?1:c<0x800\?2:c<0x10000\?3:4/);
 assert.match(read('src/lib/native-registration.ts'),/passwordTooLong\(input\.password\)/);
 const change=read('app/change-password.tsx');
 assert.match(change,/auth\.logout\(\)\.finally\(\(\)=>router\.replace\('\/login'/);
 assert.match(change,/e instanceof ApiError&&e\.status===400/);
 assert.match(read('app/register.tsx'),/maxLength=\{72\}/);
});

test('configurations can be shared with the community and others see them read-only (same as the web)',()=>{
 const c=read('app/sessions/create.tsx');
 assert.match(c,/sharePreset\(chosenPreset\.id,target,auth\.token\)/);
 assert.match(c,/chosenPreset\?\.mine===false\?<Text/);
 assert.match(c,/presetId!==null&&chosenPreset\?\.mine!==false\?<Button/);
 assert.match(read('src/lib/session-preset-api.ts'),/\/share`/);
});

test('quick create: «Criar jogo já» checks every step, then creates with the rest as it is (same as the web)',()=>{
 const c=read('app/sessions/create.tsx');
 assert.match(c,/function stepProblem\(n:number\):string\|null/);
 assert.match(c,/for\(const n of \[0,1,2\]\)\{\n   const problem=stepProblem\(n\);\n   if\(problem\)\{setStep\(n\);setError\(problem\);return;\}/);
 assert.match(c,/onPress=\{\(\)=>confirm\(\)\}/);
 assert.match(c,/t\('Criar jogo já'\)/);
});
