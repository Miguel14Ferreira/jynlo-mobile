import {useEffect,useState} from 'react';
import {AppState} from 'react-native';
import {myCommunityOpenSessions} from './community-api';
import type {SessionSummary} from './types';

/**
 * Open games of my communities that I am not in yet. One shared copy for Início and the
 * Comunidades tab badge: refreshed when the app comes back and every 2 minutes, at most every 30 s.
 */
type State={account:string|null;games:SessionSummary[];at:number};
let state:State={account:null,games:[],at:0};
const listeners=new Set<(s:State)=>void>();
let inFlight:Promise<void>|null=null;

function publish(next:State){state=next;listeners.forEach(fn=>fn(state));}

export function refreshCommunityOpenGames(token:string|null,username:string|null,force=false):Promise<void>{
 if(!token||!username){if(state.games.length||state.account)publish({account:null,games:[],at:0});return Promise.resolve();}
 const account=username.toLowerCase();
 if(!force&&state.account===account&&Date.now()-state.at<30_000)return Promise.resolve();
 if(inFlight)return inFlight;
 inFlight=myCommunityOpenSessions(token,username)
  .then(games=>publish({account,games:Array.isArray(games)?games:[],at:Date.now()}))
  .catch(()=>{if(state.account!==account)publish({account,games:[],at:Date.now()});})
  .finally(()=>{inFlight=null;});
 return inFlight;
}

export function useCommunityOpenGames(token:string|null,username:string|null):SessionSummary[]{
 const account=username?.toLowerCase()??null;
 const [current,setCurrent]=useState<State>(state);
 useEffect(()=>{
  listeners.add(setCurrent);
  void refreshCommunityOpenGames(token,username);
  const sub=AppState.addEventListener('change',s=>{if(s==='active')void refreshCommunityOpenGames(token,username);});
  const timer=setInterval(()=>{void refreshCommunityOpenGames(token,username);},120_000);
  return()=>{listeners.delete(setCurrent);sub.remove();clearInterval(timer);};
 },[token,username]);
 return current.account===account?current.games:[];
}
