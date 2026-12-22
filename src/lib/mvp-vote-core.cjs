'use strict';
/**
 * Optional «Quem foi o MVP?» after a game, offered like a tip prompt (vote or «Agora não").
 * Pure rules for what the card shows; the server decides who may vote and when.
 *  - feed: only an open vote this player has not answered (hidden afterwards, «Obrigado» after a vote);
 *  - game page: the picker, my vote with «Mudar voto», or the result once the vote closed.
 */
function mvpCardMode(vote,{feed=false,changing=false,thanked=false}={}){
 if(!vote||vote.status==='UNAVAILABLE'||vote.status==='NOT_YET')return 'hidden';
 if(feed&&thanked)return 'thanks';
 if(vote.status==='OPEN'&&vote.canVote){
  if(!vote.answered||changing)return Array.isArray(vote.candidates)&&vote.candidates.length?'pick':'hidden';
  return feed?'hidden':'answered';
 }
 if(!feed&&vote.status==='CLOSED'&&Array.isArray(vote.winners)&&vote.winners.length)return 'result';
 return 'hidden';
}
function chosenName(vote){
 if(!vote||!vote.myChoice)return '';
 const c=(vote.candidates||[]).find(x=>x.username===vote.myChoice);
 return c?c.name:vote.myChoice;
}
module.exports={mvpCardMode,chosenName};
