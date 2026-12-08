import {DEMO_MODE,request} from './api';
import type {ConversationPref} from './conversation-prefs-core.cjs';

export type ConversationPrefChange={kind:string;id:string;pinned?:boolean;archived?:boolean;cleared?:boolean;markedUnread?:boolean};
const base='/api/messages/inbox/preferences';
/** Server-owned, so pins and archives are the same on the website and in the app. */
export async function listConversationPrefs(token:string):Promise<ConversationPref[]>{
 if(!token||DEMO_MODE)return [];
 const raw=await request<ConversationPref[]>(base,{token});
 return Array.isArray(raw)?raw.filter(p=>p&&typeof p.kind==='string'&&typeof p.id==='string'):[];
}
export const updateConversationPref=(change:ConversationPrefChange,token:string)=>
 request<ConversationPref>(base,{token,method:'PUT',body:change});
/** Marks everything up to the latest message as read (any kind of conversation). */
export async function markConversationRead(kind:string,id:string,latestMessageId:number|null,token:string):Promise<void>{
 if(latestMessageId&&latestMessageId>0)
  await request('/api/messages/inbox/read',{token,method:'PUT',body:{kind,id:String(id),lastSeenMessageId:latestMessageId}});
 else await updateConversationPref({kind,id,markedUnread:false},token);
}
