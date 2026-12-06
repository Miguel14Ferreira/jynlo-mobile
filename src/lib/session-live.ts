import {API_BASE,DEMO_MODE} from './api';
import {reconnectDelay} from './realtime-core.cjs';

/**
 * Live «who is going» for one game: the server only says «this game changed» and the screen reloads
 * through its normal HTTP calls. Also fires after every reconnect, so nothing missed offline stays stale.
 */
export function watchSession(sessionId:number,token:string|null|undefined,onChange:()=>void):()=>void{
 if(DEMO_MODE||!Number.isSafeInteger(sessionId)||sessionId<=0)return()=>{};
 let active=true,attempt=0,socket:WebSocket|null=null,watchedOnce=false;
 let reconnect:ReturnType<typeof setTimeout>|null=null;
 const fire=()=>{try{onChange();}catch{/* the screen keeps its fallback refresh */}};
 function schedule(){
  if(!active||reconnect!==null)return;
  reconnect=setTimeout(()=>{reconnect=null;connect();},reconnectDelay(attempt++));
 }
 function connect(){
  if(!active)return;
  const url=API_BASE.replace(/^https:/,'wss:').replace(/^http:/,'ws:')+'/ws/sessions';
  let ws:WebSocket;
  try{ws=new WebSocket(url);}catch{schedule();return;}
  socket=ws;
  ws.onopen=()=>{if(!active||socket!==ws)return;try{ws.send(JSON.stringify(token?{type:'WATCH',sessionId,token}:{type:'WATCH',sessionId}));}catch{ws.close();}};
  ws.onmessage=event=>{
   if(!active||socket!==ws)return;
   let env:{type?:unknown;sessionId?:unknown};try{env=JSON.parse(String(event.data));}catch{return;}
   if(!env||env.sessionId!==sessionId)return;
   if(env.type==='WATCHING'){attempt=0;if(watchedOnce)fire();watchedOnce=true;}
   else if(env.type==='SESSION_CHANGED')fire();
   else if(env.type==='WATCH_REFUSED'){active=false;try{ws.close();}catch{/* closed */}}
  };
  ws.onclose=()=>{if(socket===ws){socket=null;schedule();}};
  ws.onerror=()=>{try{ws.close();}catch{/* closed */}};
 }
 connect();
 return()=>{active=false;if(reconnect)clearTimeout(reconnect);reconnect=null;try{socket?.close();}catch{/* closed */}socket=null;};
}
