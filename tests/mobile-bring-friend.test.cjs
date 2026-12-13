'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');

test('players of an open public game with free places are asked to bring someone', ()=>{
  const s=fs.readFileSync(path.join(__dirname,'../src/components/SessionSummaryView.tsx'),'utf8');
  assert.match(s,/open&&s\.joined&&!owner&&s\.canSharePublicly&&!bringFriendHidden&&s\.maxParticipants>roster\.length/);
  assert.match(s,/testID="bring-friend"/);
  assert.match(s,/t\('Convidar amigos'\)/);
  assert.match(s,/setBringFriendHidden\(true\)/);
});

test('the new texts exist in English and Spanish', ()=>{
  for(const lang of ['en','es']){
    const d=require(`../src/lib/i18n-${lang}.cjs`);
    const m=d.default||d.messages||d;
    for(const k of ['Falta 1 jogador','Faltam {n} jogadores','Conheces alguém que queira jogar? Partilha o jogo.','Convidar amigos'])
      assert.ok(JSON.stringify(m).includes(JSON.stringify(k)),lang+': '+k);
  }
});
