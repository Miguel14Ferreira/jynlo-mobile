'use strict';
const {tr}=require('./i18n-core.cjs');
/** Quick session competition result: report only actual team membership and outcome. */
function optionalStat(value,label){
 if(value===undefined||value===null||value==='')return null;
 const normalized=String(value).trim();
 if(!/^(?:0|[1-9][0-9]?)$/.test(normalized))
  throw Error(tr('{label} deve ser um número inteiro entre 0 e 99.',{label}));
 return Number(normalized);
}
function buildSessionCompetitionResult(outcome,players,sport=null,scoreA='',scoreB=''){
 if(!['A','B','DRAW'].includes(outcome))throw Error(tr('Escolhe Equipa A, Equipa B ou empate.'));
 if(!Array.isArray(players))throw Error(tr('A lista de jogadores não está disponível.'));
 const byName=new Set(),selected=[];
 let a=0,b=0;
 for(const player of players){
  if(!player?.selected)continue;
  const username=typeof player.username==='string'?player.username.trim():'';
  const team=player.team;
  const key=username.toLowerCase();
  if(!username||!['A','B'].includes(team)||byName.has(key))
    throw Error(tr('Verifica os jogadores e as equipas antes de registar o resultado.'));
  const goals=optionalStat(player.goals,tr('Golos'));
  const assists=optionalStat(player.assists,tr('Assistências'));
  if((goals!==null||assists!==null)&&sport!=='Futebol')
   throw Error(tr('Golos e assistências só podem ser registados em jogos de Futebol.'));
  byName.add(key);
  selected.push(goals!==null||assists!==null
   ?{username,team,...(goals!==null?{goals}:{}),...(assists!==null?{assists}:{})}
   :{username,team});
  if(team==='A')a++;else b++;
 }
 if(selected.length<2||selected.length>100||!a||!b)
  throw Error(tr('Seleciona pelo menos um jogador em cada equipa.'));
 const hasA=String(scoreA??'').trim().length>0;
 const hasB=String(scoreB??'').trim().length>0;
 if(hasA!==hasB)throw Error(tr('Preenche os dois resultados ou deixa os dois vazios.'));
 if(!hasA)return {outcome,players:selected};
 if(sport!=='Futebol')throw Error(tr('O marcador oficial só pode ser registado para Futebol.'));
 const aScore=optionalStat(scoreA,tr('Golos da Equipa A'));
 const bScore=optionalStat(scoreB,tr('Golos da Equipa B'));
 const winner=aScore===bScore?'DRAW':aScore>bScore?'A':'B';
 if(outcome!==winner)throw Error(tr('O vencedor ou empate não corresponde ao marcador.'));
 const goalsA=selected.filter(p=>p.team==='A').reduce((sum,p)=>sum+(p.goals||0),0);
 const goalsB=selected.filter(p=>p.team==='B').reduce((sum,p)=>sum+(p.goals||0),0);
 if(goalsA>aScore||goalsB>bScore)
  throw Error(tr('Os golos atribuídos aos jogadores excedem o marcador oficial.'));
 return {outcome,players:selected,scoreA:aScore,scoreB:bScore};
}
function editableCompetitionRoster(roster){
 if(!Array.isArray(roster))throw Error(tr('Não foi possível confirmar os jogadores inscritos.'));
 const seen=new Set();
 return roster.filter(p=>{
  const username=typeof p?.username==='string'?p.username.trim():'';
  // Players who confirmed through the WhatsApp link have no account (and no participant id):
  // they still count for the season under their name in the table.
  const guest=p?.guest===true&&/^guest:[1-9][0-9]*$/.test(username);
  if((!guest&&(!Number.isSafeInteger(p?.id)||p.id<=0))||!username||seen.has(username.toLowerCase())||
     ['NO_SHOW','LATE_CANCELLED'].includes(p.attendanceStatus))return false;
  seen.add(username.toLowerCase());return true;
 }).map(p=>({
  // A stable local key for guests: the negative guest id (accounts keep their participant id).
  id:p.guest===true?-Number(p.username.trim().slice(6)):p.id,username:p.username.trim(),
  label:p.guest===true?(typeof p.displayName==='string'&&p.displayName.trim()?p.displayName.trim():p.username.trim()):p.username.trim(),
  // Only server-persisted team assignments are trusted. Never invent teams.
  team:p.teamCode==='A'||p.teamCode==='B'?p.teamCode:null,
  selected:p.teamCode==='A'||p.teamCode==='B',
  goals:'',assists:''
 }));
}
/** An older backend may accept unknown JSON fields but silently drop stats.
 * Verify persisted player values before claiming they were recorded. */
function confirmedPlayerStatistics(payload,round){
 const reported=(payload?.players||[]).filter(p=>p.goals!==undefined||p.assists!==undefined);
 if(!reported.length)return true;
 if(!Array.isArray(round?.entries))return false;
 const byUsername=new Map();
 for(const entry of round.entries){
  if(typeof entry?.username==='string')byUsername.set(entry.username.toLowerCase(),entry);
 }
 // Rows of players without an account are keyed by table name on the server, not by "guest:<id>".
 return reported.filter(player=>!/^guest:/.test(player.username)).every(player=>{
  const actual=byUsername.get(player.username.toLowerCase());
  return actual&&
   (player.goals===undefined||actual.goals===player.goals)&&
   (player.assists===undefined||actual.assists===player.assists);
 });
}
function confirmedOfficialScore(payload,round){
 if(payload?.scoreA===undefined&&payload?.scoreB===undefined)return true;
 return round?.teamScore?.sideA===payload.scoreA&&round?.teamScore?.sideB===payload.scoreB;
}
/** "1:02:30", "25:40" or "95" (seconds) → seconds; '' → null; anything else → NaN. */
function parseDuration(value){
 const text=String(value??'').trim().replace(',','.');
 if(!text)return null;
 const parts=text.split(':');
 if(parts.length>3||parts.some(part=>!/^\d+(\.\d{1,3})?$/.test(part)))return NaN;
 const seconds=parts.reduce((total,part)=>total*60+Number(part),0);
 return seconds>0?Math.round(seconds*1000)/1000:NaN;
}
/** Sports recorded as a finishing order (same rule as the server for a game without event type). */
const NOT_RACE_WITHOUT_EVENT=new Set(['atletismo','snowboard']);
function isRaceGame(sport){
 const {sportFamily}=require('./competition-settings-core.cjs');
 const key=String(sport||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 return sportFamily(sport)==='race'&&!NOT_RACE_WITHOUT_EVENT.has(key);
}
/** Individual judged/scored/measured sports: a final placing (same lists as the server). */
const PLACEMENT=['Aeromodelismo','Aikido','Artes Marciais Chinesas','Bodyboard','Breaking','Dança Desportiva','Esqui Freestyle',
 'Ginástica','Ginástica Artística','Ginástica Rítmica','Natação Artística','Paraquedismo','Parkour','Patinagem Artística','Skate',
 'Snowboard','Stand Up Paddle','Surf','Trampolim','Bowling','Bridge','Golfe','Pesca Desportiva','Tiro','Tiro com Arco',
 'Apneia','Atletismo','Atividades Subaquáticas','Calistenia','Escalada','Esqui','Halterofilismo','Hipismo','Mergulho',
 'Patinagem','Powerlifting','Voo Livre'];
/** Activities: nobody wins, so a game has no result. */
const ACTIVITY=['Airsoft','Caminhada','Campismo','Ginásio','Montanhismo','Musculação','Pilates','Yoga'];
const normSport=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const PLACEMENT_SET=new Set(PLACEMENT.map(normSport)),ACTIVITY_SET=new Set(ACTIVITY.map(normSport));
/** teams = A/B/empate · race = order + optional time · placement = final placing · none = activities. */
function gameResultFormat(sport){
 if(isRaceGame(sport))return 'race';
 const key=normSport(sport);
 if(PLACEMENT_SET.has(key))return 'placement';
 if(ACTIVITY_SET.has(key))return 'none';
 return 'teams';
}
/** Race sports: finishing order of those who took part (1 = first) and an optional time each. */
function buildRaceResult(players){
 if(!Array.isArray(players))throw Error(tr('A lista de jogadores não está disponível.'));
 const seen=new Set(),out=[];
 for(const player of players){
  if(!player?.selected)continue;
  const username=typeof player.username==='string'?player.username.trim():'';
  if(!username||seen.has(username.toLowerCase()))throw Error(tr('Verifica os participantes antes de registar a classificação.'));
  const time=parseDuration(player.time);
  if(time!==null&&Number.isNaN(time))throw Error(tr('O tempo de {user} tem de ser como 25:40 ou 1:02:30.',{user:player.label||username}));
  seen.add(username.toLowerCase());
  out.push({username,position:out.length+1,elapsedSeconds:time});
 }
 if(!out.length||out.length>100)throw Error(tr('Indica pelo menos um participante.'));
 return {outcome:null,players:out};
}
module.exports={buildSessionCompetitionResult,editableCompetitionRoster,optionalStat,confirmedPlayerStatistics,confirmedOfficialScore,
 parseDuration,isRaceGame,buildRaceResult,gameResultFormat};
