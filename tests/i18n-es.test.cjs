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
test('espanhol: telemóvel em espanhol começa em espanhol; a escolha guardada manda',()=>{
 assert.equal(pickLanguage(null,'es-ES'),'es');
 assert.equal(pickLanguage('pt','es-ES'),'pt');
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
test('espanhol: textos legais completos e no seletor de idioma',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const src=fs.readFileSync(path.join(__dirname,'../src/lib/legal-content.ts'),'utf8');
 assert.match(src,/language==='es'\?COPY_ES/);
 for(const k of ['privacy.rights.text','terms.eligibility.text','delete.support.text'])assert.ok(src.includes('"'+k+'": "'),k);
 assert.match(src,/edad mínima de 18 años/);
 const sw=fs.readFileSync(path.join(__dirname,'../src/components/LanguageSwitch.tsx'),'utf8');
 assert.match(sw,/\{value:'es',label:'Español'\}/);
});
test('emails no idioma da app: a app envia o idioma no registo e sempre que muda',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const layout=fs.readFileSync(path.join(__dirname,'../app/_layout.tsx'),'utf8');
 assert.match(layout,/<ProfileLanguageSync\/>/);
 assert.match(layout,/request\('\/api\/profile-language\/me',\{token:auth\.token,method:'PUT',body:\{language\}\}\)/);
 const register=fs.readFileSync(path.join(__dirname,'../app/register.tsx'),'utf8');
 assert.match(register,/language:currentLanguage\(\)/);
});
test('botão do Facebook mantém as cores da marca em todos os temas',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const login=fs.readFileSync(path.join(__dirname,'../app/login.tsx'),'utf8');
 assert.match(login,/facebookButton:\{backgroundColor:'#1877F2'\}/);
 assert.match(login,/<Path fill="#FFFFFF"/);
 assert.doesNotMatch(login,/tc\('#1877F2'\)/);
});
