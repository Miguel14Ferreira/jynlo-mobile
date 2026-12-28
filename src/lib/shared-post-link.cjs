'use strict';
// Shared posts and games go through the API's share page: WhatsApp and other apps show a real
// preview (the post's picture and text, or the game's card) and people land on jynlosports.com.
const DOMAIN='https://jynlosports.com';
const SHARE_API='https://jynlosports.com/s'; // Render rewrites /s/* to the API's share page
function sharedPostLink(post){
 if(!post||typeof post!=='object')return DOMAIN;
 const id=post.type==='POST'?post.postId:post.sessionId;
 if(!Number.isSafeInteger(id)||id<=0)return DOMAIN;
 return SHARE_API+(post.type==='POST'?'/posts/':'/sessions/')+id;
}
module.exports={sharedPostLink};
