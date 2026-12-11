'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {gameRecapMessage} = require('../src/lib/session-result-share.cjs');

const base = {id: 42, sport: 'Futebol', gameDate: '2026-11-28T19:00:00Z', place: 'Colégio Pio XII', status: 'OPEN',
  participantCount: 10, score: {a: 5, b: 3}, goals: 8};

test('game recap sums up the game without naming anyone', () => {
  const m = gameRecapMessage(base, 'pt-PT', Date.parse('2026-12-11T12:00:00Z'));
  assert.match(m, /Futebol/);
  assert.match(m, /Colégio Pio XII/);
  assert.match(m, /5 — 3/);
  assert.match(m, /8 golos/);
  assert.match(m, /https:\/\/jynlosports\.com\/sessions\/42/);
});

test('game recap uses the winner when no score, and is hidden before/without a result', () => {
  const now = Date.parse('2026-12-11T12:00:00Z');
  assert.match(gameRecapMessage({...base, score: null, outcome: 'B'}, 'pt-PT', now), /Equipa B/);
  assert.equal(gameRecapMessage({...base, status: 'CANCELLED'}, 'pt-PT', now), null);
  assert.equal(gameRecapMessage({...base, gameDate: '2999-01-01T10:00:00Z'}, 'pt-PT', now), null);
  assert.equal(gameRecapMessage({...base, score: null, outcome: null}, 'pt-PT', now), null);
});

test('summary view offers the recap only to players and the organiser', () => {
  const src = fs.readFileSync(path.join(__dirname, '../src/components/SessionSummaryView.tsx'), 'utf8');
  assert.match(src, /\(s\.joined\|\|owner\)&&recap\?<Button secondary title=\{t\('Partilhar resumo do jogo'\)\}/);
});
