'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('weather comes from the server (IPMA) and always credits the source', ()=>{
  const api=read('src/lib/session-competition-api.ts');
  assert.match(api,/'\/api\/sessions\/'\+sessionId\+'\/weather'/);
  const view=read('src/components/SessionSummaryView.tsx');
  assert.match(view,/testID="session-weather"/);
  assert.match(view,/t\('Fonte: IPMA'\)/);
  assert.match(view,/https:\/\/www\.ipma\.pt/);
});

test('privacy policy names IPMA in every language', ()=>{
  const legal=read('src/lib/legal-content.ts');
  assert.equal((legal.match(/IPMA/g)||[]).length,3);
});
