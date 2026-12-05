import {request,DEMO_MODE} from './api';
import type {SessionParticipant} from './types';
import type {CompetitionResultPayload,RaceResultPayload} from './session-competition-result.cjs';

function resource(communityId:number,sessionId:number){
 if(!Number.isSafeInteger(communityId)||communityId<=0||!Number.isSafeInteger(sessionId)||sessionId<=0)
  throw Error('Comunidade ou jogo inválido.');
 return '/api/communities/'+communityId+'/sessions/'+sessionId;
}
/** Admin-only roster; the backend checks community role and rankings policy. */
export async function competitionSessionRoster(communityId:number,sessionId:number,token:string|null){
 if(!token||DEMO_MODE)throw Error('Inicia sessão para consultar os jogadores.');
 return request<SessionParticipant[]>(resource(communityId,sessionId)+'/competition-result/roster',{token});
}
/** Fail-closed feature negotiation: older backends may ignore JSON player stats.
 * A result with statistics must never be posted before this check succeeds.
 */
export async function competitionSessionCapabilities(communityId:number,sessionId:number,token:string|null){
 if(!token||DEMO_MODE)throw Error('Inicia sessão para confirmar as funcionalidades.');
 return request<{footballGoalsAssists:boolean;footballFinalScore?:boolean;version:number;race?:boolean;format?:'TEAMS'|'RACE'|'PLACEMENT'|'NONE'}>(
  resource(communityId,sessionId)+'/competition-result/capabilities',{token});
}
/** Admin-only recorded IDs; used to avoid submitting a duplicate round. */
export async function recordedCompetitionSessionIds(communityId:number,token:string|null){
 if(!token||DEMO_MODE)throw Error('Inicia sessão para consultar os resultados.');
 if(!Number.isSafeInteger(communityId)||communityId<=0)throw Error('Comunidade inválida.');
 return request<number[]>('/api/communities/'+communityId+'/sessions/competition-results',{token});
}
export async function recordCompetitionSessionResult(communityId:number,sessionId:number,token:string|null,payload:CompetitionResultPayload|RaceResultPayload){
 if(!token||DEMO_MODE)throw Error('Inicia sessão para registar resultados.');
 return request<{id:number;entries?:Array<{username:string;goals:number;assists:number}>;teamScore?:{sideA:number;sideB:number}|null}>(resource(communityId,sessionId)+'/competition-result',{
  token,method:'POST',body:payload
 });
}

/** What was recorded for this game (admins): to add the score or goals later. */
export type RecordedSessionResult={roundId:number;outcome:'A'|'B'|'DRAW'|'RACE';scoreA:number|null;scoreB:number|null;
 players:Array<{username:string|null;name:string|null;team:string|null;goals:number;assists:number}>};
export async function recordedCompetitionSessionResult(communityId:number,sessionId:number,token:string|null){
 if(!token||DEMO_MODE)throw Error('Inicia sessão para consultar os resultados.');
 return request<RecordedSessionResult>(resource(communityId,sessionId)+'/competition-result',{token});
}
/** Replaces the recorded result in one step (same outcome and players, plus score or goals). */
export async function replaceCompetitionSessionResult(communityId:number,sessionId:number,token:string|null,payload:CompetitionResultPayload){
 if(!token||DEMO_MODE)throw Error('Inicia sessão para registar resultados.');
 return request<{id:number;entries?:Array<{username:string;goals:number;assists:number}>;teamScore?:{sideA:number;sideB:number}|null}>(resource(communityId,sessionId)+'/competition-result',{
  token,method:'PUT',body:payload
 });
}

/** Read-only official session score. Backend restricts to confirmed attendees or organizer. */
export type SessionOfficialResult={
 sessionId:number;communityId:number;roundId:number;scoreA:number|null;scoreB:number|null;
 contributions:Array<{username:string;team:'A'|'B'|string|null;goals:number;assists:number}>;
 /** Who won, even when no score was typed (older servers omit it). */
 outcome?:'A'|'B'|'DRAW'|null;
};
export async function sessionOfficialResult(sessionId:number,token:string|null){
 if(!Number.isSafeInteger(sessionId)||sessionId<=0)throw Error('Jogo inválido.');
 if(!token||DEMO_MODE)throw Error('Inicia sessão para consultar o resultado.');
 return request<SessionOfficialResult>('/api/sessions/'+sessionId+'/official-result',{token});
}

/** Accounts that played this game without being members (open season game). */
export async function competitionSessionOutsiders(communityId:number,sessionId:number,token:string){
 return request<string[]>(resource(communityId,sessionId)+'/competition-result/outsiders',{token});
}
/** "Alguém faltou?": stop a player from joining this community's games. player: username or "guest:<id>"; days null = until lifted. */
export async function blockCommunityPlayer(communityId:number,player:string,days:number|null,token:string){
 if(!Number.isSafeInteger(communityId)||communityId<=0)throw Error('Comunidade inválida.');
 return request<unknown>('/api/communities/'+communityId+'/player-blocks',{token,method:'POST',body:{player,days}});
}
