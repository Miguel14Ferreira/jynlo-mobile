import {tc} from '../../../src/lib/theme-mode';
import React,{useCallback,useRef,useState} from 'react';
import {t} from '../../../src/lib/i18n';
import {Alert,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {useFocusEffect,useLocalSearchParams,useRouter} from 'expo-router';
import {Button,DemoBanner,Loader,Message,Page} from '../../../src/components/UI';
import {useAuth} from '../../../src/lib/auth';
import {SessionOfficialResultCard} from '../../../src/components/SessionOfficialResultCard';
import {C} from '../../../src/lib/theme';
import {competitionSessionRoster,recordedCompetitionSessionIds,recordCompetitionSessionResult,recordedCompetitionSessionResult,replaceCompetitionSessionResult,competitionSessionCapabilities,competitionSessionOutsiders,blockCommunityPlayer} from '../../../src/lib/session-competition-api';
import {inviteCommunityMember,removeCommunityMember} from '../../../src/lib/community-api';
import {buildSessionCompetitionResult,editableCompetitionRoster,confirmedPlayerStatistics,confirmedOfficialScore,buildRaceResult,gameResultFormat,parseDuration} from '../../../src/lib/session-competition-result.cjs';
import type {CompetitionOutcome,CompetitionRosterEntry,CompetitionTeam} from '../../../src/lib/session-competition-result.cjs';

export default function SessionCompetitionResultScreen(){
 const params=useLocalSearchParams<{id:string;communityId?:string;sport?:string}>();
 const sport=typeof params.sport==='string'?params.sport:'';
 const football=sport==='Futebol';
 // Race sports record a finishing order (with optional time); individual judged/scored/measured
 // sports a final placing; activities have no result. Team and duel sports keep A/B/empate.
 const [format,setFormat]=useState(gameResultFormat(sport));
 const race=format==='race'||format==='placement',timed=format==='race';
 const sessionId=typeof params.id==='string'&&/^[1-9]\d*$/.test(params.id)?Number(params.id):NaN;
 const communityId=typeof params.communityId==='string'&&/^[1-9]\d*$/.test(params.communityId)?Number(params.communityId):NaN;
 const valid=Number.isSafeInteger(sessionId)&&Number.isSafeInteger(communityId);
 const auth=useAuth(),router=useRouter();
 const [roster,setRoster]=useState<CompetitionRosterEntry[]>([]);
 const [outcome,setOutcome]=useState<CompetitionOutcome|null>(null);
 const [scoreA,setScoreA]=useState(''),[scoreB,setScoreB]=useState('');
 const [scoreSupported,setScoreSupported]=useState(false);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
 const [recordedPlayers,setRecordedPlayers]=useState<CompetitionRosterEntry[]>([]);
 const [recorded,setRecorded]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
 // After the result: who missed it ("Alguém faltou?") and who played from outside the community.
 const [absentees,setAbsentees]=useState<{key:string;label:string;account:boolean;done:string}[]>([]);
 const [outsiders,setOutsiders]=useState<{username:string;done:string}[]>([]);
 const [followBusy,setFollowBusy]=useState('');
 // Only «Quem venceu?» is required; score and goals live in «Acrescentar mais». editing = adding them to a recorded game.
 const [more,setMore]=useState(false),[editing,setEditing]=useState(false),[teamsOpen,setTeamsOpen]=useState(false);
 const [playerStatsSupported,setPlayerStatsSupported]=useState(false);
 const generation=useRef(0),writing=useRef(false);
 const identity=(auth.username||'')+'|'+(auth.token||'')+'|'+sessionId+'|'+communityId+'|'+sport;
 const identityRef=useRef(identity);
 identityRef.current=identity;
 const [loadedIdentity,setLoadedIdentity]=useState('');
 const confirmedIdentity=loadedIdentity===identity;
 const teamsReady=roster.some(p=>p.selected&&p.team==='A')&&roster.some(p=>p.selected&&p.team==='B')&&roster.filter(p=>p.selected).every(p=>p.team==='A'||p.team==='B');
 const load=useCallback(async()=>{
  const version=++generation.current,actor=identity;
  setRoster([]);setOutcome(null);setScoreA('');setScoreB('');setRecorded(false);setEditing(false);setMore(false);setTeamsOpen(false);setPlayerStatsSupported(false);setScoreSupported(false);setError('');setSuccess('');setLoadedIdentity('');
  if(!valid||!auth.token||!auth.username){setLoading(false);return;}
  setLoading(true);
  try{
   const [players,recordedIds,capabilities]=await Promise.all([
    competitionSessionRoster(communityId,sessionId,auth.token),
    recordedCompetitionSessionIds(communityId,auth.token),
    competitionSessionCapabilities(communityId,sessionId,auth.token).catch(()=>null)
   ]);
   if(version!==generation.current||actor!==identityRef.current)return;
   if(!Array.isArray(recordedIds))throw Error(t('O servidor não confirmou os resultados anteriores.'));
   const already=recordedIds.includes(sessionId);
   setRecorded(already);
   setPlayerStatsSupported(football&&capabilities?.version===1&&capabilities.footballGoalsAssists===true);
   setScoreSupported(football&&capabilities?.version===1&&capabilities.footballFinalScore===true);
   const serverFormat=capabilities?.format==='RACE'?'race':capabilities?.format==='PLACEMENT'?'placement'
    :capabilities?.format==='NONE'?'none':capabilities?.format==='TEAMS'?'teams':null;
   const resolved=serverFormat??gameResultFormat(sport);
   setFormat(resolved);
   const isRace=resolved==='race'||resolved==='placement';
   // In a race everyone who confirmed took part unless marked otherwise; there are no teams.
   setRecordedPlayers(already?editableCompetitionRoster(players):[]);
   if(!already)setRoster(isRace?editableCompetitionRoster(players).map(p=>({...p,selected:true,time:''})):editableCompetitionRoster(players));
   setLoadedIdentity(actor);
  }catch(e){
   if(version===generation.current&&actor===identityRef.current)
    setError(e instanceof Error?e.message:t('Não foi possível consultar os dados desta comunidade.'));
  }finally{if(version===generation.current&&actor===identityRef.current)setLoading(false);}
 },[communityId,sessionId,auth.token,auth.username,valid,identity]);
 useFocusEffect(useCallback(()=>{
  void load();
  return()=>{generation.current++;setRoster([]);setLoadedIdentity('');};
 },[load]));
 const change=(id:number,patch:Partial<CompetitionRosterEntry>)=>{
  if(busy||writing.current||!confirmedIdentity||recorded)return;
  setRoster(current=>current.map(p=>p.id===id?{...p,...patch}:p));
  setError('');
 };
 const move=(id:number,step:-1|1)=>{
  if(busy||writing.current||!confirmedIdentity||recorded)return;
  setRoster(current=>{
   const order=current.filter(p=>p.selected),i=order.findIndex(p=>p.id===id),target=order[i+step];
   if(i<0||!target)return current;
   const next=[...current],a=next.findIndex(p=>p.id===id),b=next.findIndex(p=>p.id===target.id);
   [next[a],next[b]]=[next[b]!,next[a]!];return next;
  });
 };
 /** «Acrescentar marcador e golos»: reopen the form with what was recorded, then replace it. */
 async function startEdit(){
  if(!auth.token||busy)return;
  setBusy(true);setError('');setSuccess('');
  try{
   const r=await recordedCompetitionSessionResult(communityId,sessionId,auth.token);
   if(!r||r.outcome==='RACE')throw Error(t('Este resultado não pode ser completado aqui.'));
   const key=(v:string|null|undefined)=>String(v||'').trim().toLowerCase();
   const next=recordedPlayers.map(p=>{
    const hit=r.players.find(x=>(x.username&&key(x.username)===key(p.username))||(!x.username&&key(x.name)===key(p.label)));
    return {...p,selected:!!hit,team:(hit?.team==='A'||hit?.team==='B')?hit.team:p.team,
     goals:hit&&hit.goals>0?String(hit.goals):'',assists:hit&&hit.assists>0?String(hit.assists):''};
   });
   setRoster(next);setOutcome(r.outcome);setScoreA(r.scoreA==null?'':String(r.scoreA));setScoreB(r.scoreB==null?'':String(r.scoreB));
   setEditing(true);setMore(true);setRecorded(false);
  }catch(e){setError(e instanceof Error?e.message:t('Não foi possível abrir o resultado registado.'));}
  finally{setBusy(false);}
 }
 function confirmRace(){
  if(!confirmedIdentity||recorded||busy||writing.current||!auth.token||!valid)return;
  let payload:ReturnType<typeof buildRaceResult>;
  try{payload=buildRaceResult(timed?roster:roster.map(p=>({...p,time:''})));}
  catch(e){setError(e instanceof Error?e.message:t('Confirma a ordem de chegada.'));return;}
  const version=generation.current,actor=identity,token=auth.token;
  const first=roster.find(p=>p.selected)?.label||'';
  Alert.alert(t('Registar classificação?'),t('1.º lugar: {name} · {n} participantes. Esta ação cria uma jornada na classificação e não pode ser repetida.',{name:first,n:payload.players.length}),[
   {text:t('Voltar'),style:'cancel'},
   {text:t('Registar'),onPress:()=>{
    if(writing.current||version!==generation.current||actor!==identityRef.current)return;
    setBusy(true);writing.current=true;setError('');
    recordCompetitionSessionResult(communityId,sessionId,token,payload).then(reply=>{
     if(version!==generation.current||actor!==identityRef.current)return;
     if(!Number.isSafeInteger(reply?.id)||reply.id<=0)
      throw Error(t('O servidor não confirmou a jornada. Verifica as classificações antes de repetir.'));
     if(editing){setEditing(false);setRecorded(true);setRecordedPlayers(roster);setRoster([]);setMore(false);
      setSuccess(t('Resultado atualizado.'));return;}
     setAbsentees(roster.filter(p=>!p.selected).map(p=>({key:p.username,label:p.label,account:!p.username.startsWith('guest:'),done:''})));
     void competitionSessionOutsiders(communityId,sessionId,token).then(list=>setOutsiders((list||[]).map(username=>({username,done:''})))).catch(()=>{});
     setRecorded(true);setRoster([]);
     setSuccess(t('Classificação registada. Os pontos por lugar já contam para a época.'));
    }).catch(e=>{
     if(version===generation.current&&actor===identityRef.current)
      setError((e instanceof Error?e.message:t('Não foi possível confirmar o registo.'))+' '+t('Consulta as jornadas antes de repetir, para evitar resultados duplicados.'));
    }).finally(()=>{if(version===generation.current&&actor===identityRef.current)setBusy(false);writing.current=false;});
   }}
  ]);
 }
 function confirm(){
  if(race){confirmRace();return;}
  if(!confirmedIdentity||recorded||busy||writing.current||!auth.token||!valid)return;
  let payload:ReturnType<typeof buildSessionCompetitionResult>;
  try{payload=buildSessionCompetitionResult(outcome,roster,sport,scoreA,scoreB);}
  catch(e){setError(e instanceof Error?e.message:t('Confirma jogadores e equipas.'));return;}
  const version=generation.current,actor=identity,token=auth.token;
  const label=(outcome==='DRAW'?t('Empate'):outcome==='A'?t('Equipa A venceu'):t('Equipa B venceu'))+
    (payload.scoreA!==undefined?' · '+payload.scoreA+'–'+payload.scoreB:'');
  Alert.alert(editing?t('Guardar o resultado?'):t('Registar resultado oficial?'),label+' · '+payload.players.length+' '+(editing?t('jogadores. Substitui o resultado que estava registado.'):t('jogadores. Esta ação cria uma jornada na classificação e não pode ser repetida.')),[
   {text:t('Voltar'),style:'cancel'},
   {text:t('Registar resultado'),onPress:()=>{
    if(writing.current||version!==generation.current||actor!==identityRef.current)return;
    writing.current=true;setBusy(true);setError('');
    let submitted=false;
    // Older servers can silently discard unknown JSON player-stat fields
    // while creating an irreversible round. Never send those statistics until
    // this authenticated endpoint confirms that the server understands them.
    void (async()=>{
     if(payload.players.some(player=>player.goals!==undefined||player.assists!==undefined)||payload.scoreA!==undefined){
      let capabilities:Awaited<ReturnType<typeof competitionSessionCapabilities>>;
      try{capabilities=await competitionSessionCapabilities(communityId,sessionId,token);}
      catch{throw Error(t('Ainda não é possível registar golos e assistências. Nenhuma jornada foi enviada. Deixa os golos e assistências em branco e tenta outra vez.'));}
      if(version!==generation.current||actor!==identityRef.current)return null;
      if(capabilities?.version!==1||
         (payload.players.some(player=>player.goals!==undefined||player.assists!==undefined)&&capabilities.footballGoalsAssists!==true)||
         (payload.scoreA!==undefined&&capabilities.footballFinalScore!==true))
       throw Error(t('Este servidor ainda não suporta o marcador oficial ou as estatísticas enviadas. Nenhuma jornada foi enviada.'));
     }
     // A user might switch account or navigate away during the capabilities GET.
     if(version!==generation.current||actor!==identityRef.current)return null;
     submitted=true;
     return editing?replaceCompetitionSessionResult(communityId,sessionId,token,payload):recordCompetitionSessionResult(communityId,sessionId,token,payload);
    })().then(reply=>{
     if(!reply||version!==generation.current||actor!==identityRef.current)return;
     if(!Number.isSafeInteger(reply?.id)||reply.id<=0)
      throw Error(t('O servidor não confirmou a jornada. Verifica as classificações antes de repetir.'));
     if(editing){setEditing(false);setRecorded(true);setRecordedPlayers(roster);setRoster([]);setMore(false);
      setSuccess(t('Resultado atualizado.'));return;}
     setAbsentees(roster.filter(p=>!p.selected).map(p=>({key:p.username,label:p.label,account:!p.username.startsWith('guest:'),done:''})));
     void competitionSessionOutsiders(communityId,sessionId,token).then(list=>setOutsiders((list||[]).map(username=>({username,done:''})))).catch(()=>{});
     setRecorded(true);setRoster([]);
     if(confirmedPlayerStatistics(payload,reply)&&confirmedOfficialScore(payload,reply))
      setSuccess(t('Jornada registada. O marcador oficial e as estatísticas confirmadas já contam para a classificação.'));
     else setSuccess(t('A jornada foi criada, mas não foi possível confirmar o marcador ou os golos e assistências guardados. Consulta a classificação antes de voltares a registar dados.'));
    }).catch(e=>{
     if(version===generation.current&&actor===identityRef.current)
      setError((e instanceof Error?e.message:t('Não foi possível confirmar o registo.'))+
       (submitted?' '+t('Consulta as jornadas antes de repetir, para evitar resultados duplicados.'):''));
    }).finally(()=>{writing.current=false;if(version===generation.current&&actor===identityRef.current)setBusy(false);});
   }}
  ]);
 }
 if(!valid)return <Page><Message tone="error">{t('Jogo ou comunidade inválida.')}</Message></Page>;
 return <Page>
  <DemoBanner/>
  <Text style={styles.hint}>{t('Registo rápido de vitória ou empate para as classificações da comunidade. O resultado é validado pelo servidor e só a administração da comunidade pode submetê-lo.')}</Text>
  <Message>{format==='none'?t('Esta atividade não tem vencedores, por isso não há resultado a registar.'):race?(timed?t('Indica a ordem de chegada de quem participou. Os pontos vêm da tabela de pontos por lugar da época.'):t('Indica a classificação final de quem participou. Os pontos vêm da tabela de pontos por lugar da época.')):football?(scoreSupported?t('Regista o marcador oficial e, se souberes, os golos e assistências dos jogadores. Não são inferidos dados em falta.'):t('Ainda não é possível registar o marcador. Podes registar vitória ou empate.')):t('Este formulário regista a vitória ou o empate. Estatísticas individuais desta modalidade não são calculadas automaticamente.')}</Message>
  {loading?<Loader/>:null}
  {error?<Message tone="error">{error}</Message>:null}
  {error&&!busy&&auth.token?<Button secondary title={t('Verificar novamente')} onPress={()=>{void load();}}/>:null}
  {success?<Message>{success}</Message>:null}
  {!auth.token?<Button title={t('Iniciar sessão')} onPress={()=>router.push('/login')}/>:null}
  {recorded&&(absentees.length>0||outsiders.length>0)?<View style={styles.panel}>
    {absentees.length?<Text style={styles.sectionTitle}>{t('Quem faltou')}</Text>:null}
    {absentees.map(p=><View key={p.key} style={{gap:6,paddingVertical:6}}>
      <Text style={styles.playerName}>{p.label}</Text>
      {p.done?<Text style={styles.hint}>{p.done}</Text>:<>
        {([[14,t('Bloquear 2 semanas')],[30,t('Bloquear 1 mês')],[null,t('Bloquear até desbloquear')]] as [number|null,string][]).map(([days,label])=>
          <Button key={String(days)} secondary title={label} disabled={!!followBusy} onPress={()=>{
            if(!auth.token)return;setFollowBusy(p.key);
            blockCommunityPlayer(communityId,p.key,days,auth.token)
             .then(()=>setAbsentees(list=>list.map(x=>x.key===p.key?{...x,done:days===null?t('Inscrições bloqueadas até levantares o bloqueio.'):t('Inscrições bloqueadas durante {days} dias.',{days})}:x)))
             .catch(e=>setAbsentees(list=>list.map(x=>x.key===p.key?{...x,done:e instanceof Error?e.message:t('Não foi possível bloquear.')}:x)))
             .finally(()=>setFollowBusy(''));}}/>)}
        {p.account?<Button danger title={t('Remover da comunidade')} disabled={!!followBusy} onPress={()=>{
            if(!auth.token||!auth.username)return;setFollowBusy(p.key);
            removeCommunityMember(communityId,p.key,auth.token,auth.username)
             .then(()=>setAbsentees(list=>list.map(x=>x.key===p.key?{...x,done:t('Removido da comunidade.')}:x)))
             .catch(e=>setAbsentees(list=>list.map(x=>x.key===p.key?{...x,done:e instanceof Error?e.message:t('Não foi possível remover.')}:x)))
             .finally(()=>setFollowBusy(''));}}/>:null}
        <Button secondary title={t('Não fazer nada')} onPress={()=>setAbsentees(list=>list.map(x=>x.key===p.key?{...x,done:t('Sem alterações.')}:x))}/>
      </>}
    </View>)}
    {outsiders.length?<>
      <Text style={styles.sectionTitle}>{t('Jogaram pessoas de fora da comunidade')}</Text>
      <Text style={styles.hint}>{t('O resultado já conta para elas. Queres convidá-las para a comunidade?')}</Text>
    </>:null}
    {outsiders.map(o=><View key={o.username} style={{gap:6,paddingVertical:6}}>
      <Text style={styles.playerName}>@{o.username}</Text>
      {o.done?<Text style={styles.hint}>{o.done}</Text>:<>
        <Button title={t('Convidar')} disabled={!!followBusy} onPress={()=>{
          if(!auth.token||!auth.username)return;setFollowBusy(o.username);
          inviteCommunityMember(communityId,o.username,auth.token,auth.username)
           .then(()=>setOutsiders(list=>list.map(x=>x.username===o.username?{...x,done:t('Convite enviado. Entra quando aceitar.')}:x)))
           .catch(e=>setOutsiders(list=>list.map(x=>x.username===o.username?{...x,done:e instanceof Error?e.message:t('Não foi possível enviar o convite.')}:x)))
           .finally(()=>setFollowBusy(''));}}/>
        <Button secondary title={t('Não')} onPress={()=>setOutsiders(list=>list.map(x=>x.username===o.username?{...x,done:t('Não convidado.')}:x))}/>
      </>}
    </View>)}
  </View>:null}
  {confirmedIdentity&&recorded?<View style={styles.panel}>
    <Text style={styles.sectionTitle}>{t('Resultado já registado')}</Text>
    <Text style={styles.hint}>{t('O resultado deste jogo já conta para a classificação da comunidade.')}</Text>
    {auth.token?<SessionOfficialResultCard sessionId={sessionId} token={auth.token}/>:null}
    {(['A','B'] as const).map(side=>{const list=recordedPlayers.filter(p=>p.team===side);return list.length?<View key={side} style={{gap:4}}>
     <Text style={styles.sectionTitle}>{t('Equipa {a}',{a:side})}</Text>
     {list.map(p=><Text key={p.id} style={styles.hint}>{p.label}</Text>)}
    </View>:null;})}
    {football&&(scoreSupported||playerStatsSupported)?<Button title={busy?t('A abrir…'):t('Acrescentar marcador e golos')} disabled={busy} onPress={()=>{void startEdit();}}/>:null}
    <Button secondary title={t('Abrir comunidade')} onPress={()=>router.push({pathname:'/communities/[id]',params:{id:String(communityId)}})}/>
   </View>:null}
  {confirmedIdentity&&!recorded&&!loading&&race?<View style={styles.panel}>
    <Text style={styles.sectionTitle}>{timed?t('Ordem de chegada'):t('Classificação final')}</Text>
    <Text style={styles.hint}>{timed?t('Usa as setas para pôr cada um no seu lugar. O tempo é opcional (ex.: 25:40 ou 1:02:30).'):t('Usa as setas para pôr cada um no seu lugar: 1.º, 2.º, 3.º…')}</Text>
    {roster.length===0?<Message>{t('Sem jogadores elegíveis. Atualiza o jogo e confirma as inscrições antes de registar o resultado.')}</Message>:null}
    {roster.filter(p=>p.selected).map((player,index,list)=>{const bad=Number.isNaN(parseDuration(player.time));return <View key={player.id} style={styles.card}>
      <Text style={styles.place}>{index+1}.º</Text>
      <Text style={[styles.playerName,{flex:1}]} numberOfLines={1}>{player.label}</Text>
      {timed?<TextInput accessibilityLabel={t('Tempo de {name}',{name:player.label})} value={player.time||''} editable={!busy}
        onChangeText={value=>change(player.id,{time:value})} placeholder={t('Tempo')} placeholderTextColor={C.muted}
        keyboardType="numbers-and-punctuation" style={[styles.timeInput,bad&&styles.timeBad]}/>:null}
      <Pressable accessibilityRole="button" accessibilityLabel={t('Subir {name}',{name:player.label})} disabled={busy||index===0}
        onPress={()=>move(player.id,-1)} style={[styles.teamButton,index===0&&{opacity:.35}]}><Text style={styles.teamText}>↑</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Descer {name}',{name:player.label})} disabled={busy||index===list.length-1}
        onPress={()=>move(player.id,1)} style={[styles.teamButton,index===list.length-1&&{opacity:.35}]}><Text style={styles.teamText}>↓</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Marcar {user} como faltou',{user:player.label})} disabled={busy}
        onPress={()=>change(player.id,{selected:false})} style={styles.absentBtn}><Text style={styles.absentText}>{t('Faltou')}</Text></Pressable>
    </View>;})}
    {roster.some(p=>!p.selected)?<View style={[styles.zone,styles.zoneAbsent]}>
      <Text style={styles.colTitle}>{t('Não participaram')} ({roster.filter(p=>!p.selected).length})</Text>
      <View style={styles.chips}>{roster.filter(p=>!p.selected).map(player=><Pressable key={player.id} accessibilityRole="button"
       accessibilityLabel={t('{user} afinal participou',{user:player.label})} disabled={busy}
       onPress={()=>change(player.id,{selected:true})} style={styles.chip}><Text style={styles.playerName}>{player.label} ↩</Text></Pressable>)}</View>
    </View>:null}
    <Button title={busy?t('A registar…'):t('Registar classificação')} disabled={busy||!roster.some(p=>p.selected)} onPress={confirm}/>
   </View>:null}
  {confirmedIdentity&&!recorded&&!loading&&!race&&format!=='none'?<View style={styles.panel}>
    <Text style={styles.sectionTitle}>{t('Quem venceu?')}</Text>
    <View style={styles.choiceRow}>
     {([{id:'A',label:t('Equipa A')},{id:'DRAW',label:t('Empate')},{id:'B',label:t('Equipa B')}] as const).map(option=>
      <Pressable key={option.id} accessibilityRole="button" accessibilityState={{selected:outcome===option.id,disabled:busy}}
       disabled={busy} onPress={()=>setOutcome(option.id)}
       style={[styles.choice,outcome===option.id&&styles.choiceActive]}>
       <Text style={styles.choiceText}>{option.label}</Text>
      </Pressable>)}
    </View>
    {teamsReady&&!teamsOpen?<Text style={styles.sectionTitle}>{t('Quem jogou')}</Text>:null}
    {/* Teams already made in the game: no need to go through every player, just confirm. */}
    {teamsReady&&!teamsOpen?<View style={styles.teamsSummary}>
     {(['A','B'] as const).map(side=><Text key={side} style={styles.hint} numberOfLines={2}>
      <Text style={styles.playerName}>{t('Equipa {v}',{v:side})}: </Text>{roster.filter(p=>p.selected&&p.team===side).map(p=>p.label).join(', ')}</Text>)}
     {roster.some(p=>!p.selected)?<Text style={styles.hint}>{t('Faltou')}: {roster.filter(p=>!p.selected).map(p=>p.label).join(', ')}</Text>:null}
     <Pressable accessibilityRole="button" onPress={()=>setTeamsOpen(true)} disabled={busy} style={{minHeight:40,justifyContent:'center'}}>
      <Text style={styles.moreToggleText}>{t('Alterar jogadores ou equipas')}</Text></Pressable>
    </View>:<>
    <Text style={styles.sectionTitle}>{t('Jogadores que participaram')}</Text>
    <Text style={styles.hint}>{t('Confirma quem jogou e em que equipa. Só serão incluídos jogadores inscritos que o servidor devolveu.')}</Text>
    {roster.length===0?<Message>{t('Sem jogadores elegíveis. Atualiza o jogo e confirma as inscrições antes de registar o resultado.')}</Message>:null}
    {roster.length?<>
     <Text style={styles.hint}>{t('Toca num jogador para o trocar de equipa. Quem não apareceu vai para "Faltou".')}</Text>
     <Pressable accessibilityRole="button" disabled={busy||roster.filter(p=>p.selected).length<2} style={styles.shuffle}
      onPress={()=>{const playing=roster.filter(p=>p.selected).map(p=>p.id);for(let i=playing.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const tmp=playing[i]!;playing[i]=playing[j]!;playing[j]=tmp;}
       playing.forEach((id,i)=>change(id,{team:i%2===0?'A':'B'}));}}>
      <Text style={styles.teamText}>{t('Equipas aleatórias')}</Text></Pressable>
     <View style={styles.cols}>
      {(['A','B'] as CompetitionTeam[]).map(team=>{const members=roster.filter(p=>p.selected&&p.team===team);return <View key={team} style={[styles.col,team==='A'?styles.colA:styles.colB]}>
       <Text style={styles.colTitle}>{t('Equipa {v}',{v:team})} · {members.length===1?t('1 jogador'):t('{n} jogadores',{n:members.length})}</Text>
       {members.map(player=><View key={player.id} style={styles.card}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Passar {user} para a outra equipa',{user:player.label})} disabled={busy}
         onPress={()=>change(player.id,{team:team==='A'?'B':'A'})} style={{flex:1,minHeight:44,justifyContent:'center'}}>
         <Text style={styles.playerName} numberOfLines={1}>{player.label} ⇄</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Marcar {user} como faltou',{user:player.label})} disabled={busy}
         onPress={()=>change(player.id,{selected:false})} style={styles.absentBtn}><Text style={styles.absentText}>{t('Faltou')}</Text></Pressable>
       </View>)}
       {members.length===0?<Text style={styles.hint}>{t('Ninguém nesta equipa.')}</Text>:null}
      </View>;})}
     </View>
     {roster.some(p=>p.selected&&p.team!=='A'&&p.team!=='B')?<View style={styles.zone}>
      <Text style={styles.colTitle}>{t('Sem equipa')}</Text>
      {roster.filter(p=>p.selected&&p.team!=='A'&&p.team!=='B').map(player=><View key={player.id} style={styles.card}>
       <Text style={[styles.playerName,{flex:1}]} numberOfLines={1}>{player.label}</Text>
       {(['A','B'] as CompetitionTeam[]).map(team=><Pressable key={team} accessibilityRole="button"
        accessibilityLabel={t('Atribuir {user} à equipa {v}',{user:player.label,v:team})} disabled={busy}
        onPress={()=>change(player.id,{team,selected:true})} style={styles.teamButton}><Text style={styles.teamText}>{team}</Text></Pressable>)}
       <Pressable accessibilityRole="button" disabled={busy} onPress={()=>change(player.id,{selected:false})} style={styles.absentBtn}><Text style={styles.absentText}>{t('Faltou')}</Text></Pressable>
      </View>)}
     </View>:null}
     <View style={[styles.zone,styles.zoneAbsent]}>
      <Text style={styles.colTitle}>{t('Faltou')} ({roster.filter(p=>!p.selected).length})</Text>
      <View style={styles.chips}>{roster.filter(p=>!p.selected).map(player=><Pressable key={player.id} accessibilityRole="button"
       accessibilityLabel={t('{user} afinal jogou',{user:player.label})} disabled={busy}
       onPress={()=>change(player.id,{selected:true})} style={styles.chip}><Text style={styles.playerName}>{player.label} ↩</Text></Pressable>)}</View>
      {roster.every(p=>p.selected)?<Text style={styles.hint}>{t('Ninguém faltou.')}</Text>:null}
     </View>
    </>:null}
    </>}
    {football&&(scoreSupported||playerStatsSupported)?<Pressable accessibilityRole="button" accessibilityState={{expanded:more}}
      onPress={()=>setMore(v=>!v)} style={styles.moreToggle}>
      <Text style={styles.moreToggleText}>{more?t('Esconder extras'):t('Acrescentar mais (opcional)')}</Text>
      <Text style={styles.hint}>{t('Marcador, golos e assistências')}</Text>
    </Pressable>:null}
    {more?<>
    {football&&scoreSupported?<View style={styles.scorePanel}>
      <Text style={styles.sectionTitle}>{t('Marcador oficial')}</Text>
      <Text style={styles.hint}>{t('Preenche ambos os resultados ou deixa ambos vazios. O marcador tem de concordar com o vencedor escolhido.')}</Text>
      <View style={styles.scoreRow}>
        <View style={styles.scoreField}><Text style={styles.statLabel}>{t('Equipa A')}</Text><TextInput accessibilityLabel={t('Golos oficiais Equipa A')}
          value={scoreA} onChangeText={setScoreA} editable={!busy} keyboardType="number-pad" maxLength={2}
          placeholder="—" placeholderTextColor={C.muted} style={styles.scoreInput}/></View>
        <Text style={styles.scoreDivider}>–</Text>
        <View style={styles.scoreField}><Text style={styles.statLabel}>{t('Equipa B')}</Text><TextInput accessibilityLabel={t('Golos oficiais Equipa B')}
          value={scoreB} onChangeText={setScoreB} editable={!busy} keyboardType="number-pad" maxLength={2}
          placeholder="—" placeholderTextColor={C.muted} style={styles.scoreInput}/></View>
      </View>
    </View>:null}
    {football&&playerStatsSupported?<Text style={styles.hint}>{t('Indica apenas as estatísticas que conheces. Deixa em branco quando não souberes; zero significa que confirmaste 0.')}</Text>:null}
    {football&&playerStatsSupported?roster.filter(player=>player.selected).map(player=><View key={'stats-'+player.id} style={styles.statsRow}>
      <Text style={styles.statsName} numberOfLines={1}>{t('{a} · Equipa {b}',{a:player.label,b:player.team||'?'})}</Text>
      <View style={styles.statFields}>
        <View style={styles.statField}><Text style={styles.statLabel}>{t('Golos')}</Text>
          <TextInput accessibilityLabel={t('Golos de {v}',{v:player.label})} value={player.goals}
            keyboardType="number-pad" maxLength={2} editable={!busy}
            onChangeText={value=>change(player.id,{goals:value})} placeholder="—" placeholderTextColor={C.muted} style={styles.statInput}/></View>
        <View style={styles.statField}><Text style={styles.statLabel}>{t('Assistências')}</Text>
          <TextInput accessibilityLabel={t('Assistências de {v}',{v:player.label})} value={player.assists}
            keyboardType="number-pad" maxLength={2} editable={!busy}
            onChangeText={value=>change(player.id,{assists:value})} placeholder="—" placeholderTextColor={C.muted} style={styles.statInput}/></View>
      </View>
    </View>):null}
    </>:null}
    <Button title={busy?t('A registar…'):editing?t('Guardar resultado'):t('Registar resultado nas classificações')} disabled={busy||!roster.length||!outcome} onPress={confirm}/>
   </View>:null}
 </Page>;
}
const styles=StyleSheet.create({
 title:{fontSize:26,color:C.white,fontWeight:'900'},hint:{fontSize:12,color:C.muted,lineHeight:19},
 panel:{padding:16,borderRadius:18,backgroundColor:C.surface,gap:14},
 moreToggle:{gap:2,paddingVertical:12,paddingHorizontal:14,borderRadius:14,borderWidth:1,borderColor:C.border,borderStyle:'dashed'},
 moreToggleText:{color:C.mint,fontWeight:'900',fontSize:14},
 teamsSummary:{gap:6,padding:12,borderRadius:14,backgroundColor:C.surface2},
 sectionTitle:{fontSize:17,fontWeight:'900',color:C.white},
 choiceRow:{flexDirection:'row',gap:7},choice:{flex:1,minHeight:48,padding:8,justifyContent:'center',alignItems:'center',borderRadius:12,borderWidth:1,borderColor:C.border},
 choiceActive:{borderColor:C.mint,backgroundColor:C.surface2},choiceText:{fontSize:12,color:C.white,fontWeight:'800'},
 player:{flexDirection:'row',gap:9,alignItems:'center',minHeight:48,paddingVertical:6,borderBottomWidth:1,borderBottomColor:C.border},
 checkbox:{flex:1,minHeight:44,justifyContent:'center'},playerName:{color:C.white,fontSize:13,fontWeight:'700'},
 cols:{flexDirection:'row',gap:8},col:{flex:1,gap:6,padding:8,borderRadius:12,borderWidth:1,borderStyle:'dashed',minHeight:90},
 colA:{borderColor:C.mint},colB:{borderColor:tc('#82AAFF')},colTitle:{color:C.white,fontWeight:'900',fontSize:13},
 card:{flexDirection:'row',alignItems:'center',gap:4,paddingLeft:8,borderRadius:10,backgroundColor:C.surface2},
 absentBtn:{minHeight:32,paddingHorizontal:8,borderRadius:8,borderWidth:1,borderColor:tc('#7A3B45'),justifyContent:'center',marginRight:4},absentText:{color:tc('#FFC2C2'),fontSize:11,fontWeight:'800'},
 zone:{gap:6,padding:10,borderRadius:12,borderWidth:1,borderStyle:'dashed',borderColor:C.border},zoneAbsent:{borderColor:tc('#7A3B45')},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:6},chip:{minHeight:36,paddingHorizontal:12,borderRadius:18,borderWidth:1,borderColor:C.border,justifyContent:'center'},
 shuffle:{alignSelf:'flex-end',minHeight:40,paddingHorizontal:12,borderRadius:10,borderWidth:1,borderColor:C.border,justifyContent:'center'},
 teamButton:{width:42,minHeight:42,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:C.border,borderRadius:10},
 teamSelected:{borderColor:C.mint,backgroundColor:C.surface2},teamText:{color:C.white,fontSize:13,fontWeight:'900'},
 statsRow:{gap:9,paddingVertical:9,borderBottomWidth:1,borderBottomColor:C.border},statsName:{fontSize:13,color:C.white,fontWeight:'800'},statFields:{flexDirection:'row',gap:10},statField:{flex:1,gap:5},statLabel:{fontSize:11,color:C.muted,fontWeight:'800'},statInput:{minHeight:46,backgroundColor:C.surface2,color:C.white,borderRadius:10,borderWidth:1,borderColor:C.border,paddingHorizontal:12,fontSize:15},
 place:{color:C.mint,fontWeight:'900',fontSize:13,minWidth:30},
 timeInput:{width:78,minHeight:38,backgroundColor:C.surface,color:C.white,borderRadius:8,borderWidth:1,borderColor:C.border,paddingHorizontal:8,fontSize:13},
 timeBad:{borderColor:tc('#FF8F8F')},
 scorePanel:{gap:12},scoreRow:{flexDirection:'row',alignItems:'center',gap:12},scoreField:{flex:1,gap:6},scoreDivider:{color:C.white,fontSize:24,fontWeight:'900'},scoreInput:{minHeight:64,backgroundColor:C.surface2,borderRadius:12,borderWidth:1,borderColor:C.border,color:C.white,textAlign:'center',fontSize:30,fontWeight:'900'}
});
