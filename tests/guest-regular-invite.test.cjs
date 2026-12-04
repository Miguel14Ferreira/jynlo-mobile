'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
test('Convidado habitual (3+ jogos) recebe convite para criar conta, sem bloquear a página',()=>{
 const src=fs.readFileSync(path.join(__dirname,'../src/components/GuestSessionRSVP.tsx'),'utf8');
 assert.match(src,/guest-requests\/history/);
 assert.match(src,/if\(games<3\)return null;/);
 assert.match(src,/\.catch\(\(\)=>\{\}\)/);
 assert.match(src,/pathname:'\/login',params:\{intent:'signup'\}/);
});
