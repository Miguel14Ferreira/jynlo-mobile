'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('MFA screen counts down, locks the field when the code expires and only then offers «Tentar novamente»',()=>{
 const s=read('app/mfa.tsx');
 assert.match(s,/const expired=!!auth\.challengeId&&expiresAt!==null&&now>=expiresAt/);
 assert.match(s,/editable=\{!expired\}/);
 assert.match(s,/disabled=\{busy\|\|expired\|\|code\.trim\(\)\.length!==6/);
 assert.match(s,/\{expired\|\|\(expiresAt===null&&auth\.challengeId\)\?<Button title=\{secondsUntilResend>0\?t\('Tentar novamente/);
 assert.match(s,/t\('O código expira em \{a\}',\{a:countdown\}\)/);
 const a=read('src/lib/auth.tsx');
 assert.match(a,/setChallengeExpiresAt\(response\.challengeExpiresAt\?\?null\)/);
});
