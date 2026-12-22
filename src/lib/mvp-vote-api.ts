import {DEMO_MODE,request} from './api';
import type {MvpVote} from './mvp-vote-core.cjs';

/** The latest finished game this player can still vote on (null when there is none). */
export async function pendingMvpVote(token:string):Promise<MvpVote|null>{
 if(DEMO_MODE)return null;
 const v=await request<MvpVote|null>('/api/sessions/mvp/pending',{token});
 return v&&v.status?v:null;
}
export async function sessionMvp(sessionId:number,token:string):Promise<MvpVote|null>{
 if(DEMO_MODE)return null;
 const v=await request<MvpVote|null>(`/api/sessions/${sessionId}/mvp`,{token});
 return v&&v.status?v:null;
}
export async function voteMvp(sessionId:number,candidate:string,token:string):Promise<MvpVote>{
 return request<MvpVote>(`/api/sessions/${sessionId}/mvp/vote`,{token,method:'PUT',body:{candidate}});
}
/** «Agora não»: hides the prompt on every device; a vote already given is kept. */
export async function skipMvp(sessionId:number,token:string):Promise<MvpVote>{
 return request<MvpVote>(`/api/sessions/${sessionId}/mvp/skip`,{token,method:'PUT'});
}
