'use strict';
const {tr}=require('./i18n-core.cjs');

/** Mirror the web attendance digest: one compact activity per session, not
 * one social post per participant. Use only already-authorized feed items.
 * Never synthesize extra participants or fetch private attendance rosters.
 */
function attendanceDigest(items,currentUsername) {
 const bySession=new Map();
 const current=String(currentUsername||'').trim().toLowerCase();
 for(const item of items||[]){
  if(item?.type!=='SESSION_ATTENDED'||!Number.isSafeInteger(item.sessionId)||item.sessionId<=0)continue;
  let row=bySession.get(item.sessionId);
  if(!row){
   row={sessionId:item.sessionId,item,count:0,ownActivity:null,usernames:new Set()};
   bySession.set(item.sessionId,row);
  }
  const username=String(item.authorUsername||'').trim().toLowerCase();
  if(username)row.usernames.add(username);
  if(username&&username===current)row.ownActivity=item;
 }
 return [...bySession.values()].map(row=>({
  sessionId:row.sessionId,
  item:row.item,
  count:row.usernames.size,
  ownActivity:row.ownActivity
 }));
}
function isDigestAttendance(item) {
 return item?.type==='SESSION_ATTENDED' && Number.isSafeInteger(item.sessionId)&&item.sessionId>0;
}
function attendanceTitle(group){
 const representative=group.ownActivity||group.item;
 const name=representative.authorDisplayName||representative.authorUsername||tr('Alguém');
 const sport=group.item.sport||'desporto';
 return group.count>1
  ? `${name} e mais ${group.count-1} participaram num jogo de ${sport}`
  : `${name} participou num jogo de ${sport}`;
}
/**
 * The recorded result of the person the row is about (public games only, sent by the server):
 * «Miguel ganhou 5–3» (score only when typed), plus «⭐ MVP». Empty when there is no result.
 */
function attendanceResult(group){
 const item=group?.ownActivity||group?.item;
 if(!item||!['WIN','DRAW','LOSS'].includes(item.resultOutcome))return '';
 const name=item.authorDisplayName||item.authorUsername||tr('Alguém');
 const a=item.resultScoreFor,b=item.resultScoreAgainst;
 const scored=Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&a>=0&&b>=0;
 const key=item.resultOutcome==='WIN'?(scored?'{name} ganhou {a}–{b}':'{name} ganhou')
  :item.resultOutcome==='DRAW'?(scored?'{name} empatou {a}–{b}':'{name} empatou')
  :(scored?'{name} perdeu {a}–{b}':'{name} perdeu');
 const text=tr(key,{name,a:scored?a:'',b:scored?b:''});
 return item.resultMvp===true?text+' · '+tr('⭐ MVP'):text;
}
module.exports={attendanceDigest,isDigestAttendance,attendanceTitle,attendanceResult};
