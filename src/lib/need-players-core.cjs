'use strict';
/**
 * «Precisam de ti»: open games about to happen that are only a few players short.
 * Soonest first, then fewest missing; never games I'm already in, full, cancelled or past.
 */
function pickNeedPlayers(sessions,now=Date.now(),limit=6){
 return (Array.isArray(sessions)?sessions:[]).filter(s=>{
  if(!s||s.joinedByViewer||s.joined||s.status==='CANCELLED'||s.status==='COMPLETED'||s.status==='FULL')return false;
  const when=Date.parse(s.gameDate);if(!Number.isFinite(when)||when<now+30*60000||when>now+72*3600000)return false;
  const missing=(s.maxParticipants||0)-(s.participantCount||0);
  return missing>=1&&missing<=4;
 }).sort((a,b)=>Date.parse(a.gameDate)-Date.parse(b.gameDate)||
   ((a.maxParticipants-a.participantCount)-(b.maxParticipants-b.participantCount))).slice(0,limit);
}
module.exports={pickNeedPlayers};
