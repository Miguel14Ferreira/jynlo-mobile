'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {pickLanguage,translate,placeholders,localeTag}=require('../src/lib/i18n-core.cjs');
const {EN}=require('../src/lib/i18n-en.cjs');
const {ES}=require('../src/lib/i18n-es.cjs');
const {sportName}=require('../src/lib/sport-names.cjs');

test('espanhol: os marcadores {x} são os mesmos do português',()=>{
 const broken=Object.entries(ES).filter(([k,v])=>{const pt=k.includes('::')?k.slice(k.indexOf('::')+2):k;return placeholders(pt).join()!==placeholders(v).join();});
 assert.deepEqual(broken,[]);
});
test('espanhol: cobre todas as chaves já traduzidas para inglês',()=>{
 const missing=Object.keys(EN).filter(k=>!Object.prototype.hasOwnProperty.call(ES,k));
 assert.deepEqual(missing,[]);
});
test('espanhol: só com escolha guardada (ainda não é sugerido pelo telemóvel)',()=>{
 assert.equal(pickLanguage(null,'es-ES'),'en');
 assert.equal(pickLanguage('es','pt-PT'),'es');
 assert.equal(localeTag('es'),'es-ES');
});
test('espanhol: traduz, recorre ao inglês e depois ao português',()=>{
 assert.equal(translate(ES,'es','Cancelar'),ES['Cancelar']);
 assert.equal(translate({},'es','Cancelar',undefined,EN),EN['Cancelar']);
 assert.equal(translate(ES,'es','Texto inexistente {n}',{n:2},EN),'Texto inexistente 2');
 assert.equal(translate(ES,'es','dia::seg'),'lun');
 assert.equal(translate(ES,'pt','Cancelar'),'Cancelar');
});
test('espanhol: nomes de modalidades',()=>{
 assert.equal(sportName('Futebol','es'),ES['Futebol']??'Football');
 assert.notEqual(sportName('Futebol','es'),'Futebol');
});
