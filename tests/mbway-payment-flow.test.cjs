const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');
test('MB WAY payments: open the app directly on Android, «Não recebi» and confirm-claimed',()=>{
 const panel=fs.readFileSync('src/components/SessionPaymentsPanel.tsx','utf8');
 const api=fs.readFileSync('src/lib/session-payments-api.ts','utf8');
 const cfg=fs.readFileSync('app.config.js','utf8');
 const plugin=fs.readFileSync('plugins/with-mbway-query.js','utf8');
 const mbway=fs.readFileSync('src/lib/mbway.ts','utf8');
 assert.match(panel,/copyNumberAndOpenMbway\(phoneNumber\)/);
 assert.match(mbway,/startActivityAsync\('android\.intent\.action\.MAIN',\{packageName:'pt\.sibs\.android\.mbway'/);
 assert.match(mbway,/market:\/\/details\?id=pt\.sibs\.android\.mbway/,'falls back to the Play Store');
 assert.match(panel,/notReceivedPayment\(sessionId,player\.username,token\)/);
 assert.match(panel,/Confirmar os que dizem que pagaram/);
 assert.match(panel,/Dividir conta/);
 assert.match(api,/\/not-received'/);
 assert.match(cfg,/with-mbway-query/);
 assert.match(plugin,/pt\.sibs\.android\.mbway/);
});
