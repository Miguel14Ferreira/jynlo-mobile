import {DEMO_MODE,request} from './api';

export interface WhosGoingPerson{username:string;firstName:string;photoUrl:string|null}
export interface WhosGoing{total:number;people:WhosGoingPerson[];anonymous:number}

/** «Quem vai jogar» (signed-in people only; same as the web). */
export const whosGoing=(sessionId:number,token:string)=>DEMO_MODE?Promise.resolve<WhosGoing|null>(null)
 :request<WhosGoing>(`/api/sessions/${sessionId}/whos-going`,{token});

/** «João, Ana e mais 3 vão jogar.» */
export function whosGoingSentence(data:WhosGoing|null,total:number,t:(k:string,p?:Record<string,string|number>)=>string):string{
 const names=(data?.people??[]).slice(0,2).map(p=>p.firstName);
 const rest=Math.max(0,(data?.total??total)-names.length);
 if(!names.length)return total===1?t('1 pessoa já vai jogar.'):t('{n} pessoas já vão jogar.',{n:total});
 const list=names.join(', ');
 if(rest===0)return names.length===1?t('{names} vai jogar.',{names:list}):t('{names} vão jogar.',{names:list});
 return t('{names} e mais {n} vão jogar.',{names:list,n:rest});
}
