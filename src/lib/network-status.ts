import {useEffect,useState} from 'react';
import {isOffline} from './offline-core.cjs';

// One shared view of the connection for the whole app: the system network state
// (expo-network) plus whether a screen is currently showing saved data.

type Status={offline:boolean;savedSince:number|null};
let status:Status={offline:false,savedSince:null};
// What the system says (expo-network). A failed request can also mark us offline, but any
// answer from the server proves the connection works, so that clears the notice again.
let systemOffline=false;
const listeners=new Set<(s:Status)=>void>();
function publish(next:Status){status=next;listeners.forEach(l=>l(status));}

export function currentlyOffline():boolean{return status.offline;}
export function setOffline(offline:boolean){
 if(status.offline===offline)return;
 // Back online: saved data will be replaced by the next refresh.
 publish({offline,savedSince:offline?status.savedSince:null});
}
/** The server answered: the connection works, whatever an earlier failed request suggested. */
export function noteServerReached(){if(status.offline&&!systemOffline)publish({offline:false,savedSince:null});}
/** A screen fell back to saved data from this time. */
export function markShowingSaved(savedAt:number){publish({offline:true,savedSince:Math.min(savedAt,status.savedSince??savedAt)});}

let started=false;
/** Starts listening to the system network state once (safe to call many times). */
export function startNetworkMonitoring(){
 if(started)return;
 started=true;
 void (async()=>{
  try{
   const Network=await import('expo-network');
   const first=await Network.getNetworkStateAsync();
   systemOffline=isOffline(first);setOffline(systemOffline);
   Network.addNetworkStateListener(state=>{systemOffline=isOffline(state);setOffline(systemOffline);});
  }catch{
   // Without the native module (old builds, web) we rely on request failures only.
  }
 })();
}

export function useNetworkStatus():Status{
 const [value,setValue]=useState(status);
 useEffect(()=>{listeners.add(setValue);setValue(status);return()=>{listeners.delete(setValue);};},[]);
 return value;
}

/** Calls `refresh` when the connection comes back (offline → online). */
export function useRefreshOnReconnect(refresh:()=>void){
 const {offline}=useNetworkStatus();
 const [wasOffline,setWasOffline]=useState(offline);
 useEffect(()=>{
  if(offline){setWasOffline(true);return;}
  if(wasOffline){setWasOffline(false);refresh();}
 },[offline,wasOffline,refresh]);
}
