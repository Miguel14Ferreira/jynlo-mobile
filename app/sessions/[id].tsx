import {sessionInvitePreview} from '../../src/lib/api';
import {tc} from '../../src/lib/theme-mode';
import {offerPushAfter} from '../../src/lib/push-context-ask';
import {refreshCommunityOpenGames} from '../../src/lib/use-community-open-games';
import {FriendsGoing} from '../../src/components/FriendsGoing';
import {tapFeedback} from '../../src/lib/haptics';
import {Glyph} from '../../src/components/Glyph';
import {gameResultFormat} from '../../src/lib/session-competition-result.cjs';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {sessionShareUrl} from '../../src/lib/share-links.cjs';
import {t} from '../../src/lib/i18n';
import {Alert,AppState,Image,Pressable,Share,StyleSheet,Switch,Text,TextInput,View} from 'react-native';
import {autoFillStatus,setAutoFill} from '../../src/lib/spot-fill-api';
import {watchSession} from '../../src/lib/session-live';
import GuestPayPick from '../../src/components/GuestPayPick';
import * as WebBrowser from 'expo-web-browser';
import {useFocusEffect,useLocalSearchParams,useRouter} from 'expo-router';
import {Badge,Button,DemoBanner,Eyebrow,Loader,Message,Page} from '../../src/components/UI';
import PostImageLightbox,{type ExpandedPostPhotos} from '../../src/components/PostImageLightbox';
import {hasAdminAccess} from '../../src/lib/admin-api';
import {request,ApiError,DEMO_MODE,cancelSession,markSessionNotPlayed,inviteToSession,joinSession,leaveSession,removeSessionParticipant,cancelSessionGuest,sessionOneLink,recordSessionAttendance,openSessionRegistration,suggestSessionTeams,confirmSessionTeams,updateSessionMeetingPoint,updateSessionSkillLevel,reportSessionProblem,updateSessionExternalConfirmations,issueSessionGuestLink,sessionDetail,sessionParticipants,sessionPreview,shareSessionTeams,sessionConfirmedGuests,type ConfirmedGuest,sessionWaitlist,type WaitlistEntry} from '../../src/lib/api';
import {useAuth} from '../../src/lib/auth';
import {C} from '../../src/lib/theme';
import {confirmedSessionJoin} from '../../src/lib/session-join-receipt.cjs';
import {UnpaidJoinGuard} from '../../src/components/UnpaidJoinGuard';
import {AccountsOnlyToggle} from '../../src/components/AccountsOnlyToggle';
import {cancellationNotice} from '../../src/lib/session-cancellation-notice.cjs';
import {formatDate,money} from '../../src/lib/format.cjs';
import {SportIcon} from '../../src/components/SportIcon';
import {resolveJynloMedia} from '../../src/lib/social-feed-api';
import {minimumPlayersProgress,rosterAttendanceLabel} from '../../src/lib/session-presentation.cjs';
import {SessionOfficialResultCard} from '../../src/components/SessionOfficialResultCard';
import {PostGameCommunities} from '../../src/components/PostGameCommunities';
import {FutureExclusionSheet} from '../../src/components/FutureExclusionSheet';
import {canManage as canManageFutureExclusion} from '../../src/lib/future-exclusion.cjs';
import GuestSessionRSVP from '../../src/components/GuestSessionRSVP';
import {JynloIcon} from '../../src/components/JynloIcon';
import SessionChatPanel from '../../src/components/SessionChatPanel';
import SessionMemoriesPanel from '../../src/components/SessionMemoriesPanel';
import SessionLocationPanel from '../../src/components/SessionLocationPanel';
import SessionZoneMiniMap from '../../src/components/SessionZoneMiniMap';
import SessionPaymentsPanel from '../../src/components/SessionPaymentsPanel';
import {MvpVoteCard} from '../../src/components/MvpVoteCard';
import SessionSummaryView from '../../src/components/SessionSummaryView';
import PreviousUnpaidWarning from '../../src/components/PreviousUnpaidWarning';
import {confirmedSessionTeams,sessionParticipationLabel} from '../../src/lib/session-teams-presentation.cjs';
import SessionCourtBooking from '../../src/components/SessionCourtBooking';
import {canLeave,canViewRoster,isOrganizer,registrationAction,safeExactAddress,safeMeetingPoint} from '../../src/lib/session-state.cjs';
import type {SessionDetail,SessionParticipant,PublicSessionPreview,SessionTeamSuggestion,SessionTeamPlayer} from '../../src/lib/types';
import {sessionChoices,levelLabel} from '../../src/lib/session-level-core.cjs';
import {AddToCalendarButton} from '../../src/components/AddToCalendarButton';
import {sportName} from '../../src/lib/sport-names.cjs';

function ParticipantAvatar({participant}:{participant:SessionParticipant}){
  const photo=resolveJynloMedia(participant.profilePicUrl);
  return <View style={styles.avatar}>
    {photo?<Image source={{uri:photo}} style={styles.avatarPhoto} accessibilityLabel={t('Fotografia de {user}',{user:participant.username})}/>:
      <Text style={styles.avatarLetter}>{participant.username.slice(0,1).toUpperCase()||'J'}</Text>}
  </View>;
}

const PROBLEM_LABELS:Record<'NOT_OCCURRED'|'VENUE_PROBLEM'|'OTHER',string>={NOT_OCCURRED:'O jogo não aconteceu',VENUE_PROBLEM:'Problema com o recinto',OTHER:'Outro problema'};
export default function SessionScreen(){
 const [zoomPhoto,setZoomPhoto]=useState<ExpandedPostPhotos|null>(null);
  const params=useLocalSearchParams<{id:string;guest?:string;join?:string;promote?:string;chat?:string;manage?:string;pagar?:string;pagamento?:string}>();
  // From «Pagar» on the feed card or a payment alert: scroll to the payments once they render.
  const paymentsRef=useRef<React.ComponentRef<typeof View>|null>(null);
  const {id:rawId,guest:rawGuest}=params;
  // "Ver detalhes" shows the game at a glance; links to an action open the full page ("Gerir jogo").
  const [manage,setManage]=useState(Boolean(params.join||params.promote||params.chat||params.manage));
  const id=Number(rawId), router=useRouter(), auth=useAuth();
  const guestToken=typeof rawGuest==='string'&&/^[A-Za-z0-9_-]{43}$/.test(rawGuest)?rawGuest:null;
  const [preview,setPreview]=useState<PublicSessionPreview|null>(null);
  const detailRequestGeneration=useRef(0);
  const operationInFlight=useRef(false);
  const actionEpoch=useRef(0);
  // A returning view may have a newer focus epoch while the same write is pending.
  const focusedSessionIdentity=useRef('');
  const lastSessionIdentity=useRef('');
  const backgroundSyncInFlight=useRef(false);
  const foregroundLoadVersion=useRef<number|null>(null);
  const [detail,setDetail]=useState<SessionDetail|null>(null);
  const [participants,setParticipants]=useState<SessionParticipant[]>([]);
  const [confirmedGuests,setConfirmedGuests]=useState<ConfirmedGuest[]>([]);
  const [waitlistEntries,setWaitlistEntries]=useState<WaitlistEntry[]>([]);
  // Guests from the invitation link have no account: list them in "Quem vai" too.
  useEffect(()=>{
   let alive=true;
   if(!auth.token||!id||participants.length===0){setConfirmedGuests([]);setWaitlistEntries([]);return;}
   sessionConfirmedGuests(id,auth.token).then(rows=>{if(alive)setConfirmedGuests(Array.isArray(rows)?rows:[]);}).catch(()=>{if(alive)setConfirmedGuests([]);});
   sessionWaitlist(id,auth.token).then(rows=>{if(alive)setWaitlistEntries(Array.isArray(rows)?rows:[]);}).catch(()=>{if(alive)setWaitlistEntries([]);});
   return()=>{alive=false;};
  },[id,auth.token,participants]);
  const [rosterError,setRosterError]=useState('');
  const removalInFlight=useRef(false);
  const [removingParticipantId,setRemovingParticipantId]=useState<number|null>(null);
  const [rosterFeedback,setRosterFeedback]=useState('');
  const attendanceInFlight=useRef(false);
  const [exclusionFor,setExclusionFor]=useState<SessionParticipant|null>(null);
  const [attendanceParticipantId,setAttendanceParticipantId]=useState<number|null>(null);
  const [password,setPassword]=useState(''),[inviteUsername,setInviteUsername]=useState('');
  // Older private games still have a password; new ones are invite-only.
  const [legacyPasswordOpen,setLegacyPasswordOpen]=useState(false);
  const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
  const [error,setError]=useState(''),[feedback,setFeedback]=useState('');
  const [editMeetingPoint,setEditMeetingPoint]=useState(false),[meetingDraft,setMeetingDraft]=useState('');
  const [editExternalCount,setEditExternalCount]=useState(false),[externalDraft,setExternalDraft]=useState('');
  const [adminToolsOpen,setAdminToolsOpen]=useState(false);
  const [problemType,setProblemType]=useState<'NOT_OCCURRED'|'VENUE_PROBLEM'|'OTHER'|null>(null);
  const [problemNote,setProblemNote]=useState('');
  const [showSessionChat,setShowSessionChat]=useState(false);
  const [showParticipantRoster,setShowParticipantRoster]=useState(true);
  const [teamSource,setTeamSource]=useState<'AUTO'|'RANDOM'|'TOP_BOTTOM'>('AUTO');
  const [teamsOpen,setTeamsOpen]=useState(false);
  /** «Fazer equipas» opens a screen with only the teams, not the whole «Gerir jogo». */
  const [teamsOnly,setTeamsOnly]=useState(false);
  const [teamPreview,setTeamPreview]=useState<SessionTeamSuggestion|null>(null);
  const [teamsBusy,setTeamsBusy]=useState(false),[teamsError,setTeamsError]=useState('');
  const teamsInFlight=useRef(false),teamsOperation=useRef(0);
  const [teamsMessage,setTeamsMessage]=useState('');
  const owner=isOrganizer(detail,auth.username);
 const [autoFill,setAutoFillState]=useState(true),[autoFillBusy,setAutoFillBusy]=useState(false);
 useEffect(()=>{
  if(!owner||!auth.token||!id)return;
  let alive=true;
  void autoFillStatus(id,auth.token).then(r=>{if(alive)setAutoFillState(r?.enabled!==false);}).catch(()=>{});
  return()=>{alive=false;};
 },[owner,auth.token,id]);
  /** Administrators can withdraw a game that should not be public (test games, abuse). */
  const [isAdmin,setIsAdmin]=useState(false);
  useEffect(()=>{if(!auth.token||DEMO_MODE){setIsAdmin(false);return;}let alive=true;
   void hasAdminAccess(auth.token).then(ok=>{if(alive)setIsAdmin(ok);}).catch(()=>{});return()=>{alive=false;};},[auth.token]);
  const withdraw=()=>{
   if(!auth.token||!detail)return;
   const token=auth.token;
   const run=(reason:string)=>{void perform(()=>request(`/api/admin/sessions/${id}/withdraw`,{token,method:'POST',body:{reason}}),
    t('Jogo retirado. O organizador e os jogadores foram avisados.'));};
   Alert.alert(t('Retirar este jogo?'),t('O jogo é cancelado e o organizador e os jogadores são avisados com o motivo.'),[
    {text:t('Voltar'),style:'cancel'},
    {text:t('Jogo de teste'),style:'destructive',onPress:()=>run(t('Jogo de teste'))},
    {text:t('Conteúdo impróprio'),style:'destructive',onPress:()=>run(t('Conteúdo impróprio'))}]);
  };
  // A shared link (?guest=) opens the normal game page for anyone signed in; the invitation
  // panel is only for people without an account. Players already in never see «Confirmar».
  const alreadyIn=Boolean(detail?.joined||detail?.waitlisted||owner);
  /** Signed in and opened from an invitation link: joining goes through the invitation. */
  const invitedJoin=Boolean(guestToken&&auth.token&&!alreadyIn&&Number.isSafeInteger(id)&&id>0);
  const guestInvite=Boolean(guestToken&&!auth.token);
  // A guest's personal payment link (no account): the same payment page as the website, in the in-app browser
  // (MB WAY number, IBAN or «Pagar» with Stripe). Opened once, then the game screen stays underneath.
  const payLink=typeof params.pagar==='string'&&/^[1-9][0-9]{0,18}\.[A-Za-z0-9_-]{43}$/.test(params.pagar)?params.pagar:null;
  const payLinkOpened=useRef('');
  useEffect(()=>{
   if(!payLink||!Number.isSafeInteger(id)||id<=0||payLinkOpened.current===payLink)return;
   payLinkOpened.current=payLink;
   void WebBrowser.openBrowserAsync('https://jynlosports.com/menu/events/'+id+'?pagar='+encodeURIComponent(payLink)).catch(()=>undefined);
  },[payLink,id]);
  // Community call-ups: the organiser may organise without taking a place, and join or leave later.
  const communityGame=!!detail&&(detail.communityId!=null||detail.audience==='COMMUNITY_ONLY');
  // A verified cancelled session always offers a reusable public-only notice.
  // Private meeting details, access codes and exact coordinates are excluded.
  const cancelledShareText=owner&&detail?.status==='CANCELLED'&&detail.id===id?
    cancellationNotice(detail):null;

  const load=useCallback(async():Promise<SessionDetail|null>=>{
    const version=++detailRequestGeneration.current;
    foregroundLoadVersion.current=version;
    if(!Number.isSafeInteger(id)||id<=0){
      foregroundLoadVersion.current=null;
      setError(t('Identificador de jogo inválido.'));setLoading(false);return null;
    }
    setError('');setRosterError('');setLoading(true);setDetail(null);setPreview(null);setParticipants([]);
    setTeamPreview(null);
    try {
      if(auth.token){
        // Private and community sessions may not have an anonymous preview.
        const full=await sessionDetail(id,auth.token,auth.username||undefined);
        if(version!==detailRequestGeneration.current)return null;
        setDetail(full);
        setMeetingDraft(full.meetingPointInstructions||'');
        setExternalDraft(String(full.externalConfirmedParticipants??0));
        try {
          const publicPreview=await sessionPreview(id);
          if(version!==detailRequestGeneration.current)return null;
          setPreview(publicPreview);
        }catch{
          if(version!==detailRequestGeneration.current)return null;
          setPreview(null);
        }
        if(canViewRoster(full,auth.username)){
          try {
            const roster=await sessionParticipants(id,auth.token);
            if(version!==detailRequestGeneration.current)return null;
            setParticipants(roster);
          }catch{
            if(version!==detailRequestGeneration.current)return null;
            setParticipants([]);
            setRosterError(t('Não foi possível carregar a lista de jogadores. Atualiza o estado do jogo para tentar novamente.'));
          }
        }
        // The caller may display sensitive confirmed assignments only after
        // this authenticated refresh has verified organizer access.
        return version===detailRequestGeneration.current&&isOrganizer(full,auth.username)?full:null;
      }else{
        // A members-only game has no public preview: the invitation in the link shows it.
        const publicPreview=guestToken?await sessionInvitePreview(id,guestToken):await sessionPreview(id);
        if(version!==detailRequestGeneration.current)return null;
        setPreview(publicPreview);
        return null;
      }
    }catch(e){
      // Signed in but not in a members-only game yet: show what the invitation shows, without an error.
      if(guestToken&&version===detailRequestGeneration.current){
        try{
          const invited=await sessionInvitePreview(id,guestToken);
          if(version===detailRequestGeneration.current){setPreview(invited);return null;}
        }catch{/* fall through to the error */}
      }
      if(version===detailRequestGeneration.current)
        setError(e instanceof Error?e.message:t('Não foi possível carregar o jogo.'));
      return null;
    }finally{
      if(foregroundLoadVersion.current===version)foregroundLoadVersion.current=null;
      if(version===detailRequestGeneration.current)setLoading(false);
    }
  },[id,auth.token,auth.username,guestToken]);
  // Read-only synchronization: a participant on another device may join,
  // cancel or move off the waitlist without this screen losing its drafts.
  const syncSession=useCallback(async(version:number,epoch:number)=>{
    if(backgroundSyncInFlight.current||foregroundLoadVersion.current!==null||
       operationInFlight.current||
       removalInFlight.current||attendanceInFlight.current||teamsInFlight.current||!auth.token||
       !Number.isSafeInteger(id)||id<=0)return;
    if(version!==detailRequestGeneration.current||epoch!==actionEpoch.current)return;
    backgroundSyncInFlight.current=true;
    try{
      const updated=await sessionDetail(id,auth.token,auth.username||undefined);
      if(version!==detailRequestGeneration.current||epoch!==actionEpoch.current||
         operationInFlight.current||removalInFlight.current||attendanceInFlight.current||teamsInFlight.current)return;
      // Resolve the roster before publishing the new snapshot. Unauthorized
      // viewers never retain the previous player's private roster.
      let roster:SessionParticipant[]=[];
      const rosterAllowed=canViewRoster(updated,auth.username);
      if(rosterAllowed){
        roster=await sessionParticipants(id,auth.token);
        if(version!==detailRequestGeneration.current||epoch!==actionEpoch.current||
           operationInFlight.current||removalInFlight.current||attendanceInFlight.current||teamsInFlight.current)return;
      }
      setDetail(updated);
      setParticipants(roster);
      setRosterError('');
      // Keep an ordinary draft intact, but never retain a proposed team
      // assignment after this account loses permission to view the roster.
      if(!rosterAllowed)setTeamPreview(null);
    }catch(e){
      if(version!==detailRequestGeneration.current||epoch!==actionEpoch.current)return;
      if(e instanceof ApiError&&[401,403,404,410].includes(e.status)){
        setDetail(null);setParticipants([]);setTeamPreview(null);
        setError(t('O acesso a este jogo mudou. Atualiza para confirmar as permissões.'));
      }
      // Network failures preserve the last visible data and draft; the user
      // can still request a full refresh manually.
    }finally{backgroundSyncInFlight.current=false;}
  },[id,auth.token,auth.username]);
  useFocusEffect(useCallback(()=>{
    const focusIdentity=id+'|'+auth.username+'|'+auth.token;
    const switchedSessionOrAccount=lastSessionIdentity.current!==focusIdentity;
    lastSessionIdentity.current=focusIdentity;
    focusedSessionIdentity.current=focusIdentity;
    if(switchedSessionOrAccount){
      // Do not leak drafts or organizer edits across sessions and accounts.
      setPassword('');setInviteUsername('');
      setEditMeetingPoint(false);setEditExternalCount(false);
      setMeetingDraft('');setExternalDraft('');
      setFeedback('');setRosterFeedback('');setTeamsMessage('');
      setShowSessionChat(false);setShowParticipantRoster(true);
    }
    // A write may still be pending when returning to this screen.
    setBusy(operationInFlight.current||removalInFlight.current||attendanceInFlight.current);
    // Keep pending team writes locked across a blur/refocus; otherwise the
    // same confirmation could be posted twice while its first POST is alive.
    setTeamsBusy(teamsInFlight.current);
    void load();
    const epoch=actionEpoch.current;
    // Fallback every minute: the live channel refreshes players the moment someone joins or leaves.
    const timer=setInterval(()=>{
      if(AppState.currentState==='active')
        void syncSession(detailRequestGeneration.current,epoch);
    },60000);
    const stopLive=watchSession(Number(id),auth.token,()=>{
      if(AppState.currentState==='active')void syncSession(detailRequestGeneration.current,epoch);
    });
    const resume=AppState.addEventListener('change',state=>{
      if(state==='active')
        void syncSession(detailRequestGeneration.current,epoch);
    });
    // An old response must never restore restricted session details after
    // changing account, route, or leaving this screen.
    return ()=>{
      clearInterval(timer);stopLive();resume.remove();
      if(focusedSessionIdentity.current===focusIdentity)focusedSessionIdentity.current='';
      detailRequestGeneration.current++;actionEpoch.current++;
      // Invalidate callbacks, but let the original request release its lock
      // in finally. A pending server write must never become repeatable here.
      teamsOperation.current++;
    };
  },[load,syncSession]));

  const perform=async(operation:()=>Promise<unknown>,success:string|((result:unknown)=>string))=>{
    // React state updates are asynchronous. A ref prevents two rapid taps
    // from issuing duplicate POST/PATCH requests before the button disables.
    if(operationInFlight.current||removalInFlight.current||attendanceInFlight.current||teamsInFlight.current)return;
    operationInFlight.current=true;
    const version=detailRequestGeneration.current;
    const epoch=actionEpoch.current;
    const identity=id+'|'+auth.username+'|'+auth.token;
    setBusy(true);setError('');setFeedback('');
    try {
      const result=await operation();
      // A response from the previous route/account must not update this screen.
      if(version!==detailRequestGeneration.current)return;
      setFeedback(typeof success==='function'?success(result):success);
      await load();
    }catch(e){
      if(version===detailRequestGeneration.current)
        setError((e instanceof Error?e.message:t('Não foi possível concluir a ação.'))+' '+t('Confirma o estado do jogo antes de repetir.'));
    }finally{
      operationInFlight.current=false;
      // Refocusing this exact session keeps the pending lock visible.
      // Release it on settlement, even when the focus epoch has changed.
      if(focusedSessionIdentity.current===identity){
        setBusy(false);
        if(epoch!==actionEpoch.current)void load();
      }
    }
  };
  const s=detail||preview,spots=Math.max(0,(s?.maxParticipants??0)-(s?.participantCount??0));
  const minimum=minimumPlayersProgress(detail);
  const confirmedTeams=confirmedSessionTeams(participants);
  const guestsIn=(team:'A'|'B')=>confirmedGuests.filter(g=>g.teamCode===team);
  const hasConfirmedTeams=confirmedTeams.A.length+confirmedTeams.B.length>0;
  const sessionPhoto=resolveJynloMedia(s?.gamePhoto);
  const action=registrationAction(detail,auth.username);
  const join=()=>{void perform(async()=>{
    if(!auth.token)throw new Error(t('Inicia sessão primeiro.'));
    const actorToken=auth.token,actorUsername=auth.username,submittedPassword=password;
    const operationVersion=detailRequestGeneration.current,operationEpoch=actionEpoch.current;
    const result=await joinSession(id,actorToken,actorUsername||undefined,submittedPassword);
    const confirmed=confirmedSessionJoin(result);
    if(confirmed)tapFeedback('success');
    if(!confirmed)throw Error(t('O servidor respondeu, mas não confirmou a entrada no jogo. Verifica a lista de jogadores antes de repetir.'));
    void offerPushAfter('join',actorUsername,actorToken);
    void refreshCommunityOpenGames(actorToken,actorUsername||null,true);
    if(operationVersion===detailRequestGeneration.current&&operationEpoch===actionEpoch.current)
      setPassword(current=>current===submittedPassword?'':current);
    return confirmed;
  },(result)=>(result as {message:string}).message);};
  const joinWithGuestInvitation=()=>{void perform(async()=>{
    if(!auth.token||!guestToken)throw Error(t('Inicia sessão para confirmar o convite.'));
    // The invitation establishes access; the JWT identifies the user.
    // Never create an anonymous guest seat for an authenticated account.
    const presence=await request<{status:string;canCancel:boolean}>(`/api/sessions/${id}/guest-member-presence`,{
      token:auth.token,method:'POST',body:{token:guestToken}
    });
    if(presence.status==='PARTICIPANT'||presence.status==='ORGANIZER')
      return {message:t('Já tens presença confirmada neste jogo.')};
    if(presence.status==='WAITLISTED')
      return {message:t('Já estás na lista de espera deste jogo.')};
    if(presence.status!=='NONE')throw Error(t('Não foi possível verificar o teu estado de participação.'));
    const result=await request<Awaited<ReturnType<typeof joinSession>>>(`/api/sessions/${id}/guest-join-account`,{
      token:auth.token,method:'POST',body:{token:guestToken}
    });
    if(!confirmedSessionJoin(result))
      throw Error(t('O servidor não confirmou a participação. Verifica a lista de jogadores antes de repetir.'));
    return result;
  },result=>(result as {message?:string}).message||t('Convite confirmado.'));};
  const switchInvitedPerson=()=>{
    if(!guestToken||!auth.token)return;
    Alert.alert(t('Inscrever outra pessoa'),t('Vais terminar a sessão de @{u} neste telemóvel. Depois confirmas a presença com o teu nome ou com a tua conta.',{u:auth.username||''}),[
      {text:t('Voltar'),style:'cancel'},
      {text:t('Terminar sessão'),style:'destructive',onPress:()=>{
        void auth.logout().finally(()=>router.replace({pathname:'/sessions/[id]',params:{id:String(id),guest:guestToken}}));
      }}
    ]);
  };
  const leave=()=>{
    if(!auth.token||!detail||!canLeave(detail))return;
    const promptVersion=detailRequestGeneration.current,promptEpoch=actionEpoch.current;
    const actorToken=auth.token,actorUsername=auth.username;
    Alert.alert(t('Cancelar presença'),t('Queres mesmo deixar este jogo ou a lista de espera?'),[
      {text:t('Voltar'),style:'cancel'},
      {text:t('Confirmar'),style:'destructive',onPress:()=>{
        if(promptVersion!==detailRequestGeneration.current||promptEpoch!==actionEpoch.current)return;
        void perform(()=>leaveSession(id,actorToken,actorUsername||undefined),t('A tua presença foi cancelada.'));
      }}
    ]);
  };
  const notPlayed=()=>{
    if(!auth.token||!detail||!owner)return;
    const promptVersion=detailRequestGeneration.current,promptEpoch=actionEpoch.current,actorToken=auth.token;
    Alert.alert(t('O jogo não se realizou'),t('O jogo deixa de aparecer nas listas. Ninguém é avisado. Confirmas?')+(Number(detail.priceAmount)>0?'\n\n'+t('Quem pagou na app recebe o dinheiro de volta automaticamente. A comissão da Stripe não é reembolsada.'):''),[
      {text:t('Manter'),style:'cancel'},
      {text:t('Não se realizou'),style:'destructive',onPress:()=>{
        if(promptVersion!==detailRequestGeneration.current||promptEpoch!==actionEpoch.current)return;
        void perform(()=>markSessionNotPlayed(id,actorToken),t('Jogo marcado como não realizado. Já não aparece nas listas.'));
      }}
    ]);
  };
  const cancel=()=>{
    if(!auth.token||!detail||!owner)return;
    const promptVersion=detailRequestGeneration.current,promptEpoch=actionEpoch.current;
    const actorToken=auth.token,actorUsername=auth.username;
    Alert.alert(t('Cancelar jogo'),t('Esta ação cancela o jogo para todos os jogadores. Confirmas?')+(Number(detail.priceAmount)>0?'\n\n'+t('Quem pagou na app recebe o dinheiro de volta automaticamente. A comissão da Stripe não é reembolsada.'):''),[
      {text:t('Manter sessão'),style:'cancel'},
      {text:t('Cancelar jogo'),style:'destructive',onPress:()=>{
        if(promptVersion!==detailRequestGeneration.current||promptEpoch!==actionEpoch.current)return;
        // Show «Cancelado» as soon as the server confirms, even before the screen reloads (slow networks).
        void perform(async()=>{await cancelSession(id,actorToken,actorUsername||undefined);
          setDetail(current=>current&&current.id===id?{...current,status:'CANCELLED'}:current);},
          t('Jogo cancelado. Os inscritos serão avisados na Jynlo; partilha também com convidados externos.'));
      }}
    ]);
  };
  function confirmRemoveParticipant(participant:SessionParticipant){
    if(!auth.token||DEMO_MODE||!owner||!detail||loading||busy||removalInFlight.current||
       attendanceInFlight.current||operationInFlight.current||teamsInFlight.current)return;
    if(!['OPEN','FULL'].includes(detail.status)||
       !Number.isSafeInteger(participant.id)||participant.id<=0||
       participant.username.toLowerCase()===auth.username?.toLowerCase()||
       participant.username.toLowerCase()===detail.creatorUsername?.toLowerCase())return;
    const promptVersion=detailRequestGeneration.current,promptEpoch=actionEpoch.current;
    Alert.alert(t('Remover jogador do jogo?'),
      t('Remover {user} deste jogo? A lista de espera pode ser atualizada e as equipas confirmadas podem ser anuladas.',{user:participant.username}),
      [{text:t('Manter jogador'),style:'cancel'},
       {text:t('Remover jogador'),style:'destructive',onPress:()=>{
        if(removalInFlight.current||attendanceInFlight.current||operationInFlight.current||
           teamsInFlight.current||!auth.token||promptVersion!==detailRequestGeneration.current||
           promptEpoch!==actionEpoch.current)return;
        removalInFlight.current=true;
        const actionVersion=detailRequestGeneration.current,actionContext=actionEpoch.current;
        const actorToken=auth.token;
        setRemovingParticipantId(participant.id);setRosterError('');setRosterFeedback('');
        void removeSessionParticipant(id,participant.id,actorToken).then(async()=>{
          if(actionVersion!==detailRequestGeneration.current||actionContext!==actionEpoch.current)return;
          await load();
          if(actionContext===actionEpoch.current)
            setRosterFeedback(t('A remoção foi confirmada pelo servidor. A lista de participantes foi atualizada.'));
        }).catch(e=>{
          if(actionContext!==actionEpoch.current)return;
          const message=e instanceof ApiError&&e.status===403?
            t('O servidor não autorizou esta remoção.'):
            e instanceof ApiError&&e.status===409?
            t('O jogo já não permite remover participantes.'):
            t('Não foi possível confirmar a remoção. Atualiza o jogo e consulta a lista antes de tentares novamente.');
          setRosterError(message);
        }).finally(()=>{
          removalInFlight.current=false;
          if(actionContext===actionEpoch.current)setRemovingParticipantId(null);
        });
       }}]);
  }
  const sendInvite=()=>{const invitee=inviteUsername.trim();if(!invitee||!auth.token)return;
    const actorToken=auth.token,actorUsername=auth.username;
    const operationVersion=detailRequestGeneration.current,operationEpoch=actionEpoch.current;
    void perform(async()=>{
      await inviteToSession(id,invitee,actorToken,actorUsername||undefined);
      if(operationVersion===detailRequestGeneration.current&&operationEpoch===actionEpoch.current)
        setInviteUsername(current=>current.trim()===invitee?'':current);
    },t('Convite enviado. A outra pessoa tem de o aceitar.'));};
  const share=()=>{
    if(DEMO_MODE){setFeedback(t('Não é possível partilhar um jogo fictícia da demonstração.'));return;}
    const send=(url:string)=>Share.share({message:url}).catch(()=>setFeedback(t('Não foi possível abrir a partilha. Tenta novamente.')));
    // One link for everyone: with the app it opens the game, without an account they confirm with their name.
    if(!owner||!auth.token){void send(sessionShareUrl(id));return;}
    if(operationInFlight.current)return;
    operationInFlight.current=true;setBusy(true);
    void sessionOneLink(id,auth.token).then(url=>send(url)).finally(()=>{operationInFlight.current=false;setBusy(false);});
  };
  async function previewBalancedTeams(){
    if(!auth.token||!owner||!detail||teamsInFlight.current||operationInFlight.current||
       removalInFlight.current||attendanceInFlight.current)return;
    teamsInFlight.current=true;
    const request=++teamsOperation.current,epoch=actionEpoch.current;
    const version=detailRequestGeneration.current,actorToken=auth.token;
    const mode=!detail.teamBalanceSupported?'RANDOM':teamSource;
    setTeamsBusy(true);setTeamsError('');setTeamsMessage('');setTeamPreview(null);
    try{
      const suggestion=await suggestSessionTeams(id,actorToken,mode);
      if(request===teamsOperation.current&&epoch===actionEpoch.current&&
         version===detailRequestGeneration.current)setTeamPreview(suggestion);
    }catch(e){
      if(request===teamsOperation.current&&epoch===actionEpoch.current&&
         version===detailRequestGeneration.current)
        setTeamsError(e instanceof Error?e.message:t('O jogo não permite gerar equipas neste momento.'));
    }finally{
      // A focus change invalidates UI results, not the in-flight POST.
      // No newer team operation can start until this request has settled.
      teamsInFlight.current=false;
      setTeamsBusy(false);
    }
  }
  function persistBalancedTeams(){
    if(!auth.token||!owner||!detail||!teamPreview||teamsInFlight.current||
       operationInFlight.current||removalInFlight.current||attendanceInFlight.current)return;
    const actorToken=auth.token,selectedPreview=teamPreview;
    const mode=!detail.teamBalanceSupported?'RANDOM':teamSource;
    const version=detailRequestGeneration.current,epoch=actionEpoch.current;
    // The server remains authoritative and rejects stale roster assignments.
    Alert.alert(t('Confirmar equipas?'),
      mode==='RANDOM'?t('O servidor vai guardar exatamente as equipas sorteadas, se a lista de participantes não tiver mudado.'):t('O servidor voltará a calcular as equipas com os participantes atuais antes de guardar.'),
      [{text:t('Voltar'),style:'cancel'},{text:t('Confirmar equipas'),onPress:()=>{
        if(teamsInFlight.current||operationInFlight.current||removalInFlight.current||
           attendanceInFlight.current||version!==detailRequestGeneration.current||
           epoch!==actionEpoch.current)return;
        teamsInFlight.current=true;
        const request=++teamsOperation.current;
        setTeamsBusy(true);setTeamsError('');setTeamsMessage('');
        void confirmSessionTeams(id,actorToken,mode,selectedPreview)
          .then(async result=>{
            if(request!==teamsOperation.current||epoch!==actionEpoch.current||
               version!==detailRequestGeneration.current)return;
            const refreshed=await load();
            if(request!==teamsOperation.current||epoch!==actionEpoch.current)return;
            if(refreshed&&isOrganizer(refreshed,auth.username)){
              setTeamPreview(result);
              setTeamsMessage(t('Equipas confirmadas pelo servidor.'));setTeamsOpen(false);setTeamPreview(null);
            }else{
              // The POST was acknowledged. A later refresh failure or changed
              // permission must not be presented as a failed confirmation.
              setTeamsMessage(t('O servidor confirmou as equipas, mas não foi possível validar a atualização do jogo. Atualiza o estado antes de fazer outra alteração.'));
            }
          })
          .catch(()=>{
            if(request!==teamsOperation.current||epoch!==actionEpoch.current||
               version!==detailRequestGeneration.current)return;
            setTeamPreview(null);
            setTeamsError(t('Não foi possível confirmar o resultado. Atualiza o jogo antes de repetir.'));
          })
          .finally(()=>{
            // The existing request owns the lock until it settles, even
            // if focus changed while the server was processing the POST.
            teamsInFlight.current=false;
            setTeamsBusy(false);
          });
      }}]);
  }
  const renderTeam=(title:string,players:SessionTeamPlayer[],score:number)=>
    <View style={styles.teamPanel}>
      <Text style={styles.teamHeading}>{title}{(teamSource==='RANDOM'||!detail?.teamBalanceSupported)?'':' · '+t('Pontuação estimada {score}',{score:score.toFixed(1)})}</Text>
      {players.map((p,index)=><View key={p.username+':'+index} style={{gap:1}}>
        <Text style={styles.teamPlayerName}>{p.displayName||p.username}</Text>
        {!p.guest?<Text style={styles.teamPlayerHandle}>@{p.username}</Text>:null}
      </View>)}
    </View>;
  const saveMeetingPoint=()=>{
    if(!auth.token||!owner||!detail||busy)return;
    if(meetingDraft.length>240||/[\\r\\n\\x00-\\x1f\\x7f]/.test(meetingDraft)){
      setError(t('As instruções devem ter uma única linha com até 240 caracteres.'));return;
    }
    Alert.alert(t('Atualizar ponto de encontro?'),
      t('Esta alteração será visível aos participantes autorizados.'),
      [{text:t('Voltar'),style:'cancel'},{text:t('Guardar'),onPress:()=>{
        void perform(()=>updateSessionMeetingPoint(id,auth.token!,meetingDraft),
          t('Instruções do ponto de encontro atualizadas.'));
        setEditMeetingPoint(false);
      }}]);
  };
  const saveExternalCount=()=>{
    if(!auth.token||!owner||!detail||busy)return;
    const raw=externalDraft.trim();
    if(!/^(0|[1-9]\\d?)$/.test(raw)||Number(raw)>99){
      setError(t('Indica um número inteiro de 0 a 99.'));return;
    }
    Alert.alert(t('Atualizar confirmações externas?'),
      t('Confirma o número de jogadores já confirmados fora da aplicação.'),
      [{text:t('Voltar'),style:'cancel'},{text:t('Guardar'),onPress:()=>{
        void perform(()=>updateSessionExternalConfirmations(id,auth.token!,Number(raw)),
          t('Jogadores externos atualizados.'));
        setEditExternalCount(false);
      }}]);
  };
  const openAt=detail?.registrationOpensAt&&Number.isFinite(Date.parse(detail.registrationOpensAt))?
    formatDate(detail.registrationOpensAt):null;

  /** Organiser: someone left (e.g. the WhatsApp poll); asks first, then takes them out of the game. */
  function removePlayer(key:string,name:string){
    if(!auth.token)return;
    const token=auth.token,targetId=Number(key.slice(1)),guest=key.startsWith('g');
    Alert.alert(t('Remover {name}?',{name}),t('Sai do jogo e a vaga fica livre.'),[
      {text:t('Cancelar'),style:'cancel'},
      {text:t('Remover'),style:'destructive',onPress:()=>{
        void (guest?cancelSessionGuest(id,targetId,token):removeSessionParticipant(id,targetId,token))
          .then(()=>load()).catch(e=>Alert.alert(t('Não foi possível remover'),e instanceof Error?e.message:''));
      }}]);
  }
  /** The teams page (game + both teams, no account needed) shared on WhatsApp or any app. */
  async function shareTeams(){
    if(!auth.token||!detail)return;
    try{
      const link=await shareSessionTeams(id,auth.token);
      const when=detail.gameDate?new Date(detail.gameDate).toLocaleString('pt-PT',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
      const url='https://jynlosports.com'+link.path;
      await Share.share({message:url});
    }catch(e){Alert.alert(t('Não foi possível partilhar as equipas'),e instanceof Error?e.message:'');}
  }
  // Teams editor and confirmed teams: in «Gerir jogo» and on their own screen («Fazer equipas»).
  const teamsPanels=<>
      {auth.token&&owner&&detail&&(detail.status==='OPEN'||detail.status==='FULL')&&Date.parse(detail.gameDate||'')>Date.now()&&
        detail.participantCount>=4&&(detail.communityId || (
          detail.playFormat !== 'INDIVIDUAL' &&
          ['Andebol','Basebol','Basquetebol','Basquetebol 3x3','Corfebol','Cricket','Curling',
           'Flag Football','Futebol','Futebol Americano','Futsal','Hóquei','Hóquei em Campo',
           'Hóquei em Patins','Hóquei no Gelo','Lacrosse','Polo Aquático','Rugby',
           'Rugby Sevens','Softbol','Voleibol','Voleibol de Praia'].includes(detail.sport) &&
          detail.maxParticipants >= 4 && detail.maxParticipants % 2 === 0 &&
          (detail.sport !== 'Basquetebol 3x3' || detail.maxParticipants === 6) &&
          (detail.sport !== 'Rugby Sevens' || detail.maxParticipants === 14) &&
          (detail.sport !== 'Voleibol de Praia' || detail.maxParticipants === 4)
        ))?<View style={styles.panel}>
        <Eyebrow>{t('EQUIPAS')}</Eyebrow>
        {!hasConfirmedTeams&&detail.participantCount>=detail.maxParticipants?<Text style={styles.hint}>{t('As vagas estão preenchidas. Forma as duas equipas e partilha-as no grupo.')}</Text>:null}
        {detail.participantCount<detail.maxParticipants?<Text style={styles.hint}>{t('Ainda faltam {a}. Quem entrar depois fica sem equipa até voltares a fazer as equipas.',{a:detail.maxParticipants-detail.participantCount})}</Text>:null}
        {!teamsOpen?<Button secondary={hasConfirmedTeams} title={hasConfirmedTeams?t('Alterar equipas'):t('Formar equipas')} onPress={()=>setTeamsOpen(true)}/>:<View style={styles.editor}>
          <Text style={styles.hint}>{t('A Jynlo divide os jogadores com base nos resultados anteriores do grupo. Também podes sortear equipas aleatórias. Só fica guardado quando confirmares.')}</Text>
          {detail.teamBalanceSupported?
          <Button title={t('Equilibrar equipas')} secondary={teamSource!=='AUTO'} disabled={teamsBusy}
            onPress={()=>{setTeamSource('AUTO');setTeamPreview(null);setTeamsMessage('');setTeamsError('');}}/>:null}
          {detail.teamBalanceSupported?
          <Button title={t('Top {a} vs Bottom {b}',{a:Math.floor((detail.maxParticipants||10)/2),b:(detail.maxParticipants||10)-Math.floor((detail.maxParticipants||10)/2)})}
            secondary={teamSource!=='TOP_BOTTOM'} disabled={teamsBusy}
            onPress={()=>{setTeamSource('TOP_BOTTOM');setTeamPreview(null);setTeamsMessage('');setTeamsError('');}}/>:null}
          <Button title={t('Equipas aleatórias')} secondary={teamSource!=='RANDOM'} disabled={teamsBusy}
            onPress={()=>{setTeamSource('RANDOM');setTeamPreview(null);setTeamsMessage('');setTeamsError('');}}/>
          <Button title={teamsBusy?t('A calcular…'):(!detail.teamBalanceSupported||teamSource==='RANDOM')?t('Sortear equipas'):t('Pré-visualizar equipas')} disabled={teamsBusy||busy}
            onPress={()=>{void previewBalancedTeams();}}/>
          {teamsError?<Message tone="error">{teamsError}</Message>:null}
          {teamsMessage?<Message>{teamsMessage}</Message>:null}
          {teamPreview?<View style={styles.editor}>
            <Text style={styles.hint}>{(teamSource==='RANDOM'||!detail.teamBalanceSupported)?t('Sorteio sem classificação. Confirma para guardar estas equipas para todos os participantes.'):t('{n} de {total} jogadores com estatísticas.',{n:teamPreview.playersWithStats,total:teamPreview.totalPlayers})}</Text>
            <View style={styles.versus}>
              {renderTeam(t('Equipa A'),teamPreview.teamA,teamPreview.teamAScore)}
              {renderTeam(t('Equipa B'),teamPreview.teamB,teamPreview.teamBScore)}
            </View>
            {(teamSource==='RANDOM'||!detail.teamBalanceSupported)?<Button secondary title={t('Sortear novamente')} disabled={teamsBusy||busy} onPress={()=>{void previewBalancedTeams();}}/>:null}
            <Button title={t('Confirmar distribuição de equipas')} disabled={teamsBusy||busy} onPress={persistBalancedTeams}/>
          </View>:null}
        </View>}
      </View>:null}
      {detail&&canViewRoster(detail,auth.username)&&!rosterError&&hasConfirmedTeams?<View style={styles.panel}>
        <Eyebrow>{t('EQUIPAS CONFIRMADAS')}</Eyebrow>
        <View style={styles.versus}>
          {(['A','B'] as const).map((team,index)=>[index===1?<View key="vs" style={styles.vsDivider}><Text style={styles.vsText}>{t('vs')}</Text></View>:null,
          <View key={team} style={[styles.confirmedTeamCard,team==='B'&&styles.confirmedTeamCardB]}>
            <View style={styles.teamTop}>
              <Text maxFontSizeMultiplier={1.2} style={[styles.teamLetter,team==='B'&&styles.teamLetterB]}>{team}</Text>
              <Text style={styles.teamCount}>{(confirmedTeams[team].length+guestsIn(team).length)===1?t('1 jogador'):t('{n} jogadores',{n:confirmedTeams[team].length+guestsIn(team).length})}</Text>
            </View>
            {confirmedTeams[team].length?confirmedTeams[team].map(player=>{
              const me=player.username.toLowerCase()===auth.username?.toLowerCase();
              return <Pressable key={player.id} accessibilityRole="link" accessibilityLabel={(player.displayName||player.username)+(me?' · '+t('Tu'):'')} style={styles.confirmedTeamPlayer}
                onPress={()=>router.push({pathname:'/social/[username]',params:{username:player.username}})}>
                <ParticipantAvatar participant={player}/><Text numberOfLines={1} style={[styles.confirmedTeamName,me&&styles.confirmedTeamMe]}>{me?t('Tu'):(player.displayName||player.username)}</Text>
              </Pressable>;}):null}
            {/* Players without an account are in the teams too («Sem conta»), same as the summary. */}
            {guestsIn(team).map(g=><View key={'guest-'+g.id} accessibilityLabel={g.name+' · '+t('Sem conta')} style={styles.confirmedTeamPlayer}>
              <View style={styles.avatar}><Text style={styles.avatarLetter}>{g.name.slice(0,1).toUpperCase()||'J'}</Text></View>
              <Text numberOfLines={1} style={styles.confirmedTeamName}>{g.name}</Text>
            </View>)}
            {!confirmedTeams[team].length&&!guestsIn(team).length?<Text style={styles.hint}>{t('Sem jogadores atribuídos.')}</Text>:null}
          </View>])}
        </View>
        {owner&&auth.token?<Button secondary title={t('Partilhar equipas no WhatsApp')} disabled={busy} onPress={()=>{void shareTeams();}}/>:null}
        {confirmedTeams.unassigned.length>0?<Text style={styles.hint}>{t('{n} jogadores ainda sem equipa atribuída.',{n:confirmedTeams.unassigned.length})}</Text>:null}
      </View>:null}
  </>;
  return <Page focus={{ref:paymentsRef,key:params.pagamento==='1'?'payments-'+String(params.id):null}}>
    <DemoBanner/>
    {loading?<Loader/>:null}
    {error?<Message tone="error">{error}</Message>:null}
    {!manage&&feedback?<Message>{feedback}</Message>:null}
     {guestInvite&&guestToken?<View style={styles.guestInvitePanel}>
       <Text style={styles.panelHeading}>{t('Foste convidado para este jogo')}</Text>
       <Text style={styles.hint}>{t('Confirma a presença só com o teu nome, ou inicia sessão se já tens conta.')}</Text>
       <Button secondary title={t('Iniciar sessão')} onPress={()=>router.push({pathname:'/login',params:{redirect:`/sessions/${id}?guest=${guestToken}`}})}/>
     </View>:null}
    {guestToken&&!auth.token&&!loading&&Number.isSafeInteger(id)&&id>0?<GuestPayPick sessionId={id} inviteToken={guestToken}/>:null}
    {guestToken&&!auth.token&&!loading&&Number.isSafeInteger(id)&&id>0?<GuestSessionRSVP sessionId={id} guestToken={guestToken} onConfirmed={()=>void load()}/>:null}
    {detail&&!loading&&!manage&&!guestInvite?<SessionSummaryView detail={detail} participants={participants}
      guests={confirmedGuests} waitlist={waitlistEntries} owner={owner} token={auth.token}
      onManage={next=>{
        // Opened from an invitation link: «Participar» uses the invitation, as one single button.
        if(next==='join'&&invitedJoin){joinWithGuestInvitation();return;}
        // An ordinary open game: «Participar» joins right away (no second «Confirmar presença» screen).
        if(next==='join'&&auth.token&&action.kind==='JOIN'){join();return;}
        setTeamsOnly(next==='teams');setManage(true);if(next==='teams')setTeamsOpen(true);}}
      joinBusy={busy}
      joinFooter={invitedJoin?<Pressable accessibilityRole="button" disabled={busy} onPress={switchInvitedPerson} hitSlop={8}>
        <Text style={styles.switchLink}>{auth.username?t('Não és @{u}? Inscrever outra pessoa',{u:auth.username}):t('Não és tu? Inscrever outra pessoa')}</Text>
      </Pressable>:undefined} onShare={share} onShareTeams={owner?()=>void shareTeams():undefined} onRemovePlayer={owner?removePlayer:undefined} onCancel={owner?cancel:undefined}
      onAdminWithdraw={isAdmin&&!owner?withdraw:undefined}/>:null}
    {/* After the game: someone who came by invitation may ask to join the community (never automatic). */}
    {detail&&!loading&&!manage&&!guestInvite&&detail.joined&&!owner&&auth.token&&auth.username&&detail.status!=='CANCELLED'&&
      typeof detail.gameDate==='string'&&Date.parse(detail.gameDate)<=Date.now()?
      <PostGameCommunities sessionId={id} token={auth.token} username={auth.username}/>:null}
    {s&&!loading&&manage&&teamsOnly&&detail&&!guestInvite?<>
      <Pressable accessibilityRole="button" onPress={()=>{setTeamsOnly(false);setManage(false);}} style={{alignSelf:'flex-start'}}>
        <Text style={styles.communityLink}>← {t('Resumo do jogo')}</Text></Pressable>
      <Text maxFontSizeMultiplier={1.3} style={styles.title}>{t('Equipas')}</Text>
      {teamsPanels}
      <Pressable accessibilityRole="button" onPress={()=>setTeamsOnly(false)} style={{alignSelf:'flex-start'}}>
        <Text style={styles.communityLink}>{t('Mais opções do jogo')} →</Text></Pressable>
    </>:null}
    {s&&!loading&&(manage||guestInvite||!detail)&&!(manage&&teamsOnly&&detail&&!guestInvite)?<>
      {detail&&!guestInvite?<Pressable accessibilityRole="button" onPress={()=>setManage(false)} style={{alignSelf:'flex-start'}}>
        <Text style={styles.communityLink}>← {t('Resumo do jogo')}</Text></Pressable>:null}
      <View style={styles.hero}>
        {sessionPhoto?<><Pressable accessibilityRole="imagebutton" style={{width:'100%'}} accessibilityLabel={t('Ampliar fotografia')} onPress={()=>setZoomPhoto({uris:[sessionPhoto],index:0})}><Image source={{uri:sessionPhoto}} style={styles.sessionPhoto} accessibilityLabel={t('Fotografia do jogo')}/></Pressable><PostImageLightbox photos={zoomPhoto} onClose={()=>setZoomPhoto(null)}/></>:null}
        <View style={styles.top}><SportIcon sport={s.sport} size={40}/>
          <Badge text={sessionParticipationLabel({...s,status:s.status||'UNKNOWN',joined:detail?.joined===true,waitlisted:detail?.waitlisted===true})==='Aberta'?t('{n} vagas',{n:spots}):t(sessionParticipationLabel({...s,status:s.status||'UNKNOWN',joined:detail?.joined===true,waitlisted:detail?.waitlisted===true}))}/></View>
        <Text maxFontSizeMultiplier={1.3} style={styles.title}>{sportName(s.sport)||t('Jogo')}</Text>
        <View style={{flexDirection:'row',alignItems:'center',gap:5}}><JynloIcon name="location" color={C.muted} size={16}/><Text style={styles.city}>{s.city||t('Local a confirmar')}</Text></View>
        {detail?<Text style={styles.levelLine}><Glyph name="speedometer-outline" size={14}/> {levelLabel(detail.skillLevel)}</Text>:null}
        {detail?.communityId&&Number.isSafeInteger(detail.communityId)&&detail.communityId>0?
          <Pressable accessibilityRole="button" onPress={()=>router.push({pathname:'/communities/[id]',params:{id:String(detail.communityId)}})}>
            <View style={{flexDirection:'row',alignItems:'center',gap:6}}><JynloIcon name="community" size={17} color={C.mint}/><Text style={styles.communityLink}>{t('Abrir comunidade associada')}</Text><JynloIcon name="chevron-right" size={16} color={C.mint}/></View>
          </Pressable>:null}
        {detail?.audience==='COMMUNITY_ONLY'?<Text style={styles.hint}>{t('Jogo reservado a membros da comunidade.')}</Text>:null}
      </View>
      <View style={styles.infoGrid}>
        <View style={styles.info}><Text style={styles.label}>{t('DATA E HORA')}</Text><Text style={styles.value}>{formatDate(s.gameDate)}</Text></View>
        <View style={styles.info}><Text style={styles.label}>{t('VALOR')}</Text><Text style={styles.value}>{money(s.priceAmount)}</Text>
         {Number(s.priceAmount)>0&&detail?.paymentMethod==='MBWAY'?<Text style={styles.hint}>{t('MB WAY ao organizador')}</Text>
          :Number(s.priceAmount)>0&&detail?.paymentMethod==='IN_PERSON'?<Text style={styles.hint}>{t('Em mão, no dia')}</Text>
          :Number(s.priceAmount)>0&&detail?.paymentMethod==='TRANSFER'?<Text style={styles.hint}>{t('Transferência ao organizador')}</Text>:null}</View>
        <View style={styles.info}><Text style={styles.label}>{t('PARTICIPANTES')}</Text><Text style={styles.value}>{s.participantCount??'—'}/{s.maxParticipants??'—'}</Text></View>
        <View style={styles.info}><Text style={styles.label}>{t('ESTADO')}</Text><Text style={styles.value}>{sessionParticipationLabel({status:s.status||'UNKNOWN',gameDate:s.gameDate,joined:false,waitlisted:false})}</Text></View>
      </View>
      {minimum?<View style={styles.panel}>
        <View style={styles.minimumHeading}>
          <Eyebrow>{t('MÍNIMO DE JOGADORES')}</Eyebrow>
          <Text style={styles.minimumCount}>{minimum.count}/{minimum.required}</Text>
        </View>
        <View style={styles.minimumTrack}><View style={[styles.minimumFill,{width:`${minimum.percent}%` as `${number}%`}]}/></View>
        <Text style={styles.hint}>{minimum.missing===0?t('Mínimo de jogadores atingido.'):(minimum.missing===1?t('Falta 1 inscrição para atingir o mínimo.'):t('Faltam {n} inscrições para atingir o mínimo.',{n:minimum.missing}))}</Text>
      </View>:null}
      {auth.token&&detail&&(owner||detail.joined)&&
        s.status!=='CANCELLED'&&s.status!=='COMPLETED'&&
        typeof s.gameDate==='string'&&Number.isFinite(Date.parse(s.gameDate))&&Date.parse(s.gameDate)>Date.now()?
        <View style={styles.panel}>
         <Pressable accessibilityRole="button" accessibilityLabel={showSessionChat?t('Fechar chat do jogo'):t('Abrir chat do jogo')}
           accessibilityState={{expanded:showSessionChat}} onPress={()=>setShowSessionChat(open=>!open)}
           style={styles.chatDisclosure}>
          <View style={{flex:1,gap:4}}>
           <Text style={styles.panelHeading}>{t('Chat do jogo')}</Text>
           <Text style={styles.hint}>{t('Mensagens dos participantes confirmados · atualização em tempo real')}</Text>
          </View>
          <Text maxFontSizeMultiplier={1.3} style={styles.chatDisclosureSymbol}>{showSessionChat?'−':'+'}</Text>
         </Pressable>
         {showSessionChat?<SessionChatPanel embedded organizer={owner}/>:null}
        </View>:null}
      {detail&&auth.token&&(owner||detail.joined)&&s.status!=='CANCELLED'?
        <SessionCourtBooking sessionId={id} token={auth.token} venueId={detail.venue?.id??null}
          past={typeof detail.gameDate==='string'&&Date.parse(detail.gameDate)<=Date.now()}/>:null}
      {!detail&&preview&&preview.approxLatitude!=null&&preview.approxLongitude!=null?<SessionZoneMiniMap latitude={preview.approxLatitude} longitude={preview.approxLongitude}/>:null}
      {detail?<SessionLocationPanel session={detail} token={auth.token}
         canEdit={owner} onSaved={updated=>{setDetail(updated);setFeedback(t('Localização Google Maps atualizada.'));}}/>:null}
      {detail&&auth.token&&(owner||detail.joined)&&s.status!=='CANCELLED'&&
        typeof s.gameDate==='string'&&Number.isFinite(Date.parse(s.gameDate))&&Date.parse(s.gameDate)<=Date.now()?
        <SessionOfficialResultCard sessionId={id} token={auth.token} game={detail}/>:null}
      {detail&&detail.status!=='CANCELLED'&&typeof detail.gameDate==='string'&&Date.parse(detail.gameDate)<=Date.now()&&detail.joined&&!owner&&auth.token&&auth.username?
        <PostGameCommunities sessionId={id} token={auth.token} username={auth.username}/>:null}
      {/* Memories only once the game has happened: before it there is nothing to add. */}
      {detail&&auth.token&&detail.canSharePublicly===true&&s.status!=='CANCELLED'&&
        typeof s.gameDate==='string'&&Number.isFinite(Date.parse(s.gameDate))&&Date.parse(s.gameDate)<=Date.now()?
        <SessionMemoriesPanel sessionId={id} token={auth.token}
          canSharePublicly={true} completed
          canPublish={owner||detail.joined}/>:null}
      {feedback?<Message>{feedback}</Message>:null}
      {detail?.status==='CANCELLED'?<View style={styles.panel}>
        <Text style={styles.cancelledHeading}>{t('×  Jogo cancelado')}</Text>
        <Text style={styles.hint}>{t('O jogo foi cancelado e já não aceita novas inscrições.')}</Text>
        {owner?<Text style={styles.hint}>{t('A Jynlo envia automaticamente o aviso aos participantes inscritos e em lista de espera, conforme as suas preferências. Convidados externos devem ser informados pelo canal utilizado.')}</Text>:null}
        {cancelledShareText?<View style={{gap:10}}>
          <Text selectable style={styles.hint}>{cancelledShareText}</Text>
          <Button secondary title={t('Partilhar aviso de cancelamento')}
            onPress={()=>{void Share.share({message:cancelledShareText}).catch(()=>
              setFeedback(t('Não foi possível partilhar o aviso. Podes copiar o texto apresentado.')));}}/>
        </View>:null}
      </View>:null}

      {detail?.joined&&!owner&&!['CANCELLED','COMPLETED'].includes(s.status||'')&&Date.parse(s.gameDate||'')>Date.now()?<Message>{t('✓ Estás inscrito.')}</Message>:null}
      {auth.token&&detail&&(owner||detail.joined)&&Number.isSafeInteger(id)&&id>0?<MvpVoteCard token={auth.token} sessionId={id}/>:null}
      {auth.token&&detail&&(owner||detail.joined)&&Number(s.priceAmount)>0&&Number.isSafeInteger(id)&&id>0
       ?<View ref={paymentsRef} collapsable={false}><SessionPaymentsPanel sessionId={id} token={auth.token}/></View>:null}
      {detail?.waitlisted?<Message>{detail.waitlistPosition?t('Estás na lista de espera · posição {n}.',{n:detail.waitlistPosition}):t('Estás na lista de espera.')}</Message>:null}
      {/* Signed in, opened from the organiser's link, but the game is not visible yet (members only): the link itself lets them confirm. */}
      {auth.token&&!detail&&invitedJoin&&['OPEN','FULL'].includes(s.status||'')?<View style={styles.panel}>
        <Text style={styles.panelHeading}>{t('Foste convidado para este jogo')}</Text>
        <Button title={busy?t('A processar…'):t('Confirmar presença')} disabled={busy||loading} onPress={joinWithGuestInvitation}/>
        <Pressable accessibilityRole="button" disabled={busy} onPress={switchInvitedPerson} hitSlop={8}>
          <Text style={styles.switchLink}>{auth.username?t('Não és @{u}? Inscrever outra pessoa',{u:auth.username}):t('Não és tu? Inscrever outra pessoa')}</Text>
        </Pressable>
      </View>:null}
      {!auth.token&&['OPEN','FULL'].includes(s.status||'')?<Button title={t('Entrar para participar')} onPress={()=>router.push({pathname:'/login',params:{redirect:`/sessions/${id}`}})}/>:null}
      {!auth.token&&['CANCELLED','COMPLETED'].includes(s.status||'')?<Message>{t('Este jogo terminou ou foi cancelado. Podes continuar a explorar outros jogos públicos.')}</Message>:null}
      {auth.token&&detail&&['JOIN','WAITLIST','PASSWORD'].includes(action.kind)?<View style={styles.panel}>
        {detail.privateGame&&invitedJoin?<Button title={busy?t('A processar…'):action.label} disabled={busy||loading} onPress={joinWithGuestInvitation}/>
        :detail.privateGame?<>
          <Text style={styles.hint}>{t('Este jogo é só por convite. Pede o link de convite ao organizador.')}</Text>
          {legacyPasswordOpen?<TextInput value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none"
            style={styles.input} placeholder={t('Palavra-passe do jogo')} placeholderTextColor={C.muted}/>
          :<Pressable accessibilityRole="button" onPress={()=>setLegacyPasswordOpen(true)}><Text style={styles.hint}>{t('Recebeste uma palavra-passe? Usa-a aqui.')}</Text></Pressable>}
        </>:null}
        <UnpaidJoinGuard sessionId={id} active={action.kind==='JOIN'||action.kind==='WAITLIST'}/>
        {!detail.privateGame||(legacyPasswordOpen&&!invitedJoin)?<Button title={busy?t('A processar…'):action.label} disabled={busy||loading||(detail.privateGame&&!password.trim())} onPress={join}/>:null}
        {action.kind==='WAITLIST'?<Text style={styles.hint}>{t('Não há vagas neste momento. O servidor confirma se é possível entrar em espera.')}</Text>:null}
        {detail.registrationOpeningMode==='MANUAL'?<Text style={styles.hint}>{t('A abertura manual das inscrições é controlada pelo organizador.')}</Text>:null}
      </View>:null}
      {auth.token&&detail&&action.kind==='SCHEDULED'?<Message>{openAt?t('Inscrições programadas para {when}.',{when:openAt}):t('Inscrições programadas.')}</Message>:null}
      {auth.token&&detail&&action.kind==='CLOSED'&&!owner?<Message>{t('Não é possível participar neste momento.')}</Message>:null}
      {auth.token&&owner&&communityGame&&detail&&['OPEN','FULL'].includes(detail.status||'')&&Date.parse(detail.gameDate||'')>Date.now()
       ?<Message>{detail.joined?t('Organizas e jogas. Se afinal não puderes jogar, sais da lista e o jogo continua.')
         :t('Organizas sem ocupar lugar. Se quiseres jogar, entra na lista.')}</Message>:null}
      {auth.token&&detail&&canLeave(detail)&&(!owner||communityGame)?<Button danger title={owner?t('Sair da lista'):t('Cancelar a minha presença')} disabled={busy} onPress={leave}/>:null}
      {auth.token&&owner&&detail?.problemType?<Message>{t('Problema já reportado:')} {t(PROBLEM_LABELS[detail.problemType])}{detail.problemDetails?' · '+detail.problemDetails:''}</Message>:null}
      {auth.token&&owner&&detail&&!detail.problemType&&(detail.status==='OPEN'||detail.status==='FULL')
        &&Number.isFinite(Date.parse(detail.gameDate))&&Date.parse(detail.gameDate)<=Date.now()?<View style={styles.panel}>
        <Eyebrow>{t('CORREU ALGUMA COISA MAL?')}</Eyebrow>
        <Text style={styles.hint}>{t('Só o organizador vê isto. Se o jogo não aconteceu, o jogo é cancelado e não conta para presenças nem classificações.')}</Text>
        <View style={styles.levelRow}>
         {(['NOT_OCCURRED','VENUE_PROBLEM','OTHER'] as const).map(type=><Pressable key={type} accessibilityRole="radio"
           accessibilityState={{checked:problemType===type,disabled:busy}} disabled={busy} onPress={()=>setProblemType(type)}
           style={[styles.levelChip,problemType===type&&styles.levelChipSelected]}>
           <Text style={[styles.levelChipText,problemType===type&&styles.levelChipTextSelected]}>{t(PROBLEM_LABELS[type])}</Text>
          </Pressable>)}
        </View>
        {problemType?<TextInput style={styles.input} value={problemNote} onChangeText={setProblemNote} maxLength={500} editable={!busy}
          placeholder={problemType==='OTHER'?t('Explica o que aconteceu (obrigatório)'):t('Detalhes (opcional)')} placeholderTextColor={C.muted}
          accessibilityLabel={t('Detalhes do problema')}/>:null}
        {problemType?<Button danger={problemType==='NOT_OCCURRED'} title={busy?t('A enviar…'):problemType==='NOT_OCCURRED'?t('Confirmar que o jogo não aconteceu'):t('Reportar problema')}
          disabled={busy} onPress={()=>{
           const type=problemType,note=problemNote,token=auth.token!;
           const send=()=>{void perform(async()=>{await reportSessionProblem(id,token,type,note);setProblemType(null);setProblemNote('');},
             type==='NOT_OCCURRED'?t('Registado: o jogo não aconteceu. O jogo foi cancelado.'):t('Problema reportado.'));};
           if(type!=='NOT_OCCURRED'){send();return;}
           Alert.alert(t('O jogo não aconteceu?'),t('O jogo é cancelado e não conta para presenças nem classificações. Não dá para desfazer.'),[
            {text:t('Voltar'),style:'cancel'},{text:t('Confirmar'),style:'destructive',onPress:send}]);
          }}/>:null}
      </View>:null}
      {auth.token&&owner&&detail&&(detail.status==='OPEN'||detail.status==='FULL')&&Date.parse(detail.gameDate||'')>Date.now()?<View style={styles.panel}>
        <Eyebrow>{t('FERRAMENTAS DO ORGANIZADOR')}</Eyebrow>
        <AccountsOnlyToggle sessionId={id}/>
        <View style={styles.autoFill}>
         <View style={{flex:1,gap:2}}>
          <Text style={styles.autoFillTitle}>{t('Procurar substitutos automaticamente')}</Text>
          <Text style={styles.hint}>{t('Se alguém sair e não houver lista de espera, a Jynlo avisa os teus contactos e a comunidade, e depois jogadores perto (só em jogos públicos). O primeiro a entrar fica com o lugar.')}</Text>
         </View>
         <Switch value={autoFill} disabled={autoFillBusy} accessibilityLabel={t('Procurar substitutos automaticamente')}
          onValueChange={value=>{const token=auth.token;if(!token)return;const before=autoFill;setAutoFillState(value);setAutoFillBusy(true);
           void setAutoFill(id,value,token).then(r=>setAutoFillState(r?.enabled??value)).catch(()=>setAutoFillState(before)).finally(()=>setAutoFillBusy(false));}}/>
        </View>
        <Button title={t('Editar dados do jogo')} secondary disabled={busy||loading}
          onPress={()=>router.push({pathname:'/sessions/[id]/edit',params:{id:String(id)}})}/>
        <Button title={t('Partilhar convite do jogo')} secondary onPress={share}/>
        <Button title={t('Jogar outra vez (copiar e convidar os mesmos)')} secondary disabled={busy||loading}
          onPress={()=>router.push({pathname:'/sessions/create',params:{repeatFrom:String(id),...(detail.communityId?{communityId:String(detail.communityId)}:{})}})}/>
        <Button title={adminToolsOpen?t('Ocultar ferramentas avançadas'):t('Mostrar ferramentas avançadas')} secondary onPress={()=>setAdminToolsOpen(open=>!open)}/>
        {adminToolsOpen?<View style={styles.editor}>
        {detail.registrationOpeningMode==='MANUAL'&&Number.isSafeInteger(id)&&id>0?<PreviousUnpaidWarning sessionId={id} token={auth.token}/>:null}
        {detail.registrationOpeningMode==='MANUAL'?<Button secondary title={t('Abrir inscrições')} disabled={busy} onPress={()=>{void perform(()=>openSessionRegistration(id,auth.token!),t('Inscrições abertas.'));}}/>:null}
        <Eyebrow>{t('NÍVEL DA SESSÃO')}</Eyebrow>
        <View style={styles.levelRow}>
         {sessionChoices().map(choice=>{const selected=(detail.skillLevel||'')===choice.value;
          return <Pressable key={choice.value||'all'} accessibilityRole="radio" accessibilityState={{checked:selected,disabled:busy}}
           disabled={busy||selected} style={[styles.levelChip,selected&&styles.levelChipSelected]}
           onPress={()=>{void perform(()=>updateSessionSkillLevel(id,auth.token!,choice.value||null),t('Nível atualizado: {level}.',{level:choice.label}));}}>
           <Text style={[styles.levelChipText,selected&&styles.levelChipTextSelected]}>{choice.label}</Text>
          </Pressable>;})}
        </View>
        <Eyebrow>{t('INSTRUÇÕES DE CHEGADA')}</Eyebrow>
        {!editMeetingPoint?<Button secondary title={t('Editar ponto de encontro')} disabled={busy}
          onPress={()=>{setMeetingDraft(detail.meetingPointInstructions||'');setEditMeetingPoint(true);}}/>:
         <View style={styles.editor}>
          <Text style={styles.hint}>{t('Nota de chegada para participantes autorizados (máximo 240 caracteres).')}</Text>
          <TextInput style={styles.input} value={meetingDraft} onChangeText={setMeetingDraft}
            maxLength={240} multiline={false} editable={!busy} accessibilityLabel={t('Instruções do ponto de encontro')}
            placeholder={t('Porta, entrada ou referência para encontrar o grupo')} placeholderTextColor={C.muted}/>
          <Button title={t('Guardar ponto de encontro')} disabled={busy} onPress={saveMeetingPoint}/>
          <Button secondary title={t('Cancelar edição')} disabled={busy} onPress={()=>setEditMeetingPoint(false)}/>
         </View>}
        <Eyebrow>{t('JOGADORES JÁ CONFIRMADOS FORA DA APP')}</Eyebrow>
        <Text style={styles.hint}>{t('Confirmados externos: {n}',{n:detail.externalConfirmedParticipants??0})}</Text>
        {!editExternalCount?<Button secondary title={t('Atualizar jogadores externos')} disabled={busy}
          onPress={()=>{setExternalDraft(String(detail.externalConfirmedParticipants??0));setEditExternalCount(true);}}/>:
         <View style={styles.editor}>
          <TextInput style={styles.input} value={externalDraft} onChangeText={setExternalDraft}
            maxLength={2} keyboardType="number-pad" editable={!busy}
            accessibilityLabel={t('Número de jogadores confirmados externamente')}
            placeholder={t('0 a 99')} placeholderTextColor={C.muted}/>
          <Button title={t('Guardar número de jogadores')} disabled={busy} onPress={saveExternalCount}/>
          <Button secondary title={t('Cancelar edição')} disabled={busy} onPress={()=>setEditExternalCount(false)}/>
         </View>}
        <Text style={styles.hint}>{t('Convidar participantes')}</Text>
        <Text style={styles.hint}>{t('Partilha a ligação com quem ainda não tem a aplicação. O acesso e a confirmação de presença seguem as regras do jogo na web.')}</Text>
        <Text style={styles.hint}>{t('Ou convida diretamente alguém com conta Jynlo:')}</Text>
        <TextInput style={styles.input} value={inviteUsername} onChangeText={setInviteUsername}
          autoCapitalize="none" autoCorrect={false} placeholder={t('Nome de utilizador')} placeholderTextColor={C.muted}/>
        <Button title={t('Enviar convite')} disabled={busy||!inviteUsername.trim()} onPress={sendInvite}/>
        <Button danger title={t('Cancelar este jogo')} disabled={busy} onPress={cancel}/>
        </View>:null}
      </View>:null}
      {isAdmin&&!owner&&detail&&(detail.status==='OPEN'||detail.status==='FULL')?<View style={styles.panel}>
        <Eyebrow>{t('ADMINISTRAÇÃO')}</Eyebrow>
        <Button danger title={t('Retirar jogo')} disabled={busy} onPress={withdraw}/>
      </View>:null}
      {auth.token&&detail&&owner&&detail.status!=='CANCELLED'&&
        typeof detail.gameDate==='string'&&Number.isFinite(Date.parse(detail.gameDate))&&Date.parse(detail.gameDate)<Date.now()?
        <View style={styles.panel}>
          <Eyebrow>{t('DEPOIS DO JOGO')}</Eyebrow>
          <Text style={styles.hint}>{detail.communityId
            ?t('Regista o resultado para a classificação, confirma quem pagou e marca já o próximo.')
            :t('Correu bem? Marca o próximo com as mesmas definições e convida os mesmos jogadores.')}</Text>
          {detail.communityId&&gameResultFormat(detail.sport)!=='none'?<Button title={t('Registar resultado do jogo')}
            onPress={()=>router.push({pathname:'/sessions/[id]/result',params:{id:String(id),communityId:String(detail.communityId),sport:detail.sport}})}/>:null}
          <Button title={t('Marcar o próximo jogo')} secondary disabled={busy||loading}
            onPress={()=>router.push({pathname:'/sessions/create',params:{repeatFrom:String(id),...(detail.communityId?{communityId:String(detail.communityId)}:{})}})}/>
          {detail.status==='COMPLETED'?<Button title={t('O jogo não se realizou')} secondary disabled={busy||loading} onPress={notPlayed}/>:null}
        </View>:null}
      {teamsPanels}
      {detail&&canViewRoster(detail,auth.username)?<View style={styles.panel}>
        {(()=>{const me=auth.username?.toLowerCase();const mine=me?participants.find(p=>p.username?.toLowerCase()===me&&(p.teamCode==='A'||p.teamCode==='B')):undefined;
          return mine?<Text testID="my-team" accessibilityRole="header" style={styles.myTeam}>{mine.teamCode==='A'?t('Ficaste na Equipa A'):t('Ficaste na Equipa B')}</Text>:null;})()}
        <Pressable accessibilityRole="button" accessibilityLabel={showParticipantRoster?t('Ocultar participantes do jogo'):t('Mostrar participantes do jogo')}
          accessibilityState={{expanded:showParticipantRoster}} onPress={()=>setShowParticipantRoster(open=>!open)} style={styles.rosterDisclosure}>
          <View style={{flex:1,gap:3}}>
           <Text style={styles.rosterTitle}>{t('Quem vai')}</Text>
           <Text style={styles.hint}>{rosterError?t('Lista por confirmar'):t('{count} participantes visíveis',{count:participants.length+confirmedGuests.length})}</Text>
           <FriendsGoing sessionId={id}/>
          </View>
          <Text maxFontSizeMultiplier={1.3} style={styles.chatDisclosureSymbol}>{showParticipantRoster?'−':'+'}</Text>
        </Pressable>
        {showParticipantRoster?<>
        {rosterError?<Text style={styles.rosterError}>{rosterError}</Text>:null}
        {rosterFeedback?<Message>{rosterFeedback}</Message>:null}
        {!rosterError&&participants.length===0?<Text style={styles.hint}>{t('Ainda não existem participantes visíveis nesta lista.')}</Text>:null}
        {participants.map(p=>{
          const attendance=rosterAttendanceLabel(p.attendanceStatus,detail.status);
          const openable=!!p.username&&!p.username.startsWith('guest:');
          return <View key={p.id} style={styles.member}>
            <Pressable accessibilityRole={openable?'link':undefined} disabled={!openable}
              accessibilityLabel={openable?t('Ver perfil de {user}',{user:p.username}):undefined}
              onPress={()=>router.push({pathname:'/social/[username]',params:{username:p.username}})}
              style={({pressed})=>[{flex:1,flexDirection:'row',alignItems:'center',gap:12},pressed&&{opacity:.7}]}>
            <ParticipantAvatar participant={p}/>
            <View style={styles.memberInfo}>
              <Text style={styles.memberName} numberOfLines={1}>{p.displayName&&p.displayName!==p.username&&!p.username.startsWith('guest:')?p.displayName:p.username}</Text>
              {p.displayName&&p.displayName!==p.username&&!p.username.startsWith('guest:')?<Text style={styles.memberStatus}>@{p.username}</Text>:null}
              {attendance?<Text style={styles.memberStatus}>{attendance}</Text>:null}
              {p.teamCode?<Text style={styles.memberStatus}>{t('Equipa {team}',{team:p.teamCode})}</Text>:null}
            </View>
            </Pressable>
            {p.username.toLowerCase()===auth.username?.toLowerCase()?<Text style={styles.memberYou}>{t('Tu')}</Text>:null}
            {auth.token&&!DEMO_MODE&&owner&&['OPEN','FULL'].includes(detail.status)&&
              p.username.toLowerCase()!==detail.creatorUsername?.toLowerCase()&&
              p.username.toLowerCase()!==auth.username?.toLowerCase()?
              <Pressable accessibilityRole="button" accessibilityLabel={t('Remover {user} do jogo',{user:p.username})}
                disabled={busy||loading||removingParticipantId!==null} onPress={()=>confirmRemoveParticipant(p)}
                style={({pressed})=>[styles.removePlayerButton,{opacity:pressed||removingParticipantId!==null?0.6:1}]}>
                <Text style={styles.removePlayerLabel}>{removingParticipantId===p.id?t('A remover…'):t('Remover')}</Text>
              </Pressable>:null}
            {auth.token&&!DEMO_MODE&&canManageFutureExclusion(auth.username,detail.creatorUsername,p.username)?
              <Pressable accessibilityRole="button" accessibilityLabel={t('Inscrições futuras de {user}',{user:p.username})}
                disabled={busy||loading} onPress={()=>setExclusionFor(p)} style={styles.futureButton}>
                <Text style={styles.futureLabel}>{t('Inscrições futuras')}</Text>
              </Pressable>:null}
          </View>;
        })}
        {confirmedGuests.map(g=><View key={'guest-'+g.id} style={styles.member}>
          <View style={{flex:1,flexDirection:'row',alignItems:'center',gap:12}}>
            <View style={styles.guestAvatar}><Text style={styles.guestAvatarText}>{(g.name||'?').charAt(0).toUpperCase()}</Text></View>
            <View style={styles.memberInfo}>
              <Text style={styles.memberName} numberOfLines={1}>{g.name}</Text>
              <Text style={styles.memberStatus}>{t('Sem conta')}{g.teamCode?' · '+t('Equipa {team}',{team:g.teamCode}):''}</Text>
            </View>
          </View>
        </View>)}
        {waitlistEntries.length>0?<View style={styles.waitlistBox}>
          <Text style={styles.waitlistTitle}>{t('Lista de espera ({n})',{n:waitlistEntries.length})}</Text>
          <Text style={styles.hint}>{t('Se alguém sair, a vaga passa automaticamente para o primeiro da lista.')}</Text>
          {waitlistEntries.map(w=><Text key={'w-'+w.position} style={styles.memberName} numberOfLines={1}>
            {w.position}. {w.username?'@'+w.username:w.name}{w.guest?' · '+t('Sem conta'):''}
          </Text>)}
        </View>:null}
        </>:null}
      </View>:null}
      {(detail?.joined||owner)&&detail&&detail.status!=='CANCELLED'?
        <AddToCalendarButton session={detail} exactAddress={safeExactAddress(detail,auth.username)} onError={setFeedback}/>:null}
      <Button title={t('Partilhar este jogo')} secondary onPress={share}/>
    </>:null}

    {auth.token&&owner?<FutureExclusionSheet sessionId={id} participant={exclusionFor} token={auth.token} onClose={()=>setExclusionFor(null)}/>:null}
  </Page>;
}
const styles=StyleSheet.create({
 autoFill:{flexDirection:'row',alignItems:'center',gap:12,padding:12,borderRadius:12,borderWidth:1,borderColor:C.border},
 autoFillTitle:{color:C.white,fontWeight:'800'},
  switchLink:{color:C.muted,fontSize:13,textAlign:'center',textDecorationLine:'underline',paddingTop:4},
 teamPlayerName:{color:C.white,fontSize:15,fontWeight:'800'},teamPlayerHandle:{color:C.muted,fontSize:12},
 levelLine:{color:C.mint,fontSize:13,fontWeight:'800'},
 levelRow:{flexDirection:'row',flexWrap:'wrap',gap:8},
 levelChip:{minHeight:40,paddingHorizontal:14,justifyContent:'center',borderRadius:20,borderWidth:1,borderColor:C.border,backgroundColor:C.surface2},
 levelChipSelected:{borderColor:C.mint,backgroundColor:C.mint},
 levelChipText:{color:C.white,fontWeight:'800',fontSize:13},levelChipTextSelected:{color:C.background},
 cancelledHeading:{color:tc('#ffb2bf'),fontSize:17,fontWeight:'800'},
  guestInvitePanel:{gap:10,padding:16,borderRadius:16,backgroundColor:C.surface},
   hero:{backgroundColor:tc('#092F3B'),borderRadius:24,padding:21,gap:13},
  sessionPhoto:{width:'100%',height:220,borderRadius:18,marginBottom:5},
  communityLink:{color:C.mint,fontSize:13,fontWeight:'800',paddingVertical:6},
  minimumHeading:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
  minimumCount:{color:C.white,fontSize:14,fontWeight:'900'},
  minimumTrack:{height:9,backgroundColor:C.surface2,borderRadius:8,overflow:'hidden'},
  minimumFill:{height:9,backgroundColor:C.mint,borderRadius:8},
  subtleHint:{color:C.muted,fontSize:12,lineHeight:19},
  venueName:{color:C.mint,fontSize:14,fontWeight:'800'},
  top:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10},
  sportIcon:{fontSize:43},title:{fontSize:30,lineHeight:37,fontWeight:'900',color:C.white,letterSpacing:-0.7},
  city:{fontSize:14,color:C.muted},infoGrid:{flexDirection:'row',flexWrap:'wrap',gap:10},
  info:{backgroundColor:tc('#0D3542'),borderRadius:17,padding:15,width:'47%',minHeight:96,flexGrow:1,gap:5},
  label:{fontSize:12,letterSpacing:.5,color:C.muted,fontWeight:'800',lineHeight:18},
  value:{fontSize:17,color:C.white,fontWeight:'900',lineHeight:24,marginTop:5},
  panel:{gap:12,padding:17,borderRadius:18,backgroundColor:C.surface},
  chatDisclosure:{minHeight:60,flexDirection:'row',alignItems:'center',gap:12},
  chatDisclosureSymbol:{fontSize:26,fontWeight:'900',color:C.mint,minWidth:30,textAlign:'center'},
  rosterDisclosure:{minHeight:54,flexDirection:'row',alignItems:'center',gap:12},
  editor:{gap:10},
  teamPanel:{flex:1,minWidth:0,padding:10,gap:7,backgroundColor:C.surface2,borderRadius:12},
  confirmedTeamCard:{flex:1,minWidth:0,gap:6,padding:10,backgroundColor:C.surface2,borderRadius:14,borderTopWidth:3,borderTopColor:C.mint},
  confirmedTeamCardB:{borderTopColor:tc('#FFB547')},
  versus:{flexDirection:'row',alignItems:'stretch',gap:6},vsDivider:{justifyContent:'center'},vsText:{color:C.muted,fontSize:12,fontWeight:'900',textTransform:'uppercase'},
  teamTop:{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',gap:6},teamLetter:{color:C.mint,fontSize:26,lineHeight:30,fontWeight:'900'},teamLetterB:{color:tc('#FFB547')},teamCount:{color:C.muted,fontSize:11,fontWeight:'700'},confirmedTeamMe:{color:C.mint,fontWeight:'900'},
  confirmedTeamPlayer:{flexDirection:'row',alignItems:'center',gap:7,minHeight:44},confirmedTeamName:{color:C.white,fontSize:13,fontWeight:'700',flex:1,minWidth:0},
  teamHeading:{fontSize:14,fontWeight:'800',color:C.white},
  panelHeading:{color:C.white,fontSize:16,fontWeight:'800',lineHeight:23},
  hint:{color:C.muted,fontSize:13,lineHeight:20},
  input:{backgroundColor:C.surface2,borderWidth:1,borderColor:C.border,borderRadius:13,color:C.white,padding:14,minHeight:50},
  rosterTitle:{color:C.white,fontSize:21,fontWeight:'800'},
  rosterError:{color:tc('#FFB8B8'),fontSize:12,lineHeight:19},
  member:{flexDirection:'row',alignItems:'center',gap:11,backgroundColor:C.surface,borderRadius:14,padding:11},
  avatar:{height:36,width:36,borderRadius:18,backgroundColor:tc('#225048'),alignItems:'center',justifyContent:'center',overflow:'hidden'},
  avatarPhoto:{height:36,width:36,borderRadius:18},
  avatarLetter:{color:C.mint,fontWeight:'900',fontSize:14},
  memberInfo:{flex:1,gap:4},
  memberName:{color:C.white,fontSize:14,fontWeight:'700'},
  memberStatus:{color:C.muted,fontSize:13,lineHeight:18},
  myTeam:{alignSelf:'flex-start',backgroundColor:'#61edce',color:'#07211c',fontWeight:'800',fontSize:15,paddingHorizontal:14,paddingVertical:8,borderRadius:999,overflow:'hidden',marginBottom:8},
  waitlistBox:{marginTop:10,padding:12,gap:6,borderRadius:14,borderWidth:1,borderStyle:'dashed',borderColor:tc('rgba(255,216,77,0.45)'),backgroundColor:tc('rgba(255,216,77,0.05)')},
  waitlistTitle:{color:tc('#ffe08a'),fontSize:15,fontWeight:'800'},
  guestAvatar:{width:40,height:40,borderRadius:20,alignItems:'center',justifyContent:'center',backgroundColor:tc('#123b4a'),borderWidth:1,borderColor:tc('#2b6170')},
  guestAvatarText:{color:C.white,fontWeight:'800',fontSize:16},
  memberYou:{color:C.mint,fontWeight:'800',fontSize:12},
  attendanceActions:{flexDirection:'row',gap:5,alignItems:'center'},
  attendanceButton:{borderColor:C.border,borderWidth:1,borderRadius:8,paddingHorizontal:11,minHeight:44,alignItems:'center',justifyContent:'center'},
  attendancePresent:{color:C.mint,fontSize:13,fontWeight:'700'},
  attendanceAbsent:{color:tc('#FFB8B8'),fontSize:13,fontWeight:'700'},
  removePlayerButton:{paddingHorizontal:11,minHeight:44,justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:C.danger},
  removePlayerLabel:{color:tc('#FFB8B8'),fontSize:12,fontWeight:'800'},
  futureButton:{paddingHorizontal:10,minHeight:44,justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:C.border},
  futureLabel:{color:C.muted,fontSize:12,fontWeight:'800'},
  back:{color:C.mint,textAlign:'center',padding:10,fontWeight:'700'}
});
