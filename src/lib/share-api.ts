import {DEMO_MODE,request} from './api';

export type ShareKind='direct'|'private'|'community';
export interface ShareTarget{kind:ShareKind;id:string;title:string;subtitle:string;photoUrl:string|null}
export interface ShareResult{kind:ShareKind;id:string;sent:boolean;error:string|null}

/** «Partilhar»: conversations to send something to (same server rules as the website). */
export const shareTargets=(q:string,token:string|null):Promise<ShareTarget[]>=>DEMO_MODE||!token?Promise.resolve([])
 :request<ShareTarget[]>('/api/share/targets?q='+encodeURIComponent(q.trim().slice(0,60)),{token});
/** Sends the same text to several conversations at once; each one is reported separately. */
export const shareSend=(text:string,targets:Pick<ShareTarget,'kind'|'id'>[],token:string)=>
 request<ShareResult[]>('/api/share/send',{token,method:'POST',body:{text,targets:targets.map(t=>({kind:t.kind,id:t.id}))}});
/** The link inside a share message (the last https link), for «Copiar link» and WhatsApp. */
export function shareLinkOf(text:string|null):string{
 const all=(text||'').match(/https:\/\/\S+/g);
 return all&&all.length?all[all.length-1]!:'';
}
