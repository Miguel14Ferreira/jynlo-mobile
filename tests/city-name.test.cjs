'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {cityName}=require('../src/lib/city-name.cjs');
test('Cidades em inglês aparecem em português',()=>{
 assert.equal(cityName('Lisbon'),'Lisboa');assert.equal(cityName(' lisbon '),'Lisboa');assert.equal(cityName('Oporto'),'Porto');
 assert.equal(cityName('Odivelas'),'Odivelas');assert.equal(cityName(''),'');assert.equal(cityName(null),'');
});
