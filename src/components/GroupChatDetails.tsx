import React,{useEffect,useState} from 'react';
import {View} from 'react-native';
import {useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {resolveJynloMedia} from '../lib/social-feed-api';
import {conversationMembers,type ConversationMember,type GroupCallKind} from '../lib/direct-call-api';
import {ConversationDetails,type DetailsAction} from './ConversationDetails';
import SecureChatAttachment from './SecureChatAttachment';
import type {JynloIconName} from './JynloIcon';

export type SharedChatFile={messageId:number;index:number;name:string;mime:string|null|undefined;size:number|null|undefined};

/**
 * «Detalhes» of a group chat (community, game, team), the same screen private chats have:
 * photo and name, quick actions, photos and files shared in the chat, and every member.
 */
export function GroupChatDetails({visible,onClose,kind,id,token,title,photo,open,onSearch,mute,files,when,onWhenPress}:{
 visible:boolean;onClose:()=>void;kind:Exclude<GroupCallKind,'private'>;id:number;token:string|null;title:string;photo?:string|null;
 /** Shortcut to the community / game / team page. */
 open?:{label:string;icon:JynloIconName;onPress:()=>void};
 /** Game chats: «sáb., 20/12 · 21:00», tappable to open the game. */
 when?:string|null;onWhenPress?:()=>void;
 onSearch?:()=>void;mute?:{muted:boolean;busy:boolean;onToggle:()=>void}|null;files:SharedChatFile[];
}){
 const router=useRouter();
 const [data,setData]=useState<{total:number;members:ConversationMember[]}|null>(null);
 useEffect(()=>{
  if(!visible||!token||!(id>0))return;let live=true;
  conversationMembers(kind,String(id),token).then(r=>{if(live)setData(r);}).catch(()=>{});
  return()=>{live=false;};
 },[visible,kind,id,token]);
 const people=(data?.members||[]).filter(m=>!!m.username);
 const actions:DetailsAction[]=[
  ...(open?[{key:'open',label:open.label,icon:open.icon,onPress:()=>{onClose();open.onPress();}}]:[]),
  ...(onSearch?[{key:'search',label:t('Pesquisar'),icon:'search' as const,onPress:()=>{onClose();onSearch();}}]:[]),
  ...(mute?[{key:'mute',label:mute.muted?t('Ativar avisos'):t('Silenciar'),icon:'notifications' as const,disabled:mute.busy,onPress:mute.onToggle}]:[]),
  ...(token&&id>0?[{key:'call',label:t('Ligar'),icon:'hangup' as const,
   onPress:()=>{onClose();router.push({pathname:'/messages/call',params:{group:kind+':'+id,title,media:'voice'}});}}]:[]),
 ];
 const images=files.filter(f=>f.mime?.startsWith('image/')===true),others=files.filter(f=>f.mime?.startsWith('image/')!==true);
 return <ConversationDetails visible={visible} onClose={onClose} group title={title} photo={photo||null}
  subtitle={when||(data?t('{n} membros',{n:String(data.total)}):null)}
  onSubtitlePress={when&&onWhenPress?()=>{onClose();onWhenPress();}:undefined}
  actions={actions}
  members={people.map(m=>({username:m.username!,name:m.fullName||m.username,photo:resolveJynloMedia(m.profilePicUrl)||null}))}
  onOpenMember={username=>{onClose();router.push({pathname:'/social/[username]',params:{username}});}}
  media={files.length?<View style={{gap:10}}>
   {images.length?<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    {images.slice(0,9).map(f=><View key={f.messageId+':'+f.index} style={{width:'31%',overflow:'hidden',borderRadius:12}}>
     <SecureChatAttachment index={f.index} scope={kind} conversationId={id} messageId={f.messageId} token={token} name={f.name} mime={f.mime} size={f.size}
      autoPreview onAuthorizationError={()=>{}}/></View>)}
   </View>:null}
   {others.slice(0,6).map(f=><View key={f.messageId+':'+f.index} style={{width:'100%',overflow:'hidden'}}>
    <SecureChatAttachment index={f.index} scope={kind} conversationId={id} messageId={f.messageId} token={token} name={f.name} mime={f.mime} size={f.size}
     onAuthorizationError={()=>{}}/></View>)}
  </View>:null}
  danger={[]}/>;
}
