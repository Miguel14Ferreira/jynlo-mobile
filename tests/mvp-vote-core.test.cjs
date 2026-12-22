'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {mvpCardMode,chosenName}=require('../src/lib/mvp-vote-core.cjs');
const c=(u,n=u)=>({username:u,name:n,profilePicUrl:null});
const open=(o={})=>({sessionId:7,sport:'Futebol',gameDate:null,status:'OPEN',closesAt:null,canVote:true,answered:false,myChoice:null,candidates:[c('rui','Rui Costa'),c('joao')],votes:null,winners:[],...o});

test('Início: o MVP é opcional, aparece só enquanto o jogador não respondeu',()=>{
 assert.equal(mvpCardMode(open(),{feed:true}),'pick');
 assert.equal(mvpCardMode(open({answered:true,myChoice:'rui'}),{feed:true}),'hidden');
 assert.equal(mvpCardMode(open({answered:true,myChoice:'rui'}),{feed:true,thanked:true}),'thanks');
 assert.equal(mvpCardMode(null,{feed:true}),'hidden');
 assert.equal(mvpCardMode(open({status:'CLOSED',winners:[c('rui')]}),{feed:true}),'hidden');
});
test('Página do jogo: o meu voto, mudar voto e o resultado depois de fechar',()=>{
 assert.equal(mvpCardMode(open({answered:true,myChoice:'rui'})),'answered');
 assert.equal(mvpCardMode(open({answered:true,myChoice:'rui'}),{changing:true}),'pick');
 assert.equal(mvpCardMode(open({status:'CLOSED',canVote:false,candidates:[],winners:[c('rui')],votes:4})),'result');
 assert.equal(mvpCardMode(open({status:'CLOSED',canVote:false,candidates:[],winners:[]})),'hidden');
 assert.equal(mvpCardMode(open({status:'NOT_YET'})),'hidden');
 assert.equal(mvpCardMode(open({status:'UNAVAILABLE'})),'hidden');
 assert.equal(mvpCardMode(open({canVote:false})),'hidden','o organizador que não jogou não vota');
});
test('Mostra o nome de quem escolhi',()=>{
 assert.equal(chosenName(open({myChoice:'rui'})),'Rui Costa');
 assert.equal(chosenName(open({myChoice:'zeca'})),'zeca');
 assert.equal(chosenName(open()),'');
});
test('A app usa os mesmos endereços do servidor e põe o cartão no Início e no jogo',()=>{
 const api=fs.readFileSync(path.join(__dirname,'../src/lib/mvp-vote-api.ts'),'utf8');
 for(const p of ['/api/sessions/mvp/pending','/api/sessions/${sessionId}/mvp','/mvp/vote',"/mvp/skip"])assert.ok(api.includes(p),p);
 assert.match(fs.readFileSync(path.join(__dirname,'../src/features/home-up-next.tsx'),'utf8'),/<MvpVoteCard token=\{auth\.token\}\/>/);
 assert.match(fs.readFileSync(path.join(__dirname,'../app/sessions/[id].tsx'),'utf8'),/<MvpVoteCard token=\{auth\.token\} sessionId=\{id\}\/>/);
});
test('Textos do MVP traduzidos em inglês e espanhol',()=>{
 const en=require('../src/lib/i18n-en.cjs'),es=require('../src/lib/i18n-es.cjs');
 const pick=m=>m.EN||m.ES||m;
 const card=fs.readFileSync(path.join(__dirname,'../src/components/MvpVoteCard.tsx'),'utf8');
 const keys=[...card.matchAll(/t\('([^']+)'/g)].map(m=>m[1]);
 assert.ok(keys.length>8);
 for(const k of keys){assert.ok(pick(en)[k],'en: '+k);assert.ok(pick(es)[k],'es: '+k);}
});
