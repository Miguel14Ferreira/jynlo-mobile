const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');
test('owing an in-app payment shows a pay button before signing up; organisers choose «Só jogadores com conta»',()=>{
 const guard=fs.readFileSync('src/components/UnpaidJoinGuard.tsx','utf8');
 const api=fs.readFileSync('src/lib/session-payments-api.ts','utf8');
 const screen=fs.readFileSync('app/sessions/[id].tsx','utf8');
 const create=fs.readFileSync('app/sessions/create.tsx','utf8');
 const toggle=fs.readFileSync('src/components/AccountsOnlyToggle.tsx','utf8');
 assert.match(api,/\/unpaid-check'/);
 assert.match(api,/accounts-only`,\{token:requireToken\(token\),method:'PUT'/);
 assert.match(guard,/check\?\.blocking\?\.\[0\]\?\?check\?\.others\?\.\[0\]/,'blocking first, then a reminder');
 assert.match(guard,/startOnlinePayment\(d\.sessionId,auth\.token\)/);
 assert.match(screen,/<UnpaidJoinGuard sessionId=\{id\} active=\{action\.kind==='JOIN'\|\|action\.kind==='WAITLIST'\}\/>/);
 assert.match(screen,/<AccountsOnlyToggle sessionId=\{id\}\/>/);
 assert.match(create,/<AccountsOnlySwitch value=\{accountsOnly\}/);
 assert.match(create,/if\(accountsOnly&&actorToken\)void setSessionAccountsOnly\(result\.id,true,actorToken\)/);
 assert.match(toggle,/catch\{setValue\(before\);setFailed\(true\);\}/,'a failed save reverts');
});
test('cancelling or «não se realizou» tells the organiser in-app payments go back automatically',()=>{
 const screen=fs.readFileSync('app/sessions/[id].tsx','utf8');
 const n=(screen.match(/Quem pagou na app recebe o dinheiro de volta automaticamente/g)||[]).length;
 assert.equal(n,2);
});
test('«Fazer equipas» opens a teams-only screen, not the whole game management',()=>{
 const screen=fs.readFileSync('app/sessions/[id].tsx','utf8');
 assert.match(screen,/setTeamsOnly\(next==='teams'\);setManage\(true\)/);
 assert.match(screen,/manage&&teamsOnly&&detail&&!guestInvite\?<>/);
 assert.match(screen,/const teamsPanels=<>/);
 assert.equal((screen.match(/\{teamsPanels\}/g)||[]).length,2,'same panels in both places');
});
test('confirmed teams list players without an account too',()=>{
 const screen=fs.readFileSync('app/sessions/[id].tsx','utf8');
 assert.match(screen,/const guestsIn=\(team:'A'\|'B'\)=>confirmedGuests\.filter\(g=>g\.teamCode===team\)/);
 assert.match(screen,/confirmedTeams\[team\]\.length\+guestsIn\(team\)\.length/);
});
test('tapping a player in «Quem vai» and in the teams opens their profile',()=>{
 const sum=fs.readFileSync('src/components/SessionSummaryView.tsx','utf8');
 assert.match(sum,/disabled=\{!p\.username\} onPress=\{\(\)=>p\.username&&router\.push\(\{pathname:'\/social\/\[username\]'/);
 const teams=fs.readFileSync('app/sessions/[id]/teams.tsx','utf8');
 assert.match(teams,/pathname:'\/social\/\[username\]'/);
});
test('owing an in-app payment is shown on the create screen too',()=>{
 const create=fs.readFileSync('app/sessions/create.tsx','utf8');
 assert.match(create,/<UnpaidJoinGuard creating active=\{!!auth\.token\}\/>/);
 assert.match(fs.readFileSync('src/lib/session-payments-api.ts','utf8'),/'\/api\/payments\/unpaid-check'/);
});
test('sign-up is short: Google/Apple first, no username or repeated password needed, signed in straight away',()=>{
 const reg=fs.readFileSync('app/register.tsx','utf8');
 assert.doesNotMatch(reg,/confirmPassword/);
 assert.match(reg,/await auth\.login\(email\.trim\(\),password\)/);
 assert.match(reg,/Continuar com Google ou Apple/);
 assert.match(fs.readFileSync('src/lib/native-registration.ts','utf8'),/if\(user&&\(user\.length<3/,'username optional');
 assert.match(fs.readFileSync('app/(tabs)/index.tsx','utf8'),/<EmailConfirmBanner\/>/);
});
