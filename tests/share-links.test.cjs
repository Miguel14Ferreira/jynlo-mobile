const test=require('node:test');const assert=require('node:assert/strict');
const {sessionShareUrl,communityShareUrl}=require('../src/lib/share-links.cjs');
test('shared games and communities use the preview card page',()=>{
  assert.equal(sessionShareUrl(12),'https://jynlosports.com/s/sessions/12');
  assert.equal(communityShareUrl('4'),'https://jynlosports.com/s/communities/4');
  assert.throws(()=>sessionShareUrl('1/../x'));
});
