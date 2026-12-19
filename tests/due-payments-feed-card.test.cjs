const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');
test('feed «Jogos por pagar» card pays MB WAY in place and payment links open the payments',()=>{
 const card=fs.readFileSync('src/components/DuePaymentsCard.tsx','utf8');
 const screen=fs.readFileSync('app/sessions/[id].tsx','utf8');
 const notes=fs.readFileSync('app/notifications.tsx','utf8');
 const page=fs.readFileSync('src/components/UI.tsx','utf8');
 assert.match(card,/copyNumberAndOpenMbway\(d\.mbwayPhone!\)/);
 assert.match(card,/AppState\.addEventListener\('change'/,'asks «Já pagaste?» on return');
 assert.match(card,/claimPayment\(d\.sessionId,true,auth\.token\)/);
 assert.match(card,/startOnlinePayment\(d\.sessionId,auth\.token\)/);
 assert.match(card,/pagamento:'1'/);
 assert.match(screen,/key:params\.pagamento==='1'/);
 assert.match(screen,/<View ref=\{paymentsRef\} collapsable=\{false\}><SessionPaymentsPanel/);
 assert.match(notes,/item\.type==='PAYMENT_REMINDER'\?\{id:destination\.id!,pagamento:'1'\}/);
 assert.match(page,/measureInWindow/);
});
