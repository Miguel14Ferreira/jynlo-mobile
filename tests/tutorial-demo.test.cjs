'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {makeStore}=require('../src/lib/community-core.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('tutorial community exists only in the tutorial store, with fictitious members',()=>{
 assert.equal(makeStore().mine('Miguel').length,0);
 assert.throws(()=>makeStore().get(77,'Miguel'));
 const store=makeStore({tutorial:true});
 const [pio]=store.mine('Miguel');
 assert.equal(pio.id,77);assert.equal(pio.name,'Colegio Pio');assert.equal(pio.myRole,'OWNER');
 assert.equal(pio.memberCount,10);assert.deepEqual(pio.sports,['Futsal']);
 assert.equal(pio.habitualAddress,'Pavilhão do Colégio Pio');
});

test('tutorial flag needs the isolated demo build and never a real API',()=>{
 const api=read('src/lib/api.ts');
 assert.match(api,/export const TUTORIAL = STORE_SHOTS && process\.env\.EXPO_PUBLIC_JYNLO_TUTORIAL === '1';/);
 assert.match(api,/export const STORE_SHOTS = DEMO_MODE &&/);
 const create=read('src/lib/session-create-api.ts');
 assert.match(create,/if\(DEMO_MODE&&TUTORIAL\)return demoCreate\(payload,username\);\n if\(DEMO_MODE\)throw/);
 const demo=read('src/lib/demo.ts');
 assert.match(demo,/if\(!TUTORIAL_DEMO\)throw new Error/);
 const pay=read('src/lib/session-payments-api.ts');
 for(const fn of ['sessionPayments','setPaymentMethod','claimPayment','startOnlinePayment','onlinePaymentStatus','freeGameProgress','remindUnpaid'])
  assert.match(pay,new RegExp('export const '+fn+'=[^\\n]*\\n?[^\\n]*DEMO_MODE&&TUTORIAL'),fn);
 // Tutorial payments are automatic (in the app) and never open Stripe.
 assert.match(pay,/tutorialPaid\.add\(base\(id\)\?id:id\),\{url:''\}/);
});

test('tutorial teams use the community results, only in the tutorial build',()=>{
 const demo=read('src/lib/demo.ts');
 assert.match(demo,/export function demoTeamSuggestion\(id:number,source:string\):SessionTeamSuggestion\{\n  if\(!TUTORIAL_DEMO\)throw/);
 const api=read('src/lib/api.ts');
 assert.match(api,/if\(TUTORIAL&&Number\.isSafeInteger\(id\)\)return demoTeamSuggestion\(id,source\);/);
 assert.match(api,/if\(TUTORIAL&&Number\.isSafeInteger\(id\)\)return demoConfirmTeams\(id,source\);/);
});
