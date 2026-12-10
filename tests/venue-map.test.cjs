'use strict';
const test=require('node:test');
const assert=require('node:assert');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../src/lib/venue-map-api.ts'),'utf8');
const map=fs.readFileSync(path.join(__dirname,'../src/components/OsmSessionMap.tsx'),'utf8');

test('venue map keeps the requested area within the server limits (same as the web)',()=>{
 assert.match(src,/maxLat-minLat>24/);
 assert.match(src,/maxLon-minLon>39/);
 assert.match(src,/ALL_VENUES_ZOOM=10/);
});
test('map shows Tudo | Jogos | Recintos and venue actions like the web',()=>{
 for(const s of ["'Tudo'","'Jogos'","'Recintos'","'Criar jogo aqui'","'Reservas na Jynlo'"])assert.ok(map.includes(s),s);
 assert.match(map,/pathname:'\/sessions\/create',params:\{venueId/);
 assert.match(map,/bookableOnly|zoomedOut/);
});
