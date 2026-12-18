import {tc} from '../../../src/lib/theme-mode';
import {ZoomableImage} from '../../../src/components/ZoomableImage';
import React,{Suspense,lazy,useCallback,useRef,useState} from 'react';
import {Glyph} from '../../../src/components/Glyph';
import {KeyboardAwareScrollView} from 'react-native-keyboard-controller';
import {t} from '../../../src/lib/i18n';
import {ActivityIndicator,Alert,Image,Modal,Pressable,ScrollView,Share,StyleSheet,Text,TextInput,useWindowDimensions,View} from 'react-native';
import {useFocusEffect,useLocalSearchParams,useRouter} from 'expo-router';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useAuth} from '../../../src/lib/auth';
import {socialPostById,likePost,postComments,addPostComment,editPostComment,togglePostCommentLike,setPostLikerPrivacy,deletePost,resolveJynloMedia} from '../../../src/lib/social-feed-api';
import type {FeedItem,SocialComment} from '../../../src/lib/types';
import {MobileTheme} from '../../../src/lib/theme';
import {postMediaItems} from '../../../src/lib/post-album.cjs';
import {sharedPostLink} from '../../../src/lib/shared-post-link.cjs';
import PostEditSheet from '../../../src/components/PostEditSheet';
import {ReportSheet} from '../../../src/components/ReportSheet';
import {threadComments} from '../../../src/lib/comment-threads.cjs';
import {reportComment,reportPost} from '../../../src/lib/user-safety-api';
import AdaptivePostPhoto from '../../../src/components/AdaptivePostPhoto';
import ProtectedPostMedia from '../../../src/components/ProtectedPostMedia';
import {mediaRequestSource} from '../../../src/lib/protected-media-source';
const T=MobileTheme.colors;
const FeedVideo=lazy(()=>import('../../../src/components/FeedVideo'));

export default function NotificationPost(){
 const {postId}=useLocalSearchParams<{postId:string}>();
 const id=typeof postId==='string'&&/^[1-9][0-9]*$/.test(postId)?Number(postId):NaN;
 const valid=Number.isSafeInteger(id)&&id>0;
 const auth=useAuth(),router=useRouter();
 const [reportTarget,setReportTarget]=useState<{kind:'post'}|{kind:'comment';commentId:number;author:string}|null>(null);
 const {width:screenWidth}=useWindowDimensions();
 const [expandedImage,setExpandedImage]=useState<string|null>(null);
 const [editingPost,setEditingPost]=useState<FeedItem|null>(null);
 const [post,setPost]=useState<FeedItem|null>(null);
 const [comments,setComments]=useState<SocialComment[]>([]);
 const [draft,setDraft]=useState('');
 const [replyTo,setReplyTo]=useState<{id:number;username:string}|null>(null);
 const [editingComment,setEditingComment]=useState<number|null>(null),[editDraft,setEditDraft]=useState('');
 const [loading,setLoading]=useState(true),[commentsLoading,setCommentsLoading]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const generation=useRef(0),writing=useRef(false);
 const commentInput=useRef<React.ElementRef<typeof TextInput>|null>(null);
 const refresh=useCallback(async(version:number)=>{
  if(!valid||!auth.token)return;
  const [postResult,commentResult]=await Promise.allSettled([
   socialPostById(id,auth.token),postComments(id,auth.token)
  ]);
  if(version!==generation.current)return;
  if(postResult.status==='fulfilled')setPost(postResult.value);
  else{setPost(null);setError(t('Esta publicação já não está disponível ou não tens permissão para a consultar.'));}
  if(commentResult.status==='fulfilled')setComments(commentResult.value);
  else setComments([]);
  setCommentsLoading(false);
 },[id,valid,auth.token]);
 useFocusEffect(useCallback(()=>{
  const version=++generation.current;
  setPost(null);setComments([]);setExpandedImage(null);setEditingPost(null);setDraft('');setReplyTo(null);setError('');setLoading(true);setCommentsLoading(true);
  writing.current=false;setBusy(false);
  if(!valid||!auth.token){setLoading(false);setCommentsLoading(false);return()=>{generation.current++;};}
  void refresh(version).finally(()=>{if(version===generation.current)setLoading(false);});
  return()=>{generation.current++;setPost(null);setComments([]);setExpandedImage(null);setEditingPost(null);};
 },[refresh,valid,auth.token]));
 async function like(){
  if(!post||!auth.token||!auth.username||writing.current||!valid)return;
  writing.current=true;setBusy(true);setError('');
  const version=generation.current;
  try{await likePost(id,post.likedByMe,auth.token,auth.username);await refresh(version);}
  catch{if(version===generation.current)setError(t('Não foi possível confirmar o gosto. Atualiza antes de repetir.'));}
  finally{if(version===generation.current){writing.current=false;setBusy(false);}}
 }
 async function toggleLikerPrivacy(){
  if(!post||!auth.token||!auth.username||!valid||writing.current||
   post.authorUsername.toLowerCase()!==auth.username.toLowerCase())return;
  const version=generation.current;
  writing.current=true;setBusy(true);setError('');
  try{
   const confirmed=await setPostLikerPrivacy(id,!Boolean(post.hideLikers),auth.token);
   if(version===generation.current){
    setPost(current=>current?.postId===id?{...current,hideLikers:confirmed}:current);
   }
  }catch{
   if(version===generation.current)setError(t('Não foi possível guardar a privacidade dos gostos. Confirma o estado antes de repetir.'));
  }finally{
   if(version===generation.current){writing.current=false;setBusy(false);}
  }
 }
 function confirmDelete(){
  if(!post||!auth.token||!auth.username||!valid||writing.current||
     post.authorUsername.toLowerCase()!==auth.username.toLowerCase())return;
  const token=auth.token,version=generation.current;
  Alert.alert(t('Eliminar publicação?'), t('A publicação desaparece do perfil e do feed. Esta ação é definitiva.'), [
   {text:t('Cancelar'),style:'cancel'},
   {text:t('Eliminar'),style:'destructive',onPress:()=>{
    if(version!==generation.current||writing.current)return;
    writing.current=true;setBusy(true);setError('');
    void deletePost(id,token).then(()=>{
     if(version===generation.current)router.back();
    }).catch(e=>{
     if(version===generation.current)
      setError(e instanceof Error?e.message:t('Eliminação não confirmada. Verifica a publicação antes de repetir.'));
    }).finally(()=>{
     if(version===generation.current){writing.current=false;setBusy(false);}
    });
   }}
  ]);
 }
 async function sharePost(){
  if(!post||!valid)return;
  // Only the link: the chat app builds the preview card from it.
  try{await Share.share({message:sharedPostLink(post)});}
  catch(e){Alert.alert(t('Partilhar publicação'),e instanceof Error?e.message:t('Não foi possível partilhar.'));}
 }
 async function commentLike(c:SocialComment){
  if(!auth.token||!auth.username||writing.current||!valid)return;
  const version=generation.current;writing.current=true;setBusy(true);
  try{const updated=await togglePostCommentLike(id,c,auth.token,auth.username);
    if(version===generation.current)setComments(old=>old.map(item=>item.id===c.id?updated:item));
  }catch(e){if(version===generation.current)setError(e instanceof Error?e.message:t('Não foi possível gostar do comentário.'));}
  finally{if(version===generation.current){writing.current=false;setBusy(false);}}
 }
 async function saveEditedComment(c:SocialComment){
  if(!auth.token||!auth.username||writing.current||!valid||!editDraft.trim()||
    c.authorUsername.toLowerCase()!==auth.username.toLowerCase())return;
  const version=generation.current;writing.current=true;setBusy(true);
  try{const updated=await editPostComment(id,c.id,editDraft,auth.token,auth.username);
    if(version===generation.current){setComments(old=>old.map(item=>item.id===c.id?updated:item));setEditingComment(null);setEditDraft('');}
  }catch(e){if(version===generation.current)setError(e instanceof Error?e.message:t('Não foi possível editar o comentário.'));}
  finally{if(version===generation.current){writing.current=false;setBusy(false);}}
 }
 async function comment(){
  if(!post||!auth.token||!auth.username||!draft.trim()||writing.current||!valid)return;
  const original=draft;writing.current=true;setBusy(true);setError('');
  const version=generation.current;
  try{
   await addPostComment(id,original,auth.token,auth.username,replyTo?.id??null);
   if(version===generation.current){setDraft(current=>current===original?'':current);setReplyTo(null);await refresh(version);}
  }catch{if(version===generation.current)setError(t('Envio não confirmado. Consulta os comentários antes de repetir.'));}
  finally{if(version===generation.current){writing.current=false;setBusy(false);}}
 }
 if(!valid)return <SafeAreaView style={styles.screen}><Text style={styles.error}>{t('Publicação inválida.')}</Text></SafeAreaView>;
 const album=post?postMediaItems(post):[];
 return <SafeAreaView style={styles.screen} edges={['bottom','left','right']}>
  {/* Same as every other screen: the field being typed in always sits above the keyboard. */}
  <KeyboardAwareScrollView bottomOffset={28} extraKeyboardSpace={16} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
   {loading?<ActivityIndicator color={T.accent}/>:null}
   {error?<Text style={styles.error}>{error}</Text>:null}
   {!auth.token?<Pressable onPress={()=>router.push('/login')} accessibilityRole="button"><Text style={styles.link}>{t('Iniciar sessão para consultar a publicação')}</Text></Pressable>:null}
   {post?<View style={styles.post}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Ver perfil do autor')} onPress={()=>router.push({pathname:'/social/[username]',params:{username:post.authorUsername}})}>
     <Text style={styles.author}>{post.authorDisplayName||post.authorUsername}</Text>
     <Text style={styles.handle}>@{post.authorUsername}</Text>
    </Pressable>
    {post.content?.trim()?<Text style={styles.body}>{post.content}</Text>:null}
    {post.location?.trim()?<Text style={styles.note}><Glyph name="location-outline" size={13}/> {post.location.trim()}</Text>:null}
    {album.length?<View style={{gap:8}}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={album.length>1} style={{width:'100%'}}>
        {album.map((media,index)=><View key={index} style={{width:Math.max(220,screenWidth-64),gap:5}}>
          <ProtectedPostMedia src={media.url} type={media.type} token={auth.token}
            width={Math.max(220,screenWidth-64)}
            label={t('Ampliar fotografia {v} de {total}',{v:index+1,total:album.length})}
            onExpand={setExpandedImage}/>
          {album.length>1?<Text style={styles.note}>{index+1} / {album.length}</Text>:null}
        </View>)}
      </ScrollView>
      {album.length>1?<Text style={styles.note}>{t('Desliza para ver todas as fotografias e vídeos.')}</Text>:null}
    </View>:null}
    <View style={styles.actions}>
     <Pressable accessibilityRole="button" accessibilityLabel={post.likedByMe?t('Retirar gosto'):t('Gostar')} disabled={busy} onPress={()=>{void like();}} style={styles.action}><Text style={styles.link}>{t('{a} Gostar',{a:post.likedByMe?'♥':'♡'})}</Text></Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel={post.hideLikers&&post.authorUsername.toLowerCase()!==auth.username?.toLowerCase()?"Lista de gostos privada":"Ver quem gostou"} disabled={Boolean(post.hideLikers&&post.authorUsername.toLowerCase()!==auth.username?.toLowerCase())} onPress={()=>router.push({pathname:'/posts/[postId]/likers',params:{postId:String(id)}})} style={styles.action}><Text style={styles.link}>{post.hideLikers&&post.authorUsername.toLowerCase()!==auth.username?.toLowerCase()?"Gostos privados":`${post.likeCount} gostos`}</Text></Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel={t('Comentar')} disabled={!auth.token} onPress={()=>commentInput.current?.focus()} style={styles.action}>
      <Text style={styles.link}>{t('Comentar')}{post.commentCount?' · '+post.commentCount:''}</Text></Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel={t('Partilhar publicação')} onPress={()=>{void sharePost();}} style={styles.action}><Text style={styles.link}>{t('↗ Partilhar')}</Text></Pressable>
    </View>
    {auth.token&&auth.username&&post.authorUsername.toLowerCase()!==auth.username.toLowerCase()?
     <Pressable accessibilityRole="button" accessibilityLabel={t('Denunciar publicação')} disabled={busy} onPress={()=>setReportTarget({kind:'post'})} style={styles.privacy}>
      <Text style={[styles.link,{color:T.danger}]}>{t('Denunciar publicação')}</Text>
      <Text style={styles.note}>{t('Se esta publicação for ofensiva ou enganadora, a equipa Jynlo revê-a.')}</Text>
     </Pressable>:null}
    {auth.username&&post.authorUsername.toLowerCase()===auth.username.toLowerCase()?
     <Pressable accessibilityRole="button" accessibilityLabel={t('Editar texto e localização da publicação')} disabled={busy} onPress={()=>setEditingPost(post)} style={styles.privacy}>
      <Text style={styles.link}>{t('Editar publicação')}</Text>
      <Text style={styles.note}>{t('Corrige a descrição ou localização sem perder os gostos e comentários.')}</Text>
     </Pressable>:null}
    {auth.username&&post.authorUsername.toLowerCase()===auth.username.toLowerCase()?
     <Pressable accessibilityRole="button" accessibilityLabel={post.hideLikers?t('Mostrar pessoas que gostaram'):t('Ocultar pessoas que gostaram')} disabled={busy} onPress={()=>{void toggleLikerPrivacy();}} style={styles.privacy}>
      <Text style={styles.link}>{post.hideLikers?t('Mostrar quem gostou'):t('Ocultar quem gostou')}</Text>
      <Text style={styles.note}>{t('Só tu podes alterar esta preferência.')}</Text>
     </Pressable>:null}
    {auth.username&&post.authorUsername.toLowerCase()===auth.username.toLowerCase()?
     <Pressable accessibilityRole="button" accessibilityLabel={t('Eliminar a minha publicação')} disabled={busy} onPress={confirmDelete} style={styles.privacy}>
      <Text style={[styles.link,{color:T.danger}]}>{t('Eliminar publicação')}</Text>
      <Text style={styles.note}>{t('Esta ação é definitiva.')}</Text>
     </Pressable>:null}
   </View>:null}
   {post?<Text style={styles.heading}>{t('Comentários')}</Text>:null}
   {post&&commentsLoading?<ActivityIndicator color={T.accent}/>:null}
   {post&&!commentsLoading&&comments.length===0?<Text style={styles.note}>{t('Ainda não há comentários.')}</Text>:null}
   {post?threadComments(comments).map(c=><View key={c.id} style={[styles.comment,c.isReply&&styles.reply]} testID={c.isReply?'post-comment-reply':undefined}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Ver perfil de {a}',{a:c.authorUsername})} onPress={()=>router.push({pathname:'/social/[username]',params:{username:c.authorUsername}})}><Text style={styles.author}>@{c.authorUsername}</Text></Pressable>
    {editingComment===c.id?<><TextInput multiline maxLength={2000} value={editDraft} onChangeText={setEditDraft}
      style={styles.input} placeholder={t('Editar comentário')} placeholderTextColor={T.muted}/>
      <View style={styles.actions}>
       <Pressable accessibilityRole="button" disabled={busy||!editDraft.trim()} onPress={()=>void saveEditedComment(c)}><Text style={styles.link}>{t('Guardar')}</Text></Pressable>
       <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{setEditingComment(null);setEditDraft('');}}><Text style={styles.link}>{t('Cancelar')}</Text></Pressable>
      </View></>:<Text style={styles.body}>{c.isReply&&c.replyToUsername?<Text style={styles.replyTo}>@{c.replyToUsername} </Text>:null}{c.content}{c.editedAt?' · '+t('editado'):''}</Text>}
    <View style={styles.actions}>
     <Pressable accessibilityRole="button" accessibilityLabel={c.likedByMe?t('Retirar gosto do comentário'):t('Gostar do comentário')} disabled={busy||!auth.token}
      onPress={()=>void commentLike(c)}><Text style={styles.link}>{c.likedByMe?'♥':'♡'} {c.likeCount||0}</Text></Pressable>
     {auth.token?<Pressable accessibilityRole="button" accessibilityLabel={t('Responder a @{v}',{v:c.authorUsername})} disabled={busy}
       onPress={()=>{setReplyTo({id:c.id,username:c.authorUsername});commentInput.current?.focus();}}><Text style={styles.link}>{t('Responder')}</Text></Pressable>:null}
     {auth.username&&c.authorUsername.toLowerCase()===auth.username.toLowerCase()&&editingComment!==c.id?
      <Pressable accessibilityRole="button" accessibilityLabel={t('Editar o meu comentário')} disabled={busy}
       onPress={()=>{setEditingComment(c.id);setEditDraft(c.content);}}><Text style={styles.link}>{t('Editar')}</Text></Pressable>:null}
     {auth.token&&auth.username&&c.authorUsername.toLowerCase()!==auth.username.toLowerCase()?
      <Pressable accessibilityRole="button" accessibilityLabel={t('Denunciar comentário de @{v}',{v:c.authorUsername})}
       onPress={()=>setReportTarget({kind:'comment',commentId:c.id,author:c.authorUsername})}><Text style={[styles.link,{color:T.danger}]}>{t('Denunciar')}</Text></Pressable>:null}
    </View>
   </View>):null}
   {post&&auth.token&&replyTo?<View style={styles.replying} testID="post-replying">
    <Text style={styles.note}>{t('A responder a @{v}',{v:replyTo.username})}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Cancelar resposta')} hitSlop={10} onPress={()=>setReplyTo(null)}><Text style={styles.link}>×</Text></Pressable>
   </View>:null}
   {post&&auth.token?<View style={styles.editor}>
    <TextInput ref={commentInput} multiline maxLength={2000} placeholder={t('Escrever comentário…')} placeholderTextColor={T.muted} value={draft} onChangeText={setDraft} style={styles.input} accessibilityLabel={t('Escrever comentário')}/>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Enviar comentário')} disabled={busy||!draft.trim()} onPress={()=>{void comment();}} style={[styles.send,(busy||!draft.trim())&&styles.disabled]}>
     <Text style={styles.sendLabel}>{busy?t('A enviar…'):t('Enviar')}</Text>
    </Pressable>
   </View>:null}
  </KeyboardAwareScrollView>
  <ReportSheet visible={!!reportTarget&&!!post} title={reportTarget?.kind==='comment'?t('Denunciar comentário'):t('Denunciar publicação')}
   subject={reportTarget?.kind==='comment'?t('Comentário de @{v}',{v:reportTarget.author}):post?t('Publicação de @{v}',{v:post.authorUsername}):''}
   onClose={()=>setReportTarget(null)}
   onSubmit={async reason=>{const target=reportTarget;if(!target||!post?.postId||!auth.token)return;
    if(target.kind==='comment')await reportComment(post.postId,target.commentId,reason,auth.token);
    else await reportPost(post.postId,reason,auth.token);}}/>
  <PostEditSheet post={editingPost&&post&&editingPost.postId===post.postId?editingPost:null} token={auth.token} username={auth.username}
   onClose={()=>setEditingPost(null)} onSaved={updated=>{setPost(current=>current?.postId===updated.postId?updated:current);setEditingPost(null);}}/>
  <Modal visible={!!expandedImage&&!!post&&!!auth.token} transparent animationType="fade" onRequestClose={()=>setExpandedImage(null)}>
   <View style={styles.photoOverlay}>
    {expandedImage?<ZoomableImage source={mediaRequestSource(expandedImage,auth.token)} style={styles.fullImage} accessibilityLabel={t('Fotografia ampliada')}/>:null}
    <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar fotografia ampliada')} onPress={()=>setExpandedImage(null)} style={styles.closePhoto}><Text style={styles.closePhotoText}>{t('✕ Fechar')}</Text></Pressable>
   </View>
  </Modal>
 </SafeAreaView>;
}
const styles=StyleSheet.create({
 screen:{flex:1,backgroundColor:T.background},content:{padding:16,gap:14},
 photoOverlay:{flex:1,backgroundColor:tc('#020A10'),padding:12,justifyContent:'center',gap:12},fullImage:{width:'100%',height:'85%'},closePhoto:{alignSelf:'center',minHeight:48,justifyContent:'center',paddingHorizontal:22,backgroundColor:T.surface,borderRadius:14},closePhotoText:{color:T.text,fontWeight:'800'},
 post:{padding:16,gap:12,backgroundColor:T.surface,borderRadius:MobileTheme.radius.xl},
 author:{color:T.text,fontSize:15,fontWeight:'900'},handle:{color:T.muted,fontSize:12},body:{color:T.text,fontSize:14,lineHeight:21},
 image:{width:'100%',height:260,backgroundColor:T.raised,borderRadius:MobileTheme.radius.lg},
 actions:{flexDirection:'row',alignItems:'center',gap:12,flexWrap:'wrap'},
 action:{minHeight:MobileTheme.touchTarget,justifyContent:'center'},link:{color:T.accent,fontWeight:'800',fontSize:13},
 note:{color:T.muted,fontSize:12,lineHeight:18},heading:{color:T.text,fontSize:18,fontWeight:'900'},
 reply:{marginLeft:24},
 replyTo:{color:T.accent,fontWeight:'700'},
 replying:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
 comment:{padding:12,gap:7,backgroundColor:T.surface,borderRadius:MobileTheme.radius.md},
 privacy:{padding:12,minHeight:MobileTheme.touchTarget,borderWidth:1,borderColor:T.border,borderRadius:MobileTheme.radius.md,gap:5},
 editor:{flexDirection:'row',gap:10,alignItems:'flex-end'},input:{flex:1,minHeight:MobileTheme.touchTarget,maxHeight:130,padding:12,color:T.text,borderWidth:1,borderColor:T.border,backgroundColor:T.surface,borderRadius:MobileTheme.radius.md},
 send:{minHeight:MobileTheme.touchTarget,paddingHorizontal:14,backgroundColor:T.accent,borderRadius:MobileTheme.radius.md,justifyContent:'center'},
 sendLabel:{color:T.background,fontWeight:'900'},disabled:{opacity:.5},error:{color:T.danger,fontSize:13,lineHeight:20}
});
