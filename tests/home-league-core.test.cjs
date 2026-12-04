'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {pickMyLeague}=require('../src/lib/home-league-core.cjs');
const row=(position,username,points,games=3)=>({position,username,fullName:username,points,games,wins:1});
test('A tua liga mostra a melhor posição real do jogador e a distância para o lugar acima',()=>{
 const r=pickMyLeague([
  {communityId:1,communityName:'A',standings:[row(1,'ana',12),row(2,'rui',9),row(3,'tiago',7)]},
  {communityId:2,communityName:'B',standings:[row(1,'zé',10),row(2,'Tiago',8)]},
 ],'tiago');
 assert.equal(r.communityId,2);assert.equal(r.position,2);assert.equal(r.total,2);assert.equal(r.gapAbove,2);assert.equal(r.aboveName,'zé');
});
test('Sem jogos ou sem estar na tabela, não inventa liga',()=>{
 assert.equal(pickMyLeague([{communityId:1,communityName:'A',standings:[row(1,'tiago',0,0)]}],'tiago'),null);
 assert.equal(pickMyLeague([{communityId:1,communityName:'A',standings:[row(1,'ana',3)]}],'tiago'),null);
 assert.equal(pickMyLeague([],null),null);
});
test('Quem lidera não tem distância para o lugar acima',()=>{
 const r=pickMyLeague([{communityId:1,communityName:'A',standings:[row(1,'tiago',12),row(2,'ana',9)]}],'tiago');
 assert.equal(r.position,1);assert.equal(r.gapAbove,null);
});
