'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
// expo-secure-store rejects keys with anything but letters, digits, ".", "-" and "_".
test('hidden feed preferences use a key SecureStore accepts',()=>{
 const s=fs.readFileSync(path.join(__dirname,'..','src/lib/feed-visibility-store.ts'),'utf8');
 const body=s.slice(s.indexOf('function storageKey'),s.indexOf('\n}',s.indexOf('function storageKey')));
 assert.doesNotMatch(body,/':'/);
 assert.match(body,/replace\(\/\[\^a-z0-9\._-\]\/g,'_'\)/);
 const key='jynlo.hidden-feed.v2.'+'Ana@Silva'.toLowerCase().replace(/[^a-z0-9._-]/g,'_')+'.'+3;
 assert.match(key,/^[A-Za-z0-9._-]+$/);
});

test('community table opens on the current season, like the website',()=>{
 const s=fs.readFileSync(path.join(__dirname,'..','app/communities/[id]/results.tsx'),'utf8');
 assert.match(s,/const current=next\.activeSeasonId\?\?next\.selectedSeasonId/);
 assert.match(s,/seasonId===null&&!seasonPicked\.current/);
});
