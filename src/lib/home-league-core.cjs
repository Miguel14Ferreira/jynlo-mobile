'use strict';
/**
 * «A tua liga» on Início: from the standings of the player's communities, pick the
 * one where the player actually has games and the best position. Read-only; nothing
 * is inferred — only what the community's own table says.
 */
const same=(a,b)=>String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase();
function pickMyLeague(items,username){
 if(!username||!Array.isArray(items))return null;
 let best=null;
 for(const item of items){
  const rows=Array.isArray(item?.standings)?item.standings:[];
  const mine=rows.find(r=>same(r?.username,username));
  if(!mine||!(Number(mine.games)>0)||!(Number(mine.position)>0))continue;
  const above=rows.find(r=>Number(r?.position)===Number(mine.position)-1)||null;
  const leader=rows.find(r=>Number(r?.position)===1)||null;
  const card={communityId:item.communityId,communityName:String(item.communityName||''),position:Number(mine.position),total:rows.length,
   points:Number(mine.points)||0,games:Number(mine.games)||0,wins:Number(mine.wins)||0,
   gapAbove:above?Math.max(0,(Number(above.points)||0)-(Number(mine.points)||0)):null,
   aboveName:above?String(above.fullName||above.username||''):null,leaderPoints:leader?Number(leader.points)||0:null};
  if(!best||card.position<best.position||(card.position===best.position&&card.games>best.games))best=card;
 }
 return best;
}
module.exports={pickMyLeague};
