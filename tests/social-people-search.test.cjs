const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');
const src=fs.readFileSync('src/components/SocialPeopleList.tsx','utf8');
const body=src.match(/const fold=[\s\S]*?export function filterPeople[\s\S]*?\n}\n/)[0]
 .replace('export function filterPeople(people:SocialPerson[],query:string):SocialPerson[]','function filterPeople(people,query)')
 .replace('(value:string|null|undefined)','(value)');
const filterPeople=new Function(body+'return filterPeople;')();
const people=[{username:'rui_v',nickname:'Rui',fullName:'Rui Varela'},{username:'mariaj',nickname:null,fullName:'Maria João'},{username:'zé',fullName:'José Lopes'}];
test('search in a followers list by name, nickname or @username, ignoring accents',()=>{
 assert.equal(filterPeople(people,'').length,3);
 assert.deepEqual(filterPeople(people,'varela').map(p=>p.username),['rui_v']);
 assert.deepEqual(filterPeople(people,'@MARIA').map(p=>p.username),['mariaj']);
 assert.deepEqual(filterPeople(people,'joao').map(p=>p.username),['mariaj']);
 assert.deepEqual(filterPeople(people,'jose').map(p=>p.username),['zé']);
 assert.equal(filterPeople(people,'xyz').length,0);
 assert.match(src,/search-outline/);
});
