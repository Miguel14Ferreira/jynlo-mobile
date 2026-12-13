'use strict';
/**
 * Orders comments as threads: each top-level comment followed by its replies
 * (oldest first). A reply whose parent is gone is shown as a top-level comment.
 * @template {{id:number,parentId?:number|null}} C
 * @param {C[]} comments in chronological order
 * @returns {Array<C & {isReply:boolean}>}
 */
function threadComments(comments){
  const list=Array.isArray(comments)?comments:[];
  const ids=new Set(list.map(c=>c&&c.id));
  const replies=new Map();
  const tops=[];
  for(const c of list){
    if(!c)continue;
    const parent=Number.isSafeInteger(c.parentId)&&c.parentId>0&&ids.has(c.parentId)?c.parentId:null;
    if(parent===null)tops.push(c);
    else{if(!replies.has(parent))replies.set(parent,[]);replies.get(parent).push(c);}
  }
  const out=[];
  for(const top of tops){
    out.push({...top,isReply:false});
    for(const r of replies.get(top.id)||[])out.push({...r,isReply:true});
  }
  return out;
}
module.exports={threadComments};
