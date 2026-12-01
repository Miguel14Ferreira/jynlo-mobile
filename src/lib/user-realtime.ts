import {API_BASE,DEMO_MODE} from './api';
import {reconnectDelay} from './realtime-core.cjs';

/**
 * One shared live connection for the whole app (per signed-in account). Screens subscribe to
 * "something changed" hints (new message, new notification, message request answered…) and then
 * reload through the normal authenticated HTTP endpoints. Payload content is never rendered.
 */
export type UserEventType='NOTIFICATIONS_CHANGED'|'INBOX_INVALIDATED'|'CHAT_MESSAGE'|'SESSION_CHAT_MESSAGE'|
 'COMMUNITY_CHAT_MESSAGE'|'PRIVATE_GROUP_MESSAGE'|'PRIVATE_GROUP_UPDATED'|'TEAM_CONTENT_INVALIDATED'|'INBOX_OWN_READ_UPDATED'|'CONNECTED';
const KNOWN=new Set<string>(['NOTIFICATIONS_CHANGED','INBOX_INVALIDATED','CHAT_MESSAGE','SESSION_CHAT_MESSAGE',
 'COMMUNITY_CHAT_MESSAGE','PRIVATE_GROUP_MESSAGE','PRIVATE_GROUP_UPDATED','TEAM_CONTENT_INVALIDATED','INBOX_OWN_READ_UPDATED']);
type Listener=(type:UserEventType)=>void;

let current:{token:string;listeners:Set<Listener>;close:()=>void}|null=null;

function open(token:string,listeners:Set<Listener>):()=>void{
 let active=true,attempt=0,socket:WebSocket|null=null;
 let reconnect:ReturnType<typeof setTimeout>|null=null;
 const emit=(type:UserEventType)=>{for(const l of [...listeners]){try{l(type);}catch{/* one screen must not break others */}}};
 function schedule(){
  if(!active||reconnect!==null)return;
  reconnect=setTimeout(()=>{reconnect=null;connect();},reconnectDelay(attempt++));
 }
 function connect(){
  if(!active)return;
  const url=API_BASE.replace(/^https:/,'wss:').replace(/^http:/,'ws:')+'/ws/chat';
  let ws:WebSocket;
  try{ws=new WebSocket(url);}catch{schedule();return;}
  socket=ws;let authenticated=false;
  ws.onopen=()=>{if(!active||socket!==ws)return;try{ws.send(JSON.stringify({type:'AUTH',token}));}catch{ws.close();}};
  ws.onmessage=event=>{
   if(!active||socket!==ws)return;
   let env:unknown;try{env=JSON.parse(String(event.data));}catch{return;}
   if(!env||typeof env!=='object'||Array.isArray(env))return;
   const type=(env as Record<string,unknown>).type;
   if(type==='AUTHENTICATED'){if(!authenticated){authenticated=true;attempt=0;emit('CONNECTED');}return;}
   if(!authenticated||typeof type!=='string'||!KNOWN.has(type))return;
   emit(type as UserEventType);
  };
  ws.onclose=()=>{if(socket===ws){socket=null;schedule();}};
  ws.onerror=()=>{try{ws.close();}catch{/* closed */}};
 }
 connect();
 return()=>{active=false;if(reconnect)clearTimeout(reconnect);reconnect=null;try{socket?.close();}catch{/* closed */}socket=null;};
}

/** Subscribe to live hints for this account. Returns an unsubscribe function. */
export function onUserEvents(token:string|null|undefined,listener:Listener):()=>void{
 if(DEMO_MODE||!token)return()=>{};
 if(!current||current.token!==token){
  current?.close();
  const listeners=new Set<Listener>();
  current={token,listeners,close:open(token,listeners)};
 }
 const mine=current;
 mine.listeners.add(listener);
 return()=>{
  mine.listeners.delete(listener);
  if(!mine.listeners.size&&current===mine){mine.close();current=null;}
 };
}
