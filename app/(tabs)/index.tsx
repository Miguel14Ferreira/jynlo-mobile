import {FeedFocusContext,FeedItemKey,pickActiveKey} from '../../src/lib/feed-video-focus';
import {MyLeagueCard} from '../../src/components/MyLeagueCard';
import {tc} from '../../src/lib/theme-mode';
import {SportIcon} from '../../src/components/SportIcon';
import {tapFeedback} from '../../src/lib/haptics';
import {AccountMenu} from '../../src/components/AccountMenu';
import {PeopleToMeetRail} from '../../src/components/PeopleToMeetRail';
import {InvitesForYouCard} from '../../src/components/InvitesForYouCard';
import {SharePostSheet} from '../../src/components/SharePostSheet';
import {launchJynloCamera} from '../../src/components/JynloCamera';
import {activePersonalLives,type PersonalLiveEvent} from '../../src/lib/personal-live-api';
import {StoryStickersLayer,parseStickers,type StorySticker} from '../../src/components/StoryStickers';
import {StoryStickerPicker} from '../../src/components/StoryStickerPicker';
import StoryPhotoEditor,{type StoryPhotoEditorHandle} from '../../src/components/StoryPhotoEditor';
import {PostPhotoEditModal} from '../../src/components/PostPhotoEditModal';
import React,{Suspense,lazy,useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {threadComments} from '../../src/lib/comment-threads.cjs';
import {needsCompression,prepareVideo,storyTooLong,STORY_MAX_SECONDS} from '../../src/lib/video-prepare';
import {KeyboardFrame} from '../../src/components/KeyboardFrame';
import {currentLocale,t} from '../../src/lib/i18n';
import {ActivityIndicator,Alert,Animated,AppState,FlatList,Image,Keyboard,Linking,Modal,Platform,Pressable,RefreshControl,ScrollView,Share,StyleSheet,Text,TextInput,useWindowDimensions,View} from 'react-native';
import type {ScrollViewInstance} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Redirect,useFocusEffect,useLocalSearchParams,useRouter} from 'expo-router';
// Load the native media picker only when the user explicitly opens the gallery.
// Native video is loaded on demand for actual video content.
import {useAuth} from '../../src/lib/auth';
import {mediaRequestSource} from '../../src/lib/protected-media-source';
import {DEMO_MODE,STORE_SHOTS,request,sessionDetail,cancelSession} from '../../src/lib/api';
import {myNotifications} from '../../src/lib/notifications-api';
import {ThemeQuickSwitch} from '../../src/components/ThemeQuickSwitch';
import {myCommunityInvites} from '../../src/lib/community-api';
import {socialFeed,profilePosts,storyFeed,myStories,likePost,postComments,addPostComment,editPostComment,togglePostCommentLike,publishPost,publishStory,toggleStoryLike,replyToStory,storyById,recordStoryView,storyAudience,deleteStory,deletePost,hideAttendanceActivity,resolveJynloMedia,hideFeedPost,restoreFeedPost,storyStickerResults,voteStoryPoll,answerStoryQuestion,type StickerResults,profileHighlights,highlightDetail,addStoryToHighlight,removeStoryFromHighlight,type HighlightSummary,savedFeedPostIds,setPostSaved,sharePostMessage} from '../../src/lib/social-feed-api';
import type {StoryAudience,PostDestination} from '../../src/lib/social-feed-api';
import {publishPostTo} from '../../src/lib/social-feed-api';
import {feedEntryKey,hideEntry,showEntry} from '../../src/lib/feed-visibility.cjs';
import {removedFeedKey,reconcileRemovedFeedKeys} from '../../src/lib/confirmed-feed-removals.cjs';
import {rememberPostLike,reconcilePostLikes,rememberCommentFloor,reconcileCommentCounts,rememberPostEdit,reconcilePostEdits} from '../../src/lib/feed-interaction-reconciliation.cjs';
import {attendanceDigest,isDigestAttendance,attendanceTitle,attendanceResult} from '../../src/lib/attendance-digest.cjs';
import {readHiddenFeedEntries,writeHiddenFeedEntries} from '../../src/lib/feed-visibility-store';
import {groupStories,validateMedia} from '../../src/lib/social-feed-core.cjs';
import {HomeUpNext} from '../../src/features/home-up-next';
import {PushOffBanner} from '../../src/components/PushOffBanner';
import {DuePaymentsCard} from '../../src/components/DuePaymentsCard';
import {EmailConfirmBanner} from '../../src/components/EmailConfirmBanner';
import {InstagramBanner,InstagramFeedCard} from '../../src/components/InstagramBanner';
import {CompanyPostsCard} from '../../src/components/CompanyPostsCard';
import {CallRingBanner} from '../../src/components/CallRingBanner';
import {albumError,appendAlbumSelection,moveAlbumItem,postMediaItems,MAX_ALBUM_ITEMS} from '../../src/lib/post-album.cjs';
import {uncertainPostOutcome} from '../../src/lib/post-publish-uncertainty.cjs';
import {sharedPostLink} from '../../src/lib/shared-post-link.cjs';
import {PostSkeleton} from '../../src/components/Skeleton';
import {cancellationNotice} from '../../src/lib/session-cancellation-notice.cjs';
import {pickerMediaMime} from '../../src/lib/picker-media-format.cjs';
import {C,MobileTheme} from '../../src/lib/theme';
import PostEditSheet from '../../src/components/PostEditSheet';
import {JynloIcon} from '../../src/components/JynloIcon';
import StoryTextPlacement from '../../src/components/StoryTextPlacement';
import LocationPickerModal from '../../src/components/LocationPickerModal';
import {openPlace} from '../../src/lib/open-place';
import StoryDetailsView from '../../src/components/StoryDetailsView';
import {storyMetadataReservedHeight} from '../../src/lib/story-sticker-bounds.cjs';
import PostAlbumCarousel from '../../src/components/PostAlbumCarousel';
import PostImageLightbox,{type ExpandedPostPhotos} from '../../src/components/PostImageLightbox';
import {storyMentionFriends,searchStoryMentionProfiles,type StoryFriend} from '../../src/lib/social-relations-api';
import {myCommunities} from '../../src/lib/community-api';
import {mySportsTeams,type SportsTeam} from '../../src/lib/sports-teams-api';
import type {CommunityGroup} from '../../src/lib/types';
import {prepareStoryDetails,toggleStoryMention,storyMentionUsernames} from '../../src/lib/story-details.cjs';
import {searchSocialPlaces,socialPlaceLabel,type SocialPlace} from '../../src/lib/social-place-search';
import type {FeedItem,SocialStory,SocialComment,MobileMedia,StoryTextGeometry,StoryDetails,StoryTextAppearance} from '../../src/lib/types';
import {ReportSheet} from '../../src/components/ReportSheet';
import {blockUser,reportComment,reportPost} from '../../src/lib/user-safety-api';
import {sportName} from '../../src/lib/sport-names.cjs';

type StoriesGroup={key:string;name:string;avatar:string|null;stories:SocialStory[]};
const {background:INDIGO,surface:PANEL,border:BORDER,accent:TEAL,muted:MUTED,text:WHITE}=MobileTheme.colors;
const maxPostLength=1000;
const startLetter=(s:string)=>s.replace(/^@/,'').charAt(0).toUpperCase()||'J';
const timeAgo=(date:string)=>{const x=Date.parse(date);if(!Number.isFinite(x))return t('Recentemente');const seconds=Math.max(0,Math.floor((Date.now()-x)/1000));if(seconds<60)return t('Agora');if(seconds<3600)return `${Math.floor(seconds/60)} min`;if(seconds<86400)return `${Math.floor(seconds/3600)} h`;return `${Math.floor(seconds/86400)} d`;};
const mediaSource=(url:string|null|undefined)=>(url?.startsWith('file:')||url?.startsWith('content:'))?url:resolveJynloMedia(url);

const FeedVideo=lazy(()=>import('../../src/components/FeedVideo'));
const FEED_VIDEO_VIEWABILITY={itemVisiblePercentThreshold:60,minimumViewTime:150};
const feedListKey=(item:Parameters<typeof feedEntryKey>[0],index:number)=>feedEntryKey(item)||`${item.type}-${item.authorUsername}-${item.createdAt}-${index}`;
const StoryCameraCapture=lazy(()=>import('../../src/components/StoryCameraCapture'));
function MediaVideo({uri,story=false,paused=false,muted=false,onEnd,onReady,onPlaybackError}:{uri:string;story?:boolean;paused?:boolean;muted?:boolean;onEnd?:()=>void;onReady?:()=>void;onPlaybackError?:()=>void}){
 return <Suspense fallback={<View style={story?styles.storyVideo:styles.postVideo}/>}>
  <FeedVideo uri={uri} story={story} paused={paused} muted={muted} onEnd={onEnd} onReady={onReady} onPlaybackError={onPlaybackError}/>
 </Suspense>;
}
function CircleAvatar({name,size=42,image}:{name:string;size?:number;image?:string|null}){
  const {token}=useAuth();
  const src=mediaSource(image);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{setFailed(false);},[src,token]);
  return <View style={[styles.avatar,{width:size,height:size,borderRadius:size/2}]}>{src&&!failed?
    <Image source={mediaRequestSource(src,token)} onError={()=>setFailed(true)}
      style={{width:size,height:size,borderRadius:size/2}}/>:
    <Text style={[styles.avatarLetter,{fontSize:size*.38}]}>{startLetter(name)}</Text>}</View>;
}
function SectionHeader({eyebrow,title,action,onPress}:{eyebrow?:string;title:string;action?:string;onPress?:()=>void}){
  return <View style={styles.sectionHead}><View style={{flex:1,gap:3}}>{eyebrow?<Text style={styles.eyebrow}>{eyebrow}</Text>:null}<Text style={styles.sectionTitle}>{title}</Text></View>{action&&onPress?<Pressable onPress={onPress} style={styles.ghostButton} accessibilityRole="button"><Text style={styles.ghostButtonText}>{action}</Text></Pressable>:null}</View>;
}

function StoryViewer({group,groups,onClose,onDeleted,onUpdated,token,username}:{group:StoriesGroup|null;groups:StoriesGroup[];onClose:()=>void;onDeleted:()=>void;onUpdated:(story:SocialStory)=>void;token:string|null;username:string|null}){
  const router=useRouter();
  const {height:viewerHeight}=useWindowDimensions();
  const [reactionsOpen,setReactionsOpen]=useState(false);
  const [currentKey,setCurrentKey]=useState<string|null>(null);
  const [index,setIndex]=useState(0);
  const [paused,setPaused]=useState(false);
  const [appActive,setAppActive]=useState(AppState.currentState==='active');
  const [replyText,setReplyText]=useState(''),[storyBusy,setStoryBusy]=useState(false),[replyFocused,setReplyFocused]=useState(false),[storyMuted,setStoryMuted]=useState(true);
  const [mediaState,setMediaState]=useState<'loading'|'ready'|'error'>('loading');
  const [mediaRetry,setMediaRetry]=useState(0);
  const [audience,setAudience]=useState<StoryAudience|null>(null);
  const [audienceOpen,setAudienceOpen]=useState(false),[audienceBusy,setAudienceBusy]=useState(false),[audienceError,setAudienceError]=useState('');
  const viewedStoryIds=useRef(new Set<number>());
  const activeStoryIdRef=useRef<number|null>(null);
  const audienceRequest=useRef(0);
  const submittingStory=useRef(false);
  const storyMutationEpoch=useRef(0);
  const activeAccount=useRef(token);
  activeAccount.current=token;
  React.useEffect(()=>{
    // Previous-account completions must never alter the current Story modal.
    storyMutationEpoch.current++;
    submittingStory.current=false;
    setStoryBusy(false);
  },[token]);
  React.useEffect(()=>{viewedStoryIds.current.clear();},[token]);
  const longPress=useRef(false);
  const touchStartY=useRef<number|null>(null);
  const progress=useRef(new Animated.Value(0)).current;
  const remaining=useRef(1);
  React.useEffect(()=>{
    setCurrentKey(group?.key||null);setIndex(0);setPaused(false);setReplyText('');setStoryMuted(true);
    remaining.current=1;progress.setValue(0);longPress.current=false;
  },[group?.key,progress]);
  const activeGroup=groups.find(entry=>entry.key===currentKey)||group;
  const story=activeGroup?.stories[index];
  activeStoryIdRef.current=story?.id??null;
  React.useEffect(()=>{
    // Each Story is a separate interaction context. A request for the previous
    // Story must never leave the new one locked, paused, or showing old results.
    storyMutationEpoch.current++;
    submittingStory.current=false;
    setStoryBusy(false);
    setPaused(false);
    audienceRequest.current++;
    setReplyText('');setReplyFocused(false);setReactionsOpen(false);setMediaState('loading');setMediaRetry(0);
    setAudience(null);setAudienceOpen(false);setAudienceBusy(false);setAudienceError('');
  },[story?.id]);
  React.useEffect(()=>{
    if(!story||mediaState!=='loading')return;
    // Native players sometimes never fire a failure callback on a stalled connection.
    // Show recovery instead of a permanently black Story after 12 seconds.
    const timer=setTimeout(()=>setMediaState(current=>current==='loading'?'error':current),12000);
    return ()=>clearTimeout(timer);
  },[story?.id,mediaState,mediaRetry]);
  React.useEffect(()=>{
    const subscription=AppState.addEventListener('change',state=>{
      if(state!=='active')progress.stopAnimation(value=>{remaining.current=Math.max(0,1-value);});
      setAppActive(state==='active');
    });
    return ()=>subscription.remove();
  },[progress]);
  const safeClose=()=>{if(submittingStory.current)return;
    if(audienceOpen){setAudienceOpen(false);setPaused(false);return;}
    onClose();};
  const pauseProgress=()=>{
    progress.stopAnimation(value=>{remaining.current=Math.max(0,1-value);});
    setPaused(true);
  };
  const resetProgress=()=>{remaining.current=1;progress.stopAnimation();progress.setValue(0);setReplyText('');};
  const go=(direction:-1|1)=>{
    if(!activeGroup||submittingStory.current||replyFocused||!appActive)return;
    if(direction===-1&&index>0){resetProgress();setIndex(i=>i-1);return;}
    if(direction===1&&index<activeGroup.stories.length-1){resetProgress();setIndex(i=>i+1);return;}
    const groupIndex=groups.findIndex(entry=>entry.key===activeGroup.key);
    const nextGroup=groups[groupIndex+direction];
    if(nextGroup){resetProgress();setCurrentKey(nextGroup.key);setIndex(direction===1?0:nextGroup.stories.length-1);return;}
    if(direction===1)safeClose();
  };
  // Drive both the visible progress bar and photo advancement from one animation.
  // Pausing resumes from the remaining duration rather than restarting 6 seconds.
  React.useEffect(()=>{
    if(!story||story.video||mediaState!=='ready'||paused||replyFocused||reactionsOpen||storyBusy||audienceOpen||!appActive)return;
    const animation=Animated.timing(progress,{toValue:1,duration:Math.max(50,6000*remaining.current),useNativeDriver:false});
    animation.start(({finished})=>{
      if(finished){
        const groupIndex=groups.findIndex(entry=>entry.key===activeGroup?.key);
        if(activeGroup&&index<activeGroup.stories.length-1){remaining.current=1;progress.setValue(0);setIndex(i=>i+1);}
        else if(groupIndex>=0&&groupIndex<groups.length-1){remaining.current=1;progress.setValue(0);setCurrentKey(groups[groupIndex+1]?.key??null);setIndex(0);}
        else safeClose();
      }
    });
    return ()=>{animation.stop();};
  },[story?.id,story?.video,mediaState,paused,replyFocused,reactionsOpen,storyBusy,audienceOpen,appActive,index,currentKey,groups,activeGroup?.key,onClose,progress]);
  // Polls and questions: load totals for this Story; answering pauses the Story.
  const storyStickerList=React.useMemo(()=>parseStickers(story?.stickers),[story?.id,story?.stickers]);
  const interactive=storyStickerList.some(x=>x.type==='POLL'||x.type==='QUESTION');
  const [stickerResults,setStickerResults]=useState<StickerResults|null>(null);
  const [answerIndex,setAnswerIndex]=useState<number|null>(null),[answerText,setAnswerText]=useState(''),[answerBusy,setAnswerBusy]=useState(false);
  const [answersOpen,setAnswersOpen]=useState<number|null>(null);
  const [highlightOpen,setHighlightOpen]=useState(false),[myHighlights,setMyHighlights]=useState<HighlightSummary[]|null>(null);
  const [highlightTitle,setHighlightTitle]=useState(''),[highlightBusy,setHighlightBusy]=useState(false);
  React.useEffect(()=>{
    setStickerResults(null);setAnswerIndex(null);setAnswersOpen(null);setHighlightOpen(false);
    if(!story||!interactive||!token)return;
    let alive=true;
    void storyStickerResults(story.id,token).then(r=>{if(alive)setStickerResults(r);}).catch(()=>{});
    return()=>{alive=false;};
  },[story?.id,interactive,token]);
  if(!group||!activeGroup||!story)return null;
  const uri=mediaSource(story.mediaUrl);
  const ownStory=story.authorUsername.toLowerCase()===username?.toLowerCase();
  const mediaReady=()=>{
    // Late native image/video callbacks may belong to a Story already skipped.
    const id=story.id,actor=token;
    if(activeStoryIdRef.current!==id||activeAccount.current!==actor)return;
    setMediaState('ready');
    // Record a view only for media that actually loaded in this active Story.
    if(!ownStory&&actor&&username&&!viewedStoryIds.current.has(id)){
      viewedStoryIds.current.add(id);
      void recordStoryView(id,actor).catch(()=>{
        if(activeAccount.current===actor)viewedStoryIds.current.delete(id);
      });
    }
  };
  const mediaFailed=()=>{
    if(activeStoryIdRef.current===story.id&&activeAccount.current===token)setMediaState('error');
  };
  const loadAudience=async()=>{
    if(!ownStory||!token||audienceBusy)return;
    pauseProgress();setAudienceOpen(true);setAudienceBusy(true);setAudienceError('');
    const id=story.id,actor=token,requestId=++audienceRequest.current;
    const stillCurrent=()=>activeAccount.current===actor&&activeStoryIdRef.current===id&&
      audienceRequest.current===requestId;
    try{const result=await storyAudience(id,actor);
      if(stillCurrent())setAudience(result);
    }catch(e){if(stillCurrent())setAudienceError(e instanceof Error?e.message:t('Não foi possível carregar as visualizações.'));}
    finally{if(stillCurrent())setAudienceBusy(false);}
  };
  const sendQuickReaction=async(emoji:string)=>{
    if(ownStory||!token||!username||storyBusy||submittingStory.current)return;
    submittingStory.current=true;setStoryBusy(true);pauseProgress();
    const id=story.id,actor=token,operation=++storyMutationEpoch.current;
    const current=()=>activeAccount.current===actor&&storyMutationEpoch.current===operation;
    try{await replyToStory(id,emoji,actor,username);
      if(current()&&activeStoryIdRef.current===id)Alert.alert(t('Reação enviada'),emoji+' '+t('A reação foi enviada em privado ao autor.'));
    }catch(e){if(current()&&activeStoryIdRef.current===id)Alert.alert(t('Reação'),e instanceof Error?e.message:t('Não foi possível confirmar a reação.'));}
    finally{if(current()){submittingStory.current=false;setStoryBusy(false);setPaused(false);}}
  };
  async function toggleLike(){
    if(!story||!token||!username||submittingStory.current)return;
    submittingStory.current=true;setStoryBusy(true);pauseProgress();
    const id=story.id,actor=token,operation=++storyMutationEpoch.current;
    const current=()=>activeAccount.current===actor&&storyMutationEpoch.current===operation;
    try{const updated=await toggleStoryLike(id,Boolean(story.likedByMe),actor,username);if(current()&&activeStoryIdRef.current===id)onUpdated(updated);}
    catch(e){if(current()&&activeStoryIdRef.current===id)Alert.alert(t('Gosto na Story'),e instanceof Error?e.message:t('Não foi possível atualizar o gosto.'));}
    finally{if(current()){submittingStory.current=false;setStoryBusy(false);setPaused(false);}}
  }
  async function sendReply(){
    const message=replyText.trim();
    if(!story||!token||!username||ownStory||!message||submittingStory.current)return;
    submittingStory.current=true;setStoryBusy(true);pauseProgress();
    const id=story.id,actor=token,operation=++storyMutationEpoch.current;
    const current=()=>activeAccount.current===actor&&storyMutationEpoch.current===operation;
    try{
      await replyToStory(id,message,actor,username);
      if(!current()||activeStoryIdRef.current!==id)return;
      setReplyText(value=>value.trim()===message?'':value);
      Alert.alert(t('Resposta enviada'),t('A tua resposta ficou guardada em privado. O autor recebe um aviso se tiver as notificações ativadas.'));
    }catch(e){if(current()&&activeStoryIdRef.current===id)Alert.alert(t('Resposta à Story'),e instanceof Error?e.message:t('Não foi possível confirmar a resposta. Verifica antes de repetires.'));}
    finally{if(current()){submittingStory.current=false;setStoryBusy(false);setPaused(false);}}
  }
  function confirmDeleteStory(){
    if(!story||!story.canDelete||!token||submittingStory.current)return;
    const storyId=story.id,actorToken=token;
    pauseProgress();
    Alert.alert(t('Eliminar Story?'), t('Esta Story será removida antes das 24 horas. A ação é definitiva.'), [
      {text:t('Cancelar'),style:'cancel',onPress:()=>setPaused(false)},
      {text:t('Eliminar'),style:'destructive',onPress:()=>{
        // A confirmation opened by an old account or Story is no longer valid.
        if(submittingStory.current||activeAccount.current!==actorToken||activeStoryIdRef.current!==storyId)return;
        submittingStory.current=true;setStoryBusy(true);
        const operation=++storyMutationEpoch.current;
        const current=()=>activeAccount.current===actorToken&&storyMutationEpoch.current===operation;
        void deleteStory(storyId,actorToken).then(()=>{
          if(current()&&activeStoryIdRef.current===storyId){onClose();onDeleted();}
        }).catch(e=>{
          if(current()&&activeStoryIdRef.current===storyId)Alert.alert(t('Story'),e instanceof Error?e.message:t('Não foi possível confirmar a eliminação.'));
        }).finally(()=>{
          if(current()){submittingStory.current=false;setStoryBusy(false);setPaused(false);}
        });
      }}
    ]);
  }
  async function shareStory(){
    if(!story||submittingStory.current)return;
    pauseProgress();
    try{await Share.share({message:[t('Story de {name} na Jynlo',{name:story.displayName}),story.caption?.trim(),uri?.startsWith('https://')?uri:null].filter(Boolean).join('\n')});}
    catch(e){Alert.alert(t('Partilhar Story'),e instanceof Error?e.message:t('Não foi possível partilhar.'));}
    finally{setPaused(false);}
  }
  const tapZone=(direction:-1|1)=>({
    onPress:()=>{if(!longPress.current)go(direction);},
    onPressIn:()=>{longPress.current=false;setPaused(true);progress.stopAnimation(value=>{remaining.current=Math.max(0,1-value);});},
    onPressOut:()=>setPaused(false),
    onLongPress:()=>{longPress.current=true;setPaused(true);},
    delayLongPress:250
  });
  return <Modal visible transparent={false} animationType="fade" onRequestClose={safeClose}>
    <KeyboardFrame style={{flex:1}}>
    <SafeAreaView style={styles.storyOverlay}
      onTouchStart={event=>{touchStartY.current=event.nativeEvent.pageY;}}
      onTouchEnd={event=>{
        const start=touchStartY.current;
        touchStartY.current=null;
        if(start!==null&&event.nativeEvent.pageY-start>110&&!replyFocused&&!audienceOpen)safeClose();
      }}
      onTouchCancel={()=>{touchStartY.current=null;}}>
      <View style={styles.storyProgress}>{activeGroup.stories.map((entry,i)=><Pressable key={entry.id} accessibilityRole="button" accessibilityLabel={`Ir para Story ${i+1}`} onPress={()=>{if(submittingStory.current||replyFocused||!appActive)return;resetProgress();setIndex(i);}} style={styles.progressPart}>
        {i<index?<View style={styles.storyProgressFill}/>:i===index?<Animated.View style={[styles.storyProgressFill,{width:story.video?'100%':progress.interpolate({inputRange:[0,1],outputRange:['0%','100%']})}]}/>:null}
      </Pressable>)}</View>
      <View style={styles.storyTop}><CircleAvatar name={story.displayName} image={activeGroup.avatar} size={34}/><Text style={styles.storyUser}>{activeGroup.name}</Text>{story.canDelete?<Pressable accessibilityRole="button" accessibilityLabel={t('Eliminar a minha Story')} disabled={storyBusy} onPress={confirmDeleteStory} style={styles.closeStory} hitSlop={6}><JynloIcon name="more" color={WHITE} size={22}/></Pressable>:null}<Pressable onPress={safeClose} style={styles.closeStory} accessibilityRole="button" accessibilityLabel={t('Fechar Story')}><Text style={styles.closeStoryText}>✕</Text></Pressable></View>
      <View style={styles.storyMedia}>{uri?(story.video?
        <MediaVideo key={story.id+'-'+mediaRetry} uri={uri} story muted={storyMuted}
          paused={paused||replyFocused||reactionsOpen||storyBusy||audienceOpen||!appActive||mediaState==='error'}
          onReady={mediaReady} onPlaybackError={mediaFailed}
          onEnd={()=>{if(activeStoryIdRef.current===story.id&&activeAccount.current===token)go(1);}}/>:
        <Image key={story.id+'-'+mediaRetry} source={mediaRequestSource(uri,token)}
          resizeMode="contain" style={styles.storyImage}
          onLoad={mediaReady} onError={mediaFailed}
          accessibilityLabel={story.altText||story.caption||t('Fotografia da Story')}/>):null}
        {mediaState==='loading'&&uri?<View pointerEvents="none" style={styles.storyMediaStatus}>
          <ActivityIndicator color={WHITE} size="large"/><Text style={styles.storyMediaStatusText}>{t('A carregar Story…')}</Text>
        </View>:null}
        {(!uri||mediaState==='error')?<View style={styles.storyMediaFailure}>
          <JynloIcon name="gallery" size={32} color={TEAL}/>
          <Text style={styles.storyMediaFailureTitle}>{t('Não foi possível mostrar esta Story')}</Text>
          <Text style={styles.storyMediaStatusText}>{t('Verifica a ligação ou tenta carregar novamente.')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Voltar a carregar Story')}
            style={styles.storyMediaRetry} onPress={()=>{
              setMediaState('loading');setMediaRetry(n=>n+1);
              if(token)void storyById(story.id,token,username).then(fresh=>{
                if(activeAccount.current===token&&activeStoryIdRef.current===story.id&&fresh.id===story.id)onUpdated(fresh);
              }).catch(()=>{
                // A failed retry for an earlier Story must never blank the next one.
                if(activeAccount.current===token&&activeStoryIdRef.current===story.id)setMediaState('error');
              });
            }}><Text style={styles.storyMediaRetryText}>{t('Tentar novamente')}</Text></Pressable>
        </View>:null}
        {story.caption?.trim()?(story.textX!=null&&story.textY!=null?
          <StoryTextPlacement caption={story.caption.trim()} geometry={{x:story.textX,y:story.textY,rotation:story.textRotation??0,zoom:story.textZoom??1}}
             appearance={{color:story.textColor||'white',background:story.textBackground||'dark',font:story.textFont||'modern'}}
             reservedTopPx={storyMetadataReservedHeight(story.locationLabel,story.taggedUsernames)}/>:
          <View pointerEvents="none" style={styles.storyCaptionLayer}><Text style={styles.storyCaptionOverlay}>{story.caption.trim()}</Text></View>):null}
        <View style={styles.storyTapZones} pointerEvents={mediaState==='error'||!uri||audienceOpen?'none':'box-none'}>
          <Pressable {...tapZone(-1)} accessibilityRole="button" accessibilityLabel={t('Story anterior')} style={styles.storyTapZone}/>
          <Pressable {...tapZone(1)} accessibilityRole="button" accessibilityLabel={t('Story seguinte')} style={styles.storyTapZone}/>
        </View>
        <StoryStickersLayer stickers={storyStickerList}
          interaction={{polls:stickerResults?.polls,answered:stickerResults?.answered,isAuthor:ownStory,
            answerCount:i=>stickerResults?.answers.filter(a=>a.index===i).length??0,
            onVote:(i,option)=>{if(!token||ownStory)return;void voteStoryPoll(story.id,i,option,token).then(setStickerResults).catch(e=>Alert.alert(t('Sondagem'),e instanceof Error?e.message:t('Não foi possível votar.')));},
            onAnswer:i=>{pauseProgress();setAnswerText('');setAnswerIndex(i);},
            onShowAnswers:i=>{pauseProgress();setAnswersOpen(i);}}}
          onOpenGame={sessionId=>{if(!submittingStory.current){pauseProgress();onClose();router.push({pathname:'/sessions/[id]',params:{id:String(sessionId)}});}}}
          onOpenProfile={profile=>{if(!submittingStory.current){pauseProgress();onClose();router.push({pathname:'/social/[username]',params:{username:profile}});}}}/>
        <StoryDetailsView locationLabel={story.locationLabel} taggedUsernames={story.taggedUsernames} showTime={story.showTime===true} createdAt={story.createdAt}
         onOpenLocation={label=>{pauseProgress();openPlace(label,()=>setPaused(false));}}
         onOpenProfile={profile=>{
          if(!submittingStory.current){
           pauseProgress();onClose();
           router.push({pathname:'/social/[username]',params:{username:profile}});
          }
         }}/>
      </View>
      <View style={styles.storyEngagement}>
        {ownStory?<Pressable accessibilityRole="button" accessibilityLabel={t('Ver quem viu esta Story')}
          disabled={audienceBusy} onPress={()=>void loadAudience()} style={[styles.storyEngagementAction,styles.storyViewsAction]}>
          <JynloIcon name="views" size={19} color={WHITE}/>
          <Text style={styles.storyEngagementText}>{audience?String(audience.viewCount):t('Visualizações')}</Text>
        </Pressable>:null}
        {ownStory&&activeGroup.key.startsWith('highlight-')?<Pressable accessibilityRole="button" accessibilityLabel={t('Tirar do destaque')}
          onPress={()=>{
            const highlight=Number(activeGroup.key.slice('highlight-'.length));
            if(!Number.isSafeInteger(highlight)||!token)return;
            pauseProgress();
            Alert.alert(t('Tirar do destaque?'),t('Se a Story tiver mais de 24 horas, deixa de existir.'),[
              {text:t('Cancelar'),style:'cancel',onPress:()=>setPaused(false)},
              {text:t('Tirar'),style:'destructive',onPress:()=>{void removeStoryFromHighlight(highlight,story.id,token)
                .then(()=>{onClose();Alert.alert(t('Destaques'),t('Story tirada do destaque.'));})
                .catch(e=>{setPaused(false);Alert.alert(t('Destaques'),e instanceof Error?e.message:t('Não foi possível tirar a Story.'));});}}]);
          }} style={styles.storyEngagementAction}><Text style={styles.storyEngagementText}>{t('Tirar do destaque')}</Text></Pressable>:null}
        {ownStory&&story.communityId==null&&story.teamId==null?<Pressable accessibilityRole="button" accessibilityLabel={t('Adicionar aos destaques')}
          onPress={()=>{pauseProgress();setHighlightOpen(true);setMyHighlights(null);
            if(username)void profileHighlights(username,token).then(setMyHighlights).catch(()=>setMyHighlights([]));}}
          style={styles.storyEngagementAction}><Text style={styles.storyEngagementText}>★ {t('Destacar')}</Text></Pressable>:null}
        {story.video?<Pressable accessibilityRole="button" accessibilityLabel={storyMuted?t('Ativar som do vídeo'):t('Silenciar vídeo')} onPress={()=>setStoryMuted(v=>!v)} style={styles.storyEngagementAction}>
          <JynloIcon name={storyMuted?'volume-off':'volume'} color={WHITE} size={21}/>
        </Pressable>:null}
        <Pressable accessibilityRole="button" accessibilityLabel={story.likedByMe?t('Retirar gosto da Story'):t('Gostar da Story')} disabled={storyBusy} onPress={()=>void toggleLike()} style={[styles.storyEngagementAction,styles.storyActionWithIcon]}>
          <JynloIcon name="like" size={20} color={story.likedByMe?tc('#FF778C'):WHITE} active={story.likedByMe}/><Text style={styles.storyEngagementText}>{story.likeCount||0}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Partilhar Story')} disabled={storyBusy} onPress={()=>void shareStory()} style={[styles.storyEngagementAction,styles.storyActionWithIcon]}><JynloIcon name="share" color={WHITE} size={21}/></Pressable>
      </View>
      {!ownStory?<View style={styles.storyReplyRow}>
        <TextInput value={replyText} onChangeText={setReplyText} onFocus={()=>{progress.stopAnimation(value=>{remaining.current=Math.max(0,1-value);});setReplyFocused(true);}} onBlur={()=>setReplyFocused(false)}
          placeholder={t('Responder em privado à Story…')} placeholderTextColor={MUTED} maxLength={500}
          accessibilityLabel={t('Resposta privada ao autor da Story')} style={styles.storyReplyInput}/>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Enviar resposta privada à Story')} disabled={storyBusy||!replyText.trim()} onPress={()=>void sendReply()} style={styles.storyReplySend}>
          {storyBusy?<ActivityIndicator size="small" color={INDIGO}/>:<JynloIcon name="send" size={21} color={INDIGO}/>}
        </Pressable>
      </View>:null}
      {!ownStory?<View style={styles.storyReactions}>
        <Pressable accessibilityRole="button" accessibilityLabel={reactionsOpen?t('Ocultar reações à Story'):t('Mostrar reações à Story')}
         accessibilityState={{expanded:reactionsOpen}} disabled={storyBusy} onPress={()=>{if(!reactionsOpen)pauseProgress();else setPaused(false);setReactionsOpen(value=>!value);}}
         style={styles.storyReactionDisclosure}>
         <JynloIcon name="like" color={TEAL} size={18}/>
         <Text style={styles.storyReactionsTitle}>{t('Reagir em privado')}</Text>
         <JynloIcon name={reactionsOpen?'chevron-up':'chevron-down'} color={TEAL} size={18}/>
        </Pressable>
        {reactionsOpen?<View style={styles.storyReactionRow}>{['❤️','🔥','👏','😂','😮','⚽'].map(emoji=>
          <Pressable key={emoji} accessibilityRole="button" accessibilityLabel={t('Reagir à Story com {v}',{v:emoji})}
            disabled={storyBusy} onPress={()=>void sendQuickReaction(emoji)} style={styles.storyReactionButton}>
            <Text style={styles.storyReactionEmoji}>{emoji}</Text>
          </Pressable>)}</View>:null}
      </View>:null}
      {!ownStory&&viewerHeight>=720?<Text style={styles.storyReplyHint}>{t('O autor pode ver que visualizaste esta Story. As reações e respostas são privadas.')}</Text>:null}
      {highlightOpen&&ownStory?<View style={styles.storyAudiencePanel}>
        <View style={styles.storyAudienceHeader}>
          <Text style={styles.storyAudienceTitle}>{t('Adicionar aos destaques')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar destaques')} onPress={()=>{setHighlightOpen(false);setPaused(false);}} style={styles.closeStory}>
            <Text style={styles.closeStoryText}>✕</Text></Pressable>
        </View>
        {myHighlights===null?<ActivityIndicator color={TEAL}/>:myHighlights.map(h=><Pressable key={h.id} accessibilityRole="button" disabled={highlightBusy}
          onPress={()=>{setHighlightBusy(true);void addStoryToHighlight(story.id,token,h.id,null).then(()=>{setHighlightOpen(false);setPaused(false);
            Alert.alert(t('Destaques'),t('Guardada em «{name}». Fica no teu perfil depois das 24 horas.',{name:h.title}));})
            .catch(e=>Alert.alert(t('Destaques'),e instanceof Error?e.message:t('Não foi possível guardar.'))).finally(()=>setHighlightBusy(false));}}
          style={[styles.storyEngagementAction,{marginBottom:6}]}><Text style={styles.storyEngagementText}>{h.title} · {h.count}</Text></Pressable>)}
        <View style={styles.storyReplyRow}>
          <TextInput value={highlightTitle} onChangeText={setHighlightTitle} maxLength={40} placeholder={t('Novo destaque, ex.: Época 2026/27')}
            placeholderTextColor={MUTED} style={styles.storyReplyInput} accessibilityLabel={t('Nome do novo destaque')}/>
          <Pressable accessibilityRole="button" disabled={highlightBusy||!highlightTitle.trim()} onPress={()=>{
            setHighlightBusy(true);void addStoryToHighlight(story.id,token,null,highlightTitle.trim()).then(h=>{setHighlightOpen(false);setPaused(false);setHighlightTitle('');
              Alert.alert(t('Destaques'),t('Guardada em «{name}». Fica no teu perfil depois das 24 horas.',{name:h.title}));})
              .catch(e=>Alert.alert(t('Destaques'),e instanceof Error?e.message:t('Não foi possível guardar.'))).finally(()=>setHighlightBusy(false));
          }} style={[styles.storyReplySend,(highlightBusy||!highlightTitle.trim())&&{opacity:.5}]}><Text style={styles.storyReplySendText}>{t('Criar')}</Text></Pressable>
        </View>
      </View>:null}
      {answerIndex!==null?<View style={styles.storyAudiencePanel}>
        <Text style={styles.storyAudienceTitle}>{storyStickerList[answerIndex]?.text}</Text>
        <TextInput value={answerText} onChangeText={setAnswerText} maxLength={200} autoFocus editable={!answerBusy}
          placeholder={t('Escreve a tua resposta')} placeholderTextColor={MUTED} style={styles.storyReplyInput} accessibilityLabel={t('Resposta à pergunta')}/>
        <View style={{flexDirection:'row',gap:8,justifyContent:'flex-end'}}>
          <Pressable accessibilityRole="button" onPress={()=>{setAnswerIndex(null);setPaused(false);}} style={styles.storyEngagementAction}>
            <Text style={styles.storyEngagementText}>{t('Cancelar')}</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={answerBusy||!answerText.trim()} onPress={()=>{
            const i=answerIndex;setAnswerBusy(true);
            void answerStoryQuestion(story.id,i,answerText.trim(),token).then(r=>{setStickerResults(r);setAnswerIndex(null);setPaused(false);
              Alert.alert(t('Resposta enviada'),t('Só o autor da Story a vê.'));})
              .catch(e=>Alert.alert(t('Pergunta'),e instanceof Error?e.message:t('Não foi possível enviar a resposta.')))
              .finally(()=>setAnswerBusy(false));
          }} style={[styles.storyReplySend,(answerBusy||!answerText.trim())&&{opacity:.5}]}>
            <Text style={styles.storyReplySendText}>{answerBusy?t('A enviar…'):t('Enviar')}</Text></Pressable>
        </View>
      </View>:null}
      {answersOpen!==null&&ownStory?<View style={styles.storyAudiencePanel}>
        <View style={styles.storyAudienceHeader}>
          <Text style={styles.storyAudienceTitle}>{storyStickerList[answersOpen]?.text}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar respostas')} onPress={()=>{setAnswersOpen(null);setPaused(false);}} style={styles.closeStory}>
            <Text style={styles.closeStoryText}>✕</Text></Pressable>
        </View>
        <ScrollView style={{maxHeight:260}}>
          {(stickerResults?.answers||[]).filter(a=>a.index===answersOpen).map((a,k)=><View key={k} style={{paddingVertical:8,gap:2}}>
            <Text style={{color:WHITE,fontWeight:'900'}}>{a.displayName} <Text style={{color:MUTED,fontWeight:'600'}}>@{a.username}</Text></Text>
            <Text style={{color:WHITE}}>{a.text}</Text></View>)}
          {!(stickerResults?.answers||[]).some(a=>a.index===answersOpen)?<Text style={{color:MUTED}}>{t('Ainda não há respostas.')}</Text>:null}
        </ScrollView>
      </View>:null}
      {audienceOpen&&ownStory?<View style={styles.storyAudiencePanel}>
        <View style={styles.storyAudienceHeader}>
          <Text style={styles.storyAudienceTitle}>{t('Quem viu a tua Story')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar visualizações')}
            onPress={()=>{setAudienceOpen(false);setPaused(false);}} style={styles.storyAudienceClose}>
            <Text style={styles.storyAudienceCloseText}>✕</Text>
          </Pressable>
        </View>
        {audienceBusy?<ActivityIndicator color={TEAL}/>:null}
        {audienceError?<Text accessibilityRole="alert" style={styles.storyMediaStatusText}>{audienceError}</Text>:null}
        {audience?<Text style={styles.storyAudienceCount}>{t('{a} visualizações únicas',{a:audience.viewCount})}</Text>:null}
        {audience&&audience.viewers.length===0?<Text style={styles.storyMediaStatusText}>{t('Ainda não há visualizações registadas.')}</Text>:null}
        <ScrollView style={styles.storyAudienceScroll} keyboardShouldPersistTaps="handled">
          {audience?.viewers.map(viewer=><Pressable key={viewer.username} accessibilityRole="button"
            accessibilityLabel={t('Abrir perfil de {v}',{v:viewer.username})} style={styles.storyViewerRow}
            onPress={()=>{onClose();router.push({pathname:'/social/[username]',params:{username:viewer.username}});}}>
            <CircleAvatar name={viewer.displayName||viewer.username} image={viewer.avatarUrl} size={36}/>
            <View style={{flex:1}}><Text style={styles.storyViewerName}>@{viewer.username}</Text>
              <Text style={styles.storyViewerTime}>{new Date(viewer.viewedAt).toLocaleString(currentLocale(),{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</Text></View>
          </Pressable>)}
        </ScrollView>
        {audience&&audience.viewCount>audience.viewers.length?<Text style={styles.storyMediaStatusText}>
          {t('A apresentar as 100 visualizações mais recentes disponíveis.')}
        </Text>:null}
      </View>:null}
    </SafeAreaView>
    </KeyboardFrame>
  </Modal>;
}
/** «Domingo, 6 dez» above the greeting. */
function greetingDay():string{
 const text=new Date().toLocaleDateString(currentLocale(),{weekday:'long',day:'numeric',month:'short'}).replace(/\./g,'');
 return text.charAt(0).toUpperCase()+text.slice(1);
}

export default function JynloFeedHome(){
  const router=useRouter();const auth=useAuth();
  const {width:screenWidth,height:screenHeight}=useWindowDimensions();
  const {compose,storyId,momentSession,teamStory,highlightId}=useLocalSearchParams<{compose?:string;storyId?:string;momentSession?:string;teamStory?:string;highlightId?:string}>();
  const activeStoryAccount=useRef<string|null>(auth.token);
  activeStoryAccount.current=auth.token;
  const [unreadNotifications,setUnreadNotifications]=useState(0);
  const [posts,setPosts]=useState<FeedItem[]>([]);
  const [stories,setStories]=useState<SocialStory[]>([]),[ownStories,setOwnStories]=useState<SocialStory[]>([]);
  const [loading,setLoading]=useState(false),[error,setError]=useState('');
  const [storyViewer,setStoryViewer]=useState<StoriesGroup|null>(null);
  const [storySheet,setStorySheet]=useState<'text'|'stickers'|'more'|null>(null);
  /** Place search opens full screen (field at the top, suggestions below), never hidden by the keyboard. */
  const [locationPicker,setLocationPicker]=useState<'post'|'story'|null>(null);
  const [storyComposer,setStoryComposer]=useState(false),[storyCaption,setStoryCaption]=useState('');
  useEffect(()=>{if(!storyComposer)setStorySheet(null);},[storyComposer]);
  const [storyLocation,setStoryLocation]=useState(''),[storyTags,setStoryTags]=useState('');
  const [storyPlaceOptions,setStoryPlaceOptions]=useState<SocialPlace[]>([]),[verifiedStoryPlace,setVerifiedStoryPlace]=useState(''),[storyPlaceLoading,setStoryPlaceLoading]=useState(false);
  const [storyFriendSearch,setStoryFriendSearch]=useState('');
  const [storyPublishCommunityId,setStoryPublishCommunityId]=useState<number|null>(null);
  const [storyPublishTeamId,setStoryPublishTeamId]=useState<number|null>(null);
  const [storyManagedTeams,setStoryManagedTeams]=useState<SportsTeam[]>([]);
  const [storyManagedCommunities,setStoryManagedCommunities]=useState<CommunityGroup[]>([]);
  const [storyManagedCommunitiesLoading,setStoryManagedCommunitiesLoading]=useState(false);
  const [storyManagedCommunitiesError,setStoryManagedCommunitiesError]=useState('');
  const [storyFriends,setStoryFriends]=useState<StoryFriend[]>([]);
  const [storyFriendsBusy,setStoryFriendsBusy]=useState(false),[storyFriendsError,setStoryFriendsError]=useState('');
  const [storySearchedProfiles,setStorySearchedProfiles]=useState<StoryFriend[]>([]),[storyProfileSearchBusy,setStoryProfileSearchBusy]=useState(false);
  const storyLocationRef=useRef(''),storyTagsRef=useRef('');
  const storyPhotoEditor=useRef<StoryPhotoEditorHandle>(null);
  // Photo being edited in the post composer (zoom, frame, mirror, filters, drawing).
  const [editingPostPhoto,setEditingPostPhoto]=useState<string|null>(null);
  const [storyEditing,setStoryEditing]=useState(false);
  const [showStoryTime,setShowStoryTime]=useState(false);
  const [storyAltText,setStoryAltText]=useState('');
  const [storyStickers,setStoryStickers]=useState<StorySticker[]>([]);
  const [storyStyleOpen,setStoryStyleOpen]=useState(false),[storyDetailsOpen,setStoryDetailsOpen]=useState(false);
  const [storyEditorOpenedAt,setStoryEditorOpenedAt]=useState(()=>new Date().toISOString());
  const [storyTextGeometry,setStoryTextGeometry]=useState<StoryTextGeometry>({x:50,y:78,rotation:0,zoom:1});
  const [storyAppearance,setStoryAppearance]=useState<StoryTextAppearance>({color:'white',background:'dark',font:'modern'});
  const storyGeometryRef=useRef<StoryTextGeometry>({x:50,y:78,rotation:0,zoom:1});
  const storyComposerRef=useRef(false);
  const storyComposerRevision=useRef(0);
  const storyCaptureRevision=storyComposerRevision.current;
  storyComposerRef.current=storyComposer;
  const [storyMedia,setStoryMedia]=useState<MobileMedia|null>(null);
  const storyCaptionRef=useRef(''),storyMediaRef=useRef<MobileMedia|null>(null);
  storyMediaRef.current=storyMedia;
  const [composerOpen,setComposerOpen]=useState(false);
  const [composerSessionId,setComposerSessionId]=useState<number|null>(null);
  const [expandedPostImage,setExpandedPostImage]=useState<ExpandedPostPhotos|null>(null);
  const [composerText,setComposerText]=useState(''),[composerLocation,setComposerLocation]=useState(''),[composerMedia,setComposerMedia]=useState<MobileMedia[]>([]);
  const [postPlaceOptions,setPostPlaceOptions]=useState<SocialPlace[]>([]),[verifiedPostPlace,setVerifiedPostPlace]=useState(''),[postPlaceLoading,setPostPlaceLoading]=useState(false);
  const composerTextRef=useRef(''),composerLocationRef=useRef('');
  const composerMediaRef=useRef<MobileMedia[]>([]);
  // Only the post most visible on screen plays its video (Instagram-style).
  const [activeVideoPost,setActiveVideoPost]=useState<string|null>(null);
  const onViewableFeed=useRef(({viewableItems}:{viewableItems:{key?:string|null;isViewable?:boolean}[]})=>setActiveVideoPost(pickActiveKey(viewableItems))).current;
  const postComposerScrollRef=useRef<ScrollViewInstance|null>(null);
  const storyComposerScrollRef=useRef<ScrollViewInstance|null>(null);
  const composerOpenRef=useRef(false);
  const postComposerRevision=useRef(0);
  composerOpenRef.current=composerOpen;
  composerTextRef.current=composerText;
  composerLocationRef.current=composerLocation;
  storyCaptionRef.current=storyCaption;
  storyLocationRef.current=storyLocation;storyTagsRef.current=storyTags;
  useEffect(()=>{
   if(!storyComposer||!auth.token||!auth.username){
    setStoryFriends([]);setStoryFriendsError('');return;
   }
   let active=true;
   setStoryFriends([]);setStoryFriendsBusy(true);setStoryFriendsError('');
   void storyMentionFriends(auth.token).then(friends=>{if(active)setStoryFriends(friends);})
    .catch(()=>{if(active)setStoryFriendsError(t('Não foi possível carregar os contactos. Podes escrever os nomes manualmente.'));})
    .finally(()=>{if(active)setStoryFriendsBusy(false);});
   return ()=>{active=false;};
  },[storyComposer,auth.token,auth.username]);

  useEffect(()=>{
    if(!composerOpen||!auth.token||composerLocation.trim().length<2||verifiedPostPlace===composerLocation.trim()){
      setPostPlaceOptions([]);setPostPlaceLoading(false);return;
    }
    let active=true;
    const timer=setTimeout(()=>{
      setPostPlaceLoading(true);
      void searchSocialPlaces(composerLocation,auth.token).then(places=>{
        if(active)setPostPlaceOptions(places);
      }).catch(()=>{if(active)setPostPlaceOptions([]);})
        .finally(()=>{if(active)setPostPlaceLoading(false);});
    },350);
    return()=>{active=false;clearTimeout(timer);};
  },[composerOpen,composerLocation,verifiedPostPlace,auth.token]);
  useEffect(()=>{
    if(!storyComposer||!auth.token||storyLocation.trim().length<2||verifiedStoryPlace===storyLocation.trim()){
      setStoryPlaceOptions([]);setStoryPlaceLoading(false);return;
    }
    let active=true;
    const timer=setTimeout(()=>{
      setStoryPlaceLoading(true);
      void searchSocialPlaces(storyLocation,auth.token).then(places=>{
        if(active)setStoryPlaceOptions(places);
      }).catch(()=>{if(active)setStoryPlaceOptions([]);})
        .finally(()=>{if(active)setStoryPlaceLoading(false);});
    },350);
    return()=>{active=false;clearTimeout(timer);};
  },[storyComposer,storyLocation,verifiedStoryPlace,auth.token]);
  useEffect(()=>{
    if(!storyComposer||!auth.token||!auth.username){
      setStoryManagedCommunities([]);setStoryManagedTeams([]);setStoryManagedCommunitiesLoading(false);
      setStoryManagedCommunitiesError('');return;
    }
    let active=true;
    setStoryManagedCommunitiesLoading(true);setStoryManagedCommunitiesError('');
    setStoryManagedTeams([]);
    void mySportsTeams(auth.token).then(teams=>{if(active)setStoryManagedTeams(teams);})
      .catch(()=>{if(active)setStoryManagedTeams([]);});
    void myCommunities(auth.token,auth.username).then(groups=>{
      if(!active)return;
      // Organizers always; plain members when the organizers let members post.
      setStoryManagedCommunities(groups.filter(group=>group.visibility==='PUBLIC'&&
        (group.myRole==='OWNER'||group.myRole==='ADMIN'||group.membersCanPost===true)));
    }).catch(()=>{
      if(active){setStoryManagedCommunities([]);setStoryManagedCommunitiesError(t('Não foi possível carregar as comunidades disponíveis.'));}
    }).finally(()=>{if(active)setStoryManagedCommunitiesLoading(false);});
    return()=>{active=false;};
  },[storyComposer,auth.token,auth.username]);
  useEffect(()=>{
    const term=storyFriendSearch.trim().replace(/^@/,'');
    if(!storyComposer||!auth.token||term.length<3){
      setStorySearchedProfiles([]);setStoryProfileSearchBusy(false);return;
    }
    let active=true;
    const timer=setTimeout(()=>{
      setStoryProfileSearchBusy(true);
      void searchStoryMentionProfiles(term,auth.token).then(profiles=>{
        if(active)setStorySearchedProfiles(profiles);
      }).catch(()=>{if(active)setStorySearchedProfiles([]);})
        .finally(()=>{if(active)setStoryProfileSearchBusy(false);});
    },350);
    return()=>{active=false;clearTimeout(timer);};
  },[storyComposer,storyFriendSearch,auth.token]);
  storyGeometryRef.current=storyTextGeometry;
  // Full-screen editors are scrollable, but Android resizing does not always
  // bring the focused lower input above the keyboard. Keep both composers
  // independent so closing or switching modals never scrolls the wrong one.
  useEffect(()=>{
    if(!composerOpen&&!storyComposer)return;
    const showEvent=Platform.OS==='ios'?'keyboardWillShow':'keyboardDidShow';
    const subscription=Keyboard.addListener(showEvent,()=>{
      const focused=TextInput.State.currentlyFocusedInput?.();
      if(!focused)return;
      const scroller=storyComposer?storyComposerScrollRef.current:postComposerScrollRef.current;
      scroller?.scrollResponderScrollNativeHandleToKeyboard(focused,28,true);
    });
    return()=>subscription.remove();
  },[composerOpen,storyComposer]);
  const scrollComposerInput=(kind:'post'|'story',target:Parameters<ScrollViewInstance['scrollResponderScrollNativeHandleToKeyboard']>[0]|undefined)=>{
     if(target==null)return;
    const scroller=kind==='post'?postComposerScrollRef.current:storyComposerScrollRef.current;
    scroller?.scrollResponderScrollNativeHandleToKeyboard(target,28,true);
  };
  const [publishing,setPublishing]=useState(false),[storyPublishing,setStoryPublishing]=useState(false),[busyPost,setBusyPost]=useState<number|null>(null);
  // State updates are async: refs prevent duplicate POSTs during rapid taps.
  const postInFlight=useRef(false),storyInFlight=useRef(false),mediaPickerInFlight=useRef(false);
  const [editingPost,setEditingPost]=useState<FeedItem|null>(null);
  const [postMenuItem,setPostMenuItem]=useState<FeedItem|null>(null);
  const [savedIds,setSavedIds]=useState<number[]>([]);
  const [shareText,setShareText]=useState<string|null>(null);
  useFocusEffect(useCallback(()=>{
    let alive=true;
    if(!auth.token){setSavedIds([]);return()=>{alive=false;};}
    void savedFeedPostIds(auth.token).then(ids=>{if(alive)setSavedIds(ids);}).catch(()=>{});
    return()=>{alive=false;};
  },[auth.token]));
  function toggleSaved(post:FeedItem){
    const id=post.postId;if(!id||!auth.token)return;
    const saved=!savedIds.includes(id);
    setSavedIds(list=>saved?[id,...list]:list.filter(x=>x!==id));
    void setPostSaved(id,saved,auth.token).then(()=>{
      Alert.alert(t('Guardados'),saved?t('Publicação guardada. Encontras em Perfil → Guardados.'):t('Publicação tirada dos guardados.'));
    }).catch(e=>{
      setSavedIds(list=>saved?list.filter(x=>x!==id):[id,...list]);
      Alert.alert(t('Guardados'),e instanceof Error?e.message:t('Não foi possível guardar.'));
    });
  }
  // Store requirement: any post, comment or author can be reported/blocked from where it is seen.
  const [reportTarget,setReportTarget]=useState<{kind:'post';postId:number;author:string}|{kind:'comment';postId:number;commentId:number;author:string}|null>(null);
  const [blockedAuthors,setBlockedAuthors]=useState<string[]>([]);
  const [expandedComments,setExpandedComments]=useState<number|null>(null),[comments,setComments]=useState<SocialComment[]>([]),[commentText,setCommentText]=useState(''),[commentsLoading,setCommentsLoading]=useState(false);
  const [editingComment,setEditingComment]=useState<number|null>(null),[editCommentDraft,setEditCommentDraft]=useState('');
  const [commentWriteBusy,setCommentWriteBusy]=useState<number|null>(null);
  const commentWriteLock=useRef(false);
  const postActionInFlight=useRef(false);
  const sessionCancelInFlight=useRef(false);
  const [sessionCancelBusyId,setSessionCancelBusyId]=useState<number|null>(null);
  const reloadNumber=useRef(0);
  const commentsRequest=useRef(0);
  const feedIdentity=useRef('');
  const recentlyConfirmedPosts=useRef<Array<{item:FeedItem;until:number}>>([]);
  const verifiedPostLikes=useRef<Map<number,{likedByMe:boolean;likeCount:number;until:number}>>(new Map());
  const confirmedCommentFloors=useRef<Map<number,{count:number;until:number}>>(new Map());
  const confirmedPostEdits=useRef<Map<number,{content:string;location:string|null;until:number}>>(new Map());
  // Authoritative delete/hide responses must outlive feed requests that were
  // already in flight. Clear a tombstone only when the backend omits the item.
  const confirmedRemovedFeedKeys=useRef<Set<string>>(new Set());
  const [publishNotice,setPublishNotice]=useState<'post'|'story'|null>(null);
  // "Publicar em": profile (null) or one community / team feed the user belongs to.
  const [postDestination,setPostDestination]=useState<PostDestination|null>(null);
  const [postDestinations,setPostDestinations]=useState<PostDestination[]>([]);
  const [destinationNotice,setDestinationNotice]=useState<PostDestination|null>(null);
  useEffect(()=>{
    if(!composerOpen||!auth.token||!auth.username||DEMO_MODE){setPostDestinations([]);return;}
    let active=true;
    const token=auth.token,username=auth.username;
    void Promise.allSettled([myCommunities(token,username),mySportsTeams(token)]).then(([groups,teams])=>{
      if(!active)return;
      const list:PostDestination[]=[];
      if(groups.status==='fulfilled')for(const group of groups.value)
        if((group.membersCanPost!==false||group.myRole==='OWNER'||group.myRole==='ADMIN')&&Number.isSafeInteger(group.id)&&group.id>0)
          list.push({kind:'community',id:group.id,name:group.name});
      if(teams.status==='fulfilled')for(const team of teams.value)
        if(team.feedEnabled!==false&&Number.isSafeInteger(team.id)&&team.id>0)list.push({kind:'team',id:team.id,name:team.name});
      setPostDestinations(list);
    });
    return()=>{active=false;};
  },[composerOpen,auth.token,auth.username]);
  useEffect(()=>{if(!destinationNotice)return;const timer=setTimeout(()=>setDestinationNotice(null),5000);return()=>clearTimeout(timer);},[destinationNotice]);
  // The confirmation floats over the feed and goes away by itself.
  useEffect(()=>{if(!publishNotice)return;const timer=setTimeout(()=>setPublishNotice(null),5000);return()=>clearTimeout(timer);},[publishNotice]);
  const [confirmedPostId,setConfirmedPostId]=useState<number|null>(null);
  const [postPublishError,setPostPublishError]=useState(''),[storyPublishError,setStoryPublishError]=useState('');
  const [postRetryAcknowledged,setPostRetryAcknowledged]=useState(true);
  const [storyRetryAcknowledged,setStoryRetryAcknowledged]=useState(true);
  const [postVerifyLoading,setPostVerifyLoading]=useState(false);
  const [postVerifyItems,setPostVerifyItems]=useState<FeedItem[]|null>(null);
  const [postVerifyError,setPostVerifyError]=useState('');
  const postVerifyRevision=useRef(0);
  const recentlyConfirmedStories=useRef<Array<{item:SocialStory;until:number}>>([]);
  const hiddenKeysRef=useRef<string[]>([]);
  const [hiddenKeys,setHiddenKeys]=useState<string[]>([]);
  const [recentlyHidden,setRecentlyHidden]=useState<string|null>(null);
  const [showAllAttendance,setShowAllAttendance]=useState(false);
   const [myProfilePhoto,setMyProfilePhoto]=useState<string|null>(null);
   const [myFirstName,setMyFirstName]=useState<string|null>(null);
  const [hiddenReady,setHiddenReady]=useState(false);
  // A canceled first reload must not permanently hide all posts while the
  // persisted visibility preferences have not finished loading.
  const hiddenReadyRef=useRef(false);
  const load=useCallback(async()=>{
    const id=++reloadNumber.current;
    const identity=auth.token&&auth.username?`${auth.username}:${auth.token}`:'guest';
    const identityChanged=feedIdentity.current!==identity;
    if(identityChanged){
      feedIdentity.current=identity;
      // Never keep previous-account stories, private comments or pending media
      // visible when a user logs out or signs into a different account.
      commentsRequest.current++;
      // A previous account's request must not block the new account or
      // release a newer action lock when its own finally handler runs.
      postActionInFlight.current=false;commentWriteLock.current=false;sessionCancelInFlight.current=false;setSessionCancelBusyId(null);
      postInFlight.current=false;storyInFlight.current=false;mediaPickerInFlight.current=false;
      setPublishing(false);setStoryPublishing(false);
      confirmedRemovedFeedKeys.current.clear();verifiedPostLikes.current.clear();confirmedCommentFloors.current.clear();confirmedPostEdits.current.clear();
      setReportTarget(null);setBlockedAuthors([]);
      recentlyConfirmedPosts.current=[];recentlyConfirmedStories.current=[];setPublishNotice(null);setConfirmedPostId(null);setPostPublishError('');setStoryPublishError('');
      setPosts([]);setStories([]);setOwnStories([]);setEditingPost(null);setPostMenuItem(null);setMyProfilePhoto(null);
      hiddenKeysRef.current=[];setHiddenKeys([]);setRecentlyHidden(null);hiddenReadyRef.current=false;setHiddenReady(false);setShowAllAttendance(false);
      setStoryViewer(null);storyComposerRevision.current++;storyComposerRef.current=false;setStoryComposer(false);setStoryMedia(null);setStoryCaption('');
      storyCaptionRef.current='';storyMediaRef.current=null;
      setStoryLocation('');setStoryTags('');storyLocationRef.current='';storyTagsRef.current='';setStoryStickers([]);
      setStoryPublishCommunityId(null);setStoryPublishTeamId(null);setStoryManagedCommunities([]);setStoryManagedTeams([]);setStorySearchedProfiles([]);setStoryFriendSearch('');
      setStoryTextGeometry({x:50,y:78,rotation:0,zoom:1});setStoryAppearance({color:'white',background:'dark',font:'modern'});setShowStoryTime(false);setStoryAltText('');setStoryStickers([]);setExpandedPostImage(null);
      postComposerRevision.current++;composerOpenRef.current=false;setComposerOpen(false);setComposerSessionId(null);changeComposerMedia(()=>[]);setComposerText('');setComposerLocation('');
      setExpandedComments(null);setComments([]);setCommentText('');setCommentsLoading(false);setEditingComment(null);setEditCommentDraft('');setCommentWriteBusy(null);setBusyPost(null);
    }
    setLoading(true);setError('');
    const fetches=await Promise.allSettled([
      auth.token&&auth.username?socialFeed(auth.token,auth.username):Promise.resolve([]),
      auth.token?storyFeed(auth.token,auth.username):Promise.resolve([]),
      auth.token?myStories(auth.token,auth.username):Promise.resolve([]),
      (identityChanged||!hiddenReadyRef.current)&&auth.token&&auth.username?readHiddenFeedEntries(auth.username):Promise.resolve(hiddenKeysRef.current),
       auth.token?request<{profilePicUrl?:string|null}>('/api/profile/me/mobile',{token:auth.token}):Promise.resolve(null)
    ]);
    if(id!==reloadNumber.current)return;
    const value=<T,>(i:number,fallback:T):T=>{const entry=fetches[i];return entry?.status==='fulfilled'?(entry as PromiseFulfilledResult<T>).value:fallback;};
    if(fetches[0].status==='fulfilled'){
      const received=value(0,[] as FeedItem[]);
      // A pre-delete GET may finish after a successful DELETE.
      const reconciled=reconcileRemovedFeedKeys(confirmedRemovedFeedKeys.current,received);
      confirmedRemovedFeedKeys.current=reconciled.removed;
      const visibleReceived=reconciled.visible;
      recentlyConfirmedPosts.current=recentlyConfirmedPosts.current.filter(entry=>
        entry.until>Date.now()&&!received.some(item=>item.postId===entry.item.postId)&&
        !(removedFeedKey(entry.item)&&confirmedRemovedFeedKeys.current.has(removedFeedKey(entry.item)!)));
      const merged=[...recentlyConfirmedPosts.current.map(entry=>entry.item),...visibleReceived];
      const likes=reconcilePostLikes(verifiedPostLikes.current,merged);
      verifiedPostLikes.current=likes.receipts;
      const comments=reconcileCommentCounts(confirmedCommentFloors.current,likes.posts);
      confirmedCommentFloors.current=comments.floors;
      const edits=reconcilePostEdits(confirmedPostEdits.current,comments.posts);
      confirmedPostEdits.current=edits.edits;
      setPosts(edits.posts);
    }
    if(fetches[1].status==='fulfilled'){
      const received=value(1,[] as SocialStory[]);
      // The public Story endpoint can lag behind the confirmed POST. Keep the
      // author's newly created Story visible while the listing catches up.
      const fresh=recentlyConfirmedStories.current.filter(entry=>
        entry.until>Date.now()&&!received.some(story=>story.id===entry.item.id));
      const ids=new Set(fresh.map(entry=>entry.item.id));
      setStories([...fresh.map(entry=>entry.item),...received.filter(story=>!ids.has(story.id))]);
    }
    if(fetches[2].status==='fulfilled'){
      const received=value(2,[] as SocialStory[]);
      recentlyConfirmedStories.current=recentlyConfirmedStories.current.filter(entry=>entry.until>Date.now()&&!received.some(item=>item.id===entry.item.id));
      setOwnStories([...recentlyConfirmedStories.current.map(entry=>entry.item),...received]);
    }
     if(fetches[4].status==='fulfilled'){const me=value(4,null as {profilePicUrl?:string|null;nickname?:string|null;fullName?:string|null}|null);
      setMyProfilePhoto(me?.profilePicUrl||null);setMyFirstName((me?.nickname||me?.fullName||'').trim().split(/\s+/)[0]||null);}
    if(!hiddenReadyRef.current){
      // Failure to read local visibility preferences must never be treated
      // as an empty hidden list: preserve the user's choice across refreshes.
      if(fetches[3].status==='fulfilled'){
        const stored=value(3,[] as string[]);
        hiddenKeysRef.current=stored;setHiddenKeys(stored);
        hiddenReadyRef.current=true;setHiddenReady(true);
      }else{
        setError(t('Não foi possível ler as publicações ocultadas neste dispositivo. Tenta novamente para proteger as tuas preferências.'));
      }
    }
    if(fetches[3].status==='rejected'&&!hiddenReadyRef.current)
      setError(t('Não foi possível ler as publicações ocultadas neste dispositivo. Tenta novamente para proteger as tuas preferências.'));
    else if(fetches[0].status==='rejected')
      setError(t('Não foi possível atualizar as publicações. O conteúdo apresentado pode estar desatualizado. Tenta novamente.'));
    else if(fetches[1].status==='rejected'||fetches[2].status==='rejected')
      setError(t('Não foi possível atualizar as Stories. As Stories apresentadas podem estar desatualizadas. Tenta novamente.'));
    setLoading(false);
  },[auth.token,auth.username]);
  useFocusEffect(useCallback(()=>{if(!auth.ready||(!auth.token&&!auth.browsingAsGuest))return;void load();return ()=>{reloadNumber.current++;};},[auth.ready,auth.token,auth.browsingAsGuest,load]));
  // The central + action reuses the same authenticated composers as the Feed.
  // Consume the route intent once to avoid reopening it after dismissal.
  useEffect(()=>{
    if(momentSession || (compose!=='post'&&compose!=='story'))return;
    if(!auth.ready)return;
    router.setParams({compose:undefined,teamStory:undefined});
    if(!auth.token||!auth.username){
      router.push({pathname:'/login',params:{redirect:'/'}});
      return;
    }
    if(compose==='post')openPostComposer();
    else {
      openStoryComposer();
      // The URL is not an authorization grant: only preselect owned teams.
      if(teamStory&&/^[1-9][0-9]*$/.test(teamStory)&&Number.isSafeInteger(Number(teamStory))){
        const requestedId=Number(teamStory),actor=auth.token;
        void mySportsTeams(actor).then(teams=>{
          if(activeStoryAccount.current!==actor||!storyComposerRef.current)return;
          if(teams.some(team=>team.id===requestedId))setStoryPublishTeamId(requestedId);
          else setStoryPublishError(t('Já não tens autorização para publicar como esta equipa.'));
        }).catch(()=>{
          if(activeStoryAccount.current===actor&&storyComposerRef.current)
            setStoryPublishError(t('Não foi possível confirmar a equipa. Escolhe-a novamente.'));
        });
      }
    }
  },[compose,momentSession,teamStory,auth.ready,auth.token,auth.username,router]);
  useEffect(()=>{
    if(!momentSession||!auth.ready)return;
    // Consume the intent before fetching eligibility; no automatic posts.
    router.setParams({momentSession:undefined,compose:undefined});
    if(!auth.token||!auth.username){router.push({pathname:'/login',params:{redirect:'/'}});return;}
    if(!/^[1-9][0-9]{0,12}$/.test(momentSession))return;
    const gameId=Number(momentSession),actor=auth.token,username=auth.username;
    if(!Number.isSafeInteger(gameId))return;
    void sessionDetail(gameId,actor,username).then(game=>{
      if(activeStoryAccount.current!==actor)return;
      if(game.status!=='COMPLETED'||game.canSharePublicly!==true||
        (!game.joined&&game.creatorUsername?.toLowerCase()!==username.toLowerCase())){
        setError(t('Só os participantes ou o organizador podem partilhar momentos de um jogo público concluído.'));
        return;
      }
      openPostComposer(gameId);
    }).catch(()=>{
      if(activeStoryAccount.current===actor)setError(t('Não foi possível confirmar o jogo para partilhar o momento.'));
    });
  },[momentSession,auth.ready,auth.token,auth.username,router]);
  useEffect(()=>{
    if(typeof storyId!=='string'||!auth.ready||!auth.token)return;
    // Consume the deep link exactly once; no automatic retries for expired Stories.
    router.setParams({storyId:undefined});
    if(!/^[1-9][0-9]{0,15}$/.test(storyId))return;
    const originalToken=auth.token;
    void storyById(Number(storyId),originalToken,auth.username).then(story=>{
      if(activeStoryAccount.current!==originalToken)return;
      setStoryViewer({key:'notification-story-'+story.id,name:story.displayName,
        avatar:story.avatarUrl,stories:[story]});
    }).catch(()=>{
      if(activeStoryAccount.current===originalToken)
        Alert.alert(t('Story indisponível'),t('Esta Story pode ter expirado ou já não estar acessível.'));
    });
  },[storyId,auth.ready,auth.token,router]);
  useEffect(()=>{
    if(typeof highlightId!=='string'||!auth.ready||!auth.token)return;
    router.setParams({highlightId:undefined});
    if(!/^[1-9][0-9]{0,15}$/.test(highlightId))return;
    const originalToken=auth.token;
    void highlightDetail(Number(highlightId),originalToken).then(h=>{
      if(activeStoryAccount.current!==originalToken||!h.stories.length)return;
      const first=h.stories[0]!;
      setStoryViewer({key:'highlight-'+h.id,name:h.title,avatar:first.avatarUrl,stories:h.stories});
    }).catch(()=>{
      if(activeStoryAccount.current===originalToken)Alert.alert(t('Destaque indisponível'),t('Este destaque já não está acessível.'));
    });
  },[highlightId,auth.ready,auth.token,router]);
  // Only render a notification indicator after a successful server-backed count.
  // Clear it on account change, and avoid leaking a previous user's unread state.
  useFocusEffect(useCallback(()=>{
    let active=true;
    setUnreadNotifications(0);
    if(!auth.token||!auth.username)return ()=>{active=false;};
    const token=auth.token,username=auth.username;
    const refresh=async()=>{
      // Community invitations may arrive by email without an accompanying
      // notifications row. Never hide these pending invites from the bell.
      const [notifications,communityInvitations]=await Promise.allSettled([
        myNotifications(token,username),myCommunityInvites(token,username)
      ]);
      if(!active)return;
      const unread=notifications.status==='fulfilled'?
        notifications.value.filter(item=>!item.read).length:0;
      const pending=communityInvitations.status==='fulfilled'?communityInvitations.value.length:0;
      // The bell is a presence indicator; it is not an additive count that
      // could accidentally double count an invite also in notifications.
      setUnreadNotifications(Math.max(unread,pending));
    };
    void refresh();
    const subscription=AppState.addEventListener('change',state=>{
      if(state==='active')void refresh();
    });
    return ()=>{active=false;subscription.remove();};
  },[auth.token,auth.username]));
  const currentFeedIdentity=auth.token&&auth.username?`${auth.username}:${auth.token}`:'guest';
  // A newly signed-in account must never see the previous account's Story modal
  // during the render before useFocusEffect clears old asynchronous state.
  const identityMatches=feedIdentity.current===currentFeedIdentity;
  const visibleStoryViewer=identityMatches?storyViewer:null;
  const storyGroups=useMemo(()=>groupStories(ownStories,stories) as StoriesGroup[],[ownStories,stories]);
  const visibleStoryGroups=identityMatches?storyGroups:[];
  // People live right now go first in the stories rail, with a red "AO VIVO" ring.
  const [livesNow,setLivesNow]=useState<PersonalLiveEvent[]>([]);
  // Asked again every time the home screen comes back (e.g. right after ending your own live),
  // and every 15 s while it stays open.
  useFocusEffect(useCallback(()=>{
    if(!auth.token){setLivesNow([]);return;}
    const token=auth.token;let alive=true;
    const load=()=>{if(AppState.currentState!=='active')return;
      void activePersonalLives(token).then(items=>{if(alive)setLivesNow(items.filter(item=>item.status==='LIVE'));}).catch(()=>{});};
    load();const timer=setInterval(load,15000);
    return()=>{alive=false;clearInterval(timer);};
  },[auth.token]));
  const visibleLives=identityMatches?livesNow:[];
  const visiblePosts=identityMatches&&hiddenReady?posts.filter(item=>{
    const key=feedEntryKey(item);return !key||!hiddenKeys.includes(key);
  }):[];
  const attendanceGroups=attendanceDigest(visiblePosts,auth.username) as Array<{sessionId:number;item:FeedItem;count:number;ownActivity:FeedItem|null}>;
  const normalPosts=visiblePosts.filter(item=>!isDigestAttendance(item)
    &&!blockedAuthors.includes(item.authorUsername.toLowerCase()));
  function persistVisibility(keys:string[],identity:string,username:string){
    hiddenKeysRef.current=keys;setHiddenKeys(keys);
    void writeHiddenFeedEntries(username,keys).catch(()=>{
      if(feedIdentity.current===identity)
        setError(t('A preferência foi aplicada neste ecrã, mas não foi possível guardá-la no telemóvel.'));
    });
  }
  function hideFromFeed(item:FeedItem){
    if(!auth.token||!auth.username||!identityMatches||!hiddenReady)return;
    const key=feedEntryKey(item);if(!key)return;
    const keys=hideEntry(hiddenKeysRef.current,key);
    setRecentlyHidden(key);
    persistVisibility(keys,currentFeedIdentity,auth.username);
    // Posts are also hidden in the account, so they stay hidden on the web and other phones.
    if(item.type==='POST'&&item.postId){
      const identity=currentFeedIdentity;
      void hideFeedPost(item.postId,auth.token).catch(()=>{
        if(feedIdentity.current===identity)setError(t('A publicação ficou oculta neste telemóvel, mas não foi possível guardá-lo na tua conta.'));
      });
    }
  }
  function undoHide(){
    if(!recentlyHidden||!auth.token||!auth.username||!identityMatches)return;
    persistVisibility(showEntry(hiddenKeysRef.current,recentlyHidden),currentFeedIdentity,auth.username);
    const postMatch=/^post:(\d+)$/.exec(recentlyHidden);
    if(postMatch)void restoreFeedPost(Number(postMatch[1]),auth.token).catch(()=>{});
    setRecentlyHidden(null);
  }
  function confirmBlockAuthor(item:FeedItem){
    const author=item.authorUsername;
    if(!auth.token||!author)return;
    const token=auth.token;
    Alert.alert(t('Bloquear @{v}',{v:author})+'?',t('Deixas de ver as publicações desta pessoa e ela deixa de te poder contactar. Podes desbloquear no perfil dela.'),[
      {text:t('Cancelar'),style:'cancel'},
      {text:t('Bloquear'),style:'destructive',onPress:()=>{
        void blockUser(author,token).then(()=>{
          setBlockedAuthors(current=>[...new Set([...current,author.toLowerCase()])]);
          Alert.alert(t('Bloqueado'),t('Já não vais ver publicações de @{v}',{v:author})+'.');
        }).catch(e=>Alert.alert(t('Não foi possível bloquear'),e instanceof Error?e.message:t('Tenta novamente.')));
      }}
    ]);
  }
  function openPostMenu(item:FeedItem){
    if(!auth.token||!auth.username||!identityMatches||busyPost!==null)return;
    setPostMenuItem(item);
  }
  function deleteOwnedPost(item:FeedItem){
    if(!auth.token||!auth.username||!item.postId||item.authorUsername.toLowerCase()!==auth.username.toLowerCase())return;
    setPostMenuItem(null);
    const id=item.postId,actor=auth.token,identity=currentFeedIdentity;
    Alert.alert(t('Eliminar publicação?'),t('A publicação será removida do perfil e do feed. Esta ação não pode ser desfeita.'),[
      {text:t('Cancelar'),style:'cancel'},
      {text:t('Eliminar'),style:'destructive',onPress:()=>{
        if(busyPost!==null||postActionInFlight.current||feedIdentity.current!==identity||!actor)return;
        postActionInFlight.current=true;setBusyPost(id);
        void deletePost(id,actor).then(()=>{
          if(feedIdentity.current===identity){
            const key=removedFeedKey(item);
            if(key)confirmedRemovedFeedKeys.current.add(key);
            verifiedPostLikes.current.delete(id);confirmedCommentFloors.current.delete(id);confirmedPostEdits.current.delete(id);
            recentlyConfirmedPosts.current=recentlyConfirmedPosts.current.filter(entry=>entry.item.postId!==id);
            setPosts(old=>old.filter(x=>x.postId!==id));
          }
        }).catch(()=>{if(feedIdentity.current===identity)setError(t('Não foi possível confirmar a eliminação. Atualiza o feed antes de repetir.'));})
        .finally(()=>{if(feedIdentity.current===identity){postActionInFlight.current=false;setBusyPost(null);}});
      }}
    ]);
  }
  function hideOwnAttendance(item:FeedItem){
    if(!auth.token||!item.sessionId||busyPost!==null||postActionInFlight.current||item.type!=='SESSION_ATTENDED')return;
    setPostMenuItem(null);
    const identity=currentFeedIdentity,id=item.sessionId,actor=auth.token;
    postActionInFlight.current=true;setBusyPost(-id);
    void hideAttendanceActivity(id,actor).then(()=>{
      if(feedIdentity.current===identity){
        const key=removedFeedKey(item);
        if(key)confirmedRemovedFeedKeys.current.add(key);
        setPosts(old=>old.filter(x=>!(x.type==='SESSION_ATTENDED'&&x.sessionId===id&&x.authorUsername===item.authorUsername)));
      }
    }).catch(()=>{if(feedIdentity.current===identity)setError(t('Não foi possível ocultar a atividade no servidor.'));})
    .finally(()=>{if(feedIdentity.current===identity){postActionInFlight.current=false;setBusyPost(null);}});
  }
  async function shareFeedSession(item:FeedItem){
    if(!Number.isSafeInteger(item.sessionId)||!item.sessionId||item.sessionId<=0)return;
    try{
      await Share.share({message:sharedPostLink(item)});
    }catch(e){
      Alert.alert(t('Partilhar jogo'),e instanceof Error?e.message:t('Não foi possível partilhar o jogo.'));
    }
  }

  async function shareCancelledFeedSession(item:Parameters<typeof cancellationNotice>[0]){
    try{await Share.share({message:cancellationNotice(item)});}
    catch(e){Alert.alert(t('Partilhar cancelamento'),e instanceof Error?e.message:t('Não foi possível abrir a partilha.'));}
  }

  async function requestCancelFeedSession(item:FeedItem){
    const id=item.sessionId,actor=auth.token,username=auth.username,identity=currentFeedIdentity;
    if(item.type!=='SESSION_CREATED'||!Number.isSafeInteger(id)||!id||id<=0||
       !actor||!username||!identityMatches||
       item.authorUsername.toLowerCase()!==username.toLowerCase()||
       sessionCancelInFlight.current)return;
    sessionCancelInFlight.current=true;setSessionCancelBusyId(id);
    try{
      // The feed may be stale: never offer a destructive confirmation based
      // solely on the author displayed in an old activity card.
      const detail=await sessionDetail(id,actor,username);
      if(feedIdentity.current!==identity)return;
      if(detail.creatorUsername?.toLowerCase()!==username.toLowerCase()||
         (detail.status!=='OPEN'&&detail.status!=='FULL')){
        Alert.alert(t('Jogo indisponível'),t('Este jogo já não pode ser cancelado ou não és o organizador.'));
        return;
      }
      Alert.alert(t('Cancelar jogo'),
        t('Vais cancelar o jogo de {sport} para todos os participantes. Esta ação não pode ser anulada. Confirmas?',{sport:sportName(detail.sport)||sportName(item.sport)||t('desporto')}),[
        {text:t('Manter sessão'),style:'cancel'},
        {text:t('Sim, cancelar jogo'),style:'destructive',onPress:()=>{
          if(feedIdentity.current!==identity||sessionCancelInFlight.current)return;
          sessionCancelInFlight.current=true;setSessionCancelBusyId(id);
          // Never automatically retry an uncertain POST. The session detail
          // remains the source of truth if the connection drops.
          void cancelSession(id,actor,username).then(()=>{
            if(feedIdentity.current!==identity)return;
            const key=removedFeedKey(item);
            if(key)confirmedRemovedFeedKeys.current.add(key);
            setPosts(current=>current.filter(entry=>!(entry.type==='SESSION_CREATED'&&entry.sessionId===id)));
            Alert.alert(t('Jogo cancelado'),
              t('O jogo foi cancelado. Os participantes com conta Jynlo receberão uma notificação interna. Se convidaste jogadores pelo WhatsApp, partilha também o aviso com eles.'),[
                {text:t('Fechar'),style:'cancel'},
                {text:t('Partilhar aviso'),onPress:()=>{void shareCancelledFeedSession(detail);}}
              ]);
            void load();
          }).catch(e=>{
            if(feedIdentity.current===identity)
              Alert.alert(t('Cancelamento não confirmado'),
                e instanceof Error&&e.message?e.message+' '+t('Verifica o estado do jogo antes de repetir.'):
                t('Verifica o estado do jogo antes de repetir.'));
          }).finally(()=>{
            if(feedIdentity.current===identity){sessionCancelInFlight.current=false;setSessionCancelBusyId(null);}
          });
        }}
      ]);
    }catch(e){
      if(feedIdentity.current===identity)
        Alert.alert(t('Não foi possível verificar o jogo'),
          e instanceof Error?e.message:t('Abre o detalhe e tenta novamente.'));
    }finally{
      if(feedIdentity.current===identity){sessionCancelInFlight.current=false;setSessionCancelBusyId(null);}
    }
  }

  function openPostComposer(sessionId:number|null=null){
    setComposerSessionId(sessionId);
    setPublishNotice(null);setPostPublishError('');setPostRetryAcknowledged(true);setVerifiedPostPlace('');setPostPlaceOptions([]);
    postVerifyRevision.current++;setPostVerifyItems(null);setPostVerifyError('');setPostVerifyLoading(false);
    postComposerRevision.current++;
    composerOpenRef.current=true;setComposerOpen(true);
  }
  function openStoryComposer(){
    setPublishNotice(null);setStoryPublishError('');setStoryRetryAcknowledged(true);setVerifiedStoryPlace('');setStoryPlaceOptions([]);
    setStoryPublishCommunityId(null);setStoryPublishTeamId(null);setStoryStyleOpen(false);setStoryDetailsOpen(false);
    storyComposerRevision.current++;
    storyComposerRef.current=true;setStoryEditorOpenedAt(new Date().toISOString());
    setStoryTextGeometry({x:50,y:78,rotation:0,zoom:1});
    setStoryLocation('');setStoryTags('');storyLocationRef.current='';storyTagsRef.current='';setStoryStickers([]);
    setStoryFriendSearch('');setStorySearchedProfiles([]);
    // The Story screen opens first and the Jynlo camera opens on top of it. When the camera closes, the editor is
    // already on screen. (Opening the editor after the camera closed failed on some Android phones: the photo
    // was taken and nothing appeared.)
    setStoryMedia(null);setStoryComposer(true);
  }
  function closeStoryComposer(){
    if(storyInFlight.current)return;
    const discard=()=>{
      storyComposerRevision.current++;storyComposerRef.current=false;
      setStoryComposer(false);setStoryMedia(null);setStoryCaption('');
      setStoryTextGeometry({x:50,y:78,rotation:0,zoom:1});
      setStoryLocation('');setStoryTags('');storyLocationRef.current='';storyTagsRef.current='';setStoryStickers([]);
      setStoryPublishCommunityId(null);setStoryPublishTeamId(null);setStoryStyleOpen(false);setStoryDetailsOpen(false);setStoryRetryAcknowledged(true);
    };
    if(storyMedia||storyCaption.trim()||storyLocation.trim()||storyTags.trim()){
      Alert.alert(t('Descartar Story?'),t('A fotografia, o vídeo e a legenda deste rascunho serão perdidos.'),[
        {text:t('Continuar a editar'),style:'cancel'},
        {text:t('Descartar'),style:'destructive',onPress:discard}
      ]);
      return;
    }
    discard();
  }
  function changeComposerMedia(update:(current:MobileMedia[])=>MobileMedia[]){
    const next=update(composerMediaRef.current);
    composerMediaRef.current=next;setComposerMedia(next);
  }
  function closePostComposer(){
    if(postInFlight.current)return;
    if(composerMediaRef.current.length||composerText.trim()||composerLocation.trim()){
      Alert.alert(t('Descartar publicação?'),t('As fotografias, os vídeos e o texto deste rascunho serão perdidos.'),[
        {text:t('Continuar a editar'),style:'cancel'},
        {text:t('Descartar'),style:'destructive',onPress:()=>{
          postComposerRevision.current++;composerOpenRef.current=false;changeComposerMedia(()=>[]);setComposerText('');setComposerLocation('');setComposerOpen(false);setComposerSessionId(null);setPostDestination(null);
        }}
      ]);
      return;
    }
    postComposerRevision.current++;composerOpenRef.current=false;setComposerOpen(false);setComposerSessionId(null);
  }
  function requireLogin(){if(auth.token&&auth.username)return true;router.push({pathname:'/login',params:{redirect:'/'}});return false;}
  async function pickMedia(setter:(v:MobileMedia|null)=>void,source:'gallery'|'camera'='gallery',album=false){
    if(!requireLogin()||mediaPickerInFlight.current)return;
    const actorToken=auth.token;
    const postComposerWasOpen=album&&composerOpenRef.current;
    const postRevision=postComposerRevision.current;
    const storyRevision=storyComposerRevision.current;
    const storyComposerWasOpen=!album&&storyComposerRef.current;
    const availableAlbumSlots=album?Math.max(0,MAX_ALBUM_ITEMS-composerMediaRef.current.length):1;
    if(album&&availableAlbumSlots===0){Alert.alert(t('Álbum completo'),t('Remove um ficheiro antes de adicionares outro.'));return;}
    mediaPickerInFlight.current=true;
    try{const ImagePicker=await import('expo-image-picker');
      if(source==='camera'){
        const permission=await ImagePicker.requestCameraPermissionsAsync();
        if(!permission.granted){
          Alert.alert(t('Câmara sem autorização'),t('Autoriza o acesso à câmara nas definições do telemóvel ou escolhe a galeria.'),[
            {text:t('Cancelar'),style:'cancel'},
            {text:t('Escolher da galeria'),onPress:()=>{void pickMedia(setter,'gallery',album);}},
            {text:t('Abrir definições'),onPress:()=>{void Linking.openSettings().catch(()=>Alert.alert(t('Permissões'),t('Abre as definições da Jynlo e autoriza a câmara.')));}}
          ]);
          return;
        }
      }
      const result=source==='camera'
        ?await launchJynloCamera({mediaTypes:['images','videos'],quality:.86,videoMaxDuration:30,exif:false,base64:false,gallery:!album})
        :await ImagePicker.launchImageLibraryAsync({mediaTypes:['images','videos'],quality:.86,...(album?{allowsMultipleSelection:true,selectionLimit:availableAlbumSlots}: {})});
      if(activeStoryAccount.current!==actorToken||result.canceled||!result.assets.length)return;
      const prepared:MobileMedia[]=[];
      for(const asset of result.assets){
        const kind=asset.type==='video'?'video':'image';
        const forStory=!album&&setter===setStoryMedia;
        if(kind==='video'&&forStory&&storyTooLong(asset.duration)){
          Alert.alert(t('Vídeo demasiado longo'),t('As stories têm até {n} segundos. Escolhe um vídeo mais curto.',{n:STORY_MAX_SECONDS}));return;}
        let mime=pickerMediaMime(asset);
        let size=asset.fileSize||0;
        if(!size){
          try{const {File}=await import('expo-file-system');const f=new File(asset.uri);if(f.exists)size=f.size;}catch{}
        }
        let uri=asset.uri;
        // Big or non-MP4 videos are re-encoded first (≈720p), so a phone video fits the 20 MB limit.
        if(kind==='video'&&needsCompression(size,mime)){
          setVideoPreparing(0);
          const ready=await prepareVideo(asset.uri,p=>setVideoPreparing(p)).finally(()=>setVideoPreparing(null));
          if(activeStoryAccount.current!==actorToken)return;
          if(ready){uri=ready.uri;size=ready.fileSize;mime=ready.mimeType;}
        }
        if(!mime){Alert.alert(t('Formato não suportado'),t('Escolhe JPG, PNG, WebP, MP4 ou WebM. Os formatos MOV e HEIC ainda não são aceites.'));return;}
        // Some Android gallery providers expose content:// without a file size.
        // Keep the selection and validate the real bytes after copying into cache on upload.
        const validation=size>0?validateMedia(mime,size,forStory):null;
        if(validation){Alert.alert(t('Ficheiro não aceite'),kind==='video'?t('Mesmo depois de reduzido, o vídeo passa dos 20 MB. Escolhe um vídeo mais curto.'):validation);return;}
        prepared.push({uri,type:kind,mimeType:mime,fileName:uri!==asset.uri?`video-${Date.now()}.mp4`:asset.fileName||`${kind==='video'?'video':'foto'}-${Date.now()}.${kind==='video'?'mp4':'jpg'}`,fileSize:size});
      }
      // The picker can remain open while authentication changes in the app.
      // Never apply its old assets to a different account's composer.
      if(activeStoryAccount.current!==actorToken)return;
      if(album){
        if(!postComposerWasOpen||!composerOpenRef.current||postComposerRevision.current!==postRevision||postInFlight.current)return;
        const result=appendAlbumSelection(composerMediaRef.current,prepared);
        if(result.error){Alert.alert(t('Álbum não aceite'),result.error);return;}
        changeComposerMedia(()=>result.items);
      }else if(storyComposerWasOpen&&storyComposerRef.current&&storyComposerRevision.current===storyRevision&&prepared[0]&&!storyInFlight.current)setter(prepared[0]);
    }catch(e){if(activeStoryAccount.current===actorToken)Alert.alert(source==='camera'?t('Não foi possível abrir a câmara'):t('Não foi possível abrir a galeria'),e instanceof Error?e.message:t('Confirma as permissões do teu telemóvel.'));}
    finally{if(activeStoryAccount.current===actorToken)mediaPickerInFlight.current=false;}
  }
  async function checkRecentlyPublishedPosts(){
    const token=auth.token,username=auth.username;
    if(!token||!username||postVerifyLoading)return;
    const identity=`${username}:${token}`,revision=++postVerifyRevision.current;
    setPostVerifyLoading(true);setPostVerifyError('');setPostVerifyItems(null);
    try{
      const items=await profilePosts(username,token,0);
      if(feedIdentity.current===identity&&postVerifyRevision.current===revision)
        setPostVerifyItems(items.filter(item=>item.type==='POST').slice(0,5));
    }catch(e){
      if(feedIdentity.current===identity&&postVerifyRevision.current===revision)
        setPostVerifyError(e instanceof Error?e.message:t('Não foi possível consultar o perfil.'));
    }finally{
      if(feedIdentity.current===identity&&postVerifyRevision.current===revision)setPostVerifyLoading(false);
    }
  }
  async function submitPost(){
    if(!requireLogin()||postInFlight.current||!postRetryAcknowledged||(!composerMedia.length&&!composerText.trim()))return;
    if(composerLocation.trim()&&verifiedPostPlace!==composerLocation.trim()){
      setPostPublishError(t('Escolhe uma localização das sugestões ou limpa o campo.'));return;
    }
    const actor=auth.token,username=auth.username,body=composerText,place=composerLocation,media=[...composerMedia];
    const linkedSessionId=composerSessionId;
    const revision=postComposerRevision.current;
    const destination=postDestination;
    postInFlight.current=true;setPublishing(true);setPostPublishError('');
    if(destination){
      try{
        await publishPostTo(destination,body,media,actor,username);
        if(feedIdentity.current===`${username}:${actor}`&&postComposerRevision.current===revision&&composerOpenRef.current){
          postComposerRevision.current++;composerOpenRef.current=false;
          setComposerText('');composerTextRef.current='';
          setComposerLocation('');composerLocationRef.current='';
          changeComposerMedia(()=>[]);setComposerOpen(false);setComposerSessionId(null);setPostDestination(null);
          setDestinationNotice(destination);
        }
      }catch(e){
        if(feedIdentity.current===`${username}:${actor}`){
          const message=e instanceof Error?e.message:t('Não foi possível confirmar a publicação. Verifica o perfil antes de repetir.');
          setPostPublishError(message);
          setPostRetryAcknowledged(!uncertainPostOutcome(message));
        }
      }finally{if(feedIdentity.current===`${username}:${actor}`){postInFlight.current=false;setPublishing(false);}}
      return;
    }
    try{
      const created=await publishPost(body,media,actor,username,place,linkedSessionId??undefined);
      // Do not display a previous account's session association in a new account.
      if(feedIdentity.current===`${username}:${actor}`&&linkedSessionId&&created.sessionId!==linkedSessionId)
        Alert.alert(t('Publicação enviada'),t('O servidor confirmou a publicação, mas não a associação ao jogo. Não voltes a enviar sem verificar o teu feed.'));
      // Show the server-confirmed item immediately. A delayed feed refresh must
      // never make a successful post look as if it vanished.
      if(feedIdentity.current===`${username}:${actor}`){
        recentlyConfirmedPosts.current=[...recentlyConfirmedPosts.current.filter(entry=>entry.item.postId!==created.postId),{item:created,until:Date.now()+120000}];
        setPosts(current=>[created,...current.filter(item=>item.postId!==created.postId)]);
        setConfirmedPostId(created.postId);
        setPublishNotice('post');
      }
      // A user may have kept typing or selected another file during the upload.
      // The server has published the original snapshot, never discard newer edits.
      if(feedIdentity.current===`${username}:${actor}`&&
         postComposerRevision.current===revision&&composerOpenRef.current){
        const unchanged=composerTextRef.current===body&&composerLocationRef.current===place&&
          composerMediaRef.current.length===media.length&&
          composerMediaRef.current.every((file,index)=>file.uri===media[index]?.uri);
        if(unchanged){
          postComposerRevision.current++;composerOpenRef.current=false;
          setComposerText('');composerTextRef.current='';
          setComposerLocation('');composerLocationRef.current='';
          changeComposerMedia(()=>[]);setComposerOpen(false);setComposerSessionId(null);
        }else{
          Alert.alert(t('Publicação enviada'),t('As alterações feitas durante o envio ficaram guardadas no editor. Podes criar outra publicação.'));
        }
        // Refresh failure must not be interpreted as a failed published POST.
        void load().catch(()=>{
          if(feedIdentity.current===`${username}:${actor}`)
            setError(t('Publicação enviada. Não foi possível atualizar o feed; desliza para atualizar.'));
        });
      }
    }catch(e){
      if(feedIdentity.current===`${username}:${actor}`){
        const message=e instanceof Error?e.message:t('Não foi possível confirmar a publicação. Verifica o perfil antes de repetir.');
        setPostPublishError(message);
        setPostRetryAcknowledged(!uncertainPostOutcome(message));
      }
    }finally{if(feedIdentity.current===`${username}:${actor}`){postInFlight.current=false;setPublishing(false);}}
  }
  async function submitStory(){
    if(!requireLogin()||storyInFlight.current||!storyRetryAcknowledged||!storyMedia)return;
    const actor=auth.token,username=auth.username,body=storyCaption,media=storyMedia,geometry={...storyGeometryRef.current},appearance={...storyAppearance},showTime=showStoryTime,altText=storyAltText;
    if(storyLocation.trim()&&verifiedStoryPlace!==storyLocation.trim()){
      setStoryPublishError(t('Escolhe uma localização das sugestões ou limpa o campo.'));return;
    }
    const tagsDraft=storyTags,locationDraft=storyLocation;
    let details:StoryDetails;
    try{details=prepareStoryDetails(locationDraft,tagsDraft);}catch(e){Alert.alert(t('Story'),e instanceof Error?e.message:t('Verifica a localização e as identificações.'));return;}
    const selectedCommunityId=storyPublishCommunityId;
    const selectedTeamId=storyPublishTeamId;
    if(selectedTeamId!==null&&(!storyManagedTeams.some(team=>team.id===selectedTeamId)||selectedCommunityId!==null)){
      setStoryPublishError(t('Já não tens permissão para publicar esta Story como equipa.'));return;
    }
    if(selectedCommunityId!==null&&!storyManagedCommunities.some(group=>group.id===selectedCommunityId)){
      setStoryPublishError(t('Já não tens permissão para publicar Stories nesta comunidade.'));return;
    }
    const revision=storyComposerRevision.current;
    storyInFlight.current=true;setStoryPublishing(true);setStoryPublishError('');
    try{
      // Zoom, mirror and drawing are flattened into the photo that is uploaded.
      let upload=media;
      if(media.type==='image'&&storyPhotoEditor.current?.edited()){
        const flattened=await storyPhotoEditor.current.capture();
        if(flattened)upload={...media,uri:flattened,mimeType:'image/jpeg',fileName:'jynlo-story-'+Date.now()+'.jpg',fileSize:0};
      }
      const created=await publishStory(body,upload,actor,username,selectedCommunityId,geometry,details,appearance,showTime,altText,selectedTeamId,storyStickers);
      if(feedIdentity.current===`${username}:${actor}`){
        recentlyConfirmedStories.current=[...recentlyConfirmedStories.current.filter(entry=>entry.item.id!==created.id),{item:created,until:Date.now()+120000}];
        setOwnStories(current=>[created,...current.filter(item=>item.id!==created.id)]);
        setStories(current=>[created,...current.filter(item=>item.id!==created.id)]);
        setConfirmedPostId(null);
        setPublishNotice('story');
      }
      if(feedIdentity.current===`${username}:${actor}`&&
         storyComposerRevision.current===revision&&storyComposerRef.current){
        const currentGeometry=storyGeometryRef.current;
        const unchanged=storyCaptionRef.current===body&&storyMediaRef.current?.uri===media.uri&&
          storyLocationRef.current===locationDraft&&storyTagsRef.current===tagsDraft&&
          storyPublishCommunityId===selectedCommunityId&&storyPublishTeamId===selectedTeamId&&
          currentGeometry.x===geometry.x&&currentGeometry.y===geometry.y&&
          currentGeometry.rotation===geometry.rotation&&currentGeometry.zoom===geometry.zoom&&
          storyAppearance.color===appearance.color&&storyAppearance.background===appearance.background&&storyAppearance.font===appearance.font&&showStoryTime===showTime&&storyAltText===altText;
        if(unchanged){
          storyComposerRevision.current++;storyComposerRef.current=false;
          setStoryCaption('');storyCaptionRef.current='';
          setStoryMedia(null);storyMediaRef.current=null;setStoryComposer(false);
          setStoryTextGeometry({x:50,y:78,rotation:0,zoom:1});
          setStoryLocation('');setStoryTags('');storyLocationRef.current='';storyTagsRef.current='';setStoryStickers([]);
          setStoryPublishCommunityId(null);setStoryPublishTeamId(null);
        }else{
          Alert.alert(t('Story publicada'),t('As alterações feitas durante o envio ficaram guardadas no editor.'));
        }
        void load().catch(()=>{
          if(feedIdentity.current===`${username}:${actor}`)
            setError(t('Story enviada. Não foi possível atualizar o feed.'));
        });
      }
    }catch(e){
      if(feedIdentity.current===`${username}:${actor}`){
        const message=e instanceof Error?e.message:t('Não foi possível confirmar a Story. Verifica se já aparece no perfil antes de repetir.');
        setStoryPublishError(message);
        setStoryRetryAcknowledged(!uncertainPostOutcome(message));
        Alert.alert(t('Story'),message);
      }
    }finally{if(feedIdentity.current===`${username}:${actor}`){storyInFlight.current=false;setStoryPublishing(false);}}
  }
  async function toggleLike(item:FeedItem){
    if(item.type!=='POST'||!item.postId||!requireLogin()||busyPost!==null||
      postActionInFlight.current||!auth.token||!auth.username)return;
    const account=feedIdentity.current,postId=item.postId;
    tapFeedback();
    postActionInFlight.current=true;setBusyPost(postId);
    try{
      const receipt=await likePost(postId,item.likedByMe,auth.token,auth.username);
      if(feedIdentity.current!==account)return;
      // Use the authoritative result without relying on a potentially stale
      // full-feed reload, and preserve the optimistic publish overlay too.
      const apply=(post:FeedItem)=>post.postId===postId?{...post,...receipt}:post;
      verifiedPostLikes.current=rememberPostLike(verifiedPostLikes.current,postId,receipt);
      recentlyConfirmedPosts.current=recentlyConfirmedPosts.current.map(entry=>({...entry,item:apply(entry.item)}));
      setPosts(current=>current.map(apply));
    }catch(e){
      if(feedIdentity.current===account)
        Alert.alert(t('Gosto'),e instanceof Error?e.message:t('Não foi possível atualizar o gosto.'));
    }finally{
      if(feedIdentity.current===account){postActionInFlight.current=false;setBusyPost(null);}
    }
  }
  function closeComments(){commentsRequest.current++;setExpandedComments(null);setComments([]);setCommentText('');setCommentsLoading(false);setEditingComment(null);setEditCommentDraft('');setReplyTo(null);}
  async function openComments(item:FeedItem){if(!item.postId)return;const id=item.postId;
    const requestId=++commentsRequest.current;
    if(expandedComments===id){closeComments();return;}
    setExpandedComments(id);setComments([]);setCommentText('');setEditingComment(null);setEditCommentDraft('');setCommentsLoading(true);
    try{
      const next=await postComments(id,auth.token);
      if(requestId===commentsRequest.current)setComments(next);
    }catch{
      if(requestId===commentsRequest.current)Alert.alert(t('Comentários'),t('Não foi possível carregar os comentários.'));
    }finally{
      if(requestId===commentsRequest.current)setCommentsLoading(false);
    }
  }
  // Progress (0–1) while a picked video is being reduced before upload; null when idle.
  const [videoPreparing,setVideoPreparing]=useState<number|null>(null);
  // «Responder»: the comment being answered (one level of threads).
  const [replyTo,setReplyTo]=useState<{id:number;username:string}|null>(null);
  async function submitComment(postId:number){
    if(!requireLogin()||busyPost!==null||commentWriteLock.current||!commentText.trim()||
      expandedComments!==postId||!auth.token||!auth.username)return;
    const account=feedIdentity.current,requestId=commentsRequest.current,body=commentText.trim();
    const previousCount=posts.find(item=>item.type==='POST'&&item.postId===postId)?.commentCount??0;
    commentWriteLock.current=true;setBusyPost(postId);
    try{
      const created=await addPostComment(postId,body,auth.token,auth.username,replyTo?.id??null);
      setReplyTo(null);
      if(!created||!Number.isSafeInteger(created.id)||created.id<=0||created.postId!==postId||
         created.content?.trim()!==body)
        throw Error(t('O servidor não confirmou o comentário. Verifica a conversa antes de repetir.'));
      if(account===feedIdentity.current){
        // The POST was persisted. Until a later GET includes it, ignore old
        // aggregate counts returned by feed requests already in flight.
        const floor=Math.max(previousCount,confirmedCommentFloors.current.get(postId)?.count??0)+1;
        confirmedCommentFloors.current=rememberCommentFloor(confirmedCommentFloors.current,postId,floor);
        const apply=(item:FeedItem)=>item.type==='POST'&&item.postId===postId?
          {...item,commentCount:Math.max(item.commentCount||0,floor)}:item;
        recentlyConfirmedPosts.current=recentlyConfirmedPosts.current.map(entry=>({...entry,item:apply(entry.item)}));
        setPosts(current=>current.map(apply));
        if(requestId===commentsRequest.current){
          setComments(prev=>prev.some(item=>item.id===created.id)?prev:[...prev,created]);
          setCommentText(current=>current.trim()===body?'':current);
        }
        await load();
      }
    }catch(e){
      if(account===feedIdentity.current&&requestId===commentsRequest.current)
        Alert.alert(t('Comentário'),e instanceof Error?e.message:t('Não foi possível comentar.'));
    }finally{
      if(account===feedIdentity.current){commentWriteLock.current=false;setBusyPost(null);}
    }
  }
  async function sharePost(item:FeedItem){
    try{await Share.share({message:sharedPostLink(item)});}
    catch(e){Alert.alert(t('Partilhar publicação'),e instanceof Error?e.message:t('Não foi possível partilhar.'));}
  }
  async function toggleCommentLikeInFeed(c:SocialComment){
    if(!auth.token||!auth.username||expandedComments!==c.postId||commentWriteLock.current)return;
    const account=feedIdentity.current,revision=commentsRequest.current;
    commentWriteLock.current=true;setCommentWriteBusy(c.id);
    try{
      const updated=await togglePostCommentLike(c.postId,c,auth.token,auth.username);
      if(account===feedIdentity.current&&revision===commentsRequest.current)
        setComments(old=>old.map(item=>item.id===c.id?updated:item));
    }catch(e){if(account===feedIdentity.current&&revision===commentsRequest.current)
      Alert.alert(t('Gosto no comentário'),e instanceof Error?e.message:t('Não foi possível atualizar.'));}
    finally{if(account===feedIdentity.current){commentWriteLock.current=false;setCommentWriteBusy(null);}}
  }
  async function saveCommentEditInFeed(c:SocialComment){
    if(!auth.token||!auth.username||expandedComments!==c.postId||commentWriteLock.current||
      c.authorUsername.toLowerCase()!==auth.username.toLowerCase()||!editCommentDraft.trim())return;
    const account=feedIdentity.current,revision=commentsRequest.current,content=editCommentDraft.trim();
    commentWriteLock.current=true;setCommentWriteBusy(c.id);
    try{
      const updated=await editPostComment(c.postId,c.id,content,auth.token,auth.username);
      if(account===feedIdentity.current&&revision===commentsRequest.current){
        setComments(old=>old.map(item=>item.id===c.id?updated:item));
        setEditingComment(null);setEditCommentDraft('');
      }
    }catch(e){if(account===feedIdentity.current&&revision===commentsRequest.current)
      Alert.alert(t('Editar comentário'),e instanceof Error?e.message:t('Não foi possível guardar.'));}
    finally{if(account===feedIdentity.current){commentWriteLock.current=false;setCommentWriteBusy(null);}}
  }
  function AttendanceDigest(){
    if(!attendanceGroups.length)return null;
    const groups=showAllAttendance?attendanceGroups:attendanceGroups.slice(0,5);
    return <View style={styles.attendanceDigest} accessibilityLabel={t('Atividade de jogos')}>
      {groups.map(group=>{
        const when=group.item.gameDate?new Date(group.item.gameDate):null;
        const date=when&&Number.isFinite(when.getTime())?when.toLocaleDateString(currentLocale(),{day:'2-digit',month:'2-digit',year:'numeric'}):null;
        const place=[group.item.city?.trim(),date].filter(Boolean).join(' · ');
        return <View key={group.sessionId} style={styles.attendanceRow}>
          <View style={styles.attendanceCheck}><Text maxFontSizeMultiplier={1.3} style={styles.attendanceCheckText}>✓</Text></View>
          <View style={styles.attendanceDetails}>
            <Text style={styles.attendanceTitle}>{attendanceTitle(group)}</Text>
            {place?<Text style={styles.attendanceMeta}>{place}</Text>:null}
            {attendanceResult(group)?<Text style={styles.attendanceResult}>{'🏆 '+attendanceResult(group)}</Text>:null}
            <View style={styles.attendanceActions}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Ver jogo ${group.sessionId}`}
                style={styles.attendanceButton} onPress={()=>router.push({pathname:'/sessions/[id]',params:{id:String(group.sessionId)}})}>
                <Text style={styles.attendanceActionText}>{t('Ver jogo →')}</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t('Ocultar do meu feed')}
                disabled={!auth.token||!hiddenReady}
                style={styles.attendanceButton} onPress={()=>hideFromFeed(group.item)}>
                <Text style={styles.attendanceHideText}>{t('Ocultar do meu feed')}</Text>
              </Pressable>
            </View>
          </View>
        </View>;
      })}
      {attendanceGroups.length>5?<Pressable accessibilityRole="button"
        accessibilityLabel={showAllAttendance?t('Mostrar menos atividades'):t('Ver todos os jogos')}
        accessibilityState={{expanded:showAllAttendance}}
        onPress={()=>setShowAllAttendance(value=>!value)} style={styles.attendanceMore}>
        <Text style={styles.attendanceActionText}>{showAllAttendance?t('Mostrar menos'):t('Ver todas')}</Text>
      </Pressable>:null}
    </View>;
  }
  function SessionPostAttachment({item}:{item:FeedItem}){
    const id=item.sessionId;
    if(!Number.isSafeInteger(id)||!id||id<=0)return null;
    const scheduled= item.gameDate?Date.parse(item.gameDate):NaN;
    const when=Number.isFinite(scheduled)?new Date(scheduled).toLocaleString(currentLocale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):null;
    const mine=item.type==='SESSION_CREATED'&&Boolean(auth.token&&auth.username&&
      item.authorUsername.toLowerCase()===auth.username.toLowerCase());
    return <View style={{gap:9}}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Consultar jogo associado à publicação')} onPress={()=>router.push({pathname:'/sessions/[id]',params:{id:String(id)}})} style={styles.postSessionCard}>
        <View style={styles.postSessionIcon}><SportIcon sport={item.sport} size={26} color={TEAL}/></View>
        <View style={{flex:1,gap:4}}>
          <Text style={styles.postSessionTitle}>{sportName(item.sport?.trim())||t('Jogo')}</Text>
          {(item.city?.trim()||when)?<Text style={styles.postSessionMeta}>{[item.city?.trim(),when].filter(Boolean).join(' · ')}</Text>:null}
          <Text style={styles.postSessionLink}>{t('Ver detalhes do jogo')}</Text>
        </View>
      </Pressable>
      {item.type==='SESSION_CREATED'?<View style={{flexDirection:'row',flexWrap:'wrap',gap:9}}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Partilhar jogo')} style={styles.attendanceButton}
          onPress={()=>void shareFeedSession(item)}>
          <Text style={styles.attendanceActionText}>{t('Partilhar jogo')}</Text>
        </Pressable>
        {mine?<Pressable accessibilityRole="button" accessibilityLabel={t('Cancelar o meu jogo')} style={styles.attendanceButton}
          disabled={sessionCancelBusyId!==null} onPress={()=>void requestCancelFeedSession(item)}>
          <Text style={{color:tc('#FF9292'),fontWeight:'700'}}>
            {sessionCancelBusyId===id?t('A verificar…'):t('Cancelar jogo')}
          </Text>
        </Pressable>:null}
      </View>:null}
    </View>;
  }
  function PostCard({item}:{item:FeedItem}){
    const album=postMediaItems(item);const likeBusy=busyPost===item.postId;
    return <View style={[styles.postCard,screenWidth<360&&styles.postCardCompact]}>
      <View style={styles.postTop}><CircleAvatar name={item.authorDisplayName||item.authorUsername} image={item.authorProfilePicUrl} size={43}/>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Abrir perfil de {v}',{v:item.authorUsername})} onPress={()=>router.push({pathname:'/social/[username]',params:{username:item.authorUsername}})} style={{flex:1,gap:3}}><Text style={styles.postName}>{item.authorDisplayName||item.authorUsername}</Text>
          <Text style={styles.postMeta}>{item.type==='POST'?t('Publicação'):t('Atividade desportiva')}  ·  {timeAgo(item.createdAt)}</Text></Pressable>
        
        {auth.token?<Pressable onPress={()=>openPostMenu(item)} accessibilityRole="button" accessibilityLabel={t('Opções desta publicação')} disabled={busyPost!==null} hitSlop={8} style={{paddingHorizontal:8,minHeight:40,justifyContent:'center'}}><JynloIcon name="more" color={MUTED} size={24}/></Pressable>:null}</View>
      {item.type!=='POST'&&item.content?<Text style={styles.postBody}>{item.content}</Text>:null}
      {item.type==='POST'&&item.location?.trim()?<Pressable accessibilityRole="button" accessibilityLabel={t('Ver local {v}',{v:item.location.trim()})} hitSlop={6}
        onPress={()=>openPlace(item.location!.trim())} style={{flexDirection:'row',alignItems:'center',gap:5,alignSelf:'flex-start'}}><JynloIcon name="location" color={MUTED} size={15}/><Text style={styles.postMeta}>{item.location.trim()}</Text></Pressable>:null}
      {album.length?<View style={{marginHorizontal:screenWidth<360?-12:-16}}><PostAlbumCarousel items={album} onExpand={setExpandedPostImage}
        onDoubleTap={item.type==='POST'&&auth.token?()=>{if(!item.likedByMe)void toggleLike(item);}:undefined}
        renderVideo={uri=><MediaVideo uri={uri}/>}/></View>:null}
      {item.type==='POST'&&!album.length&&item.content?<Pressable accessibilityRole="button" accessibilityLabel={t('Abrir detalhe completo da publicação')}
        disabled={!Number.isSafeInteger(item.postId)||!item.postId||item.postId<=0}
        onPress={()=>router.push({pathname:'/posts/[postId]',params:{postId:String(item.postId)}})}>
        {/* A post with only text reads first, then likes and comments (like any social feed). */}
        <Text style={styles.postTextOnly} numberOfLines={8}>{item.content}</Text>
      </Pressable>:null}
      {item.type==='POST'?<>
        <View style={styles.postActions}>
          <Pressable onPress={()=>{void toggleLike(item);}} disabled={likeBusy} style={styles.postPrimaryAction} hitSlop={6}
            accessibilityRole="button" accessibilityState={{selected:Boolean(item.likedByMe),disabled:likeBusy}}
            accessibilityLabel={item.likedByMe?t('Retirar gosto'):t('Gostar')}>
            <JynloIcon name="like" color={item.likedByMe?tc('#FF7797'):WHITE} size={25} active={item.likedByMe}/>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={Boolean(item.hideLikers&&item.authorUsername.toLowerCase()!==auth.username?.toLowerCase())?t('Gostos privados'):t('{a} gostos',{a:item.likeCount})} accessibilityHint={t('Ver quem gostou desta publicação')}
            disabled={Boolean(item.hideLikers&&item.authorUsername.toLowerCase()!==auth.username?.toLowerCase())||!Number.isSafeInteger(item.postId)||!item.postId||item.postId<=0}
            onPress={()=>router.push({pathname:'/posts/[postId]/likers',params:{postId:String(item.postId)}})} style={styles.postSummaryAction}>
            <Text style={[styles.actionCount,item.likedByMe&&styles.postLikedLabel]}>{Boolean(item.hideLikers&&item.authorUsername.toLowerCase()!==auth.username?.toLowerCase())?'—':String(item.likeCount)}</Text>
          </Pressable>
          <Pressable onPress={()=>{void openComments(item);}} style={styles.postPrimaryAction} hitSlop={6} accessibilityRole="button" accessibilityLabel={t('Abrir comentários')}>
            <JynloIcon name="comment" color={WHITE} size={24}/>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t('{a} comentários',{a:item.commentCount})} accessibilityHint={t('Abrir comentários desta publicação')} style={styles.postSummaryAction}
            onPress={()=>{void openComments(item);}}>
            <Text style={styles.actionCount}>{String(item.commentCount)}</Text>
          </Pressable>
          <Pressable onPress={()=>{void sharePost(item);}} accessibilityRole="button" accessibilityLabel={t('Partilhar publicação')} style={styles.postPrimaryAction} hitSlop={6}>
            <JynloIcon name="share" color={WHITE} size={23}/>
          </Pressable>
        </View>
        {item.content&&album.length?<Pressable accessibilityRole="button" accessibilityLabel={t('Abrir detalhe completo da publicação')}
          disabled={!Number.isSafeInteger(item.postId)||!item.postId||item.postId<=0}
          onPress={()=>router.push({pathname:'/posts/[postId]',params:{postId:String(item.postId)}})}>
          <Text style={styles.postBody} numberOfLines={4}><Text style={styles.postCaptionAuthor}>{item.authorDisplayName||item.authorUsername} </Text>{item.content}</Text>
        </Pressable>:null}
        {item.commentCount>0?<Pressable accessibilityRole="button" accessibilityLabel={t('Abrir comentários desta publicação')} onPress={()=>{void openComments(item);}}>
          <Text style={styles.postMeta}>{item.commentCount===1?t('Ver o comentário'):t('Ver os {a} comentários',{a:item.commentCount})}</Text>
        </Pressable>:null}
      </>:null}
      <SessionPostAttachment item={item}/>
    </View>;
  }
  const Header=()=> <View style={styles.screenPad}>
    <View style={styles.navHeader}><View style={styles.greeting}>
      <Text style={styles.greetingDay} numberOfLines={1}>{greetingDay()}</Text>
      <Text maxFontSizeMultiplier={1.2} style={styles.greetingHello} numberOfLines={1}>{auth.token?t('Olá, {v}',{v:myFirstName||auth.username||''}):t('Olá!')}</Text>
    </View><View style={styles.headerRight}>
      <Pressable onPress={()=>router.push(auth.token?'/live':'/login')}
        accessibilityRole="button" accessibilityLabel={t('Abrir diretos Jynlo')} style={styles.headerCircle}>
        <JynloIcon name="video" color={WHITE} size={22}/></Pressable>
      <ThemeQuickSwitch color={WHITE} style={styles.headerCircle}/>
      <Pressable onPress={()=>router.push('/notifications')} style={styles.headerCircle} accessibilityLabel={t('Notificações')}><JynloIcon name="notifications" color={WHITE} size={22}/>{unreadNotifications>0&&identityMatches?<View style={styles.pulse} accessibilityLabel={t('{n} notificações por ler',{n:unreadNotifications})}/>:null}</Pressable>
      <AccountMenu style={styles.headerAvatar}><CircleAvatar name={auth.username||t('Visitante')} image={myProfilePhoto} size={36}/></AccountMenu></View></View>
    {DEMO_MODE&&!STORE_SHOTS?<View style={styles.demoRibbon}><Text style={styles.demoRibbonText}>{t('◉ PRÉVIA LOCAL  ·  DADOS DE DEMONSTRAÇÃO')}</Text></View>:null}
    <PushOffBanner/>
    <CallRingBanner/>
    <EmailConfirmBanner/>
    <InstagramBanner/>
    <DuePaymentsCard/>
    <MyLeagueCard/>
    <CompanyPostsCard/>
    <View style={styles.storiesCard}>
      {visibleStoryGroups.length||visibleLives.length||auth.token?<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.storyRail}>{auth.token?<Pressable accessibilityRole="button" accessibilityLabel={t('Criar a minha story')} onPress={openStoryComposer} style={styles.storyItem}><View style={styles.storyCreateRing}><CircleAvatar name={auth.username||'Jynlo'} image={myProfilePhoto} size={57}/><View style={styles.storyCreateBadge}><Text style={styles.storyCreatePlus}>＋</Text></View></View><Text style={styles.storyItemName} numberOfLines={1}>{t('A tua')}</Text></Pressable>:null}{visibleLives.map(live=><Pressable key={'live-'+live.id} onPress={()=>router.push({pathname:'/live/[id]',params:{id:String(live.id)}})} style={styles.storyItem} accessibilityRole="button" accessibilityLabel={t('Ver o direto de {name}',{name:live.username})}>
        <View style={[styles.storyRing,styles.storyRingLive]}><CircleAvatar name={live.username} image={live.avatarUrl} size={57}/><View style={styles.storyLiveTag}><Text style={styles.storyLiveTagText}>{t('AO VIVO')}</Text></View></View><Text style={styles.storyItemName} numberOfLines={1}>{live.username}</Text></Pressable>)}{visibleStoryGroups.map(group=><Pressable key={group.key} onPress={()=>setStoryViewer(group)} style={styles.storyItem} accessibilityLabel={t('Ver Stories de {name}',{name:group.name})}>
        <View style={styles.storyRing}><CircleAvatar name={group.name} image={group.avatar} size={57}/></View><Text style={styles.storyItemName} numberOfLines={1}>{group.name}</Text></Pressable>)}</ScrollView>
        :<Pressable accessibilityRole="button" accessibilityLabel={t('Criar a minha story')} onPress={()=>requireLogin()&&openStoryComposer()} style={styles.emptyStories}><View style={styles.storyEmptyIcon}><JynloIcon name={auth.token?'plus':'camera'} color={TEAL} size={23}/></View><View style={{flex:1}}><Text style={styles.storiesEmptyTitle}>{auth.token?t('Partilha o teu primeiro momento'):t('Descobre os momentos da comunidade')}</Text><Text style={styles.storiesEmptyText}>{auth.token?t('Fotografias e vídeos que duram 24 horas.'):t('Entra com a tua conta para veres e partilhares Stories.')}</Text></View></Pressable>}
    </View>
    <InvitesForYouCard/>
    <HomeUpNext/>
    {!auth.token?<View style={styles.visitorCard}><Text style={styles.visitorDescription}>{t('Entra para partilhares momentos e acompanhares os teus contactos.')}</Text><Pressable onPress={()=>router.push('/login')} style={styles.visitorPrimary}><Text style={styles.visitorPrimaryText}>{t('Iniciar sessão')}</Text></Pressable></View>:null}
    <AttendanceDigest/>
    <PeopleToMeetRail/>
    {identityMatches&&recentlyHidden?<View style={styles.hiddenNotice}>
      <Text style={styles.hiddenNoticeText}>{recentlyHidden?.startsWith('attendance:')?t('Atividade ocultada do teu feed neste dispositivo.'):
        recentlyHidden?.startsWith('post:')?t('Publicação ocultada na tua conta.'):t('Ocultado do teu feed neste dispositivo.')}</Text>
      {recentlyHidden?.startsWith('post:')?<Pressable accessibilityRole="button" accessibilityLabel={t('Gerir publicações ocultas')} onPress={()=>router.push('/feed-hidden')} style={styles.hiddenUndo}><Text style={styles.link}>{t('Gerir')}</Text></Pressable>:null}
      <Pressable accessibilityRole="button" accessibilityLabel={t('Desfazer ocultação')} onPress={undoHide} style={styles.hiddenUndo}><Text style={styles.link}>{t('Desfazer')}</Text></Pressable>
    </View>:null}
    {error?<View style={styles.errorBox}><Text style={{color:tc('#FFB8B8')}}>{error}</Text><Pressable onPress={()=>void load()}><Text style={styles.link}>{t('Tentar novamente')}</Text></Pressable></View>:null}
    {(loading||!identityMatches)&&visiblePosts.length===0?<View><PostSkeleton/><PostSkeleton/></View>:null}
    {!loading&&!error&&identityMatches&&auth.token&&normalPosts.length===0&&attendanceGroups.length===0?<Text style={styles.mutedText}>{t('Ainda não há publicações. Partilha o teu primeiro momento!')}</Text>:null}
  </View>;
  if(!auth.ready)return <SafeAreaView style={{flex:1,backgroundColor:INDIGO,alignItems:'center',justifyContent:'center'}}><ActivityIndicator color={TEAL}/></SafeAreaView>;
  if(!auth.token&&!auth.browsingAsGuest)return <Redirect href="/welcome"/>;
  return <SafeAreaView style={{flex:1,backgroundColor:INDIGO}} edges={['top','left','right']}>
    <FeedFocusContext.Provider value={activeVideoPost}>
    <FlatList data={normalPosts} keyExtractor={feedListKey} renderItem={({item,index})=><FeedItemKey id={feedListKey(item,index)}><View style={styles.feedCardWrap}>{PostCard({item})}</View>{index===4?<InstagramFeedCard/>:null}</FeedItemKey>} ListHeaderComponent={Header()}
      refreshControl={<RefreshControl refreshing={loading&&visiblePosts.length>0} onRefresh={()=>void load()} tintColor={TEAL}/>}
      viewabilityConfig={FEED_VIDEO_VIEWABILITY} onViewableItemsChanged={onViewableFeed}
      showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"/>
    </FeedFocusContext.Provider>
    {identityMatches&&destinationNotice?<View style={styles.publishToast} accessibilityLiveRegion="polite">
      <JynloIcon name="check" size={20} color={TEAL}/>
      <Text style={styles.publishToastText} numberOfLines={2}>{destinationNotice.kind==='community'?t('Publicado na comunidade {v}.',{v:destinationNotice.name}):t('Publicado na equipa {v}.',{v:destinationNotice.name})}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Abrir o feed onde publicaste')} onPress={()=>{const target=destinationNotice;setDestinationNotice(null);
        if(target.kind==='community')router.push({pathname:'/communities/[id]',params:{id:String(target.id)}});else router.push({pathname:'/teams/[id]',params:{id:String(target.id)}});}} style={styles.publishToastAction}>
        <Text style={styles.link}>{t('Ver')}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar confirmação de publicação')} onPress={()=>setDestinationNotice(null)} hitSlop={8} style={styles.publishToastAction}><JynloIcon name="close" size={18} color={MUTED}/></Pressable>
    </View>:null}
    {identityMatches&&publishNotice?<View style={styles.publishToast} accessibilityLiveRegion="polite">
      <JynloIcon name="check" size={20} color={TEAL}/>
      <Text style={styles.publishToastText} numberOfLines={2}>{publishNotice==='post'?t('Publicação confirmada! Já aparece no teu feed.'):t('Story confirmada! Já aparece nas tuas Stories.')}</Text>
      {publishNotice==='post'&&confirmedPostId!==null?<Pressable accessibilityRole="button" accessibilityLabel={t('Ver publicação confirmada')}
        onPress={()=>{setPublishNotice(null);router.push({pathname:'/posts/[postId]',params:{postId:String(confirmedPostId)}});}} style={styles.publishToastAction}>
        <Text style={styles.link}>{t('Ver')}</Text>
      </Pressable>:null}
      <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar confirmação de publicação')} onPress={()=>{setPublishNotice(null);setConfirmedPostId(null);}} hitSlop={8} style={styles.publishToastAction}><JynloIcon name="close" size={18} color={MUTED}/></Pressable>
    </View>:null}
    <StoryViewer group={visibleStoryViewer} groups={visibleStoryGroups} token={auth.token} username={auth.username} onClose={()=>setStoryViewer(null)} onDeleted={()=>void load()} onUpdated={updated=>{setStories(previous=>previous.map(story=>story.id===updated.id?updated:story));setOwnStories(previous=>previous.map(story=>story.id===updated.id?updated:story));setStoryViewer(previous=>previous&&previous.stories.some(story=>story.id===updated.id)?{...previous,stories:previous.stories.map(story=>story.id===updated.id?updated:story)}:previous);}}/>
    <PostImageLightbox key={expandedPostImage?.uris[expandedPostImage.index]||'closed'}
      photos={identityMatches?expandedPostImage:null} onClose={()=>setExpandedPostImage(null)}/>
    <Modal visible={identityMatches&&expandedComments!==null} transparent animationType="slide" onRequestClose={closeComments}>
      <KeyboardFrame style={styles.commentsModal}>
        <Pressable style={styles.commentsBackdrop} accessibilityRole="button" accessibilityLabel={t('Fechar comentários')} onPress={closeComments}/>
        <SafeAreaView edges={['bottom']} style={styles.commentsSheet}>
          <View style={styles.commentsHandle}/>
          <View style={styles.commentsHeader}><Text style={styles.commentsTitle}>{t('Comentários')}</Text>
            <Pressable onPress={closeComments} accessibilityRole="button" accessibilityLabel={t('Fechar comentários')} hitSlop={12}><JynloIcon name="close" color={WHITE} size={24}/></Pressable>
          </View>
          {commentsLoading?<ActivityIndicator color={TEAL} style={{marginVertical:24}}/>:
            <ScrollView style={styles.commentsList} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.commentsListContent}>
              {comments.length?threadComments(comments).map(c=><View key={c.id} style={[styles.comment,c.isReply&&styles.commentReply]}>
                <Pressable accessibilityRole="button" accessibilityLabel={t('Ver perfil de {a}',{a:c.authorUsername})} hitSlop={6}
                 onPress={()=>{closeComments();router.push({pathname:'/social/[username]',params:{username:c.authorUsername}});}}>
                 <CircleAvatar name={c.authorUsername} image={c.authorProfilePicUrl} size={34}/></Pressable>
                <View style={{flex:1,gap:5}}><Pressable testID="comment-author" accessibilityRole="button" accessibilityLabel={t('Ver perfil de {a}',{a:c.authorUsername})} style={{alignSelf:'flex-start'}} hitSlop={6}
                 onPress={()=>{closeComments();router.push({pathname:'/social/[username]',params:{username:c.authorUsername}});}}>
                 <Text style={styles.commentAuthor}>@{c.authorUsername}</Text></Pressable>
                  {editingComment===c.id?<><TextInput value={editCommentDraft} onChangeText={setEditCommentDraft}
                    maxLength={500} multiline style={styles.commentInput} placeholder={t('Editar comentário')} placeholderTextColor={MUTED}/>
                    <View style={{flexDirection:'row',gap:12}}>
                     <Pressable disabled={commentWriteBusy!==null||!editCommentDraft.trim()} onPress={()=>void saveCommentEditInFeed(c)} accessibilityRole="button" accessibilityLabel={t('Guardar comentário')}><Text style={styles.commentAuthor}>{t('Guardar')}</Text></Pressable>
                     <Pressable disabled={commentWriteBusy!==null} onPress={()=>{setEditingComment(null);setEditCommentDraft('');}} accessibilityRole="button"><Text style={styles.commentAuthor}>{t('Cancelar')}</Text></Pressable>
                    </View></>:<Text style={styles.commentBody}>{c.isReply&&c.replyToUsername?<Text style={styles.commentAuthor}>@{c.replyToUsername} </Text>:null}{c.content}{c.editedAt?' · '+t('editado'):''}</Text>}
                  <View style={{flexDirection:'row',gap:16,alignItems:'center'}}>
                    <Pressable accessibilityRole="button" accessibilityLabel={c.likedByMe?t('Retirar gosto do comentário'):t('Gostar do comentário')} disabled={!auth.token||commentWriteBusy!==null}
                     onPress={()=>void toggleCommentLikeInFeed(c)}>
                     <Text style={styles.commentAuthor}>{c.likedByMe?'♥':'♡'} {c.likeCount||0}</Text>
                    </Pressable>
                    {auth.token?<Pressable testID="comment-reply" accessibilityRole="button" accessibilityLabel={t('Responder a @{v}',{v:c.authorUsername})}
                     onPress={()=>setReplyTo({id:c.id,username:c.authorUsername})}><Text style={styles.commentAuthor}>{t('Responder')}</Text></Pressable>:null}
                    {auth.username&&c.authorUsername.toLowerCase()===auth.username.toLowerCase()&&editingComment!==c.id?
                     <Pressable accessibilityRole="button" accessibilityLabel={t('Editar o meu comentário')} disabled={commentWriteBusy!==null}
                      onPress={()=>{setEditingComment(c.id);setEditCommentDraft(c.content);}}><Text style={styles.commentAuthor}>{t('Editar')}</Text></Pressable>:null}
                    {auth.token&&auth.username&&c.authorUsername.toLowerCase()!==auth.username.toLowerCase()?
                     <Pressable accessibilityRole="button" accessibilityLabel={t('Denunciar comentário de @{v}',{v:c.authorUsername})}
                      onPress={()=>setReportTarget({kind:'comment',postId:c.postId,commentId:c.id,author:c.authorUsername})}>
                      <Text style={styles.commentReport}>{t('Denunciar')}</Text></Pressable>:null}
                  </View></View>
              </View>):<Text style={styles.commentsEmpty}>{t('Ainda não há comentários. Inicia a conversa!')}</Text>}
            </ScrollView>}
          {replyTo?<View style={styles.replyingBar}><Text style={styles.mutedText} numberOfLines={1}>{t('A responder a @{v}',{v:replyTo.username})}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t('Cancelar resposta')} hitSlop={10} onPress={()=>setReplyTo(null)}><JynloIcon name="close" size={16} color={MUTED}/></Pressable></View>:null}
          <View style={styles.commentCompose}><TextInput value={commentText} onChangeText={setCommentText} style={styles.commentInput} maxLength={500} placeholder={auth.token?(replyTo?t('Escrever resposta…'):t('Escrever comentário…')):t('Inicia sessão para comentar')} placeholderTextColor={MUTED} editable={!!auth.token&&busyPost===null} multiline/>
            <Pressable onPress={()=>expandedComments!==null&&void submitComment(expandedComments)} disabled={!auth.token||!commentText.trim()||busyPost!==null||commentsLoading} style={[styles.sendComment,(!auth.token||!commentText.trim()||busyPost!==null||commentsLoading)&&{opacity:.45}]} accessibilityRole="button" accessibilityLabel={t('Enviar comentário')}><JynloIcon name="send" size={23} color={INDIGO}/></Pressable>
          </View>
        </SafeAreaView>
        <ReportSheet inline visible={reportTarget?.kind==='comment'} title={t('Denunciar comentário')}
          subject={reportTarget?t('Comentário de @{v}',{v:reportTarget.author}):''} onClose={()=>setReportTarget(null)}
          onSubmit={async reason=>{const target=reportTarget;if(!target||target.kind!=='comment'||!auth.token)return;
            await reportComment(target.postId,target.commentId,reason,auth.token);}}/>
      </KeyboardFrame>
    </Modal>
    <ReportSheet visible={reportTarget?.kind==='post'} title={t('Denunciar publicação')}
      subject={reportTarget?t('Publicação de @{v}',{v:reportTarget.author}):''} onClose={()=>setReportTarget(null)}
      onSubmit={async reason=>{const target=reportTarget;if(!target||target.kind!=='post'||!auth.token)return;
        await reportPost(target.postId,reason,auth.token);}}/>

    <Modal visible={videoPreparing!==null} transparent animationType="fade" onRequestClose={()=>{}}>
      <View style={styles.videoPrepBackdrop}><View style={styles.videoPrepCard} accessibilityLiveRegion="polite">
        <ActivityIndicator color={TEAL}/>
        <Text style={styles.videoPrepText}>{t('A preparar o vídeo…')} {Math.round((videoPreparing??0)*100)}%</Text>
        <View style={styles.videoPrepTrack}><View style={[styles.videoPrepFill,{width:`${Math.round((videoPreparing??0)*100)}%`}]}/></View>
      </View></View>
    </Modal>
    <SharePostSheet text={shareText} token={auth.token} onClose={summary=>{setShareText(null);if(summary)Alert.alert(t('Partilhar'),summary);}}/>
    <Modal visible={identityMatches&&!!postMenuItem} transparent animationType="fade" onRequestClose={()=>setPostMenuItem(null)}>
      <View style={styles.commentsModal}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar opções da publicação')} style={styles.commentsBackdrop} onPress={()=>setPostMenuItem(null)}/>
        <SafeAreaView edges={['bottom']} style={styles.postMenuSafeArea}>
         <View style={[styles.postMenuContainer,{maxHeight:Math.max(220,Math.floor(screenHeight*.72))}]}>
          <View style={styles.commentsHandle}/>
          <View style={styles.postMenuHeading}>
           <Text style={styles.commentsTitle}>{t('Opções da publicação')}</Text>
           <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar opções da publicação')} onPress={()=>setPostMenuItem(null)} style={styles.postMenuClose}>
            <JynloIcon name="close" color={WHITE} size={24}/>
           </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.postMenuContents}>
          {postMenuItem&&auth.token&&postMenuItem.type==='POST'&&postMenuItem.postId?<>
            <Pressable accessibilityRole="button" style={styles.postMenuAction} onPress={()=>{const post=postMenuItem;setPostMenuItem(null);toggleSaved(post);}}>
              <Text style={styles.postMenuText}>{savedIds.includes(postMenuItem.postId)?t('Tirar dos guardados'):t('Guardar publicação')}</Text></Pressable>
            <Pressable accessibilityRole="button" style={styles.postMenuAction} onPress={()=>{const post=postMenuItem;setPostMenuItem(null);setShareText(sharePostMessage(post));}}>
              <Text style={styles.postMenuText}>{t('Partilhar')}</Text></Pressable>
            <Pressable accessibilityRole="button" style={styles.postMenuAction} onPress={()=>{setPostMenuItem(null);router.push('/feed-saved');}}>
              <Text style={styles.postMenuText}>{t('Ver guardados')}</Text></Pressable>
          </>:null}
          {postMenuItem?<Pressable accessibilityRole="button" accessibilityLabel={t('Ocultar do meu feed')} style={styles.postMenuAction} onPress={()=>{
            const post=postMenuItem;setPostMenuItem(null);hideFromFeed(post);
          }}><Text style={styles.postMenuText}>{t('Ocultar do meu feed')}</Text></Pressable>:null}
          {postMenuItem&&auth.token?<Pressable accessibilityRole="button" accessibilityLabel={t('Gerir publicações ocultas')} style={styles.postMenuAction} onPress={()=>{
            setPostMenuItem(null);router.push('/feed-hidden');
          }}><Text style={styles.postMenuText}>{t('Gerir publicações ocultas')}</Text></Pressable>:null}
          {postMenuItem&&auth.username&&postMenuItem.authorUsername.toLowerCase()!==auth.username.toLowerCase()&&postMenuItem.type==='POST'&&postMenuItem.postId?<>
            <Pressable accessibilityRole="button" accessibilityLabel={t('Denunciar publicação')} style={styles.postMenuAction} onPress={()=>{
              const post=postMenuItem;setPostMenuItem(null);
              if(post.postId)setReportTarget({kind:'post',postId:post.postId,author:post.authorUsername});
            }}><Text style={[styles.postMenuText,{color:tc('#FF8C8C')}]}>{t('Denunciar publicação')}</Text></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('Bloquear @{v}',{v:postMenuItem.authorUsername})} style={styles.postMenuAction} onPress={()=>{
              const post=postMenuItem;setPostMenuItem(null);confirmBlockAuthor(post);
            }}><Text style={[styles.postMenuText,{color:tc('#FF8C8C')}]}>{t('Bloquear @{v}',{v:postMenuItem.authorUsername})}</Text></Pressable>
          </>:null}
          {postMenuItem&&auth.username&&postMenuItem.authorUsername.toLowerCase()===auth.username.toLowerCase()&&postMenuItem.type==='POST'&&postMenuItem.postId?
            <Pressable accessibilityRole="button" accessibilityLabel={t('Editar publicação')} style={styles.postMenuAction} onPress={()=>{
              const post=postMenuItem;setPostMenuItem(null);setEditingPost(post);
            }}><Text style={styles.postMenuText}>{t('Editar publicação e multimédia')}</Text></Pressable>:null}
          {postMenuItem&&auth.username&&postMenuItem.authorUsername.toLowerCase()===auth.username.toLowerCase()&&postMenuItem.type==='POST'&&postMenuItem.postId?
            <Pressable accessibilityRole="button" accessibilityLabel={t('Eliminar publicação')} style={styles.postMenuAction} onPress={()=>deleteOwnedPost(postMenuItem)}>
              <Text style={[styles.postMenuText,{color:tc('#FF8C8C')}]}>{t('Eliminar publicação')}</Text>
            </Pressable>:null}
          {postMenuItem&&auth.username&&postMenuItem.authorUsername.toLowerCase()===auth.username.toLowerCase()&&postMenuItem.type==='SESSION_ATTENDED'&&postMenuItem.sessionId?
            <Pressable accessibilityRole="button" accessibilityLabel={t('Ocultar esta atividade para todos')} style={styles.postMenuAction} onPress={()=>hideOwnAttendance(postMenuItem)}>
              <Text style={[styles.postMenuText,{color:tc('#FF8C8C')}]}>{t('Ocultar atividade para todos')}</Text>
            </Pressable>:null}
          <Pressable accessibilityRole="button" accessibilityLabel={t('Cancelar opções da publicação')} style={styles.postMenuAction} onPress={()=>setPostMenuItem(null)}>
            <Text style={styles.postMenuText}>{t('Cancelar')}</Text>
          </Pressable>
          </ScrollView>
         </View>
        </SafeAreaView>
      </View>
    </Modal>
    <PostEditSheet post={identityMatches?editingPost:null} token={auth.token} username={auth.username}
      onClose={()=>setEditingPost(null)} onSaved={(updated,mediaReplaced)=>{
        if(feedIdentity.current!==currentFeedIdentity)return;
        confirmedPostEdits.current=rememberPostEdit(confirmedPostEdits.current,updated,Date.now(),mediaReplaced);
        // Keep reactions from the current feed, but use server-confirmed media
        // after explicit replacement. A stale GET is reconciled by the receipt.
        const applyEdit=(item:FeedItem)=>item.postId===updated.postId?
          {...item,content:updated.content,location:updated.location,
            ...(mediaReplaced?{imageUrl:updated.imageUrl,videoUrl:updated.videoUrl,extraMedia:updated.extraMedia}:{} )}:item;
        recentlyConfirmedPosts.current=recentlyConfirmedPosts.current.map(entry=>({
          ...entry,item:applyEdit(entry.item)
        }));
        setPosts(current=>current.map(applyEdit));
        setEditingPost(null);
      }}/>
    <Modal visible={identityMatches&&composerOpen} animationType="slide" onRequestClose={closePostComposer}>
      <SafeAreaView style={[styles.storyComposerOverlay,screenHeight<700&&styles.storyComposerCompact]} edges={['top','bottom']}>
        <KeyboardFrame style={{flex:1,gap:17}}>
        <View style={styles.composerTopBar}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar nova publicação')} disabled={publishing} onPress={closePostComposer} style={styles.modalClose}><JynloIcon name="close" color={WHITE} size={25}/></Pressable>
          <View style={{flex:1,alignItems:'center'}}><Text style={styles.composerTopTitle}>{t('Nova publicação')}</Text>{composerSessionId?<Text style={styles.storiesIntro}>{t('Recordação do jogo · jogo {v}',{v:composerSessionId})}</Text>:null}</View>
          <Pressable accessibilityRole="button" accessibilityLabel={postRetryAcknowledged?t('Partilhar publicação'):t('Verificar o envio antes de repetir')} accessibilityState={{disabled:(!composerMedia.length&&!composerText.trim())||publishing||!postRetryAcknowledged,busy:publishing}} disabled={(!composerMedia.length&&!composerText.trim())||publishing||!postRetryAcknowledged} onPress={()=>void submitPost()} style={[styles.composerShare,((!composerMedia.length&&!composerText.trim())||publishing||!postRetryAcknowledged)&&{opacity:.45}]}>
            <View style={styles.publishButtonContent}>{publishing?<ActivityIndicator color={INDIGO} size="small"/>:null}<Text accessibilityLiveRegion="polite" style={styles.composerShareText}>{publishing?t('A enviar…'):postRetryAcknowledged?t('Partilhar'):t('Confirma primeiro')}</Text></View>
          </Pressable>
        </View>
        {postDestinations.length&&!composerSessionId?<View style={{gap:6}}>
          <Text style={styles.postAlbumHint}>{t('Publicar em')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8}}>
            {[null,...postDestinations].map(option=>{
              const selected=option===null?postDestination===null:postDestination?.kind===option.kind&&postDestination.id===option.id;
              return <Pressable key={option?option.kind+'-'+option.id:'profile'} accessibilityRole="radio" accessibilityState={{selected,disabled:publishing}}
                accessibilityLabel={option===null?t('Publicar no meu perfil'):option.kind==='community'?t('Publicar na comunidade {v}',{v:option.name}):t('Publicar na equipa {v}',{v:option.name})}
                disabled={publishing} onPress={()=>{setPostDestination(option);if(option){setComposerLocation('');composerLocationRef.current='';setVerifiedPostPlace('');setPostPlaceOptions([]);}}}
                style={[styles.composerChip,selected&&styles.composerChipSelected]}>
                <JynloIcon name={option===null?'profile':option.kind==='community'?'community':'tournament'} size={16} color={selected?INDIGO:TEAL}/>
                <Text numberOfLines={1} style={[styles.removeMediaText,selected&&{color:INDIGO},{maxWidth:170}]}>{option===null?t('O meu perfil'):option.name}</Text>
              </Pressable>;})}
          </ScrollView>
        </View>:null}
        <ScrollView ref={postComposerScrollRef} style={{flex:1}} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.mediaComposeBody}>
          {composerMedia.length?<View style={styles.postMediaPreview}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={composerMedia.length===1?undefined:Math.max(200,screenWidth-92)+10} decelerationRate="fast" contentContainerStyle={{gap:10}}>
              {composerMedia.map((media,i)=><View key={media.uri} style={[styles.composerMediaItem,{width:composerMedia.length===1?screenWidth-36:Math.max(200,screenWidth-92)}]}>
                {media.type==='image'?<Image source={{uri:media.uri}} resizeMode="contain" style={styles.postMediaPreviewImage}/>:<MediaVideo key={media.uri} uri={media.uri}/>}
                {media.type==='image'?<Pressable accessibilityRole="button" accessibilityLabel={t('Editar fotografia {n}',{n:i+1})} disabled={publishing}
                  onPress={()=>setEditingPostPhoto(media.uri)} style={styles.composerEditPhoto}>
                  <JynloIcon name="edit" size={15} color={tc('#FFFFFF')}/><Text style={styles.composerEditPhotoText}>{t('Editar')}</Text></Pressable>:null}
                <View style={styles.composerMediaBadge}><Text style={styles.postMediaPosition}>{composerMedia.length>1?t('{n} de {total}',{n:i+1,total:composerMedia.length})+(i===0?' · '+t('Capa'):''):(media.type==='video'?t('Vídeo'):t('Fotografia'))}</Text></View>
                <Pressable accessibilityRole="button" accessibilityLabel={t('Remover ficheiro {n}',{n:i+1})} disabled={publishing} onPress={()=>changeComposerMedia(prev=>prev.filter(x=>x.uri!==media.uri))} style={styles.composerMediaRemove} hitSlop={6}><JynloIcon name="close" color={WHITE} size={18}/></Pressable>
                {composerMedia.length>1?<View style={styles.composerMediaMove}>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('Mover ficheiro {n} para trás',{n:i+1})} disabled={publishing||i===0} onPress={()=>changeComposerMedia(prev=>moveAlbumItem(prev,prev.findIndex(x=>x.uri===media.uri),prev.findIndex(x=>x.uri===media.uri)-1))} style={[styles.composerMediaRound,(publishing||i===0)&&{opacity:.35}]}><JynloIcon name="back" color={WHITE} size={17}/></Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('Mover ficheiro {n} para a frente',{n:i+1})} disabled={publishing||i===composerMedia.length-1} onPress={()=>changeComposerMedia(prev=>moveAlbumItem(prev,prev.findIndex(x=>x.uri===media.uri),prev.findIndex(x=>x.uri===media.uri)+1))} style={[styles.composerMediaRound,(publishing||i===composerMedia.length-1)&&{opacity:.35}]}><JynloIcon name="chevron-right" color={WHITE} size={17}/></Pressable>
                </View>:null}
              </View>)}
            </ScrollView>
            <PostPhotoEditModal uri={editingPostPhoto} onClose={()=>setEditingPostPhoto(null)}
              onDone={edited=>{const original=editingPostPhoto;setEditingPostPhoto(null);
                changeComposerMedia(prev=>prev.map(m=>m.uri===original?{...m,uri:edited,mimeType:'image/jpeg',fileName:'jynlo-post-'+Date.now()+'.jpg',fileSize:0}:m));}}/>
            <View style={styles.composerMediaTools}>
              {composerMedia.length<MAX_ALBUM_ITEMS?<>
                <Pressable accessibilityRole="button" accessibilityLabel={t('Tirar fotografia ou gravar vídeo')} disabled={publishing} onPress={()=>void pickMedia(()=>{},'camera',true)} style={styles.composerChip}><JynloIcon name="camera" size={17} color={TEAL}/><Text style={styles.removeMediaText}>{t('Câmara')}</Text></Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={t('Escolher fotografia ou vídeo da galeria')} disabled={publishing} onPress={()=>void pickMedia(()=>{},'gallery',true)} style={styles.composerChip}><JynloIcon name="gallery" size={17} color={TEAL}/><Text style={styles.removeMediaText}>{t('Adicionar')}</Text></Pressable>
              </>:null}
              <Text style={[styles.postAlbumHint,{flex:1,textAlign:'right'}]}>{t('{n}/{max}',{n:composerMedia.length,max:MAX_ALBUM_ITEMS})}</Text>
              {composerMedia.length>1?<Pressable accessibilityRole="button" accessibilityLabel={t('Remover todos os ficheiros da publicação')} disabled={publishing} onPress={()=>Alert.alert(t('Limpar álbum?'),t('Remover todas as fotografias e vídeos deste rascunho?'),[
                {text:t('Cancelar'),style:'cancel'},
                {text:t('Limpar álbum'),style:'destructive',onPress:()=>changeComposerMedia(()=>[])}
              ])} style={styles.composerChip}><Text style={styles.removeMediaText}>{t('Limpar álbum')}</Text></Pressable>:null}
            </View>
          </View>:<View style={styles.mediaChooseRow}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('Tirar fotografia ou gravar vídeo')} disabled={publishing} onPress={()=>void pickMedia(()=>{},'camera',true)} style={styles.mediaChooseButton}><JynloIcon name="camera" size={26} color={TEAL}/><Text style={styles.mediaChooseText}>{t('Câmara')}</Text></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('Escolher fotografia ou vídeo da galeria')} disabled={publishing} onPress={()=>void pickMedia(()=>{},'gallery',true)} style={styles.mediaChooseButton}><JynloIcon name="gallery" size={26} color={TEAL}/><Text style={styles.mediaChooseText}>{t('Galeria')}</Text></Pressable>
          </View>}
          <View style={styles.postCaptionBlock}>
           <TextInput onFocus={event=>scrollComposerInput('post',event.target)} style={styles.composerInput} value={composerText} onChangeText={value=>{composerTextRef.current=value;setComposerText(value);}} placeholder={t('Conta o que aconteceu neste momento…')} placeholderTextColor={MUTED} multiline maxLength={maxPostLength}/>
           <Text style={styles.postCaptionCount}>{composerText.length}/{maxPostLength}</Text>
          </View>
          {postPublishError?<View style={styles.postInlineError} accessibilityRole="alert">
            <Text style={styles.postInlineErrorTitle}>{t('Não foi possível confirmar a publicação')}</Text>
            <Text style={styles.postInlineErrorBody}>{postPublishError}</Text>
            <Text style={styles.postInlineErrorHelp}>{t('O rascunho foi mantido. Antes de tentares novamente, verifica se a publicação já apareceu no teu perfil.')}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={t('Consultar as minhas últimas publicações sem reenviar')}
              disabled={postVerifyLoading} onPress={()=>void checkRecentlyPublishedPosts()} style={styles.postVerifyAction}>
              {postVerifyLoading?<ActivityIndicator color={INDIGO}/>:<Text style={styles.postVerifyActionText}>{t('Ver últimas publicações')}</Text>}
            </Pressable>
            {postVerifyError?<Text style={styles.postInlineErrorHelp}>{postVerifyError}</Text>:null}
            {!postRetryAcknowledged?<Pressable accessibilityRole="button" accessibilityLabel={t('Já confirmei no perfil, permitir novo envio')}
             onPress={()=>setPostRetryAcknowledged(true)} style={styles.postRetryConfirmAction}>
             <Text style={styles.postRetryConfirmText}>{t('Já confirmei no perfil · Permitir novo envio')}</Text>
            </Pressable>:null}
            {postVerifyItems? <View style={styles.postVerifyList}>
              <Text style={styles.postVerifyHeading}>{t('Publicações mais recentes no teu perfil')}</Text>
              {postVerifyItems.length===0?<Text style={styles.postInlineErrorHelp}>{t('Ainda não aparecem publicações. Não é uma confirmação de que o envio falhou.')}</Text>:null}
              {postVerifyItems.map(post=><View key={'verify-'+post.postId} style={styles.postVerifyItem}>
                <Text style={styles.postVerifyItemTitle} numberOfLines={2}>{post.content?.trim()||t('Publicação com fotografia ou vídeo')}</Text>
                <Text style={styles.postInlineErrorHelp}>{Number.isFinite(Date.parse(post.createdAt))?new Date(post.createdAt).toLocaleString(currentLocale()):t('Data não disponível')}</Text>
              </View>)}
              <Text style={styles.postInlineErrorHelp}>{t('Esta lista serve apenas para verificares o perfil. A app não repetiu o envio.')}</Text>
            </View>:null}
          </View>:null}

          {postDestination?<Text style={styles.storiesIntro}>{postDestination.kind==='community'?t('Vai aparecer no feed da comunidade {v}, só para os membros.',{v:postDestination.name}):t('Vai aparecer no feed da equipa {v}, só para os membros.',{v:postDestination.name})}</Text>:<>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Localização da publicação')} disabled={publishing}
            onPress={()=>{Keyboard.dismiss();setLocationPicker('post');}} style={styles.storyFriendOption}>
            <JynloIcon name="location" size={18} color={TEAL}/>
            <Text style={[styles.storyFriendName,{flex:1}]} numberOfLines={1}>{composerLocation.trim()||t('Adicionar localização (opcional)')}</Text>
          </Pressable>
          {composerLocation.trim()&&!verifiedPostPlace&&!postPlaceLoading?
            <Text style={styles.storiesIntro}>{t('Seleciona uma localização real nas sugestões para publicar.')}</Text>:null}
          </>}

        </ScrollView>

        {publishing?<Text accessibilityLiveRegion="polite" style={styles.publishProgressHint}>{t('A enviar para a Jynlo. Mantém este ecrã aberto; a publicação só será confirmada quando o servidor responder.')}</Text>:null}
        </KeyboardFrame>
      </SafeAreaView>
      <LocationPickerModal visible={locationPicker==='post'} value={composerLocation} loading={postPlaceLoading}
        options={postPlaceOptions} verified={Boolean(verifiedPostPlace)&&verifiedPostPlace===composerLocation.trim()}
        onChangeText={value=>{composerLocationRef.current=value;setComposerLocation(value);setVerifiedPostPlace('');setPostPlaceOptions([]);}}
        onPick={place=>{const label=socialPlaceLabel(place);composerLocationRef.current=label;
          setComposerLocation(label);setVerifiedPostPlace(label);setPostPlaceOptions([]);setLocationPicker(null);}}
        onClear={()=>{composerLocationRef.current='';setComposerLocation('');setVerifiedPostPlace('');setPostPlaceOptions([]);}}
        onClose={()=>setLocationPicker(null)}/>
    </Modal>

    <Modal visible={identityMatches&&storyComposer} animationType="slide" onRequestClose={closeStoryComposer}>
      <SafeAreaView style={[styles.storyComposerOverlay,screenHeight<700&&styles.storyComposerCompact]} edges={['top','bottom']}>
        <KeyboardFrame style={{flex:1,gap:17}}>
        {!storyMedia?<>
        <View style={styles.storyComposerHead}><View style={{flex:1,gap:4}}><Text style={styles.storyComposerTitle}>{t('Criar Story')}</Text><Text style={styles.storiesIntro}>{t('Uma fotografia ou vídeo visível durante 24 horas.')}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={t('Fechar criação de Story')} disabled={storyPublishing} onPress={closeStoryComposer} style={styles.modalClose}><JynloIcon name="close" color={WHITE} size={25}/></Pressable></View>
        <ScrollView ref={storyComposerScrollRef} scrollEnabled={!storyEditing} style={{flex:1}} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.mediaComposeBody}>
          {!storyMedia?<Suspense fallback={<View style={{height:440,alignItems:'center',justifyContent:'center'}}><ActivityIndicator color={TEAL}/></View>}>
            <StoryCameraCapture key={storyComposerRevision.current} onCaptured={media=>{if(activeStoryAccount.current===auth.token&&storyComposerRef.current&&storyComposerRevision.current===storyCaptureRevision&&!storyInFlight.current)setStoryMedia(media);}} onPickGallery={()=>void pickMedia(setStoryMedia,'gallery')} onCancel={()=>{if(!storyInFlight.current){storyComposerRevision.current++;storyComposerRef.current=false;setStoryComposer(false);}}}/>
          </Suspense>:null}
        </ScrollView></>:<View style={{flex:1}}>
          {/* Instagram-style: the Story full screen, tools on the right, details in sheets that slide up. */}
          <View style={styles.storyStage}>
          {storyMedia?<View style={[styles.storyPreview,styles.storyPreviewFull]}>
            {storyMedia.type==='image'?<StoryPhotoEditor key={storyMedia.uri} ref={storyPhotoEditor} uri={storyMedia.uri} disabled={storyPublishing} onTouching={setStoryEditing}/>:<MediaVideo uri={storyMedia.uri} story paused/>}
            <StoryDetailsView locationLabel={storyLocation} taggedUsernames={storyTags.replace(/@/g,'')} showTime={showStoryTime} createdAt={storyEditorOpenedAt}/>
            {storyCaption.trim()?<StoryTextPlacement caption={storyCaption.trim()} geometry={storyTextGeometry} appearance={storyAppearance}
              reservedTopPx={storyMetadataReservedHeight(storyLocation,storyTags)}
              onChange={value=>{storyGeometryRef.current=value;setStoryTextGeometry(value);}} disabled={storyPublishing}
              onRemove={()=>{storyCaptionRef.current='';setStoryCaption('');setStoryTextGeometry({x:50,y:78,rotation:0,zoom:1});}}
              onTap={()=>setStorySheet('text')}/>:null}
            <StoryStickersLayer stickers={storyStickers} editable onChange={setStoryStickers}
              onRemove={index=>Alert.alert(t('Remover autocolante?'),'',[{text:t('Cancelar'),style:'cancel'},
                {text:t('Remover'),style:'destructive',onPress:()=>setStoryStickers(list=>list.filter((_,j)=>j!==index))}])}/>
          </View>:null}
          </View>
          <View style={styles.storyTopBar} pointerEvents="box-none">
            <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar criação de Story')} disabled={storyPublishing} onPress={closeStoryComposer} style={styles.storyRailButton}>
              <JynloIcon name="close" color={WHITE} size={24}/></Pressable>
            <View style={styles.storyToolRail}>
              {([['text','Aa',t('Texto')],['stickers','☺',t('Emojis e autocolantes')],['more','⋯',t('Mais opções')]] as const).map(([key,icon,label])=>
                <Pressable key={key} accessibilityRole="button" accessibilityLabel={label} disabled={storyPublishing}
                  onPress={()=>setStorySheet(current=>current===key?null:key)} style={[styles.storyRailButton,storySheet===key&&styles.storyRailButtonOn]}>
                  <Text style={styles.storyRailIcon}>{icon}</Text></Pressable>)}
              <Pressable accessibilityRole="button" accessibilityLabel={t('Trocar fotografia ou vídeo da Story pela galeria')} disabled={storyPublishing}
                onPress={()=>void pickMedia(setStoryMedia,'gallery')} style={styles.storyRailButton}><JynloIcon name="gallery" color={WHITE} size={20}/></Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t('Tirar nova fotografia ou vídeo para a Story')} disabled={storyPublishing}
                onPress={()=>void pickMedia(setStoryMedia,'camera')} style={styles.storyRailButton}><JynloIcon name="camera" color={WHITE} size={20}/></Pressable>
            </View>
          </View>
          {storySheet?<View style={styles.storySheet}>
            <View style={styles.storySheetHead}>
              <Text style={styles.storyEditorDisclosureTitle}>{storySheet==='text'?t('Texto'):storySheet==='stickers'?t('Emojis e autocolantes'):t('Mais opções')}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={t('Concluído')} onPress={()=>setStorySheet(null)} hitSlop={8}>
                <Text style={styles.storySheetDone}>{t('Concluído')}</Text></Pressable>
            </View>
            <ScrollView ref={storyComposerScrollRef} style={{flexGrow:0}} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{gap:12,paddingBottom:12}}>
              {storySheet==='text'?<>
          {storyMedia?<View style={styles.storyCaptionBlock}>
            <Text style={styles.storyStyleLabel}>{t('Legenda da Story')}</Text>
            <TextInput onFocus={event=>scrollComposerInput('story',event.target)} value={storyCaption} onChangeText={value=>{storyCaptionRef.current=value;setStoryCaption(value);}} maxLength={180}
             placeholder={t('Escreve sobre o momento (opcional)…')} placeholderTextColor={MUTED} accessibilityLabel={t('Legenda da Story')} style={styles.storyCaptionInput}/>
            <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
             {storyCaption?<Pressable accessibilityRole="button" accessibilityLabel={t('Apagar texto')} hitSlop={8} disabled={storyPublishing}
              onPress={()=>{storyCaptionRef.current='';setStoryCaption('');}}><Text style={{color:tc('#FF8A80'),fontSize:15,fontWeight:'800'}}>{t('Apagar texto')}</Text></Pressable>:<View/>}
             <Text style={styles.countText}>{storyCaption.length}/180</Text></View>
            {storyCaption.trim()?<Text style={styles.storiesIntro}>{t('Arrasta o texto com um dedo; leva-o ao caixote em baixo para o apagar. Usa dois dedos para rodar e ampliar.')}</Text>:null}
          </View>:null}
          <Pressable accessibilityRole="button" accessibilityLabel={t('Personalizar cores e tipo de letra da Story')}
           accessibilityState={{expanded:storyStyleOpen}} disabled={storyPublishing}
           onPress={()=>setStoryStyleOpen(value=>!value)} style={styles.storyEditorDisclosure}>
           <View style={styles.storyEditorDisclosureCopy}><JynloIcon name="edit" size={20} color={TEAL}/><Text style={styles.storyEditorDisclosureTitle}>{t('Estilo e texto')}</Text></View>
           <JynloIcon name={storyStyleOpen?'chevron-up':'chevron-down'} size={20} color={TEAL}/>
          </Pressable>
          {storyStyleOpen?<View style={styles.storyStylePanel}>
           <Text style={styles.storyStyleTitle}>{t('Personalizar texto da Story')}</Text>
           <Pressable accessibilityRole="checkbox" accessibilityState={{checked:showStoryTime}} disabled={storyPublishing}
            onPress={()=>setShowStoryTime(value=>!value)} style={styles.storyStyleChoice}>
            <Text style={styles.storyStyleChoiceText}>{t('{a} Mostrar data e hora na Story',{a:showStoryTime?'☑':'☐'})}</Text>
           </Pressable>
           <Text style={styles.storyStyleLabel}>{t('Cor')}</Text>
           <View style={styles.storyStyleRow}>{([
            ['white','Branco'],['black','Preto'],['yellow','Amarelo'],['mint','Verde'],['pink','Rosa'],['blue','Azul']
           ] as const).map(([color,label])=><Pressable key={color} accessibilityRole="button" accessibilityLabel={t('Cor do texto: {label}',{label:t(label)})}
             accessibilityState={{selected:storyAppearance.color===color}} disabled={storyPublishing}
             onPress={()=>setStoryAppearance(prev=>({...prev,color}))}
             style={[styles.storyStyleChoice,storyAppearance.color===color&&styles.storyStyleSelected]}>
             <Text style={styles.storyStyleChoiceText}>{storyAppearance.color===color?'✓ ':''}{t(label)}</Text>
            </Pressable>)}</View>
           <Text style={styles.storyStyleLabel}>{t('Fundo do texto')}</Text>
           <View style={styles.storyStyleRow}>{([
            ['dark','Escuro'],['light','Claro'],['none','Sem fundo']
           ] as const).map(([background,label])=><Pressable key={background} accessibilityRole="button"
             accessibilityLabel={t('Fundo do texto: {label}',{label:t(label)})} accessibilityState={{selected:storyAppearance.background===background}}
             disabled={storyPublishing} onPress={()=>setStoryAppearance(prev=>({...prev,background}))}
             style={[styles.storyStyleChoice,storyAppearance.background===background&&styles.storyStyleSelected]}>
             <Text style={styles.storyStyleChoiceText}>{storyAppearance.background===background?'✓ ':''}{t(label)}</Text>
            </Pressable>)}</View>
           <Text style={styles.storyStyleLabel}>{t('Fonte')}</Text>
           <View style={styles.storyStyleRow}>{([
            ['modern','Moderna'],['classic','Clássica'],['mono','Monoespaçada']
           ] as const).map(([font,label])=><Pressable key={font} accessibilityRole="button"
             accessibilityLabel={t('Fonte: {label}',{label:t(label)})} accessibilityState={{selected:storyAppearance.font===font}}
             disabled={storyPublishing} onPress={()=>setStoryAppearance(prev=>({...prev,font}))}
             style={[styles.storyStyleChoice,storyAppearance.font===font&&styles.storyStyleSelected]}>
             <Text style={styles.storyStyleChoiceText}>{storyAppearance.font===font?'✓ ':''}{t(label)}</Text>
            </Pressable>)}</View>
          </View>:null}
              </>:storySheet==='stickers'?<>
          {storyMedia?<StoryStickerPicker stickers={storyStickers} token={auth.token} username={auth.username} disabled={storyPublishing}
            onAdd={sticker=>{setStoryStickers(list=>[...list,sticker]);setStorySheet(null);}}/>:null}
              </>:<>
          {storyMedia?<View style={styles.storyMediaActions}>
            <Pressable accessibilityRole="button" accessibilityLabel={t('Tirar nova fotografia ou vídeo para a Story')}
             disabled={storyPublishing} onPress={()=>void pickMedia(setStoryMedia,'camera')} style={styles.storyMediaAction}>
             <JynloIcon name="camera" color={TEAL} size={19}/><Text style={styles.removeMediaText}>{t('Câmara')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('Trocar fotografia ou vídeo da Story pela galeria')}
             disabled={storyPublishing} onPress={()=>void pickMedia(setStoryMedia,'gallery')} style={styles.storyMediaAction}>
             <JynloIcon name="gallery" color={TEAL} size={19}/><Text style={styles.removeMediaText}>{t('Galeria')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t('Remover fotografia ou vídeo da Story')}
             disabled={storyPublishing} onPress={()=>{storyComposerRevision.current++;storyComposerRef.current=false;setStoryComposer(false);setStoryMedia(null);setStoryCaption('');setStoryStickers([]);}} style={styles.storyMediaAction}>
             <JynloIcon name="remove" color={TEAL} size={19}/><Text style={styles.removeMediaText}>{t('Remover')}</Text>
            </Pressable>
           </View>:null}
          <Pressable accessibilityRole="button" accessibilityLabel={t('Abrir opções de publicação e identificação da Story')}
           accessibilityState={{expanded:storyDetailsOpen}} disabled={storyPublishing}
           onPress={()=>setStoryDetailsOpen(value=>!value)} style={styles.storyEditorDisclosure}>
           <View style={styles.storyEditorDisclosureCopy}><JynloIcon name="settings" size={20} color={TEAL}/><Text style={styles.storyEditorDisclosureTitle}>{t('Localização, contactos e mais opções')}</Text></View>
           <JynloIcon name={storyDetailsOpen?'chevron-up':'chevron-down'} size={20} color={TEAL}/>
          </Pressable>
          {!storyDetailsOpen&&(storyPublishCommunityId!==null||storyPublishTeamId!==null||storyLocation.trim()||storyTags.trim())?<View style={styles.storyEditorSummary}>
           <Text style={styles.storiesIntro} numberOfLines={2}>{[
            storyPublishTeamId!==null?(t('Equipa: {v}',{v:(storyManagedTeams.find(team=>team.id===storyPublishTeamId)?.name||'selecionada')})):storyPublishCommunityId!==null?(t('Comunidade: {v}',{v:(storyManagedCommunities.find(group=>group.id===storyPublishCommunityId)?.name||'selecionada')})):t('O meu perfil'),
            storyLocation.trim()?(t('Local: {v}',{v:storyLocation.trim()})):null,
            storyMentionUsernames(storyTags).length?(t('Contactos: {v}',{v:storyMentionUsernames(storyTags).map(name=>'@'+name).join(', ')})):null
           ].filter(Boolean).join(' · ')}</Text>
          </View>:null}
          {storyDetailsOpen?<View style={styles.storyEditorAdvanced}>
          <Text style={styles.storiesIntro}>{t('Publicar como')}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Publicar Story no meu perfil')}
            disabled={storyPublishing} onPress={()=>{setStoryPublishCommunityId(null);setStoryPublishTeamId(null);}}
            style={styles.storyFriendOption}>
            <JynloIcon name="profile" size={19} color={TEAL}/>
            <Text style={styles.storyFriendName}>{t('{a}O meu perfil',{a:storyPublishCommunityId===null&&storyPublishTeamId===null?'✓  ':''})}</Text>
          </Pressable>
          {storyManagedCommunitiesLoading?<Text style={styles.storiesIntro}>{t('A carregar comunidades…')}</Text>:null}
          {storyManagedCommunitiesError?<Text style={styles.storiesIntro}>{storyManagedCommunitiesError}</Text>:null}
          {storyManagedCommunities.map(group=><Pressable key={group.id} accessibilityRole="button"
            accessibilityLabel={t('Publicar Story na comunidade {v}',{v:group.name})}
            disabled={storyPublishing} onPress={()=>{setStoryPublishCommunityId(group.id);setStoryPublishTeamId(null);}}
            style={styles.storyFriendOption}>
            <JynloIcon name="community" size={19} color={TEAL}/>
            <Text style={styles.storyFriendName}>{storyPublishCommunityId===group.id?'✓  ':''}{group.name}</Text>
          </Pressable>)}
          {storyManagedTeams.map(team=><Pressable key={'team-'+team.id} accessibilityRole="button"
            accessibilityLabel={t('Publicar Story como equipa {v}',{v:team.name})} disabled={storyPublishing}
            onPress={()=>{setStoryPublishTeamId(team.id);setStoryPublishCommunityId(null);}} style={styles.storyFriendOption}>
            <JynloIcon name="community" size={19} color={TEAL}/>
            <Text style={styles.storyFriendName}>{storyPublishTeamId===team.id?'✓  ':''}{team.name} · {t('Equipa')}</Text>
          </Pressable>)}
          <TextInput onFocus={event=>scrollComposerInput('story',event.target)} value={storyAltText}
            onChangeText={setStoryAltText} maxLength={350} multiline
            placeholder={t('Descreve a imagem ou o vídeo para acessibilidade (opcional)')}
            accessibilityLabel={t('Descrição acessível da Story')} placeholderTextColor={MUTED}
            style={styles.storyCaptionInput}/>
          <Text style={styles.countText}>{storyAltText.length}/350</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('Localização da Story')} disabled={storyPublishing}
            onPress={()=>{Keyboard.dismiss();setLocationPicker('story');}} style={styles.storyFriendOption}>
            <JynloIcon name="location" size={18} color={TEAL}/>
            <Text style={[styles.storyFriendName,{flex:1}]} numberOfLines={1}>{storyLocation.trim()||t('Adicionar localização (opcional)')}</Text>
          </Pressable>
          {storyLocation.trim()&&!verifiedStoryPlace&&!storyPlaceLoading?
            <Text style={styles.storiesIntro}>{t('Seleciona uma localização real nas sugestões para publicar a Story.')}</Text>:null}
          <TextInput onFocus={event=>scrollComposerInput('story',event.target)} value={storyTags} onChangeText={value=>{storyTagsRef.current=value;setStoryTags(value);}}
            placeholder={t('Identificar contactos: @ana, @joao')} accessibilityLabel={t('Identificar contactos na Story')}
            maxLength={500} autoCapitalize="none" autoCorrect={false} placeholderTextColor={MUTED} style={styles.storyCaptionInput}/>
          <Text style={styles.storiesIntro}>{t('Podes identificar até 5 perfis. Pesquisa pelo nome de utilizador ou seleciona uma sugestão.')}</Text>
          <TextInput onFocus={event=>scrollComposerInput('story',event.target)} value={storyFriendSearch} onChangeText={setStoryFriendSearch}
           placeholder={t('Procurar contactos para identificar')} accessibilityLabel={t('Procurar contactos na Story')}
           autoCapitalize="none" placeholderTextColor={MUTED} style={styles.storyCaptionInput}/>
          {storyFriendsBusy?<Text style={styles.storiesIntro}>{t('A carregar contactos…')}</Text>:null}
          {storyProfileSearchBusy?<Text style={styles.storiesIntro}>{t('A procurar perfis…')}</Text>:null}
          {storyFriendsError?<Text style={styles.storiesIntro}>{storyFriendsError}</Text>:null}
          {(storyFriendSearch.trim().length>=3
           ?[...storySearchedProfiles,...storyFriends.filter(friend=>
              [friend.username,friend.nickname||'',friend.fullName||''].some(value=>
               value.toLocaleLowerCase('pt-PT').includes(storyFriendSearch.trim().replace(/^@/,'').toLocaleLowerCase('pt-PT'))))]
             .filter((friend,index,all)=>all.findIndex(other=>other.username.toLowerCase()===friend.username.toLowerCase())===index)
           :storyFriends.filter(friend=>storyMentionUsernames(storyTags).includes(friend.username.toLowerCase())))
             .slice(0,15).map(friend=>{
           const selected=storyMentionUsernames(storyTags).includes(friend.username.toLowerCase());
           return <Pressable key={friend.username} accessibilityRole="button" disabled={storyPublishing}
            accessibilityLabel={selected?t('Remover identificação de {user}',{user:friend.username}):t('Identificar {user}',{user:friend.username})}
            style={styles.storyFriendOption} onPress={()=>{
             try{
              const updated=toggleStoryMention(storyTagsRef.current,friend.username);
              storyTagsRef.current=updated;setStoryTags(updated);
             }catch(e){Alert.alert(t('Identificações'),e instanceof Error?e.message:t('Limite de identificações atingido.'));}
            }}>
            <CircleAvatar name={friend.nickname||friend.fullName||friend.username} image={friend.profilePicUrl} size={36}/>
            <View style={{flex:1}}><Text style={styles.storyFriendName}>{friend.nickname||friend.fullName||friend.username}</Text>
             <Text style={styles.storiesIntro}>@{friend.username}</Text></View>
            <Text style={styles.storyFriendName}>{selected?'✓':'+'}</Text>
           </Pressable>;
          })}
          </View>:null}
              </>}
            </ScrollView>
          </View>:null}
        </View>}
        {!storyMedia?<Text style={styles.storyUploadHint}>{t('Escolhe uma fotografia ou um vídeo para publicares a Story.')}</Text>:null}
        {storyPublishError?<View style={styles.errorBox} accessibilityRole="alert">
          <Text style={{color:tc('#FFB8B8')}}>{storyPublishError}</Text>
          <Text style={styles.mutedText}>{t('O rascunho continua aqui. Verifica as tuas Stories antes de repetires o envio.')}</Text>
          {!storyRetryAcknowledged?<Pressable accessibilityRole="button" accessibilityLabel={t('Já confirmei as minhas Stories, permitir novo envio')}
            onPress={()=>setStoryRetryAcknowledged(true)} style={styles.postRetryConfirmAction}>
            <Text style={styles.postRetryConfirmText}>{t('Já confirmei as minhas Stories · Permitir novo envio')}</Text>
          </Pressable>:null}
        </View>:null}
        <Pressable accessibilityRole="button" accessibilityLabel={t('Publicar Story')} accessibilityState={{disabled:!storyMedia||storyPublishing||!storyRetryAcknowledged,busy:storyPublishing}} onPress={()=>void submitStory()} style={[styles.primaryButton,{minHeight:54,marginLeft:0},(!storyMedia||storyPublishing||!storyRetryAcknowledged)&&{opacity:.5}]} disabled={!storyMedia||storyPublishing||!storyRetryAcknowledged}>
          <View style={styles.publishButtonContent}>{storyPublishing?<ActivityIndicator color={INDIGO} size="small"/>:null}<Text accessibilityLiveRegion="polite" style={styles.primaryButtonText}>{storyPublishing?t('A enviar Story…'):storyPublishTeamId!==null?t('Publicar como equipa ›'):storyPublishCommunityId!==null?t('Publicar na comunidade ›'):t('A tua Story ›')}</Text></View>
        </Pressable>
        {storyPublishing?<Text accessibilityLiveRegion="polite" style={styles.publishProgressHint}>{t('A enviar para a Jynlo. Não feches este ecrã até receberes a confirmação.')}</Text>:null}
        </KeyboardFrame>
      </SafeAreaView>
      <LocationPickerModal visible={locationPicker==='story'} value={storyLocation} loading={storyPlaceLoading}
        options={storyPlaceOptions} verified={Boolean(verifiedStoryPlace)&&verifiedStoryPlace===storyLocation.trim()}
        onChangeText={value=>{storyLocationRef.current=value;setStoryLocation(value);setVerifiedStoryPlace('');setStoryPlaceOptions([]);}}
        onPick={place=>{const label=socialPlaceLabel(place);storyLocationRef.current=label;
          setStoryLocation(label);setVerifiedStoryPlace(label);setStoryPlaceOptions([]);setLocationPicker(null);}}
        onClear={()=>{storyLocationRef.current='';setStoryLocation('');setVerifiedStoryPlace('');setStoryPlaceOptions([]);}}
        onClose={()=>setLocationPicker(null)}/>
    </Modal>
  </SafeAreaView>;
}
const styles=StyleSheet.create({
 storyCaptionBlock:{gap:8,paddingVertical:5},
 storyEditorSummary:{paddingHorizontal:12,paddingVertical:9,borderLeftWidth:3,borderLeftColor:TEAL,backgroundColor:tc('#0A3540'),borderRadius:10},
 storyUploadHint:{fontSize:12,color:MUTED,textAlign:'center',paddingVertical:5},
 storyEditorDisclosure:{minHeight:52,paddingHorizontal:13,paddingVertical:10,borderRadius:14,borderWidth:1,
  borderColor:tc('#3FC6B077'),backgroundColor:tc('#0C3541'),flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},
 storyEditorDisclosureCopy:{flexDirection:'row',alignItems:'center',gap:9,flex:1,minWidth:0},
 storyEditorDisclosureTitle:{fontSize:14,fontWeight:'800',color:WHITE,flexShrink:1},
 storyEditorAdvanced:{gap:12,padding:12,borderRadius:14,borderWidth:1,borderColor:tc('#3FC6B044'),backgroundColor:tc('#082A36')},
 jynloDiscoverPanel:{marginTop:11,marginBottom:14,padding:20,borderRadius:24,backgroundColor:tc('#07303A'),gap:9},
 jynloDiscoverEyebrow:{fontSize:11,fontWeight:'900',letterSpacing:1.5,color:TEAL},
 jynloDiscoverTitle:{fontSize:25,fontWeight:'900',letterSpacing:-.5,color:WHITE,lineHeight:31},
 jynloDiscoverSub:{fontSize:13,lineHeight:20,color:tc('#C3DEE0'),maxWidth:360},
 jynloDiscoverPrimary:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,
  minHeight:48,backgroundColor:TEAL,borderRadius:14,marginTop:5,paddingHorizontal:16},
 jynloDiscoverPrimaryText:{fontSize:14,color:INDIGO,fontWeight:'900'},
 jynloActionRail:{gap:9,paddingBottom:14,paddingRight:12},
 jynloActionTile:{minWidth:90,minHeight:91,backgroundColor:tc('#0B2D3B'),borderRadius:17,padding:9,
  alignItems:'center',justifyContent:'center',gap:8},
 jynloActionIcon:{width:38,height:38,borderRadius:13,backgroundColor:tc('#104451'),
  justifyContent:'center',alignItems:'center'},
 jynloActionText:{fontSize:12,fontWeight:'800',color:WHITE,textAlign:'center'},

 feedComposerPrompt:{flexDirection:'row',alignItems:'center',gap:10,minHeight:56,
  paddingHorizontal:4,paddingTop:6,paddingBottom:12,marginTop:6,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:tc('#1A3A45')},
 feedComposerPill:{flex:1,minWidth:0,backgroundColor:tc('#0D3340'),borderRadius:999,paddingHorizontal:16,paddingVertical:11},
 feedComposerCopy:{flex:1,minWidth:0,gap:4},
 feedComposerTitle:{fontSize:14,fontWeight:'600',color:MUTED},
 feedComposerHint:{fontSize:12,lineHeight:17,color:MUTED},
 storyStylePanel:{gap:9,padding:12,borderWidth:1,borderColor:BORDER,borderRadius:14,backgroundColor:PANEL},
 storyStyleTitle:{fontSize:15,fontWeight:'900',color:WHITE},
 storyStyleLabel:{fontSize:12,fontWeight:'800',color:MUTED},
 storyStyleRow:{flexDirection:'row',flexWrap:'wrap',gap:7},
 storyStyleChoice:{borderWidth:1,borderColor:BORDER,borderRadius:9,minHeight:40,paddingHorizontal:10,paddingVertical:9,justifyContent:'center'},
 storyStyleSelected:{borderColor:TEAL,backgroundColor:tc('#10483F')},
 storyStyleChoiceText:{fontSize:12,fontWeight:'800',color:WHITE},
  attendanceDigest:{gap:8,marginVertical:4},
  attendanceRow:{flexDirection:'row',gap:11,alignItems:'flex-start',borderRadius:13,backgroundColor:tc('#062C3A'),padding:12},
  attendanceCheck:{width:27,height:27,borderRadius:14,backgroundColor:tc('#0B5260'),alignItems:'center',justifyContent:'center',marginTop:1},
  attendanceCheckText:{color:TEAL,fontSize:16,fontWeight:'900'},
  attendanceDetails:{flex:1,minWidth:0,gap:4},
  attendanceTitle:{color:WHITE,fontSize:12,fontWeight:'800',lineHeight:17},
  attendanceMeta:{color:tc('#C0D7DE'),fontSize:13,lineHeight:19},
  attendanceResult:{color:tc('#7cf6df'),fontSize:13,lineHeight:19,fontWeight:'800'},
  attendanceActions:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8,marginTop:4},
  attendanceButton:{minHeight:44,justifyContent:'center',paddingHorizontal:9,paddingVertical:8},
  attendanceActionText:{color:TEAL,fontWeight:'800',fontSize:12},
  attendanceHideText:{color:tc('#D8E9ED'),fontWeight:'700',fontSize:12},
  attendanceMore:{alignSelf:'flex-start',paddingVertical:9,paddingHorizontal:12,minHeight:44,justifyContent:'center'},
  postMenuSafeArea:{width:'100%',backgroundColor:INDIGO,borderTopLeftRadius:24,borderTopRightRadius:24,borderWidth:1,borderColor:BORDER},
  postMenuContainer:{minHeight:220,paddingTop:12,paddingHorizontal:16,paddingBottom:12},
  postMenuContents:{paddingBottom:28,gap:10},
  postMenuHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:8},
  postMenuClose:{width:48,height:48,alignItems:'center',justifyContent:'center'},
  postMenuAction:{padding:14,minHeight:48,justifyContent:'center',borderRadius:12,backgroundColor:PANEL},
  postMenuText:{fontSize:14,fontWeight:'800',color:WHITE},
  albumCounter:{position:'absolute',right:10,top:10,paddingHorizontal:9,paddingVertical:4,borderRadius:12,backgroundColor:tc('rgba(0,0,0,.72)')},
  albumCounterText:{color:tc('#fff'),fontWeight:'800',fontSize:12},
  composerTopBar:{flexDirection:'row',alignItems:'center',gap:8},composerTopTitle:{color:WHITE,fontSize:17,fontWeight:'900'},
  composerShare:{minHeight:40,paddingHorizontal:16,borderRadius:20,backgroundColor:TEAL,alignItems:'center',justifyContent:'center'},composerShareText:{color:tc('#03242A'),fontSize:14,fontWeight:'900'},
  composerMediaItem:{borderRadius:16,overflow:'hidden',backgroundColor:tc('#020A10')},
  composerEditPhoto:{position:'absolute',left:10,top:10,flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:12,minHeight:34,borderRadius:17,backgroundColor:tc('rgba(2,10,16,.78)')},
  composerEditPhotoText:{color:tc('#FFFFFF'),fontWeight:'800',fontSize:13},
  composerMediaBadge:{position:'absolute',left:10,bottom:10,paddingHorizontal:10,paddingVertical:5,borderRadius:12,backgroundColor:tc('rgba(2,10,16,.72)')},
  composerMediaRemove:{position:'absolute',top:10,right:10,width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',backgroundColor:tc('rgba(2,10,16,.72)')},
  composerMediaMove:{position:'absolute',right:10,bottom:10,flexDirection:'row',gap:8},
  composerMediaRound:{width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',backgroundColor:tc('rgba(2,10,16,.72)')},
  composerMediaTools:{flexDirection:'row',alignItems:'center',gap:8,paddingTop:10},
  composerChipSelected:{backgroundColor:TEAL,borderColor:TEAL},
  composerChip:{flexDirection:'row',alignItems:'center',gap:6,minHeight:38,paddingHorizontal:12,borderRadius:19,borderWidth:1,borderColor:tc('#2C6A73'),backgroundColor:PANEL},
  publishToast:{position:'absolute',top:8,left:12,right:12,flexDirection:'row',alignItems:'center',gap:10,paddingLeft:14,paddingRight:6,paddingVertical:6,borderRadius:16,backgroundColor:tc('#0C3442'),borderWidth:1,borderColor:TEAL,shadowColor:tc('#000'),shadowOpacity:.35,shadowRadius:12,shadowOffset:{width:0,height:6},elevation:10},
  publishToastText:{flex:1,color:WHITE,fontSize:13,fontWeight:'700'},publishToastAction:{minHeight:44,minWidth:40,alignItems:'center',justifyContent:'center',paddingHorizontal:6},
  postCaptionAuthor:{fontWeight:'900'},
  hiddenNotice:{flexDirection:'row',alignItems:'center',gap:12,padding:12,borderRadius:12,backgroundColor:PANEL,marginBottom:14},
  hiddenNoticeText:{flex:1,color:WHITE,fontSize:12},hiddenUndo:{minHeight:44,justifyContent:'center',paddingHorizontal:10},
  screenPad:{paddingHorizontal:16,gap:9},navHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingTop:11,paddingBottom:3},brand:{flexDirection:'row',alignItems:'center',gap:9},brandLogo:{width:32,height:32,borderRadius:9},brandName:{color:WHITE,fontSize:19,fontWeight:'900',letterSpacing:2.2},headerRight:{flexDirection:'row',alignItems:'center',gap:9},headerCircle:{borderRadius:22,width:44,height:44,alignItems:'center',justifyContent:'center'},headerAvatar:{borderRadius:22,padding:2,borderWidth:2,borderColor:TEAL,marginLeft:4},greeting:{flex:1,minWidth:0,gap:1},greetingDay:{color:MUTED,fontSize:13,fontWeight:'600'},greetingHello:{color:WHITE,fontSize:24,lineHeight:30,fontWeight:'800',letterSpacing:-0.4},headerIcon:{color:WHITE,fontSize:24},pulse:{position:'absolute',width:9,height:9,right:8,top:9,borderRadius:5,backgroundColor:tc('#FFB547'),borderWidth:2,borderColor:INDIGO},headerUser:{flexDirection:'row',alignItems:'center',gap:6,borderRadius:22,paddingRight:10,paddingLeft:3,paddingVertical:3,backgroundColor:tc('#072B35'),maxWidth:128},headerName:{color:WHITE,fontSize:12,fontWeight:'800',maxWidth:65},
  avatar:{justifyContent:'center',alignItems:'center',backgroundColor:tc('#10536A'),borderWidth:1,borderColor:tc('#28849B'),overflow:'hidden'},avatarLetter:{color:WHITE,fontWeight:'900'},
  demoRibbon:{marginTop:1,backgroundColor:tc('#082B31'),borderRadius:9,paddingVertical:5,paddingHorizontal:9,alignSelf:'flex-start'},demoRibbonText:{fontSize:12,fontWeight:'800',letterSpacing:.9,color:tc('#72D5CC')},
  hero:{padding:19,minHeight:140,borderRadius:18,backgroundColor:tc('#052332'),justifyContent:'center',gap:9},heroEyebrow:{fontSize:12,color:TEAL,fontWeight:'900',letterSpacing:1.1},heroTitle:{fontSize:31,color:WHITE,fontWeight:'900',letterSpacing:-0.8,lineHeight:37},heroSub:{fontSize:13,color:tc('#C2DFE5'),lineHeight:20,maxWidth:460},
  storiesCard:{paddingVertical:10,gap:8},sectionHead:{flexDirection:'row',gap:8,alignItems:'center',justifyContent:'space-between'},eyebrow:{fontSize:12,color:TEAL,fontWeight:'900',letterSpacing:1.4},sectionTitle:{color:WHITE,fontSize:18,fontWeight:'900',letterSpacing:-.25},ghostButton:{minHeight:44,justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:tc('#145664'),paddingHorizontal:10,paddingVertical:9},ghostButtonText:{fontSize:12,color:TEAL,fontWeight:'800'},storiesIntro:{fontSize:13,color:tc('#B7D6DB'),lineHeight:19},storyRail:{gap:11,paddingTop:2,paddingBottom:2},storyItem:{width:64,alignItems:'center',gap:4},storyRing:{padding:3,borderRadius:39,borderWidth:2,borderColor:TEAL,backgroundColor:tc('#0B3B47')},storyCreateRing:{padding:2,position:'relative'},storyRingLive:{borderColor:tc('#E24B4A'),position:'relative'},storyLiveTag:{position:'absolute',bottom:-8,alignSelf:'center',backgroundColor:tc('#E24B4A'),borderRadius:4,paddingHorizontal:5,paddingVertical:1,borderWidth:2,borderColor:INDIGO},storyLiveTagText:{color:WHITE,fontSize:9,fontWeight:'900',letterSpacing:.4},storyCreateBadge:{position:'absolute',right:0,bottom:0,width:21,height:21,borderRadius:11,backgroundColor:TEAL,borderWidth:2,borderColor:INDIGO,alignItems:'center',justifyContent:'center'},storyCreatePlus:{color:INDIGO,fontSize:14,fontWeight:'900',lineHeight:17},storyItemName:{fontSize:12,color:WHITE,fontWeight:'700',textAlign:'center'},emptyStories:{flexDirection:'row',gap:11,alignItems:'center',paddingVertical:7},storyEmptyIcon:{width:45,height:45,borderRadius:22,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:TEAL,backgroundColor:tc('#06464A')},storiesEmptyTitle:{fontSize:13,color:WHITE,fontWeight:'800'},storiesEmptyText:{fontSize:13,color:MUTED,marginTop:3},
  weekPanel:{backgroundColor:tc('#052635'),borderRadius:17,padding:13,gap:12},weekRail:{gap:9,paddingRight:5},weekCard:{width:220,minHeight:165,backgroundColor:tc('#062D3D'),borderRadius:13,padding:13,gap:8},weekIcon:{width:31,height:31,borderRadius:9,backgroundColor:tc('#034858'),alignItems:'center',justifyContent:'center'},weekIconText:{color:TEAL,fontSize:18,fontWeight:'900'},weekTitle:{fontSize:12,fontWeight:'900',color:tc('#5DFFF2')},weekDetail:{color:tc('#D1E7ED'),fontSize:13,lineHeight:19,minHeight:32},weekFooter:{fontSize:12,fontWeight:'900',color:TEAL},
  visitorCard:{backgroundColor:tc('#082D3D'),borderRadius:18,padding:16,gap:12},
  visitorTitle:{color:WHITE,fontSize:19,fontWeight:'900'},
  visitorDescription:{color:MUTED,fontSize:12,lineHeight:19},
  visitorSession:{backgroundColor:tc('#062635'),borderRadius:12,padding:13,gap:5},
  visitorSessionSport:{color:WHITE,fontSize:14,fontWeight:'900'},
  visitorSessionMeta:{color:MUTED,fontSize:13,lineHeight:19},
  visitorPrimary:{padding:13,alignItems:'center',borderRadius:12,backgroundColor:TEAL},
  visitorPrimaryText:{color:INDIGO,fontSize:13,fontWeight:'900'},
  visitorSecondary:{padding:12,alignItems:'center'},
  visitorSecondaryText:{color:TEAL,fontSize:12,fontWeight:'800'},
  postPhotoBackdrop:{flex:1,backgroundColor:tc('#020A10'),justifyContent:'center',padding:12},postPhotoFull:{width:'100%',height:'86%'},postPhotoClose:{alignSelf:'center',minHeight:48,paddingHorizontal:24,justifyContent:'center',borderRadius:16,backgroundColor:PANEL},postPhotoCloseText:{color:WHITE,fontWeight:'900'},
   publishButtonContent:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9},
   postCaptionBlock:{gap:4},
   postCaptionLabel:{fontSize:13,fontWeight:'900',color:WHITE},postCaptionOptional:{fontSize:11,fontWeight:'500',color:MUTED},
   postCaptionCount:{fontSize:11,color:MUTED,textAlign:'right'},
   postAlbumHint:{fontSize:12,lineHeight:18,color:MUTED},
   postMediaPosition:{fontSize:12,color:WHITE,fontWeight:'800'},
   postInlineError:{borderRadius:12,backgroundColor:tc('#351B26'),padding:13,gap:6},
   postInlineErrorTitle:{fontSize:13,fontWeight:'900',color:tc('#FFD4D4')},
   postInlineErrorBody:{fontSize:13,lineHeight:20,color:tc('#FFD4D4')},
   postInlineErrorHelp:{fontSize:12,lineHeight:18,color:tc('#E1C9CE')},
   postVerifyAction:{minHeight:44,borderRadius:10,backgroundColor:TEAL,paddingHorizontal:12,justifyContent:'center',alignItems:'center',alignSelf:'stretch'},
   postVerifyActionText:{fontSize:13,color:INDIGO,fontWeight:'900'},
   postRetryConfirmAction:{minHeight:44,borderRadius:10,borderColor:tc('#DDA7A7'),borderWidth:1,paddingHorizontal:10,justifyContent:'center',alignItems:'center'},
   postRetryConfirmText:{fontSize:12,color:tc('#FFE2E2'),fontWeight:'800',textAlign:'center'},
   postVerifyList:{gap:8,marginTop:5},postVerifyHeading:{fontSize:12,fontWeight:'900',color:WHITE},
   postVerifyItem:{backgroundColor:PANEL,padding:10,borderRadius:10,gap:3},
   postVerifyItemTitle:{fontSize:13,fontWeight:'800',color:WHITE},
   publishProgressHint:{color:MUTED,fontSize:13,lineHeight:20,textAlign:'center',paddingHorizontal:8},
   composerCard:{backgroundColor:tc('#082D3D'),borderRadius:14,padding:10,gap:10},composerHeading:{fontSize:14,color:WHITE,fontWeight:'900'},composerInput:{minHeight:96,backgroundColor:PANEL,borderWidth:1,borderColor:BORDER,borderRadius:14,padding:14,color:WHITE,fontSize:15,textAlignVertical:'top'},composerBottom:{flexDirection:'row',alignItems:'center',gap:9},attachButton:{flexDirection:'row',gap:6,alignItems:'center',paddingVertical:6},attachIcon:{fontSize:19,color:TEAL},attachText:{color:WHITE,fontWeight:'800',fontSize:13},countText:{color:MUTED,fontSize:12},primaryButton:{marginLeft:'auto',paddingVertical:10,paddingHorizontal:15,borderRadius:10,backgroundColor:TEAL,alignItems:'center',justifyContent:'center'},primaryButtonText:{color:tc('#03242A'),fontSize:12,fontWeight:'900'},postMediaPreview:{gap:0},postMediaPreviewImage:{width:'100%',aspectRatio:4/5,maxHeight:460,backgroundColor:tc('#020A10')},postMediaPreviewFooter:{gap:8,paddingHorizontal:10,paddingVertical:9,backgroundColor:PANEL},removeMediaButton:{paddingVertical:7,paddingHorizontal:10,borderRadius:9,borderWidth:1,borderColor:tc('#3F7D88')},removeMediaText:{color:TEAL,fontSize:12,fontWeight:'800'},attachedText:{color:MUTED,fontSize:13,flex:1},
  latestTitle:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingTop:4,paddingBottom:1},link:{color:TEAL,fontWeight:'800',fontSize:13},feedCardWrap:{borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:tc('#1A3A45')},postCard:{paddingHorizontal:16,paddingVertical:14,gap:10},postCardCompact:{paddingHorizontal:12,paddingVertical:13,gap:11},postTop:{flexDirection:'row',alignItems:'center',gap:12,paddingBottom:2},postName:{color:WHITE,fontSize:15,fontWeight:'900'},postMeta:{color:MUTED,fontSize:12,lineHeight:18},postBody:{color:WHITE,fontSize:14,lineHeight:21},postTextOnly:{color:WHITE,fontSize:17,lineHeight:25,fontWeight:'600'},postImage:{width:'100%',height:350,borderRadius:12,backgroundColor:tc('#020A10')},postVideo:{width:'100%',height:300,borderRadius:12},postActions:{flexDirection:'row',alignItems:'center',gap:2,marginTop:-4},postPrimaryAction:{minWidth:40,minHeight:44,alignItems:'center',justifyContent:'center',paddingHorizontal:4},postPrimaryLabel:{color:tc('#D2E5E6'),fontSize:12,fontWeight:'800',flexShrink:1},postLikedLabel:{color:tc('#FF90AA')},postEngagementSummary:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:11},postSummaryAction:{minHeight:44,minWidth:22,justifyContent:'center',paddingRight:10},postDetailAction:{minHeight:44,justifyContent:'center',marginLeft:'auto',paddingHorizontal:7},postDetailLabel:{color:TEAL,fontWeight:'900',fontSize:12},postSessionCard:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:tc('#06333F'),borderRadius:14,padding:12},postSessionIcon:{width:42,height:42,borderRadius:12,backgroundColor:tc('#0D5060'),alignItems:'center',justifyContent:'center'},postSessionIconText:{fontSize:24,color:TEAL,fontWeight:'900'},postSessionTitle:{fontSize:14,fontWeight:'900',color:WHITE},postSessionMeta:{fontSize:13,color:MUTED},postSessionLink:{fontSize:12,fontWeight:'800',color:TEAL},postAction:{flexDirection:'row',gap:5,alignItems:'center',minHeight:44},actionIcon:{fontSize:21,color:TEAL},actionCount:{fontSize:14,color:WHITE,fontWeight:'800'},activityBox:{flexDirection:'row',padding:12,borderRadius:12,backgroundColor:tc('#062C3A'),alignItems:'center',gap:10},activityTitle:{color:WHITE,fontSize:13,fontWeight:'800'},activityMeta:{color:MUTED,fontSize:12,marginTop:2},viewSession:{color:TEAL,fontSize:12,fontWeight:'800'},commentsModal:{flex:1,justifyContent:'flex-end'},commentsBackdrop:{...StyleSheet.absoluteFill,backgroundColor:tc('rgba(0,0,0,0.7)')},commentsSheet:{height:'74%',backgroundColor:INDIGO,borderTopLeftRadius:24,borderTopRightRadius:24,borderWidth:1,borderColor:BORDER,paddingHorizontal:16,paddingTop:9},commentsHandle:{alignSelf:'center',width:42,height:4,borderRadius:2,backgroundColor:tc('#587A85'),marginBottom:15},commentsHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingBottom:14,borderBottomWidth:1,borderBottomColor:BORDER},commentsTitle:{color:WHITE,fontSize:17,fontWeight:'900'},commentsClose:{color:WHITE,fontSize:20,paddingHorizontal:8},commentsList:{flex:1},commentsListContent:{paddingVertical:13,gap:10,flexGrow:1},commentsEmpty:{color:MUTED,fontSize:13,textAlign:'center',marginTop:26},comment:{flexDirection:'row',gap:10,padding:11,backgroundColor:tc('#06232F'),borderRadius:11},commentReply:{marginLeft:38},videoPrepBackdrop:{flex:1,backgroundColor:tc('rgba(0,0,0,0.6)'),alignItems:'center',justifyContent:'center'},videoPrepCard:{width:260,padding:20,borderRadius:16,backgroundColor:INDIGO,borderWidth:1,borderColor:BORDER,gap:12,alignItems:'center'},videoPrepText:{color:WHITE,fontSize:15,fontWeight:'800'},videoPrepTrack:{alignSelf:'stretch',height:6,borderRadius:3,backgroundColor:tc('#06232F'),overflow:'hidden'},videoPrepFill:{height:6,backgroundColor:TEAL},replyingBar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,paddingTop:8},commentReport:{color:tc('#FF9C9C'),fontSize:12,fontWeight:'800'},commentAuthor:{color:TEAL,fontSize:13,fontWeight:'800'},commentBody:{fontSize:14,color:WHITE,lineHeight:20},commentCompose:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:12,borderTopWidth:1,borderTopColor:BORDER},commentInput:{flex:1,minHeight:44,color:WHITE,backgroundColor:tc('#06232F'),borderColor:BORDER,borderWidth:1,paddingHorizontal:12,borderRadius:10},sendComment:{backgroundColor:TEAL,width:44,height:44,borderRadius:11,alignItems:'center',justifyContent:'center'},sendText:{color:INDIGO,fontSize:20},errorBox:{borderColor:tc('#C87575'),borderWidth:1,padding:12,borderRadius:10,gap:6},mutedText:{fontSize:13,color:MUTED,lineHeight:19},discoveryCard:{borderRadius:16,backgroundColor:PANEL,padding:15,gap:12},personRow:{flexDirection:'row',gap:9,alignItems:'center'},personName:{fontWeight:'900',fontSize:12,color:WHITE},
  storyMediaStatus:{...StyleSheet.absoluteFill,justifyContent:'center',alignItems:'center',gap:12,backgroundColor:tc('#03131DBB')},
  storyMediaStatusText:{color:MUTED,textAlign:'center',fontSize:13,lineHeight:19},
  storyMediaFailure:{...StyleSheet.absoluteFill,justifyContent:'center',alignItems:'center',gap:13,padding:24,backgroundColor:tc('#061620')},
  storyMediaFailureTitle:{color:WHITE,fontSize:17,fontWeight:'900',textAlign:'center'},
  storyMediaRetry:{paddingHorizontal:22,paddingVertical:12,borderRadius:14,backgroundColor:TEAL,minHeight:44,justifyContent:'center'},
  storyMediaRetryText:{color:INDIGO,fontWeight:'900'},
  storyViewsAction:{flexDirection:'row',alignItems:'center',gap:7,backgroundColor:tc('#123641'),marginRight:'auto'},
  storyReactions:{gap:8,paddingVertical:4},
  storyReactionDisclosure:{flexDirection:'row',alignItems:'center',gap:8,alignSelf:'flex-start',minHeight:44,paddingHorizontal:12,borderWidth:1,borderColor:BORDER,borderRadius:17},
  storyActionWithIcon:{flexDirection:'row',alignItems:'center',gap:7},
  storyReactionsTitle:{color:MUTED,fontSize:12,fontWeight:'800'},
  storyReactionRow:{flexDirection:'row',justifyContent:'space-between',gap:5},
  storyReactionButton:{minWidth:44,minHeight:44,borderRadius:16,backgroundColor:tc('#12313B'),borderWidth:1,borderColor:BORDER,alignItems:'center',justifyContent:'center'},
  storyReactionEmoji:{fontSize:22},
  storyAudiencePanel:{position:'absolute',left:0,right:0,bottom:0,maxHeight:'70%',minHeight:240,zIndex:30,
    backgroundColor:tc('#102733'),borderTopWidth:1,borderColor:TEAL,borderTopLeftRadius:24,borderTopRightRadius:24,padding:16,gap:12},
  storyAudienceHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  storyAudienceTitle:{color:WHITE,fontSize:18,fontWeight:'900'},
  storyAudienceClose:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'},
  storyAudienceCloseText:{color:WHITE,fontSize:21},
  storyAudienceCount:{color:TEAL,fontWeight:'800',fontSize:14},
  storyAudienceScroll:{flexGrow:0},
  storyViewerRow:{flexDirection:'row',alignItems:'center',gap:10,minHeight:57,paddingVertical:8,borderBottomWidth:1,borderBottomColor:BORDER},
  storyViewerName:{color:WHITE,fontSize:14,fontWeight:'800'},
  storyViewerTime:{color:MUTED,fontSize:12},
  storyOverlay:{flex:1,backgroundColor:tc('#020A10'),paddingHorizontal:12,paddingTop:5},storyEngagement:{flexDirection:'row',flexWrap:'wrap',gap:9,alignItems:'center',paddingVertical:7},storyEngagementAction:{minHeight:44,paddingHorizontal:13,justifyContent:'center',borderColor:BORDER,borderWidth:1,borderRadius:18},storyEngagementText:{color:WHITE,fontSize:15,fontWeight:'800'},storyReplyRow:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:6},storyReplyInput:{flex:1,color:WHITE,borderColor:BORDER,borderWidth:1,borderRadius:23,minHeight:46,paddingHorizontal:15,backgroundColor:PANEL},storyReplySend:{minHeight:46,paddingHorizontal:13,backgroundColor:TEAL,borderRadius:23,justifyContent:'center'},storyReplySendText:{color:INDIGO,fontWeight:'800'},storyReplyHint:{fontSize:13,color:MUTED,paddingBottom:8},storyDeleteAction:{minHeight:44,alignSelf:'center',justifyContent:'center',paddingHorizontal:15},storyProgress:{flexDirection:'row',gap:4,height:4},progressPart:{flex:1,backgroundColor:tc('#557781'),borderRadius:3,overflow:'hidden'},storyProgressFill:{height:'100%',width:'100%',backgroundColor:WHITE},storyTop:{flexDirection:'row',alignItems:'center',gap:9,marginTop:12},storyUser:{flex:1,color:WHITE,fontWeight:'900'},closeStory:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',padding:9},closeStoryText:{color:WHITE,fontSize:20},storyMedia:{flex:1,justifyContent:'center',alignItems:'center',paddingVertical:12},storyTapZones:{...StyleSheet.absoluteFill,flexDirection:'row'},storyTapZone:{flex:1},storyImage:{width:'100%',height:'100%'},storyVideo:{width:'100%',height:'100%'},storyCaption:{color:WHITE,textAlign:'center',fontSize:16,fontWeight:'800',paddingVertical:10},storyCaptionLayer:{position:'absolute',bottom:24,left:15,right:15,alignItems:'center',justifyContent:'center'},storyCaptionOverlay:{color:WHITE,fontSize:20,fontWeight:'900',textAlign:'center',backgroundColor:tc('rgba(0,0,0,0.64)'),paddingHorizontal:14,paddingVertical:9,borderRadius:13,overflow:'hidden'},storyBottom:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:14},storyNav:{padding:11},storyNavText:{color:TEAL,fontWeight:'800'},storyCount:{color:MUTED,fontSize:12},storyOwnHint:{color:MUTED,fontSize:12,textAlign:'center',paddingBottom:5},
  modalClose:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'},modalCloseText:{fontSize:22,color:WHITE,fontWeight:'800'},mediaComposeBody:{gap:14,paddingBottom:24},mediaChooseRow:{flexDirection:'row',gap:12},mediaChooseButton:{flex:1,minHeight:120,borderRadius:18,borderWidth:1,borderStyle:'dashed',borderColor:tc('#2C6A73'),backgroundColor:PANEL,alignItems:'center',justifyContent:'center',gap:8,padding:12},mediaChooseIcon:{fontSize:25,color:TEAL},mediaChooseText:{fontSize:14,fontWeight:'800',color:WHITE},mediaEmptyState:{minHeight:155,borderRadius:16,borderWidth:1,borderColor:BORDER,backgroundColor:tc('#072B39'),justifyContent:'center',alignItems:'center',gap:9,padding:20},mediaEmptyTitle:{fontSize:15,fontWeight:'800',color:WHITE,textAlign:'center'},storyComposerOverlay:{flex:1,backgroundColor:INDIGO,padding:18,gap:17},storyComposerCompact:{padding:12,gap:10},storyComposerHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},storyComposerTitle:{color:WHITE,fontSize:22,fontWeight:'900'},mediaPicker:{minHeight:115,borderRadius:15,backgroundColor:PANEL,alignItems:'center',justifyContent:'center',gap:9,padding:12},storyFriendOption:{flexDirection:'row',alignItems:'center',gap:12,padding:10,borderRadius:12,backgroundColor:PANEL,borderWidth:1,borderColor:BORDER,minHeight:56},
 storyFriendAvatar:{width:38,height:38,borderRadius:19},
 storyFriendAvatarPlaceholder:{width:38,height:38,borderRadius:19,backgroundColor:tc('#24545D'),alignItems:'center',justifyContent:'center'},
 storyFriendName:{color:WHITE,fontWeight:'800',fontSize:13},
 storyMediaActions:{flexDirection:'row',flexWrap:'wrap',gap:8},storyMediaAction:{flexGrow:1,flexDirection:'row',gap:6,alignItems:'center',justifyContent:'center',minHeight:46,paddingHorizontal:10,borderRadius:11,borderWidth:1,borderColor:BORDER,backgroundColor:PANEL},
  storyStage:{flex:1,borderRadius:18,overflow:'hidden',backgroundColor:tc('#000')},
  storyPreviewFull:{flex:1,height:undefined,borderRadius:18},
  storyTopBar:{position:'absolute',top:6,left:6,right:6,flexDirection:'row',justifyContent:'space-between',alignItems:'flex-start'},
  storyToolRail:{gap:10,alignItems:'center'},
  storyRailButton:{width:44,height:44,borderRadius:22,backgroundColor:tc('rgba(2,10,16,.6)'),alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:tc('rgba(255,255,255,.25)')},
  storyRailButtonOn:{backgroundColor:TEAL,borderColor:TEAL},
  storyRailIcon:{color:tc('#FFFFFF'),fontSize:18,fontWeight:'900'},
  storySheet:{position:'absolute',left:0,right:0,bottom:0,maxHeight:'62%',backgroundColor:tc('#0B1C26'),borderTopLeftRadius:20,borderTopRightRadius:20,padding:14,gap:10,borderWidth:1,borderColor:tc('#24485A')},
  storySheetHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  storySheetDone:{color:TEAL,fontWeight:'800',fontSize:15},
  storyPreview:{width:'100%',height:320,backgroundColor:tc('#020A10'),borderRadius:16,overflow:'hidden',justifyContent:'center'},storyPreviewMedia:{width:'100%',height:'100%'},storyCaptionInput:{backgroundColor:PANEL,borderWidth:1,borderColor:BORDER,color:WHITE,padding:13,borderRadius:12,minHeight:50}
});
