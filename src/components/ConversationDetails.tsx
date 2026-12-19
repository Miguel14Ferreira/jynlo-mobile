import React,{useState} from 'react';
import {Image,Modal,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {JynloIcon,type JynloIconName} from './JynloIcon';
import {Glyph} from './Glyph';
import PostImageLightbox from './PostImageLightbox';

export type DetailsAction={key:string;label:string;icon:JynloIconName;onPress:()=>void;disabled?:boolean};
export type DetailsMember={username:string;name?:string|null;photo?:string|null;note?:string|null;onRemove?:()=>void};
export type DetailsDanger={key:string;label:string;onPress:()=>void;disabled?:boolean;danger?:boolean};

/**
 * «Detalhes» of a conversation, like Instagram / WhatsApp: tap the name at the top of a chat.
 * Big photo and name, a row of quick actions, members (groups), shared files, and at the bottom
 * the rarely used, destructive options (block, report, leave). Same layout on the website.
 */
export function ConversationDetails({visible,onClose,title,subtitle,onSubtitlePress,photo,group=false,actions,members,onOpenMember,
 media,danger,children}:{
 visible:boolean;onClose:()=>void;title:string;subtitle?:string|null;onSubtitlePress?:()=>void;photo?:string|null;group?:boolean;
 actions:DetailsAction[];members?:DetailsMember[];onOpenMember?:(username:string)=>void;
 media?:React.ReactNode;danger:DetailsDanger[];children?:React.ReactNode;
}){
 const insets=useSafeAreaInsets();
 const [zoom,setZoom]=useState(false);
 return <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
  <View style={[styles.page,{paddingTop:insets.top}]}>
   <View style={styles.top}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Voltar à conversa')} onPress={onClose} style={styles.back}>
     <JynloIcon name="back" size={23} color={C.white}/></Pressable>
    <Text style={styles.topTitle}>{t('Detalhes')}</Text>
   </View>
   <ScrollView contentContainerStyle={[styles.body,{paddingBottom:insets.bottom+32}]} keyboardShouldPersistTaps="handled">
    <View style={styles.hero}>
     <View style={styles.avatar}>
      {photo?<Pressable accessibilityRole="imagebutton" accessibilityLabel={t('Ver foto')} onPress={()=>setZoom(true)}>
       <Image source={{uri:photo}} style={styles.avatarImg}/></Pressable>:
       group?<Glyph name="people" size={44} color={C.mint}/>:
       <Text maxFontSizeMultiplier={1.3} style={styles.initial}>{(title||'?').trim().charAt(0).toUpperCase()}</Text>}
     </View>
     <Text maxFontSizeMultiplier={1.3} style={styles.name} numberOfLines={2}>{title}</Text>
     {subtitle&&onSubtitlePress?<Pressable accessibilityRole="link" accessibilityLabel={subtitle} onPress={onSubtitlePress} hitSlop={8}
      style={styles.subLink}><Glyph name="calendar-outline" size={15} color={C.mint}/><Text style={[styles.sub,{color:C.mint,fontWeight:'600'}]} numberOfLines={1}>{subtitle}</Text></Pressable>
     :subtitle?<Text style={styles.sub} numberOfLines={1}>{subtitle}</Text>:null}
    </View>
    {actions.length?<View style={styles.actions}>
     {actions.map(a=><Pressable key={a.key} accessibilityRole="button" accessibilityLabel={a.label} disabled={a.disabled}
       onPress={a.onPress} style={[styles.action,a.disabled&&{opacity:.45}]}>
       <View style={styles.actionIcon}><JynloIcon name={a.icon} size={22} color={C.mint}/></View>
       <Text style={styles.actionText} numberOfLines={1}>{a.label}</Text>
     </Pressable>)}
    </View>:null}
    {children}
    {members&&members.length?<View style={styles.section}>
     <Text style={styles.sectionTitle}>{t('Membros · {n}',{n:String(members.length)})}</Text>
     {members.map(m=><Pressable key={m.username} accessibilityRole="button" accessibilityLabel={t('Abrir perfil de {v}',{v:m.name||m.username})}
       disabled={!onOpenMember} onPress={()=>onOpenMember?.(m.username)} style={styles.member}>
       <View style={styles.memberAvatar}>{m.photo?<Image source={{uri:m.photo}} style={styles.memberImg}/>:
        <Text style={styles.memberInitial}>{(m.name||m.username).charAt(0).toUpperCase()}</Text>}</View>
       <View style={{flex:1,minWidth:0}}>
        <Text style={styles.memberName} numberOfLines={1}>{m.name||m.username}</Text>
        <Text style={styles.memberSub} numberOfLines={1}>@{m.username}{m.note?' · '+m.note:''}</Text>
       </View>
       {m.onRemove?<Pressable accessibilityRole="button" accessibilityLabel={t('Remover membro: {v}',{v:m.name||m.username})} hitSlop={10}
         onPress={m.onRemove} style={styles.remove}><Text style={styles.removeText}>{t('Remover')}</Text></Pressable>:
        onOpenMember?<Glyph name="chevron-forward" size={18} color={C.muted}/>:null}
     </Pressable>)}
    </View>:null}
    {media?<View style={styles.section}><Text style={styles.sectionTitle}>{t('Fotos e ficheiros')}</Text>{media}</View>:null}
    {danger.length?<View style={[styles.section,styles.dangerBox]}>
     {danger.map(d=><Pressable key={d.key} accessibilityRole="button" accessibilityLabel={d.label} disabled={d.disabled}
       onPress={d.onPress} style={[styles.dangerRow,d.disabled&&{opacity:.45}]}>
       <Text style={[styles.dangerText,d.danger===false&&{color:C.white}]}>{d.label}</Text>
     </Pressable>)}
    </View>:null}
   </ScrollView>
  </View>
 <PostImageLightbox photos={zoom&&photo?{uris:[photo],index:0}:null} onClose={()=>setZoom(false)}/>
 </Modal>;
}

const styles=StyleSheet.create({
 page:{flex:1,backgroundColor:C.background},
 top:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:10,paddingVertical:8},
 back:{width:44,height:44,alignItems:'center',justifyContent:'center'},
 topTitle:{color:C.white,fontSize:18,fontWeight:'800'},
 body:{paddingHorizontal:18,gap:18},
 hero:{alignItems:'center',gap:6,paddingTop:8},
 avatar:{width:112,height:112,borderRadius:56,backgroundColor:C.surface2,alignItems:'center',justifyContent:'center',overflow:'hidden'},
 avatarImg:{width:112,height:112},
 initial:{color:C.mint,fontSize:44,fontWeight:'800'},
 name:{color:C.white,fontSize:24,fontWeight:'800',textAlign:'center',marginTop:6},
 sub:{color:C.muted,fontSize:14},
 subLink:{flexDirection:'row',alignItems:'center',gap:6,paddingVertical:4,paddingHorizontal:10,borderRadius:999},
 actions:{flexDirection:'row',justifyContent:'center',gap:10,flexWrap:'wrap'},
 action:{alignItems:'center',gap:6,width:76},
 actionIcon:{width:52,height:52,borderRadius:26,backgroundColor:C.surface,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:C.border},
 actionText:{color:C.white,fontSize:12,fontWeight:'700'},
 section:{backgroundColor:C.surface,borderRadius:16,padding:14,gap:10},
 sectionTitle:{color:C.white,fontSize:15,fontWeight:'800'},
 member:{flexDirection:'row',alignItems:'center',gap:12,minHeight:48},
 memberAvatar:{width:40,height:40,borderRadius:20,backgroundColor:C.surface2,alignItems:'center',justifyContent:'center',overflow:'hidden'},
 memberImg:{width:40,height:40},
 memberInitial:{color:C.mint,fontWeight:'800'},
 memberName:{color:C.white,fontWeight:'700'},
 memberSub:{color:C.muted,fontSize:12},
 remove:{paddingHorizontal:10,paddingVertical:6,borderRadius:10,borderWidth:1,borderColor:C.border},
 removeText:{color:C.danger,fontSize:12,fontWeight:'700'},
 dangerBox:{gap:0,paddingVertical:4},
 dangerRow:{minHeight:48,justifyContent:'center'},
 dangerText:{color:C.danger,fontSize:15,fontWeight:'700'},
});
