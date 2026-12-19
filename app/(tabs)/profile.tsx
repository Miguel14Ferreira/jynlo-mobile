import {ProfileHighlights} from '../../src/components/ProfileHighlights';
import {PlayerStatsRow} from '../../src/components/PlayerHighlights';
import React,{useCallback,useState} from 'react';
import {reliabilitySummary} from '../../src/lib/reliability-api';
import {currentLocale,t} from '../../src/lib/i18n';
import {LanguageSwitch} from '../../src/components/LanguageSwitch';
import PostImageLightbox,{type ExpandedPostPhotos} from '../../src/components/PostImageLightbox';
import {Alert,Image,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {resolveJynloMedia} from '../../src/lib/social-feed-api';
import {hasAdminAccess} from '../../src/lib/admin-api';
import {useFocusEffect,useRouter} from 'expo-router';
import {Button,DemoBanner,Eyebrow,Message,Page} from '../../src/components/UI';
import {useAuth} from '../../src/lib/auth';
import {DEMO_MODE,ApiError,request} from '../../src/lib/api';
import {C,MobileTheme} from '../../src/lib/theme';
import {parseFavoriteSports} from '../../src/lib/favorite-sports.cjs';
import ProfilePosts from '../../src/components/ProfilePosts';
import ProfilePrivacySettings from '../../src/components/ProfilePrivacySettings';
import {MenuGroup,MenuItem} from '../../src/components/MenuList';
import {ThemePicker} from '../../src/components/ThemePicker';
import {JynloIcon} from '../../src/components/JynloIcon';
import {openJynloInstagram} from '../../src/components/InstagramBanner';
import {followStatus,publicSportsActivity,publicCompletedParticipations,type PublicCompletedParticipation,type PublicSportsActivity,type FollowStatus} from '../../src/lib/social-relations-api';
import {joinedSportsTeams,type SportsTeam} from '../../src/lib/sports-teams-api';
import {myCommunities} from '../../src/lib/community-api';
import type {CommunityGroup} from '../../src/lib/types';
import {sportName} from '../../src/lib/sport-names.cjs';
import {managedVenues,type ManagedVenue} from '../../src/lib/venue-jynlo-api';
import {myCompanies,type MyCompany} from '../../src/lib/company-api';
import {useBookingsOpen} from '../../src/lib/use-bookings-open';
type ProfilePresentation={
  profilePicUrl?:string|null;fullName?:string|null;nickname?:string|null;
  bio?:string|null;location?:string|null;country?:string|null;
  favoriteSports?:string|null;skillLevel?:string|null;
};
export default function ProfileScreen(){
 const [zoomPhoto,setZoomPhoto]=useState<ExpandedPostPhotos|null>(null);
  const router=useRouter();const auth=useAuth();
  const [myVenues,setMyVenues]=React.useState<ManagedVenue[]>([]);
  const [companies,setCompanies]=React.useState<MyCompany[]>([]);
  React.useEffect(()=>{if(!auth.token)return;let alive=true;myCompanies(auth.token).then(l=>{if(alive)setCompanies(l||[]);}).catch(()=>{});return()=>{alive=false;};},[auth.token]);
  const bookingsOpen=useBookingsOpen();
  const [isAdmin,setIsAdmin]=React.useState(false);
  React.useEffect(()=>{if(!auth.token||DEMO_MODE){setIsAdmin(false);return;}let alive=true;void hasAdminAccess(auth.token).then(ok=>{if(alive)setIsAdmin(ok);});return()=>{alive=false;};},[auth.token]);
  const venuePending=myVenues.reduce((n,v)=>n+(v.pendingRequests||0),0);
  React.useEffect(()=>{if(!auth.token)return;let alive=true;managedVenues(auth.token).then(l=>{if(alive)setMyVenues(l||[]);}).catch(()=>{});return()=>{alive=false;};},[auth.token]);
  const [confirmUsername,setConfirmUsername]=useState('');
  const [profile,setProfile]=useState<ProfilePresentation|null>(null);
  const [profileLoading,setProfileLoading]=useState(false);
  const [profileError,setProfileError]=useState(false);
  const [socialCounts,setSocialCounts]=useState<FollowStatus|null>(null);
  const [attendance,setAttendance]=useState<{rate:number;games:number}|null>(null);
  const [activity,setActivity]=useState<PublicSportsActivity|null>(null);
  const [completedParticipations,setCompletedParticipations]=useState<PublicCompletedParticipation[]>([]);
  const [verifiedTeams,setVerifiedTeams]=useState<SportsTeam[]>([]);
  const [verifiedCommunities,setVerifiedCommunities]=useState<CommunityGroup[]>([]);
  const [membershipsLoading,setMembershipsLoading]=useState(false);
  const [membershipsError,setMembershipsError]=useState(false);
  useFocusEffect(useCallback(()=>{
    // Clear private profile details on account change and screen transitions.
    setProfile(null);setProfileError(false);setSocialCounts(null);setActivity(null);setAttendance(null);setCompletedParticipations([]);
    setVerifiedTeams([]);setVerifiedCommunities([]);setMembershipsError(false);setMembershipsLoading(false);
    if(!auth.token||DEMO_MODE){setProfileLoading(false);return;}
    let active=true;setProfileLoading(true);
    if(auth.username){
      void followStatus(auth.username,auth.token).then(counts=>{if(active)setSocialCounts(counts);}).catch(()=>{});
      void publicCompletedParticipations(auth.username,auth.token)
        .then(result=>{if(active&&Array.isArray(result))setCompletedParticipations(result.filter(item=>
          Number.isSafeInteger(item.tournamentId)&&item.tournamentId>0&&
          Number.isSafeInteger(item.communityId)&&item.communityId>0));}).catch(()=>{});
      void reliabilitySummary(auth.username,auth.token).then(summary=>{
        if(active&&summary&&Number.isFinite(summary.attendanceRate))setAttendance({rate:summary.attendanceRate,games:summary.completedSessions});
      }).catch(()=>{if(active)setAttendance(null);});
      void publicSportsActivity(auth.username,auth.token).then(stats=>{if(active)setActivity(stats);})
        .catch(()=>{/* Never display guessed stats or achievements. */});
    }
    if(auth.username){
      setMembershipsLoading(true);
      void Promise.allSettled([joinedSportsTeams(auth.token),myCommunities(auth.token,auth.username)])
        .then(([teams,communities])=>{
          if(!active)return;
          if(teams.status==='fulfilled')setVerifiedTeams(teams.value.filter(t=>Number.isSafeInteger(t.id)&&t.id>0));
          if(communities.status==='fulfilled')setVerifiedCommunities(communities.value.filter(g=>Number.isSafeInteger(g.id)&&g.id>0&&g.myRole!==null));
          setMembershipsError(teams.status==='rejected'||communities.status==='rejected');
        }).finally(()=>{if(active)setMembershipsLoading(false);});
    }
    void request<ProfilePresentation>('/api/profile/me/mobile',{token:auth.token})
      .then(result=>{if(active)setProfile(result);})
      .catch(()=>{if(active)setProfileError(true);})
      .finally(()=>{if(active)setProfileLoading(false);});
    return()=>{active=false;};
  },[auth.token,auth.username]));
  const favoriteSports=parseFavoriteSports(profile?.favoriteSports).slice(0,8);
  const displayName=profile?.nickname?.trim()||profile?.fullName?.trim()||auth.username||t('Visitante');
  const location=[profile?.location?.trim(),profile?.country?.trim()].filter(Boolean).join(' · ');
  const [showDelete,setShowDelete]=useState(false);
  const [moreOptionsOpen,setMoreOptionsOpen]=useState(false);
  const [deleting,setDeleting]=useState(false);
  const canDelete=Boolean(!DEMO_MODE&&auth.username&&auth.token&&confirmUsername.trim()===auth.username&&!deleting);
  const deleteAccount=()=>{
    if(!canDelete||!auth.token)return;
    Alert.alert(t('Eliminar a tua conta?'), t('Esta ação é irreversível. Os dados pessoais serão apagados ou anonimizados. Se tens comunidades próprias, transfere primeiro a propriedade.'), [
      {text:t('Manter a conta'),style:'cancel'},
      {text:t('Eliminar definitivamente'),style:'destructive',onPress:()=>{void (async()=>{
        setDeleting(true);
        try{
          await request<void>('/api/profile/me',{token:auth.token,method:'DELETE'});
        }catch(e){
          // No automatic retry: a timeout can happen AFTER the server has deleted the account.
          const detail=e instanceof ApiError&&[403,409].includes(e.status)
            ?t('O servidor não autorizou a eliminação. Se tens comunidades próprias, transfere primeiro a propriedade.')
            :e instanceof ApiError&&e.status===401
            ?t('A sessão expirou. Inicia sessão novamente para verificares o estado da conta.')
            :t('Não foi possível confirmar a resposta do servidor. Verifica se a conta ainda existe antes de repetires o pedido.');
          Alert.alert(t('Eliminação não confirmada'),detail);
          setDeleting(false);
          return;
        }
        // Server deletion is confirmed; a subsequent logout/storage error must not undo that result.
        try{
          await auth.logout();
          router.replace('/welcome');
          Alert.alert(t('Conta eliminada'),t('A tua conta foi eliminada e a sessão foi terminada.'));
        }catch{
          router.replace('/welcome');
          Alert.alert(t('Conta eliminada'),t('O servidor confirmou a eliminação, mas não foi possível concluir a limpeza local. Fecha a aplicação antes de a voltar a utilizar.'));
        }finally{setDeleting(false);}
      })();}}
    ]);
  };
  return <Page><DemoBanner/>
    <View style={styles.profile}>
      <View style={styles.profileTop}>
        <View style={styles.avatar}>{profile?.profilePicUrl?<><Pressable accessibilityRole="imagebutton" style={{width:'100%',height:'100%'}} accessibilityLabel={t('Ampliar fotografia')} onPress={()=>{if(profile?.profilePicUrl)setZoomPhoto({uris:[resolveJynloMedia(profile.profilePicUrl)||profile.profilePicUrl],index:0});}}><Image source={{uri:resolveJynloMedia(profile.profilePicUrl)||profile.profilePicUrl}} style={styles.avatarImage}/></Pressable><PostImageLightbox photos={zoomPhoto} onClose={()=>setZoomPhoto(null)}/></>:
          <Text maxFontSizeMultiplier={1.3} style={styles.avatarLetter}>{auth.username?.charAt(0).toUpperCase()||'?'}</Text>}</View>
        <View style={styles.identity}>
          <Text style={styles.name} numberOfLines={2}>{displayName}</Text>
          {auth.username?<Text style={styles.handle}>@{auth.username}</Text>:null}
          {auth.username?null:<Text style={styles.sub}>{t('Entra para participares nas atividades')}</Text>}
        </View>
      </View>
      {profileLoading?<Text style={styles.profileHint}>{t('A carregar o teu perfil…')}</Text>:null}
      {profileError?<Text style={styles.profileHint}>{t('Não foi possível carregar os detalhes do perfil. Podes tentar novamente ao regressar a este ecrã.')}</Text>:null}
      {profile?.bio?.trim()?<Text style={styles.bio}>{profile.bio.trim()}</Text>:null}
      {auth.token&&auth.username?<ProfileHighlights username={auth.username} token={auth.token} canEdit/>:null}
      {location?<View style={{flexDirection:'row',alignItems:'center',gap:5}}><JynloIcon name="location" size={16} color={C.muted}/><Text style={styles.location}>{location}</Text></View>:null}
      {favoriteSports.length>0?<View style={styles.favoriteSection}>
        <Text style={styles.favoriteHeading}>{t('MODALIDADES FAVORITAS')}</Text>
        <View style={styles.sportTags}>{favoriteSports.map(sport=><View key={sport} style={styles.sportTag}><Text style={styles.sportTagText}>{sportName(sport)}</Text></View>)}</View>
      </View>:null}
      {auth.username?<View style={styles.socialNav}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Ver os meus seguidores')} onPress={()=>router.push({pathname:'/social/[username]/[kind]',params:{username:auth.username!,kind:'followers'}})} style={styles.socialAction}><Text maxFontSizeMultiplier={1.2} style={styles.socialActionTitle}>{socialCounts?socialCounts.followers.toLocaleString(currentLocale()):'—'}</Text><Text style={styles.socialActionHint}>{t('Seguidores')}</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Ver quem sigo')} onPress={()=>router.push({pathname:'/social/[username]/[kind]',params:{username:auth.username!,kind:'following'}})} style={styles.socialAction}><Text maxFontSizeMultiplier={1.2} style={styles.socialActionTitle}>{socialCounts?socialCounts.following.toLocaleString(currentLocale()):'—'}</Text><Text style={styles.socialActionHint}>{t('A seguir')}</Text></Pressable>
      </View>:null}
      {auth.token&&!DEMO_MODE?<Pressable accessibilityRole="button" accessibilityLabel={t('Editar o meu perfil desportivo')} onPress={()=>router.push('/edit-profile')} style={styles.editProfileAction}>
        <Text style={styles.editProfileText}>{t('Editar perfil')}</Text><JynloIcon name="chevron-right" size={21} color={C.mint}/>
      </Pressable>:null}
    </View>
    {auth.username?<PlayerStatsRow username={auth.username} token={auth.token} title={t('OS TEUS NÚMEROS')}/>:null}
    {auth.token&&auth.username&&!DEMO_MODE&&completedParticipations.length>0?
      <View style={styles.history}>
       <Text style={styles.historyTitle}>{t('Competições individuais concluídas')}</Text>
       <Text style={styles.historyHint}>{t('Participações confirmadas em torneios públicos. Sem classificações presumidas.')}</Text>
       {completedParticipations.map(entry=><Pressable key={'competition-'+entry.tournamentId}
         accessibilityRole="button" accessibilityLabel={t('Ver competição {name}',{name:entry.tournamentName})}
         style={styles.competitionCard}
         onPress={()=>router.push({pathname:'/communities/[id]',params:{id:String(entry.communityId)}})}>
         <Text style={styles.membershipName}>{entry.tournamentName}</Text>
         <Text style={styles.historyHint}>{entry.communityName}{entry.sport?' · '+sportName(entry.sport):''}</Text>
         <Text style={styles.competitionResult}>{entry.individualChampion?t('Campeão individual'):t('Participação confirmada')}</Text>
         {entry.wins!=null&&entry.draws!=null&&entry.losses!=null?<Text style={styles.competitionResult}>{entry.wins}V · {entry.draws}E · {entry.losses}D</Text>:null}
         <Text style={styles.historyHint}>{entry.completedAt?.slice(0,7)||''}</Text>
       </Pressable>)}
      </View>:null}
    {auth.token&&auth.username&&!DEMO_MODE?<View style={styles.memberships}>
      <Text style={styles.membershipsTitle}>{t('As minhas equipas e comunidades')}</Text>
      <Text style={styles.membershipsHint}>{t('Associações confirmadas pela tua conta Jynlo.')}</Text>
      {membershipsLoading?<Text style={styles.membershipsHint}>{t('A verificar associações…')}</Text>:<>
        {verifiedTeams.length>0?<View style={styles.membershipList}>
          <Text style={styles.membershipsGroupTitle}>{t('EQUIPAS')}</Text>
          {verifiedTeams.map(team=><Pressable key={'team-'+team.id} accessibilityRole="button"
            accessibilityLabel={t('Abrir equipa {name}',{name:team.name})}
            onPress={()=>router.push({pathname:'/teams/[id]',params:{id:String(team.id)}})}
            style={styles.membershipCard}>
            <Text style={styles.membershipName}>{team.name}</Text>
            <Text style={styles.membershipsHint}>{sportName(team.sport)||t('Equipa desportiva')}</Text>
          </Pressable>)}
        </View>:null}
        {verifiedCommunities.length>0?<View style={styles.membershipList}>
          <Text style={styles.membershipsGroupTitle}>{t('COMUNIDADES')}</Text>
          {verifiedCommunities.map(group=><Pressable key={'community-'+group.id} accessibilityRole="button"
            accessibilityLabel={t('Abrir comunidade {name}',{name:group.name})}
            onPress={()=>router.push({pathname:'/communities/[id]',params:{id:String(group.id)}})}
            style={styles.membershipCard}>
            <Text style={styles.membershipName}>{group.name}</Text>
            <Text style={styles.membershipsHint}>{sportName(group.sport)||t('Comunidade desportiva')}</Text>
          </Pressable>)}
        </View>:null}
        {!verifiedTeams.length&&!verifiedCommunities.length&&!membershipsError?
          <Text style={styles.membershipsHint}>{t('Ainda não tens associações confirmadas.')}</Text>:null}
        {membershipsError?<Text style={styles.membershipsHint}>{t('Não foi possível verificar todas as associações.')}</Text>:null}
      </>}
    </View>:null}
    {auth.username?<MenuGroup title={t('A minha atividade')}>
    {myVenues.length?<MenuItem icon="business-outline" title={(myVenues.length===1?t('O meu recinto'):t('Os meus recintos'))+(venuePending?' · '+(venuePending===1?t('1 pedido por responder'):t('{n} pedidos por responder',{n:venuePending})):'')}
     onPress={()=>myVenues.length===1?router.push({pathname:'/venues/[id]/manage',params:{id:String(myVenues[0]!.venueId)}} as never):router.push('/venue-bookings')}/>:null}
    {companies.length||myVenues.length?<MenuItem icon="briefcase-outline" title={companies.length===1?t('A minha empresa')+' · '+companies[0]!.name:t('A minha empresa')}
     onPress={()=>companies.length===1?router.push({pathname:'/companies/[id]',params:{id:String(companies[0]!.id)}} as never):router.push('/companies' as never)}/>:null}
    <MenuItem icon="football-outline" title={t('Os meus jogos')} onPress={()=>router.push('/my-sessions')}/>
    {auth.token?<MenuItem icon="bookmark-outline" title={t('Guardados')} onPress={()=>router.push('/feed-saved')}/>:null}
    {bookingsOpen?<MenuItem icon="calendar-outline" title={t('As minhas reservas')} onPress={()=>router.push('/venue-bookings')}/>:null}
    <MenuItem icon="trophy-outline" title={t('Equipas e torneios')} onPress={()=>router.push('/teams')}/>
    </MenuGroup>:null}
    {auth.token&&!DEMO_MODE?<ProfilePrivacySettings token={auth.token}/>:null}
    {auth.username&&auth.token?<ProfilePosts username={auth.username} token={auth.token}/>:null}
    <LanguageSwitch/>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Mostrar mais opções do perfil')} accessibilityState={{expanded:moreOptionsOpen}}
      onPress={()=>setMoreOptionsOpen(open=>!open)} style={styles.moreOptionsAction}>
      <View style={styles.moreOptionsLabel}><JynloIcon name="settings" size={20} color={C.mint}/><Text style={styles.moreOptionsText}>{t('Mais opções')}</Text></View>
      <JynloIcon name={moreOptionsOpen?'chevron-up':'chevron-down'} size={21} color={C.mint}/>
    </Pressable>
    {moreOptionsOpen?<>
    <MenuGroup title={t('Tema')}><ThemePicker/></MenuGroup>
    <MenuGroup title={t('Mais')}>
    <MenuItem icon="chatbox-ellipses-outline" title={t('Enviar opinião ou reportar problema')} onPress={()=>router.push('/feedback')}/>
    {!auth.username?<><MenuItem icon="log-in-outline" title={DEMO_MODE?t('Experimentar conta de demonstração'):t('Iniciar sessão')} onPress={()=>router.push('/login')}/><MenuItem icon="arrow-back-outline" title={t('Voltar às boas-vindas')} onPress={()=>router.push('/welcome')}/></>:
      <MenuItem icon="log-out-outline" title={t('Terminar sessão')} onPress={()=>{void auth.logout().then(
        ()=>router.replace('/welcome'),
        error=>{
          router.replace('/welcome');
          Alert.alert(t('Verifica a sessão'),error instanceof Error?error.message:
            t('Não foi possível confirmar a remoção das credenciais. Verifica a sessão antes de partilhares o telemóvel.'));
        }
      );}}/>}
    </MenuGroup>
    {auth.username&&!DEMO_MODE?<><MenuGroup title={t('Gestão da conta')}>

    {isAdmin?<MenuItem icon="shield-checkmark-outline" title={t('Administração · moderação rápida')} onPress={()=>router.push('/admin')}/>:null}
    <MenuItem icon="key-outline" title={t('Alterar palavra-passe')} onPress={()=>router.push('/change-password')}/>
    <MenuItem icon="mail-outline" title={t('Mudar email')} onPress={()=>router.push('/change-email')}/>
    <MenuItem icon="card-outline" title={t('Pagamentos na app')} onPress={()=>router.push('/online-payments')}/>
    <MenuItem icon="ban-outline" title={t('Pessoas bloqueadas')} onPress={()=>router.push('/blocked-people')}/>
    <MenuItem icon="lock-closed-outline" title={t('Verificação em dois passos')} onPress={()=>router.push('/security-mfa')}/>
    <MenuItem icon="desktop-outline" title={t('Sessões iniciadas no site')} onPress={()=>router.push('/device-sessions')}/>
    <MenuItem icon="trash-outline" danger title={showDelete?t('Ocultar eliminação de conta'):t('Eliminar a minha conta')} onPress={()=>{setShowDelete(v=>!v);setConfirmUsername('');}}/>
    </MenuGroup>
    {showDelete?<View style={styles.deleteBox}>
      <Text style={styles.deleteWarning}>{t('A eliminação é definitiva. As tuas publicações e os teus dados pessoais são apagados ou anonimizados. Se és proprietário de comunidades, transfere primeiro a propriedade.')}</Text>
      <Text style={styles.deleteHint}>{t('Para confirmar, escreve exatamente: {user}',{user:auth.username??''})}</Text>
      <TextInput style={styles.deleteInput} value={confirmUsername} onChangeText={setConfirmUsername} autoCapitalize="none" autoCorrect={false} placeholder={t('Nome de utilizador')} placeholderTextColor={C.muted} accessibilityLabel={t('Confirmação do nome de utilizador para eliminar a conta')}/>
      <Button title={deleting?t('A eliminar conta…'):t('Eliminar definitivamente')} danger disabled={!canDelete} onPress={deleteAccount}/>
    </View>:null}
    </>:null}
    <MenuGroup title={t('Informação legal')}>
    <MenuItem icon="document-text-outline" title={t('Política de Privacidade')} onPress={()=>router.push({pathname:'/legal',params:{document:'privacy'}})}/>
    <MenuItem icon="document-outline" title={t('Termos de Utilização')} onPress={()=>router.push({pathname:'/legal',params:{document:'terms'}})}/>
    <MenuItem icon="help-circle-outline" title={t('Como pedir a eliminação da conta')} onPress={()=>router.push({pathname:'/legal',params:{document:'delete'}})}/>
    </MenuGroup>
    <MenuGroup title={t('Segue a Jynlo')}>
    <MenuItem icon="logo-instagram" title={t('Segue a Jynlo no Instagram')} onPress={()=>{void openJynloInstagram();}} last/>
    </MenuGroup>
    {!auth.username?<Message>{t('Inicia sessão para participares nas atividades desportivas.')}</Message>:null}
    {DEMO_MODE?<Message>{t('Modo de demonstração: as contas Tiago e André são fictícias. Não há ligação à produção.')}</Message>:null}
    </>:null}
  </Page>;
}
const styles=StyleSheet.create({
  history:{padding:16,gap:10,borderWidth:1,borderColor:C.border,borderRadius:MobileTheme.radius.xl,backgroundColor:C.surface},
  competitionCard:{padding:13,gap:6,minHeight:80,borderRadius:12,backgroundColor:C.surface2},
  competitionResult:{fontSize:12,fontWeight:'800',color:C.mint},
  historyTitle:{fontSize:16,fontWeight:'900',color:C.white},
  historyHint:{fontSize:12,color:C.muted,lineHeight:17},
  historyGrid:{flexDirection:'row',flexWrap:'wrap',gap:9},
  historyStat:{flexBasis:'46%',flexGrow:1,minHeight:84,justifyContent:'center',gap:4,borderWidth:1,borderColor:C.border,borderRadius:12,backgroundColor:C.surface2,padding:12},
  historyValue:{fontSize:23,fontWeight:'900',color:C.mint},
  historyTrophies:{gap:9,marginTop:7},
  showAchievements:{minHeight:44,justifyContent:'center',alignSelf:'flex-start',paddingHorizontal:4},
  showAchievementsText:{color:C.mint,fontSize:13,fontWeight:'800'},
  historyBadges:{flexDirection:'row',flexWrap:'wrap',gap:8},
  historyBadge:{color:C.white,fontSize:12,fontWeight:'800',backgroundColor:C.surface2,borderWidth:1,borderColor:C.border,padding:10,borderRadius:10},
  memberships:{padding:16,gap:10,backgroundColor:C.surface,borderRadius:MobileTheme.radius.xl},
  membershipsTitle:{fontSize:17,fontWeight:'900',color:C.white},
  membershipsHint:{fontSize:12,lineHeight:18,color:C.muted},
  membershipsGroupTitle:{fontSize:12,fontWeight:'900',color:C.mint,letterSpacing:.7},
  membershipList:{gap:8},
  membershipCard:{minHeight:55,padding:12,justifyContent:'center',gap:3,borderRadius:12,backgroundColor:C.surface2},
  membershipName:{fontSize:14,fontWeight:'800',color:C.white},
 moreOptionsAction:{minHeight:MobileTheme.touchTarget,paddingHorizontal:14,paddingVertical:12,borderWidth:1,borderColor:C.border,borderRadius:MobileTheme.radius.lg,backgroundColor:C.surface,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 moreOptionsLabel:{flexDirection:'row',alignItems:'center',gap:9},
 moreOptionsText:{fontSize:14,fontWeight:'800',color:C.white},
 profile:{paddingVertical:4,gap:14},
 profileTop:{flexDirection:'row',alignItems:'center',gap:14},
 avatar:{width:80,height:80,borderRadius:40,backgroundColor:MobileTheme.colors.raised,alignItems:'center',justifyContent:'center',overflow:'hidden',borderWidth:2,borderColor:MobileTheme.colors.accent},
 avatarImage:{width:'100%',height:'100%'},
 avatarLetter:{fontSize:31,fontWeight:'900',color:MobileTheme.colors.accent},
 identity:{flex:1,gap:4},
 name:{color:MobileTheme.colors.text,fontSize:23,fontWeight:'900'},
 handle:{color:MobileTheme.colors.accent,fontSize:12,fontWeight:'800'},
 sub:{color:MobileTheme.colors.muted,fontSize:12},
 bio:{color:MobileTheme.colors.text,fontSize:14,lineHeight:21},
 location:{color:MobileTheme.colors.muted,fontSize:12},
 profileHint:{color:MobileTheme.colors.muted,fontSize:12,lineHeight:18},
 socialNav:{flexDirection:'row',gap:10},
 socialAction:{flex:1,minHeight:MobileTheme.touchTarget+5,borderRadius:14,backgroundColor:MobileTheme.colors.surface,alignItems:'flex-start',justifyContent:'center',gap:2,paddingVertical:11,paddingHorizontal:14},
 socialActionTitle:{color:MobileTheme.colors.text,fontWeight:'800',fontSize:24,lineHeight:28,letterSpacing:-0.5},
 socialActionHint:{color:MobileTheme.colors.muted,fontWeight:'700',fontSize:12},
 favoriteSection:{gap:8,borderTopWidth:1,borderTopColor:MobileTheme.colors.border,paddingTop:10},
 favoriteHeading:{color:MobileTheme.colors.muted,fontSize:12,letterSpacing:1,fontWeight:'900'},
 sportTags:{flexDirection:'row',flexWrap:'wrap',gap:8},
 sportTag:{backgroundColor:MobileTheme.colors.raised,borderRadius:MobileTheme.radius.pill,paddingHorizontal:11,paddingVertical:7},
 sportTagText:{color:MobileTheme.colors.accent,fontSize:12,fontWeight:'800'},
 editProfileAction:{minHeight:MobileTheme.touchTarget,borderTopWidth:1,borderTopColor:MobileTheme.colors.border,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
 editProfileText:{color:MobileTheme.colors.accent,fontWeight:'900',fontSize:13},
 editProfileArrow:{color:MobileTheme.colors.accent,fontSize:19},
  deleteBox:{gap:12,padding:16,borderRadius:16,backgroundColor:C.surface},
 deleteWarning:{fontSize:13,lineHeight:19,color:C.white},
 deleteHint:{fontSize:13,color:C.muted},
 deleteInput:{borderWidth:1,borderColor:C.border,borderRadius:12,padding:14,color:C.white,backgroundColor:C.background,fontSize:15},
});
