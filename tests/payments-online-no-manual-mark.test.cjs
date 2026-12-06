const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.join(__dirname,'..');
test('«Na app» payments are marked by Stripe: no «Marcar todos» or «Marcar pago» for unpaid players',()=>{
 const panel=fs.readFileSync(path.join(root,'src/components/SessionPaymentsPanel.tsx'),'utf8');
 assert.match(panel,/data\.method!=='ONLINE'&&data\.players\.length>0&&pending>0\?<Button title=\{t\('✓ Marcar todos como pago/);
 assert.match(panel,/:data\.method==='ONLINE'&&!player\.confirmedAt\?null:<Pressable/);
});
test('a shared game link opens the normal game page for signed-in people',()=>{
 const screen=fs.readFileSync(path.join(root,'app/sessions/[id].tsx'),'utf8');
 assert.match(screen,/const guestInvite=Boolean\(guestToken&&!auth\.token\);/);
 assert.match(screen,/\{detail&&!loading&&!manage&&!guestInvite\?<SessionSummaryView/);
 assert.match(screen,/t\('Inscrições futuras'\)/);
});
