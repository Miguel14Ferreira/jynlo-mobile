'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {sortRowsBy,nextSort,winRate}=require('../src/lib/list-sort.cjs');
test('standings list sorts by a field, reverses on a second tap, keeps empty values last',()=>{
 const rows=[{n:'Ana',wins:2,best:3},{n:'Rui',wins:5,best:null},{n:'Tó',wins:1,best:1}];
 const get=(r,k)=>k==='bestFinish'?r.best:r[k];
 assert.deepEqual(sortRowsBy(rows,null,get).map(r=>r.n),['Ana','Rui','Tó']);
 const wins=nextSort(null,'wins');
 assert.equal(wins.dir,'desc');
 assert.deepEqual(sortRowsBy(rows,wins,get).map(r=>r.n),['Rui','Ana','Tó']);
 assert.deepEqual(sortRowsBy(rows,nextSort(wins,'wins'),get).map(r=>r.n),['Tó','Ana','Rui']);
 const best=nextSort(wins,'bestFinish');
 assert.equal(best.dir,'asc');
 assert.deepEqual(sortRowsBy(rows,best,get).map(r=>r.n),['Tó','Ana','Rui']);
 assert.equal(winRate(7,12),58);assert.equal(winRate(0,0),0);
});
test('community results list has sort buttons for every sport',()=>{
 const src=require('node:fs').readFileSync(__dirname+'/../app/communities/[id]/results.tsx','utf8');
 assert.match(src,/sortRows\(.tab:.\+tab\.key,tab\.rows\)/);
 assert.match(src,/kind==='racket'/);
});
