const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');
test('organisers see how each payment option works where they choose it',()=>{
 const guide=fs.readFileSync('src/components/PaymentMethodGuide.tsx','utf8');
 for(const f of ['app/sessions/create.tsx','app/sessions/[id]/edit.tsx','src/components/SessionPaymentsPanel.tsx'])
  assert.match(fs.readFileSync(f,'utf8'),/<PaymentMethodGuide method=/,f);
 assert.match(guide,/1,5% \+ 0,25 € por pagamento/);
 assert.match(guide,/cerca de 7 dias úteis/);
 assert.match(guide,/Tens de confirmar tu quem pagou/);
 assert.equal((guide.match(/\{method:'/g)||[]).length,4,'four options compared');
});
