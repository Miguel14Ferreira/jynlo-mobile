'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const {showStripeNudge,STRIPE_NUDGE_SNOOZE_MS}=require('../src/lib/stripe-nudge.cjs');
const base={organiser:true,available:true,chargesEnabled:false,method:'MBWAY',pending:3,payOpen:true,snoozedUntil:null,now:1000};
test('sugere pagamentos na app só a quem anda a cobrar à mão',()=>{
 assert.equal(showStripeNudge(base),true);
 assert.equal(showStripeNudge({...base,method:'IN_PERSON'}),true);
 assert.equal(showStripeNudge({...base,method:'TRANSFER'}),true);
 assert.equal(showStripeNudge({...base,organiser:false}),false);
 assert.equal(showStripeNudge({...base,available:false}),false);
 assert.equal(showStripeNudge({...base,chargesEnabled:true}),false);
 assert.equal(showStripeNudge({...base,method:'ONLINE'}),false);
 assert.equal(showStripeNudge({...base,method:null}),false);
 assert.equal(showStripeNudge({...base,pending:2}),false);
 assert.equal(showStripeNudge({...base,payOpen:false}),false);
});
test('«Agora não» esconde durante 30 dias',()=>{
 assert.equal(STRIPE_NUDGE_SNOOZE_MS,30*86400000);
 assert.equal(showStripeNudge({...base,snoozedUntil:String(5000)}),false);
 assert.equal(showStripeNudge({...base,snoozedUntil:String(999)}),true);
});
test('aparece no painel do organizador e leva aos pagamentos na app',()=>{
 const panel=read('src/components/SessionPaymentsPanel.tsx'),nudge=read('src/components/StripeNudge.tsx');
 assert.match(panel,/<StripeNudge organiser available=\{!!online\?\.available\}/);
 assert.match(nudge,/router\.push\('\/online-payments'\)/);
 assert.match(nudge,/SecureStore\.setItemAsync\(STRIPE_NUDGE_KEY/);
 const {EN}=require('../src/lib/i18n-en.cjs'),{ES}=require('../src/lib/i18n-es.cjs');
 for(const k of [...nudge.matchAll(/t\('([^']+)'/g)].map(m=>m[1])){assert.ok(EN[k],'en: '+k);assert.ok(ES[k],'es: '+k);}
});
