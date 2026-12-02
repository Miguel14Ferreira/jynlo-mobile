import {DEMO_MODE,request} from './api';
import {safeId} from './community-core.cjs';

/** "Quem és tu na classificação?": a member links (or unlinks) their account to a name from the table. */
export interface HistoricalPlayerCandidate{playerId:number;historicalName:string;linkedUsername:string|null;linkStatus:'UNLINKED'|'PENDING'|'ACCEPTED'}
export interface HistoricalPlayerLink{id:number;playerId:number;historicalName:string;targetUsername:string;status:'PENDING'|'ACCEPTED'|'REJECTED'}

const base=(id:number)=>`/api/communities/${safeId(id)}/competition`;

export async function historicalCandidates(communityId:number,token:string):Promise<HistoricalPlayerCandidate[]>{
  if(DEMO_MODE)return [];
  return request<HistoricalPlayerCandidate[]>(`${base(communityId)}/historical-players`,{token});
}
export async function myHistoricalLinks(communityId:number,token:string):Promise<HistoricalPlayerLink[]>{
  if(DEMO_MODE)return [];
  return request<HistoricalPlayerLink[]>(`${base(communityId)}/historical-player-links/my-claims`,{token});
}
export async function claimHistoricalPlayer(communityId:number,playerId:number,token:string):Promise<HistoricalPlayerLink>{
  return request<HistoricalPlayerLink>(`${base(communityId)}/historical-player-links/claim`,{token,method:'POST',body:{playerId:safeId(playerId)}});
}
export async function releaseHistoricalLink(communityId:number,linkId:number,token:string):Promise<void>{
  await request<void>(`${base(communityId)}/historical-player-links/my-claims/${safeId(linkId)}`,{token,method:'DELETE',body:null});
}

/** Names in the table: own name after linking (if the admins allow it); admins correct any name. */
export interface TableName{playerId:number;name:string;canRename:boolean;linkId:number|null}
export interface PlayerNameSettings{playersCanRename:boolean;canManage:boolean;mine:TableName[]}
export interface PlayerNameChange{id:number;playerId:number;oldName:string;newName:string;changedBy:string;byAdmin:boolean;changedAt:string}
const names=(id:number)=>`/api/communities/${safeId(id)}/player-names`;

export async function playerNameSettings(communityId:number,token:string):Promise<PlayerNameSettings>{
  if(DEMO_MODE)return {playersCanRename:true,canManage:false,mine:[]};
  return request<PlayerNameSettings>(names(communityId),{token});
}
export async function updatePlayerNameSetting(communityId:number,playersCanRename:boolean,token:string):Promise<PlayerNameSettings>{
  return request<PlayerNameSettings>(names(communityId),{token,method:'PUT',body:{playersCanRename}});
}
export async function renameTablePlayer(communityId:number,playerId:number,name:string,token:string):Promise<TableName>{
  return request<TableName>(`${names(communityId)}/${safeId(playerId)}`,{token,method:'PUT',body:{name}});
}
/** "O meu nome nesta comunidade": sets (or renames) the caller's own name in this community. */
export async function setMyCommunityName(communityId:number,name:string,token:string):Promise<TableName>{
  return request<TableName>(`${names(communityId)}/mine`,{token,method:'PUT',body:{name}});
}
export async function allTableNames(communityId:number,token:string):Promise<TableName[]>{
  if(DEMO_MODE)return [];
  return request<TableName[]>(`${names(communityId)}/all`,{token});
}
export async function tableNameChanges(communityId:number,token:string):Promise<PlayerNameChange[]>{
  if(DEMO_MODE)return [];
  return request<PlayerNameChange[]>(`${names(communityId)}/changes`,{token});
}
