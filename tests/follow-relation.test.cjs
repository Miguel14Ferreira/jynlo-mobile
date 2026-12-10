const test=require('node:test');const assert=require('node:assert');
const {relationState,RELATION_LABEL}=require('../src/lib/follow-relation-core.cjs');
test('one relationship state for every pair of people',()=>{
 const s=o=>({followedByMe:false,followsMe:false,...o});
 assert.equal(relationState(s({})),'follow');
 assert.equal(relationState(s({privateProfile:true})),'askToFollow');
 assert.equal(relationState(s({followsMe:true})),'followBack');
 assert.equal(relationState(s({followedByMe:true})),'following');
 assert.equal(relationState(s({followedByMe:true,followsMe:true})),'friends');
 assert.equal(relationState(s({followedByMe:true}),true),'friends');
 assert.equal(relationState(s({requestPending:true})),'requested');
 assert.equal(relationState(null),'follow');
 assert.equal(RELATION_LABEL.friends,'A seguir ✓');
});
