import {request} from './api';

export type ProfileGameRow={sessionId:number;sport:string|null;gameDate:string|null;place:string|null;status:string|null;
 scoreA:number|null;scoreB:number|null;team:'A'|'B'|null;result:'WIN'|'DRAW'|'LOSS'|null};
export type ProfileGames={hidden:boolean;own:boolean;showGames:boolean;upcoming:ProfileGameRow[];played:ProfileGameRow[]};
/** Same endpoints as the website's «Jogos» on a profile. */
export const profileGames=(username:string,token:string)=>request<ProfileGames>(`/api/profile-games/${encodeURIComponent(username)}`,{token});
export const setShowMyGames=(show:boolean,token:string)=>request<{show:boolean}>('/api/profile-games/me/visibility',{token,method:'PUT',body:{show}});
