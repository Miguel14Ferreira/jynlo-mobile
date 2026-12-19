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
