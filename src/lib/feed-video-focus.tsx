import React,{createContext,useContext,useSyncExternalStore} from 'react';

/**
 * Instagram-style feed videos: only the post most visible on screen plays.
 * The feed list says which post that is; each video checks whether it is the one.
 * Outside a feed (one post, a community panel) there is no list, so a video simply plays.
 */
export const FeedFocusContext=createContext<string|null|undefined>(undefined);
export const FeedItemKeyContext=createContext<string|null>(null);

export function FeedItemKey({id,children}:{id:string;children:React.ReactNode}){
 return <FeedItemKeyContext.Provider value={id}>{children}</FeedItemKeyContext.Provider>;
}

/** True when this video's post is the one on screen (or when there is no feed list around it). */
export function useFeedVideoActive():boolean{
 const active=useContext(FeedFocusContext);
 const key=useContext(FeedItemKeyContext);
 if(active===undefined||key===null)return true;
 return active===key;
}

/** First post at least 60% on screen: the one whose video plays. */
export function pickActiveKey(viewable:readonly {key?:string|null;isViewable?:boolean}[]):string|null{
 for(const item of viewable)if(item.isViewable!==false&&item.key)return item.key;
 return null;
}

/**
 * Sound is off until someone taps a video; after that it stays on for the next videos,
 * like Instagram, until they tap again.
 */
let soundOn=false;
const listeners=new Set<()=>void>();
export function setFeedSound(on:boolean){soundOn=on;listeners.forEach(l=>l());}
export function useFeedSound():[boolean,(on:boolean)=>void]{
 const value=useSyncExternalStore(cb=>{listeners.add(cb);return()=>{listeners.delete(cb);};},()=>soundOn,()=>soundOn);
 return [value,setFeedSound];
}
