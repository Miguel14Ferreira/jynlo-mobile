'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {sportIconName}=require('../src/lib/sport-icon-core.cjs');
test('Cada desporto tem um ícone desenhado (sem emoji)',()=>{
 assert.equal(sportIconName('Futebol'),'soccer');assert.equal(sportIconName('Futsal'),'soccer');
 assert.equal(sportIconName('Futebol Americano'),'football');assert.equal(sportIconName('Ténis de mesa'),'table-tennis');
 assert.equal(sportIconName('Padel'),'tennis');assert.equal(sportIconName('Karting'),'go-kart');assert.equal(sportIconName('Natação'),'swim');
 assert.equal(sportIconName('Voleibol de Praia'),'volleyball');assert.equal(sportIconName('Modalidade nova'),'trophy-outline');
});
