'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('dicas da Stripe antes de abrir o registo (como a Stripe recomendou)',()=>{
 const tips=read('src/components/StripeOnboardingTips.tsx');
 assert.match(tips,/«Individual»/);
 assert.match(tips,/angariação de fundos ou apostas/);
 assert.match(tips,/Clipboard\.setStringAsync/);
 assert.match(read('app/online-payments.tsx'),/<StripeOnboardingTips\/>/);
 assert.match(read('src/components/OnlinePaymentChoice.tsx'),/<StripeOnboardingTips\/>/);
});
test('textos das dicas traduzidos em inglês e espanhol',()=>{
 const {EN}=require('../src/lib/i18n-en.cjs'),{ES}=require('../src/lib/i18n-es.cjs');
 const src=read('src/components/StripeOnboardingTips.tsx');
 const keys=[...src.matchAll(/t\('([^']+)'\)/g)].map(m=>m[1]);
 keys.push(src.match(/STRIPE_ACTIVITY_TEXT='([^']+)'/)[1]);
 assert.ok(keys.length>=8);
 for(const k of keys){assert.ok(EN[k],'en: '+k);assert.ok(ES[k],'es: '+k);}
});
