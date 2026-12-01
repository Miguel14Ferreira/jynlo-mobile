'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {confirmedSocialMediaReceipt}=require('../src/lib/social-upload-receipt.cjs');
test('community feed photo posts are confirmed by their entry id (they have no postId)',()=>{
 assert.equal(confirmedSocialMediaReceipt({id:42,communityId:7,imageUrl:'/media/community/a.jpg',extraMedia:[]},['image/jpeg'],false),true);
 assert.equal(confirmedSocialMediaReceipt({postId:5,imageUrl:'/media/p.jpg'},['image/jpeg'],false),true);
 assert.equal(confirmedSocialMediaReceipt({id:42,imageUrl:null},['image/jpeg'],false),false);
});
