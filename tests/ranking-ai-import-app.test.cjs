const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('AI standings import: visible button for managers and PDF support, like the site',()=>{
 const results=fs.readFileSync('app/communities/[id]/results.tsx','utf8');
 assert.match(results,/\{aiImport\?<Button title=\{t\('Importar classificação com IA'\)\}/);
 assert.match(results,/rankingImageAvailable\(auth\.token\)/);
 const settings=fs.readFileSync('app/communities/[id]/competition-settings.tsx','utf8');
 assert.match(settings,/type:\['application\/pdf'\]/);
 assert.match(settings,/readPhoto\('pdf'\)/);
});
