const test=require('node:test');const assert=require('node:assert');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
test('sharing a post links the post itself and shows as a card in the chat (same as the website)',()=>{
 const api=read('src/lib/social-feed-api.ts');
 assert.match(api,/sharedPostUrl=\(postId:number\)=>'https:\/\/jynlosports\.com\/posts\/'\+postId/);
 assert.match(api,/item\.postId\?sharedPostUrl\(item\.postId\)/);
 assert.match(read('app/messages/[peer].tsx'),/<ChatPostCard text=\{m\.text\} token=\{auth\.token\}\/>/);
 assert.match(read('src/components/ChatPostCard.tsx'),/pathname:'\/posts\/\[postId\]'/);
});
