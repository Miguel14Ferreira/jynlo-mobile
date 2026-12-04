'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {standingTabs}=require('../src/lib/community-season-core.cjs');
test('Classificação por modalidade mantém a foto da conta associada',()=>{
 const tabs=standingTabs({sportStandings:[{sport:'FUTEBOL',standings:[
  {position:1,username:'TMF14',fullName:'Ferreirinha',profilePicUrl:'/uploads/p.jpg',games:3,wins:2,draws:0,losses:1,points:6},
  {position:2,username:null,fullName:'Mestre',games:3,wins:1,draws:0,losses:2,points:3}]}]});
 const rows=tabs.flatMap(t=>t.rows);
 assert.ok(rows.length>0);
 assert.equal(rows.find(r=>r.username==='TMF14')?.profilePicUrl,'/uploads/p.jpg');
 assert.equal(rows.find(r=>r.fullName==='Mestre')?.profilePicUrl,null);
});
