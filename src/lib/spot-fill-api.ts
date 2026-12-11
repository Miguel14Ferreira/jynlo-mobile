import {DEMO_MODE,request} from './api';

/** «Procurar substitutos automaticamente» for one game (organiser only; on by default). */
export const autoFillStatus=(sessionId:number,token:string)=>DEMO_MODE?Promise.resolve({enabled:true})
 :request<{enabled:boolean}>(`/api/sessions/${sessionId}/auto-fill`,{token});
export const setAutoFill=(sessionId:number,enabled:boolean,token:string)=>
 request<{enabled:boolean}>(`/api/sessions/${sessionId}/auto-fill`,{token,method:'PUT',body:{enabled}});
