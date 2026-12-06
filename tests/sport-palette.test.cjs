const test=require('node:test');const assert=require('node:assert/strict');
const {sportColor}=require('../src/lib/theme-color-core.cjs');
test('sport palette: teal accents become grass green, blue-teal darks green-black, other hues and muted greys stay calm',()=>{
 assert.equal(sportColor('#22DFCB'),'#1ECF5F');
 assert.equal(sportColor('#051824'),'#0F1A15');
 assert.equal(sportColor('#EAC081'),'#EAC081');
 assert.equal(sportColor('#FF7797'),'#FF7797');
 assert.equal(sportColor('#A6C6CD'),'#AFC4B6');
});
