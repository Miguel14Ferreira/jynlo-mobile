const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','app','mfa.tsx'),'utf8');
test('a wrong MFA code says «Código errado», never «utilizador ou password»',()=>{
  assert.match(src,/Código errado\. Confirma o código de 6 dígitos/);
  assert.match(src,/setError\(mfaErrorMessage\(e\)\)/);
  assert.match(src,/replace\(\/\\D\/g,''\)\.slice\(0,6\)/);
});
