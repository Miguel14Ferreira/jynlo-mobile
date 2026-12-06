const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
test('the caller hears a ringback tone until the other person answers',()=>{
 const root=path.join(__dirname,'..');
 assert.ok(fs.statSync(path.join(root,'assets/sounds/ringback.wav')).size>1000);
 const src=fs.readFileSync(path.join(root,'src/features/direct-call-screen.tsx'),'utf8');
 assert.match(src,/useAudioPlayer\(require\('\.\.\/\.\.\/assets\/sounds\/ringback\.wav'\)\)/);
 assert.match(src,/const ringing=!!session&&!connectedToPeer;/);
 assert.match(src,/if\(ringing\)\{ringback\.loop=true;[^}]*ringback\.play\(\);\}\s*else ringback\.pause\(\);/);
});
