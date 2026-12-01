import {DEMO_MODE,request} from './api';
import type {JynloTournament,JynloTournamentPage,TournamentTable,TeamStandingRow,IndividualStandingRow} from './types';
import {classificationKind,validTournamentId} from './competition-core.cjs';
import {communityDetails,myCommunities} from './community-api';

const good=(id:number)=>validTournamentId(id);
const base=(communityId:number,tournamentId?:number)=>`/api/communities/${good(communityId)}/tournaments`+(tournamentId?`/${good(tournamentId)}`:'');
const demoFootball:JynloTournament={id:940001,name:'Taça das Futeboladas',sport:'Futebol',entryType:'TEAM',format:'GROUP_KNOCKOUT',status:'IN_PROGRESS',createdAt:new Date().toISOString()};
const demoSwimming:JynloTournament={id:940003,name:'100 metros livres',sport:'Natação',entryType:'INDIVIDUAL',scoringMode:'SWIM_BEST_TIME',eventType:'SWIMMING',eventDiscipline:'100m livres',format:'LEAGUE',status:'IN_PROGRESS',createdAt:new Date().toISOString()};
const demoLongJump:JynloTournament={id:940004,name:'Salto em comprimento',sport:'Atletismo',entryType:'INDIVIDUAL',scoringMode:'FIELD_BEST_MARK',eventType:'LONG_JUMP',eventDiscipline:'Comprimento',format:'LEAGUE',status:'IN_PROGRESS',createdAt:new Date().toISOString()};
const demoRelay:JynloTournament={id:940005,name:'Estafetas 4×100m',sport:'Atletismo',entryType:'TEAM',scoringMode:'RELAY_BEST_TIME',eventType:'RELAY',eventDiscipline:'4×100m',format:'LEAGUE',status:'IN_PROGRESS',createdAt:new Date().toISOString()};
const demoPadel:JynloTournament={id:940006,name:'Torneio de Padel',sport:'Padel',entryType:'INDIVIDUAL',format:'KNOCKOUT',status:'IN_PROGRESS',createdAt:new Date().toISOString()};
const demoPadelDraft:JynloTournament={id:940007,name:'Open de Padel — Inscrições',sport:'Padel',entryType:'INDIVIDUAL',format:'LEAGUE',status:'DRAFT',createdAt:new Date().toISOString()};
const demoKarting:JynloTournament={id:940002,name:'Grande Prémio da Amizade',sport:'Karting',entryType:'INDIVIDUAL',scoringMode:'RACE_POINTS',format:'LEAGUE',status:'IN_PROGRESS',createdAt:new Date().toISOString()};
function demoTournaments(communityId:number):JynloTournament[]{
 // Existing demo public football group and any new team created by Tiago.
 if(communityId===930001)return [demoFootball];
 if(communityId===930002)return [demoKarting];
 if(communityId===930003)return [demoSwimming];
 if(communityId===930004)return [demoLongJump,demoRelay];
 if(communityId===930005)return [demoPadel,demoPadelDraft];
 return [];
}
export async function tournamentsForCommunity(id:number,token:string,username:string):Promise<JynloTournament[]>{
 if(!token||!username)throw Error('Inicia sessão para continuar.');
 if(DEMO_MODE){const community=await communityDetails(good(id),token,username);
  if(community.id>=931001)return community.sport==='Karting'?[demoKarting]:['Futebol','Futsal'].includes(community.sport||'')?[demoFootball]:community.sport==='Natação'?[demoSwimming]:community.sport==='Atletismo'?[demoLongJump,demoRelay]:community.sport==='Padel'?[demoPadel,demoPadelDraft]:[];
  return demoTournaments(good(id));}
 // Continue through server pagination instead of silently hiding tournaments after four pages.
 // Keep an explicit safety cap so a broken hasMore response cannot cause unbounded requests.
 const all:JynloTournament[]=[];
 const seen=new Set<number>();
 for(let page=0;page<25;page++){
  const result=await request<JynloTournamentPage>(`${base(id)}?page=${page}`,{token});
  if(!result||!Array.isArray(result.tournaments)||typeof result.hasMore!=='boolean')
   throw Error('Resposta inválida ao carregar torneios. Tenta novamente.');
  for(const tournament of result.tournaments){
   if(!tournament||!Number.isSafeInteger(tournament.id)||tournament.id<=0||seen.has(tournament.id))continue;
   seen.add(tournament.id);
   all.push(tournament);
  }
  if(!result.hasMore)return all;
  if(result.tournaments.length===0)
   throw Error('A paginação dos torneios não avançou. Tenta novamente.');
 }
 throw Error('Esta comunidade tem mais torneios do que o limite de leitura atual. Atualiza a lista ou contacta o suporte.');
}
export async function tournamentDetails(communityId:number,tournamentId:number,token:string,username:string):Promise<JynloTournament>{
 if(!token||!username)throw Error('Inicia sessão para continuar.');
 if(DEMO_MODE){const x=(await tournamentsForCommunity(communityId,token,username)).find(t=>t.id===good(tournamentId));
   if(!x)throw Error('Torneio não encontrado.');return x;}
 return request<JynloTournament>(base(communityId,tournamentId),{token});
}
export async function tournamentTable(communityId:number,tournament:JynloTournament,token:string,username:string):Promise<TournamentTable|null>{
 if(!token||!username)throw Error('Inicia sessão para continuar.');
 const kind=classificationKind(tournament);const url=base(communityId,tournament.id);
 if(kind!=='TEAM'&&kind!=='INDIVIDUAL'&&kind!=='CHESS')return null;
 if(DEMO_MODE){
  if(kind==='TEAM')return{kind,source:'Dados fictícios de demonstração',rows:[
    {position:1,teamId:1,teamName:'Futeboladas à Balda',played:3,won:3,drawn:0,lost:0,points:9},
    {position:2,teamId:2,teamName:'Os Amigos',played:3,won:2,drawn:0,lost:1,points:6},
    {position:3,teamId:3,teamName:'Quinta FC',played:3,won:1,drawn:0,lost:2,points:3},
    {position:4,teamId:4,teamName:'Bola Rasa',played:3,won:0,drawn:0,lost:3,points:0}
  ] as TeamStandingRow[]};
  return{kind,source:'Dados fictícios de demonstração',rows:[] as IndividualStandingRow[]};
 }
 if(kind==='TEAM'){
  const data=await request<{standings:TeamStandingRow[]}>(`${url}/teams/standings`,{token});
  return{kind,rows:data.standings,source:'Classificação devolvida pelo backend da Jynlo'};
 }
 const data=await request<{standings:IndividualStandingRow[]}>(`${url}/standings`,{token});
 return{kind,rows:data.standings,source:'Classificação devolvida pelo backend da Jynlo'};
}
export async function myTournaments(token:string,username:string):Promise<{communityId:number;communityName:string;tournament:JynloTournament}[]>{
 if(!token||!username)throw Error('Inicia sessão para continuar.');
 const communities=await myCommunities(token,username);
 const result:{communityId:number;communityName:string;tournament:JynloTournament}[]=[];
 // Fetch all member communities without a silent twelve-community cutoff.
 // Four concurrent requests at a time prevent sudden API overload.
 const unique=Array.from(new Map(communities.map(c=>[c.id,c])).values());
 for(let offset=0;offset<unique.length;offset+=4){
  const batch=await Promise.all(unique.slice(offset,offset+4).map(async community=>({
   community,tournaments:await tournamentsForCommunity(community.id,token,username)
  })));
  for(const {community,tournaments} of batch){
   for(const tournament of tournaments)result.push({communityId:community.id,communityName:community.name,tournament});
  }
 }
 return result;
}
/** Owners and admins can delete a tournament that has no results yet (the server enforces it). */
export async function deleteTournament(communityId:number,tournamentId:number,token:string):Promise<void>{
 await request<void>(base(communityId,tournamentId),{token,method:'DELETE'});
}
