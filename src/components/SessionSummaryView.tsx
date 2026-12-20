import {useAuth} from '../lib/auth';
import {exactSessionMapsDestination} from '../lib/session-maps.cjs';
import {tc,IS_LIGHT} from '../lib/theme-mode';
import React,{useEffect,useState} from 'react';
import {Glyph} from './Glyph';
import {SportIcon} from './SportIcon';
import {sportFamily} from '../lib/competition-settings-core.cjs';
import {Image,Linking,Pressable,StyleSheet,Text,View} from 'react-native';
import {sessionOfficialResult,sessionWeather,weatherLine,type SessionWeather} from '../lib/session-competition-api';
import {currentLocale} from '../lib/i18n';
import Svg,{Defs,LinearGradient,Rect,Stop} from 'react-native-svg';
import {resolveJynloMedia} from '../lib/social-feed-api';
import {useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {request,type ConfirmedGuest,type WaitlistEntry} from '../lib/api';
import {sportName} from '../lib/sport-names.cjs';
import type {SessionDetail,SessionParticipant} from '../lib/types';
import {Button,LinkRow} from './UI';
import SessionChatPanel from './SessionChatPanel';
import SessionPaymentsPanel from './SessionPaymentsPanel';
import * as Clipboard from 'expo-clipboard';
import {Alert} from 'react-native';
import {setCommunitySessionAudience} from '../lib/community-api';
import {claimPayment,phoneLabel,sessionPayments,type SessionPayments,payNotYet} from '../lib/session-payments-api';
import {SessionOfficialResultCard} from './SessionOfficialResultCard';
import {WhosGoing} from './WhosGoing';
import {gameRecapMessage} from '../lib/session-result-share.cjs';
import {Share} from 'react-native';
import {gameResultFormat} from '../lib/session-competition-result.cjs';

type Props={
 detail:SessionDetail;
 participants:SessionParticipant[];
 guests:ConfirmedGuest[];
 waitlist:WaitlistEntry[];
 owner:boolean;
 token:string|null;
 /** Opens the full game page: everything that changes the game. */
 onManage:(action?:'join'|'teams')=>void;
 /** Shown under «Participar» (e.g. «Não és @x?» when opened from an invitation). */
 joinFooter?:React.ReactNode;
 joinBusy?:boolean;
 onShare?:()=>void;
 /** Organiser: share the teams page (game and both teams, no account needed). */
 onShareTeams?:()=>void;
 /** Organiser: remove a player ('m<participantId>' or 'g<guestId>'); the screen asks first. */
 onRemovePlayer?:(key:string,name:string)=>void;
 /** Administrators: withdraw a game that should not be public (test games, abuse); the screen asks why. */
 onAdminWithdraw?:()=>void;
 /** Organiser: cancel the game (the screen asks for confirmation). */
 onCancel?:()=>void;
};
type Player={key:string;name:string;username:string|null;team:'A'|'B'|null;guest:boolean;photo?:string|null};

/** "Segunda, 30/11", "21:00" and "Amanhã"/"Hoje" when it is close. */
import {gameWhen} from '../lib/game-when';
export {gameWhen};

/** The MB WAY box only when it has something to act on: the number to pay or, for the organiser, the missing number. */
function payBoxNeeded(pay:{method?:string|null;mbwayPhone?:string|null;organiser?:boolean}|null|undefined):boolean{
 return !!pay&&pay.method==='MBWAY'&&(!!pay.mbwayPhone||!!pay.organiser);
}

/** The game at a glance. Everything that changes it lives behind "Gerir jogo". */
export default function SessionSummaryView({detail:s,participants,guests,waitlist,owner,token,onManage,onShare,onShareTeams,onRemovePlayer,onCancel,onAdminWithdraw,joinFooter,joinBusy}:Props){
 const router=useRouter();
 const me=useAuth().username;
 /** Game-day call through Jynlo (no phone numbers): organiser → any player with an account, player → organiser;
  * from 2 hours before kick-off to 1 hour after. The server applies its own contact and block rules. */
 const canCall=(p:Player)=>{
  if(!p.username||!me||p.username.toLowerCase()===me.toLowerCase()||s.status==='CANCELLED')return false;
  const kickOff=typeof s.gameDate==='string'?Date.parse(s.gameDate):NaN;
  if(!Number.isFinite(kickOff))return false;
  const now=Date.now();
  if(now<kickOff-2*3600_000||now>kickOff+3600_000)return false;
  return owner||(!!s.joined&&!!s.creatorUsername&&p.username.toLowerCase()===s.creatorUsername.toLowerCase());
 };
 const [context,setContext]=useState<{communities:{id:number;name:string;photoUrl?:string|null}[];seasonGame:boolean;seasonName:string|null}|null>(null);
 const [chat,setChat]=useState(false);
 const [payments,setPayments]=useState(false);
 const [resultOpen,setResultOpen]=useState(false);
 /** «Agora não» on the bring-a-friend card (this screen only). */
 const [bringFriendHidden,setBringFriendHidden]=useState(false);
 // Same as the website: the MB WAY number to send the money to, right under the price.
 const [pay,setPay]=useState<SessionPayments|null>(null),[copied,setCopied]=useState(false),[payBusy,setPayBusy]=useState(false);
 useEffect(()=>{
  let alive=true;setPay(null);
  if(!token||!(s.priceAmount>0)||!(s.joined||owner)||s.status==='CANCELLED')return;
  sessionPayments(s.id,token).then(r=>{if(alive)setPay(r);}).catch(()=>{});
  return()=>{alive=false;};
 },[s.id,s.priceAmount,s.joined,s.status,owner,token,payments]);
 // A community game can be opened to players outside the community to fill the spots (and closed again).
 const [audience,setAudience]=useState(s.audience);
 const [audienceBusy,setAudienceBusy]=useState(false),[audienceError,setAudienceError]=useState('');
 useEffect(()=>{setAudience(s.audience);},[s.audience]);
 function changeAudience(toPublic:boolean){
  if(!token||!s.communityId||audienceBusy)return;
  const go=async()=>{
   setAudienceBusy(true);setAudienceError('');
   try{const r=await setCommunitySessionAudience(s.communityId!,s.id,toPublic,token);setAudience(r.audience??(toPublic?'PUBLIC':'COMMUNITY_ONLY'));}
   catch(e){setAudienceError(e instanceof Error?e.message:t('Não foi possível mudar a visibilidade do jogo.'));}
   finally{setAudienceBusy(false);}
  };
  Alert.alert(toPublic?t('Tornar o jogo público?'):t('Voltar a só membros?'),
   toPublic?t('O jogo passa a aparecer no Explorar para jogadores de fora da comunidade, que se podem inscrever nas vagas livres.')
    :t('O jogo deixa de aparecer a quem é de fora. Quem já está inscrito mantém o lugar.'),
   [{text:t('Cancelar'),style:'cancel'},{text:toPublic?t('Tornar público'):t('Só membros'),onPress:()=>{void go();}}]);
 }
 async function markPaid(paid:boolean){
  if(!token||payBusy)return;setPayBusy(true);
  try{setPay(await claimPayment(s.id,paid,token));}catch{/* the payments panel shows details */}finally{setPayBusy(false);}
 }
 useEffect(()=>{
  let alive=true;
  if(!token)return;
  request<{communities:{id:number;name:string;photoUrl?:string|null}[];seasonGame:boolean;seasonName:string|null}>(`/api/sessions/${s.id}/context`,{token})
   .then(c=>{if(alive)setContext(c);}).catch(()=>{});
  return()=>{alive=false;};
 },[s.id,token]);

 const insider=s.joined||owner;
 const started=Date.parse(s.gameDate)<=Date.now();
 const open=(s.status==='OPEN'||s.status==='FULL')&&!started;
 const full=s.status==='FULL'||s.participantCount>=s.maxParticipants;
 const when=gameWhen(s.gameDate);
 const kind=s.privateGame?t('Jogo privado'):s.audience==='COMMUNITY_ONLY'?t('Jogo da comunidade'):t('Jogo público');
 const communities=(context?.communities||[]).map(c=>c.name).join(', ');
 const communityPhoto=(()=>{const raw=(context?.communities||[]).find(c=>c.photoUrl)?.photoUrl;return raw?resolveJynloMedia(raw)||null:null;})();
 const place=s.venue?.name||(s.canSeeExactAddress&&s.address)||s.city||'';
 // The venue name first: «Pavilhão X, Avenida Y» finds the field, the street alone only the avenue.
 const mapsText=[s.venue?.name,s.canSeeExactAddress?s.address:null,s.city].filter(Boolean).join(', ');
 // Exact pin (or the organiser's saved Google Maps link) first, like the website; the text search last.
 const mapsUrl=exactSessionMapsDestination(s)
  ||(s.googleMapsUrl&&/^https:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps)/i.test(s.googleMapsUrl)?s.googleMapsUrl
  :mapsText?'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(mapsText):null);
 const roster:Player[]=[
  ...participants.filter(p=>!p.username.startsWith('guest:')).map(p=>({key:'m'+p.id,name:p.displayName||p.username,username:p.username,team:p.teamCode??null,guest:false,photo:resolveJynloMedia(p.profilePicUrl)})),
  ...guests.map(g=>({key:'g'+g.id,name:g.name,username:null,team:(g.teamCode==='A'||g.teamCode==='B')?g.teamCode as 'A'|'B':null,guest:true} as Player)),
 ];
 const hasTeams=roster.some(p=>p.team==='A')&&roster.some(p=>p.team==='B');
 const [score,setScore]=useState<{a:number;b:number}|null>(null);
 const [outcome,setOutcome]=useState<'A'|'B'|'DRAW'|null>(null);
 const [goals,setGoals]=useState<number|null>(null);
 // IPMA forecast (outdoor games, next 5 days): the server decides; nothing shown otherwise.
 const [weather,setWeather]=useState<SessionWeather|null>(null);
 useEffect(()=>{
  if(!token||s.status==='CANCELLED'||Date.parse(s.gameDate)<Date.now()-3*3600_000)return;let live=true;
  sessionWeather(s.id,token).then(w=>{if(live)setWeather(w);}).catch(()=>{});
  return()=>{live=false;};
 },[s.id,token,s.status,s.gameDate]);
 const weatherText=weatherLine(weather,currentLocale().startsWith('en'),n=>t('{n}% de chuva',{n}));
 // Once the game has been played, the board shows the official score (when one was recorded).
 useEffect(()=>{
  if(!started||!token||!hasTeams||resultOpen)return;let live=true;
  sessionOfficialResult(s.id,token).then(r=>{if(!live)return;if(r.scoreA!=null&&r.scoreB!=null)setScore({a:r.scoreA,b:r.scoreB});
   if(r.outcome==='A'||r.outcome==='B'||r.outcome==='DRAW')setOutcome(r.outcome);
   const total=(Array.isArray(r.contributions)?r.contributions:[]).reduce((n,c)=>n+(Number.isSafeInteger(c?.goals)&&c.goals>0?c.goals:0),0);
   setGoals(total>0?total:null);}).catch(()=>{});
  return()=>{live=false;};
 },[s.id,token,started,hasTeams,resultOpen,s.status]);
 // Recap players send to the group (no names; the link opens the game).
 const recap=gameRecapMessage({id:s.id,sport:sportName(s.sport),gameDate:s.gameDate,place:s.venue?.name||s.city,status:s.status,
  participantCount:s.participantCount,score,outcome,goals});
 const missing=Math.max(0,(s.minParticipants??s.maxParticipants)-s.participantCount);
 const status=s.status==='CANCELLED'?t('Jogo cancelado'):s.status==='COMPLETED'?t('Jogo terminado'):started?t('Jogo a decorrer ou terminado'):full?t('Jogo completo'):t('Inscrições abertas');

 const playerRow=(p:Player,full=false)=><View key={p.key} style={[styles.player,full&&{width:'100%'}]}>
  {/* Photo and name open the player's profile (players without an account have none). */}
  <Pressable accessibilityRole={p.username?'link':undefined} accessibilityLabel={p.username?t('Ver perfil de {name}',{name:p.name}):p.name}
   disabled={!p.username} onPress={()=>p.username&&router.push({pathname:'/social/[username]',params:{username:p.username}})}
   style={{flex:1,flexDirection:'row',alignItems:'center',gap:8}}>
   <View style={styles.avatar}>{p.photo?<Image source={{uri:p.photo}} style={styles.avatarPhoto}/>
    :<Text style={styles.avatarText}>{(p.name||'?').charAt(0).toUpperCase()}</Text>}</View>
   <View style={{flex:1}}>
    <Text style={styles.playerName} numberOfLines={1}>{p.name}</Text>
    {p.username&&p.username!==p.name?<Text style={styles.handle}>@{p.username}</Text>
     :p.guest?<Text style={styles.handle}>{t('Sem conta')}</Text>:null}
   </View>
  </Pressable>
  {canCall(p)?<Pressable accessibilityRole="button" accessibilityLabel={t('Ligar a {name}',{name:p.name})} hitSlop={6}
    onPress={()=>router.push({pathname:'/messages/call',params:{peer:p.username!,media:'voice'}})} style={styles.callBtn}>
    <Text style={styles.callText}>📞</Text></Pressable>:null}
  {onRemovePlayer&&!started&&s.status!=='CANCELLED'&&s.status!=='COMPLETED'&&(p.guest||(p.username&&p.username.toLowerCase()!==(s.creatorUsername||'').toLowerCase()))?
   <Pressable accessibilityRole="button" accessibilityLabel={t('Remover {name} do jogo',{name:p.name})} hitSlop={8}
    onPress={()=>onRemovePlayer(p.key,p.name)} style={styles.removeBtn}><Text style={styles.removeText}>✕</Text></Pressable>:null}
 </View>;

 return <View style={styles.wrap}>
  {/* B «Desportiva»: a coloured band with the sport, the day and the time in big numbers. */}
  <View style={styles.hero}>
   {/* A community game shows the community's picture on the right, fading into the band; otherwise the sport icon. */}
   {communityPhoto?<View style={styles.heroPhoto} pointerEvents="none">
    <Image source={{uri:communityPhoto}} style={StyleSheet.absoluteFill} resizeMode="cover"/>
    <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
     <Defs><LinearGradient id="fade" x1="0" y1="0" x2="1" y2="0">
      <Stop offset="0" stopColor={tc('#0F4F52')} stopOpacity="1"/><Stop offset="0.55" stopColor={tc('#0F4F52')} stopOpacity="0.55"/><Stop offset="1" stopColor={tc('#0F4F52')} stopOpacity="0.15"/>
     </LinearGradient></Defs>
     <Rect x="0" y="0" width="100" height="100" fill="url(#fade)"/>
    </Svg>
   </View>:<View style={styles.heroMark} pointerEvents="none"><SportIcon sport={s.sport} size={210} color={tc('rgba(255,255,255,0.07)')}/></View>}
   <View style={styles.heroChips}>
    <View style={styles.heroChip}><SportIcon sport={s.sport} size={14} color={C.white}/><Text style={styles.heroChipText}>{sportName(s.sport)}</Text></View>
    <View style={[styles.heroChip,!open&&{backgroundColor:tc('rgba(255,255,255,0.08)')}]}><Text style={styles.heroChipText}>{status}</Text></View>
    {open&&missing>0?<View style={[styles.heroChip,{backgroundColor:tc('#FFB547')}]}><Text style={[styles.heroChipText,{color:tc('#3A2400')}]}>{missing===1?t('Falta 1'):t('Faltam {n}',{n:missing})}</Text></View>:null}
   </View>
   <Text style={styles.heroDay}>{[when?.date,when?.relative].filter(Boolean).join(' · ')||t('Data a confirmar')}</Text>
   <Text maxFontSizeMultiplier={1.15} style={styles.heroTime}>{when?.time||'—'}</Text>
   {place?<View style={styles.heroPlace}><Glyph name="location-outline" size={15} color={tc('#D4F6F2')}/><Text style={styles.heroPlaceText} numberOfLines={2}>{place}{s.canSeeExactAddress&&s.address&&s.address!==place?' · '+s.address:''}</Text></View>:null}
   {mapsUrl?<Pressable accessibilityRole="link" onPress={()=>void Linking.openURL(mapsUrl)}><Text style={styles.heroLink}>{t('Abrir no Google Maps')} ↗</Text></Pressable>:null}
   {weatherText?<View style={styles.heroPlace} testID="session-weather"><Glyph name="partly-sunny-outline" size={15} color={tc('#D4F6F2')}/>
    <Text style={styles.heroPlaceText} numberOfLines={2}>{t('Previsão')}: {weatherText} <Text style={styles.heroLink} accessibilityRole="link" onPress={()=>void Linking.openURL('https://www.ipma.pt')}>{t('Fonte: IPMA')}</Text></Text></View>:null}
  </View>
  {s.canSeeExactAddress&&s.meetingPointInstructions?<Text style={styles.meeting}><Glyph name="location-outline" size={14}/> {s.meetingPointInstructions}</Text>:null}
  <Text style={styles.hint}>{kind}{communities?' · '+communities:''}{s.creatorUsername?' · ':''}{s.creatorUsername?<Text style={styles.link} onPress={()=>router.push(`/social/${encodeURIComponent(s.creatorUsername!)}` as never)}>@{s.creatorUsername}</Text>:null}</Text>
  {context?.seasonGame?<View style={styles.seasonRow}><Pressable testID="ranking-info" accessibilityRole="button" accessibilityHint={t('Explica o que significa, sem sair do jogo')} hitSlop={8}
    onPress={()=>Alert.alert(t('Conta para a classificação'),t('O resultado deste jogo entra na classificação da comunidade{season}: vitórias, empates e derrotas somam pontos a cada jogador. Vês a tabela na comunidade, em «Classificação».',{season:context.seasonName?' ('+context.seasonName+')':''}),[{text:t('Percebi')}],{cancelable:true})}>
    <Text style={styles.season}>{t('Conta para a classificação')} ⓘ</Text></Pressable><Text style={styles.hint}>{context.seasonName||''}</Text></View>:null}

  <View style={styles.stats}>
   <View style={styles.stat}><Text style={styles.statLabel}>{t('Jogadores')}</Text><Text maxFontSizeMultiplier={1.2} style={styles.statValue}>{s.participantCount}<Text style={styles.statMax}>/{s.maxParticipants}</Text></Text>{s.courtBooked?<Text style={styles.statHint} numberOfLines={1}>{t('✓ Campo reservado')}</Text>:null}</View>
   <View style={styles.stat}><Text style={styles.statLabel}>{t('Preço')}</Text><Text maxFontSizeMultiplier={1.2} style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{s.priceAmount>0?s.priceAmount.toFixed(2).replace('.',',')+' €':t('Grátis')}</Text>{s.priceAmount>0&&s.paymentMethod?<Text style={styles.statHint} numberOfLines={1}>{s.paymentMethod==='MBWAY'?t('MB WAY'):s.paymentMethod==='ONLINE'?t('Pagamento na app'):s.paymentMethod==='TRANSFER'?t('Transferência'):t('No local')}</Text>:null}</View>
  </View>
  {/* Price is already in the tiles and the payments card explains how to pay: this box only appears when there is something to do (MB WAY number, «Já paguei»). */}
  {s.priceAmount>0&&payBoxNeeded(pay)?<View style={styles.factRow}>
   <View style={[styles.fact,styles.factHalf]}>
    <Text style={styles.label}>{t('Pagamento')}</Text>
    <Text style={styles.value}>{s.priceAmount>0?s.priceAmount.toFixed(2).replace('.',',')+' €':t('Grátis')}</Text>
    {s.priceAmount>0&&(pay?.method||s.paymentMethod)?<Text style={styles.hint}>{(pay?.method||s.paymentMethod)==='MBWAY'?t('MB WAY'):(pay?.method||s.paymentMethod)==='ONLINE'?t('Pagamento na app'):(pay?.method||s.paymentMethod)==='TRANSFER'?t('Transferência bancária'):t('Em mão, no dia')}</Text>:null}
    {s.priceAmount>0&&pay&&!pay.organiser&&pay.method&&pay.method!=='IN_PERSON'&&payNotYet(pay.payOpensAt)?<Text style={styles.hint}>{t('Paga-se a partir do início do jogo')}</Text>:null}
    {pay?.method==='MBWAY'&&pay.mbwayPhone?<View style={{gap:4,marginTop:4}}>
     <Text style={styles.hint}>{t('Enviar para')} <Text style={styles.value}>{phoneLabel(pay.mbwayPhone)}</Text></Text>
     <Pressable accessibilityRole="button" onPress={()=>{void Clipboard.setStringAsync(pay.mbwayPhone!.replace(/\s+/g,'')).then(()=>{setCopied(true);setTimeout(()=>setCopied(false),2000);});}}>
      <Text style={styles.link}>{copied?t('Copiado ✓'):t('Copiar número')}</Text></Pressable>
     {!pay.organiser&&pay.me?(pay.me.confirmedAt?<Text style={styles.hint}>✓ {t('Pagamento confirmado')}</Text>
      :pay.me.claimedAt?<Pressable accessibilityRole="button" disabled={payBusy} onPress={()=>{void markPaid(false);}}><Text style={styles.hint}>{t('Marcaste como pago')} · <Text style={styles.link}>{t('Desfazer')}</Text></Text></Pressable>
      :<Pressable accessibilityRole="button" disabled={payBusy} onPress={()=>{void markPaid(true);}}><Text style={styles.link}>{t('Já paguei')}</Text></Pressable>):null}
    </View>:pay?.organiser&&pay.method==='MBWAY'&&!pay.mbwayPhone?<Pressable accessibilityRole="button" onPress={()=>setPayments(true)}>
     <Text style={styles.link}>{t('Falta o número MB WAY · Adicionar')}</Text></Pressable>:null}
   </View>
  </View>:null}
  {s.description?<Text style={styles.description}>{s.description}</Text>:null}

  {owner&&s.status==='CANCELLED'?<View style={styles.card}>
   <Text style={styles.cardTitle}>{t('Cancelaste este jogo')}</Text>
   <Text style={styles.hint}>{t('Os jogadores inscritos foram avisados.')}</Text>
   {s.priceAmount>0?<Button secondary title={payments?t('Fechar pagamentos'):t('Ver pagamentos')} onPress={()=>setPayments(v=>!v)}/>:null}
   {payments&&token?<SessionPaymentsPanel sessionId={s.id} token={token}/>:null}
  </View>:owner?<View style={styles.card}>
   <Text style={styles.cardTitle}>{t('És o organizador')}</Text>
   <Text style={styles.hint}>{started?t('O jogo já terminou: aponta o resultado e regista os pagamentos.'):t('Equipas, pagamentos, convites, resultado e alterações estão em Gerir jogo.')}</Text>
   {started&&s.status!=='CANCELLED'&&gameResultFormat(s.sport)!=='none'&&(context?.communities.length??0)>0?<>
    <Button title={resultOpen?t('Fechar resultado'):s.status==='COMPLETED'?t('Ver / corrigir resultado'):t('Apontar resultado')} onPress={()=>setResultOpen(v=>!v)}/>
    {resultOpen&&token?<SessionOfficialResultCard sessionId={s.id} token={token} game={s}/>:null}
   </>:null}
   {/* Teams are made once the game is full (e.g. 10 of 10); before that, only a quiet countdown. */}
   {sportFamily(s.sport)==='team'&&s.maxParticipants>=4&&s.maxParticipants%2===0&&!started&&s.status!=='CANCELLED'&&s.status!=='COMPLETED'?
    ((s.participantCount??0)>=s.maxParticipants||hasTeams?<Button title={hasTeams?t('Alterar equipas'):t('Fazer equipas')} secondary={hasTeams} onPress={()=>onManage('teams')}/>
    :<Text style={styles.hint}>{s.maxParticipants-(s.participantCount??0)===1?t('Falta 1 jogador para fazer equipas'):t('Faltam {n} jogadores para fazer equipas',{n:String(s.maxParticipants-(s.participantCount??0))})}</Text>):null}
   {open&&s.communityId&&audience==='PUBLIC'?<Pressable accessibilityRole="button" disabled={audienceBusy} onPress={()=>changeAudience(false)}>
    <Text style={styles.hint}>{t('Jogo público')} · <Text style={styles.link}>{t('Voltar a só membros')}</Text></Text></Pressable>:null}
   {audienceError?<Text style={[styles.hint,{color:tc('#FCA5A5')}]}>{audienceError}</Text>:null}
   {/* One main button (invite); everything else is a quiet list of options. */}
   <View style={styles.linkList}>
    {/* Sharing the link lives in «Convidar» (next to «Quem vai»): one place, one link. */}
    {open&&s.communityId&&audience==='COMMUNITY_ONLY'&&!full?<LinkRow title={t('Tornar jogo público')} hint={t('Faltam jogadores? Abre o jogo a quem não é da comunidade.')} disabled={audienceBusy} onPress={()=>changeAudience(true)}/>:null}
    {s.priceAmount>0?<LinkRow title={payments?t('Fechar pagamentos'):(pay?.method||s.paymentMethod)==='ONLINE'?t('Ver pagamentos'):t('Registar pagamentos (opcional)')} hint={t('Quem já pagou e quem falta')} onPress={()=>setPayments(v=>!v)}/>:null}
   </View>
   {payments&&token?<SessionPaymentsPanel sessionId={s.id} token={token}/>:null}
   {started&&s.status!=='CANCELLED'&&s.status!=='COMPLETED'?<View style={styles.linkList}>
    <LinkRow title={t('Gerir jogo')} hint={t('O jogo não aconteceu ou houve um problema?')} onPress={()=>onManage()}/>
   </View>:null}
   {started?null:<View style={styles.linkList}>
    <LinkRow title={t('Gerir jogo')} hint={t('Equipas, convites, lista de espera e regras')} onPress={()=>onManage()}/>
    <LinkRow title={t('Editar dados do jogo')} hint={t('Data, hora, local, preço e vagas')} onPress={()=>router.push({pathname:'/sessions/[id]/edit',params:{id:String(s.id)}})}/>
    <LinkRow title={t('Jogar outra vez')} hint={t('Copia o jogo e convida os mesmos')} onPress={()=>router.push({pathname:'/sessions/create',params:{repeatFrom:String(s.id),...(s.communityId?{communityId:String(s.communityId)}:{})}})}/>
   </View>}
   {onCancel&&!started&&(s.status==='OPEN'||s.status==='FULL')?<Pressable accessibilityRole="button" onPress={onCancel} style={styles.cancelLink}>
    <Text style={styles.cancelText}>{t('Cancelar jogo')}</Text></Pressable>:null}
  </View>:s.joined?<View style={[styles.card,styles.cardIn]}>
   <Text style={styles.cardTitle}>✓ {t('Estás dentro')}</Text>
   <Text style={styles.hint}>{t('A tua vaga está confirmada.')}</Text>
   <View style={styles.linkList}><LinkRow title={t('Mais opções')} hint={t('Sair do jogo, avaliar ou reportar um problema')} onPress={()=>onManage()}/></View>
  </View>:s.waitlisted?<View style={styles.card}>
   <Text style={styles.cardTitle}>{t('Estás na lista de espera')}</Text>
   {s.waitlistPosition?<Text style={styles.hint}>{t('Posição {n}. Se alguém sair, a vaga passa para ti automaticamente.',{n:s.waitlistPosition})}</Text>:null}
   <Button secondary title={t('Mais opções')} onPress={()=>onManage()}/>
  </View>:open?<View style={styles.card}>
   <Text style={styles.cardTitle}>{full?t('O jogo está cheio'):t('Queres jogar?')}</Text>
   <Text style={styles.hint}>{full?t('Entra na lista de espera: se alguém sair, a vaga é tua.'):t('Garante já o teu lugar.')}</Text>
   <Button title={full?t('Entrar na lista de espera'):t('Participar')} disabled={!!joinBusy} onPress={()=>onManage('join')}/>
   {joinFooter}
  </View>:<Button secondary title={t('Ver todos os detalhes')} onPress={()=>onManage()}/>}

  {onAdminWithdraw&&!owner&&(s.status==='OPEN'||s.status==='FULL')?<Pressable accessibilityRole="button"
    accessibilityLabel={t('Retirar jogo (administração)')} onPress={onAdminWithdraw} style={styles.cancelLink}>
    <Text style={styles.cancelText}>{t('Retirar jogo (administração)')}</Text></Pressable>:null}

  {s.joined&&!owner&&s.priceAmount>0&&token?<SessionPaymentsPanel sessionId={s.id} token={token}/>:null}

  {insider?<View style={styles.box}>
   <View style={styles.boxHead}>
    <Text style={[styles.boxTitle,{flexShrink:1}]}>{t('Quem vai')} · {Math.max(s.participantCount,roster.length)}/{s.maxParticipants}</Text>
    {hasTeams&&onShareTeams&&s.status!=='CANCELLED'?<Pressable accessibilityRole="button" hitSlop={10} onPress={onShareTeams}>
     <Text style={styles.headLink}>{t('Partilhar equipas')} ↗</Text>
    </Pressable>:null}
   </View>
   {hasTeams?<>
    {/* Scoreboard: the result once there is one; before that just the two teams (5 vs 5 says nothing). */}
    <View style={styles.board}>
     {(['A','B'] as const).map((code,i)=>[i===1?<Text key="vs" style={styles.boardVs}>{score?'–':t('vs')}</Text>:null,
      <View key={code} style={styles.boardSide}>
       <Text style={[styles.boardLabel,{color:code==='A'?C.mint:tc('#FFB547')}]}>{code==='A'?t('EQUIPA A'):t('EQUIPA B')}</Text>
       {score?<Text maxFontSizeMultiplier={1.2} style={styles.boardCount}>{code==='A'?score.a:score.b}</Text>:null}
      </View>])}
    </View>
    {!score&&started&&s.status!=='CANCELLED'?<Text style={[styles.hint,{textAlign:'center'}]}>{outcome==='A'?t('Ganhou a Equipa A · marcador não indicado'):outcome==='B'?t('Ganhou a Equipa B · marcador não indicado'):outcome==='DRAW'?t('Empate · marcador não indicado'):t('Resultado por apontar')}</Text>:null}
    {(s.joined||owner)&&recap?<Button secondary title={t('Partilhar resumo do jogo')} onPress={()=>{void Share.share({message:recap}).catch(()=>{});}}/>:null}
    <View style={styles.teamsRow}>{(['A','B'] as const).map(code=><View key={code} style={[styles.teamCol,{borderTopColor:code==='A'?C.mint:tc('#FFB547')}]}>
     {roster.filter(p=>p.team===code).map(p=>playerRow(p,true))}
    </View>)}</View>
   </>:<>
    {/* A «Sóbria»: who is going as a row of faces, with the free places dashed. */}
    <View style={styles.faces}>
     {roster.slice(0,10).map((p,i)=><View key={'f'+p.key} style={[styles.face,i>0&&{marginLeft:-9}]}>
      {p.photo?<Image source={{uri:p.photo}} style={styles.avatarPhoto}/>:<Text style={styles.avatarText}>{(p.name||'?').charAt(0).toUpperCase()}</Text>}
     </View>)}
     {s.maxParticipants>roster.length?<Pressable accessibilityRole="button" disabled={!open||!(s.joined||owner)}
      accessibilityLabel={t('Convidar jogadores')+' · '+t('Faltam {n}',{n:String(s.maxParticipants-roster.length)})}
      onPress={()=>router.push({pathname:'/sessions/[id]/invite',params:{id:String(s.id),free:String(s.maxParticipants-roster.length),...(owner?{owner:'1'}:{}),...(s.communityId?{communityId:String(s.communityId)}:{})}})}
      style={[styles.face,styles.faceFree,roster.length>0&&{marginLeft:-9}]}><Text style={styles.faceFreeText}>+{s.maxParticipants-roster.length}</Text></Pressable>:null}
     {open&&(s.joined||owner)&&s.maxParticipants>roster.length?<Pressable accessibilityRole="button" hitSlop={10}
      onPress={()=>router.push({pathname:'/sessions/[id]/invite',params:{id:String(s.id),free:String(s.maxParticipants-roster.length),...(owner?{owner:'1'}:{}),...(s.communityId?{communityId:String(s.communityId)}:{})}})}>
      <Text style={styles.facesInvite}>{t('Convidar')} ›</Text></Pressable>:null}
    </View>
    <View style={styles.playerGrid}>{roster.map(p=>playerRow(p,roster.length===1))}</View>
    {open&&s.joined&&!owner&&s.canSharePublicly&&!bringFriendHidden&&s.maxParticipants>roster.length?<View style={styles.bringFriend} testID="bring-friend">
     <Text style={styles.bringFriendTitle}>{s.maxParticipants-roster.length===1?t('Falta 1 jogador'):t('Faltam {n} jogadores',{n:String(s.maxParticipants-roster.length)})}</Text>
     <Text style={styles.hint}>{t('Conheces alguém que queira jogar? Partilha o jogo.')}</Text>
     <View style={styles.bringFriendRow}>
      <Button title={t('Convidar amigos')} onPress={()=>router.push({pathname:'/sessions/[id]/invite',params:{id:String(s.id),free:String(s.maxParticipants-roster.length),...(s.communityId?{communityId:String(s.communityId)}:{})}})}/>
      <Pressable accessibilityRole="button" hitSlop={10} onPress={()=>setBringFriendHidden(true)}><Text style={styles.hint}>{t('Agora não')}</Text></Pressable>
     </View>
    </View>:null}
   </>}
   {waitlist.length?<View style={styles.waitlist}>
    <Text style={styles.waitTitle}>{t('Lista de espera')} ({waitlist.length})</Text>
    {waitlist.map(w=><Text key={'w'+w.position} style={styles.hint}>{w.position}. {w.username?'@'+w.username:w.name}{w.guest?' · '+t('Sem conta'):''}</Text>)}
   </View>:null}
  </View>:<View style={styles.box}>
   <Text style={styles.boxTitle}>{t('Quem vai')} · {s.participantCount}/{s.maxParticipants}</Text>
   {s.creatorUsername?<Text style={styles.value}>@{s.creatorUsername} <Text style={styles.hint}>· {t('Organizador')}</Text></Text>:null}
   {/* Faces and first names of who is going (signed in; private profiles excluded by the server). */}
   {s.status!=='CANCELLED'?<WhosGoing sessionId={s.id} total={Number(s.participantCount)||0} token={token??null}/>
    :s.participantCount>1?<Text style={styles.hint}>{t('+ {n} jogadores',{n:s.participantCount-1})}</Text>:null}
   <Text style={styles.hint}>{t('O chat do jogo aparece quando entrares.')}</Text>
  </View>}

  {insider&&!started&&s.status!=='CANCELLED'?<View style={styles.box}>
   <Pressable accessibilityRole="button" onPress={()=>router.push({pathname:'/sessions/[id]/chat',params:{id:String(s.id)}})} style={styles.chatHead}>
    <View style={{flex:1,gap:2}}><Text style={styles.boxTitle}>{t('Chat do jogo')}</Text>
     <Text style={styles.hint}>{t('Combina a hora, quem leva a bola e partilha fotos com quem vai.')}</Text></View>
    <Text style={styles.link}>{t('Abrir chat')} ›</Text>
   </Pressable>
  </View>:null}
 </View>;
}
const styles=StyleSheet.create({
 cancelLink:{alignSelf:'center',minHeight:44,justifyContent:'center',paddingHorizontal:16},cancelText:{color:tc('#FF8A80'),fontSize:15,fontWeight:'800'},
 hero:{backgroundColor:tc('#0F4F52'),borderRadius:22,padding:16,gap:4,overflow:'hidden'},
 heroMark:{position:'absolute',right:-36,top:6},
 heroPhoto:{position:'absolute',top:0,right:0,bottom:0,width:'58%'},
 heroChips:{flexDirection:'row',flexWrap:'wrap',gap:6,marginBottom:8},
 heroChip:{flexDirection:'row',alignItems:'center',gap:5,backgroundColor:tc('rgba(255,255,255,0.12)'),borderRadius:999,paddingHorizontal:10,paddingVertical:5},
 heroChipText:{color:C.white,fontSize:12,fontWeight:'800'},
 heroDay:{color:tc('#D4F6F2'),fontSize:14,fontWeight:'600'},
 heroTime:{color:C.white,fontSize:64,lineHeight:70,fontWeight:'800',letterSpacing:-2.5},
 heroPlace:{flexDirection:'row',alignItems:'center',gap:5},heroPlaceText:{color:tc('#D4F6F2'),fontSize:13,flex:1},
 heroLink:{color:C.white,fontSize:13,fontWeight:'800',marginTop:4,textDecorationLine:'underline'},
 board:{flexDirection:'row',alignItems:'center',justifyContent:'space-around',paddingVertical:6},
 boardSide:{alignItems:'center',flex:1},boardLabel:{fontSize:12,fontWeight:'900',letterSpacing:1},
 boardCount:{color:C.white,fontSize:40,lineHeight:46,fontWeight:'800'},boardVs:{color:C.muted,fontSize:13,fontWeight:'900'},
 teamsRow:{flexDirection:'row',gap:8},teamCol:{flex:1,minWidth:0,gap:4,borderTopWidth:3,paddingTop:6},teamPlayer:{width:'100%'},
 faces:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',rowGap:6},
 face:{width:38,height:38,borderRadius:19,backgroundColor:C.surface2,borderWidth:2,borderColor:C.background,alignItems:'center',justifyContent:'center',overflow:'hidden'},
 bringFriend:{marginTop:12,padding:12,borderRadius:14,borderWidth:1,borderColor:'rgba(94,230,200,.45)',backgroundColor:'rgba(44,224,198,.08)',gap:6},
 bringFriendTitle:{color:C.white,fontSize:15,fontWeight:'800'},
 bringFriendRow:{flexDirection:'row',alignItems:'center',gap:14,marginTop:4},
 facesInvite:{marginLeft:10,color:tc('#FFB547'),fontSize:14,fontWeight:'800',alignSelf:'center'},
 faceFree:{borderStyle:'dashed',borderColor:tc('#FFB547'),backgroundColor:'transparent'},faceFreeText:{color:tc('#FFB547'),fontSize:12,fontWeight:'800'},
 stats:{flexDirection:'row',gap:8},
 stat:{flex:1,minWidth:0,backgroundColor:C.surface,borderRadius:14,paddingVertical:10,paddingHorizontal:12,gap:2},
 statLabel:{color:C.muted,fontSize:11,fontWeight:'600'},
 statValue:{color:C.white,fontSize:24,lineHeight:28,fontWeight:'800',letterSpacing:-0.6},
 statMax:{color:C.muted},
 statHint:{color:C.mint,fontSize:11,fontWeight:'600'},
 linkList:{borderRadius:14,backgroundColor:IS_LIGHT?C.surface2:tc('rgba(0,0,0,0.14)'),overflow:'hidden'},
 wrap:{gap:12},
 status:{alignSelf:'flex-start',color:tc('#BBF7D0'),fontWeight:'800',fontSize:12,paddingHorizontal:12,paddingVertical:4,borderRadius:999,backgroundColor:tc('rgba(0,230,118,0.12)')},
 statusClosed:{color:C.muted,backgroundColor:tc('rgba(148,163,184,0.14)')},
 eyebrow:{color:tc('#7DD3FC'),fontWeight:'800',fontSize:12,letterSpacing:0.6},
 title:{color:C.white,fontSize:34,fontWeight:'900'},
 seasonRow:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},
 season:{color:tc('#FFE08A'),fontWeight:'800',fontSize:12,paddingHorizontal:10,paddingVertical:3,borderRadius:999,borderWidth:1,borderColor:tc('rgba(255,216,77,0.45)')},
 factRow:{flexDirection:'row',gap:10},
 fact:{gap:4,padding:12,borderRadius:14,backgroundColor:tc('rgba(125,211,252,0.05)')},
 factHalf:{flex:1},
 label:{color:tc('#94A3B8'),fontSize:12},
 value:{color:C.white,fontWeight:'800',fontSize:15},
 time:{color:C.mint,fontWeight:'900'},
 chip:{alignSelf:'flex-start',color:C.mint,fontSize:11,fontWeight:'800',paddingHorizontal:8,paddingVertical:2,borderRadius:999,borderWidth:1,borderColor:tc('rgba(124,246,223,0.4)')},
 hint:{color:C.muted,fontSize:13,lineHeight:19},
 link:{color:tc('#7DD3FC'),fontWeight:'800',fontSize:13},
 meeting:{color:tc('#FFE08A'),fontSize:13},
 description:{color:C.white,fontSize:14,lineHeight:21},
 card:{gap:8,padding:14,borderRadius:16,backgroundColor:tc('rgba(10,60,70,0.45)')},
 cardIn:{borderColor:tc('rgba(94,230,200,0.6)')},
 cardTitle:{color:C.white,fontSize:17,fontWeight:'900'},
 box:{gap:8,padding:14,borderRadius:16,backgroundColor:C.surface},
 callBtn:{width:34,height:34,borderRadius:17,backgroundColor:tc('rgba(34,223,203,0.14)'),alignItems:'center',justifyContent:'center',marginRight:6},
 callText:{fontSize:15},
 removeBtn:{width:30,height:30,borderRadius:15,borderWidth:1,borderColor:tc('rgba(148,163,184,0.3)'),alignItems:'center',justifyContent:'center'},
 removeText:{color:C.muted,fontSize:13,fontWeight:'800'},
 boxHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},
 headLink:{color:tc('#7cf6df'),fontWeight:'800',fontSize:13},
 boxTitle:{color:C.white,fontSize:16,fontWeight:'900'},
 team:{gap:6,marginTop:4},
 teamTitle:{color:C.mint,fontWeight:'800',fontSize:13},
 // Two players per row: a full 10-player game fits on one screen.
 playerGrid:{flexDirection:'row',flexWrap:'wrap',gap:6},
 player:{width:'48.9%',flexDirection:'row',alignItems:'center',gap:8,minHeight:46,padding:6,borderRadius:12,backgroundColor:tc('rgba(18,59,74,0.7)')},
 avatar:{width:32,height:32,borderRadius:16,overflow:'hidden',alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:tc('#2B6170')},
 avatarPhoto:{width:32,height:32},
 avatarText:{color:C.white,fontWeight:'800'},
 playerName:{color:C.white,fontWeight:'800',fontSize:14},
 handle:{color:tc('#9FC4C9'),fontSize:12},
 waitlist:{marginTop:6,gap:4,padding:10,borderRadius:12,borderWidth:1,borderStyle:'dashed',borderColor:tc('rgba(255,216,77,0.45)')},
 waitTitle:{color:tc('#FFE08A'),fontWeight:'800'},
 chatHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
});
