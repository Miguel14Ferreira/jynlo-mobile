'use strict';
const test=require('node:test');const assert=require('node:assert');
const {deviceAbroad,shiftToPortugal}=require('../src/lib/portugal-display.cjs');
const {toDateTime}=require('../src/lib/session-details-edit-core.cjs');
const {formatSessionLocalDateTime}=require('../src/lib/session-create-core.cjs');
test('only clocks outside Portugal count as abroad',()=>{
 assert.equal(deviceAbroad('Europe/Lisbon'),false);
 assert.equal(deviceAbroad('Atlantic/Madeira'),false);
 assert.equal(deviceAbroad('Atlantic/Azores'),false);
 assert.equal(deviceAbroad('America/Sao_Paulo'),true);
});
test('a shifted date reads Lisbon clock time',()=>{
 const d=shiftToPortugal(new Date(Date.parse('2026-07-10T18:30:00Z')));
 assert.equal(d.getHours(),19);assert.equal(d.getMinutes(),30);
});
test('editing a game reads and writes the game\'s own clock',()=>{
 assert.equal(formatSessionLocalDateTime('2026-07-10T18:00:00.000Z'),'2026-07-10 19:00');
 assert.equal(toDateTime('2026-07-10','19:00'),'2026-07-10T18:00:00.000Z');
 assert.equal(toDateTime('2026-12-10','19:00','Atlantic/Azores'),'2026-12-10T20:00:00.000Z');
 assert.throws(()=>toDateTime('2026-02-30','19:00'));
});
