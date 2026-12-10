import React,{useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {router} from 'expo-router';
import {t,useLanguage} from '../lib/i18n';
import {C} from '../lib/theme';
import {tc} from '../lib/theme-mode';
import {Button} from './UI';
import {bookingError} from './VenueJynloBooking';
import {venueStats,type VenueStats} from '../lib/venue-jynlo-api';

const WEEKDAYS=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
const WEEKDAY_NAMES=['segunda','terça','quarta','quinta','sexta','sábado','domingo'];
const PERIODS=[7,30,90];
const INFO={
 confirmed:'Reservas com início neste período que confirmaste.',
 occupancy:'Horas reservadas a dividir pelas horas em que os campos ativos estão abertos, segundo o horário de funcionamento.',
 revenue:'Soma do preço das reservas confirmadas. O valor que recebes por MB WAY ou no local pode ser diferente.',
 unpaid:'Reservas confirmadas que já aconteceram e em que ainda não marcaste «Pagamento recebido».',
 players:'Jogadores diferentes com reservas confirmadas neste período.',
};
type Delta={text:string;up:boolean}|null;

export function statsDelta(now:number,before:number|null|undefined):Delta{
 if(before===null||before===undefined||before<=0)return null;
 const change=Math.round((now-before)*100/before);
 if(change===0)return{text:'=',up:true};
 return{text:(change>0?'+':'')+change+'%',up:change>0};
}
export function statsPointsDelta(now:number|null,before:number|null|undefined):Delta{
 if(now===null||before===null||before===undefined)return null;
 const change=now-before;
 if(change===0)return{text:'=',up:true};
 return{text:(change>0?'+':'')+change+' p.p.',up:change>0};
}

/** Same as the website's «Estatísticas»: counts only, never who booked. */
export function VenueStatsPanel({venueId,token,sport}:{venueId:number;token:string;sport?:string|null}){
 const {language}=useLanguage();
 const [days,setDays]=useState(30);
 const [court,setCourt]=useState<{id:number;name:string}|null>(null);
 const [stats,setStats]=useState<VenueStats|null>(null);
 const [error,setError]=useState('');
 const [info,setInfo]=useState('');
 useEffect(()=>{
  let alive=true;
  setError('');
  venueStats(venueId,token,days,court?.id??null).then(s=>{if(alive)setStats(s);})
   .catch(e=>{if(alive){setStats(null);setError(bookingError(e,t('Não foi possível carregar as estatísticas.')));}});
  return()=>{alive=false;};
 },[venueId,token,days,court]);
 const locale=language==='en'?'en-GB':language==='es'?'es-ES':'pt-PT';
 const euros=(c:number)=>new Intl.NumberFormat(locale,{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(c/100);
 const decimal=(n:number)=>new Intl.NumberFormat(locale,{maximumFractionDigits:1}).format(n);
 const dayLabel=(iso:string)=>new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(iso+'T00:00:00Z'));
 const max=(a:number[])=>Math.max(...a,0);
 const daily=stats?.daily??[];
 const occ=daily.some(p=>p.occupancyPercent!==null);
 const step=daily.length<=7?1:daily.length<=31?7:30;
 return <View style={styles.card}>
  <Text style={styles.h2}>{t('Estatísticas')}</Text>
  <View style={styles.chips}>
   {PERIODS.map(d=><Pressable key={d} accessibilityRole="radio" accessibilityState={{checked:days===d}} onPress={()=>setDays(d)}
     style={[styles.chip,days===d&&styles.chipOn]}><Text style={[styles.chipText,days===d&&styles.chipTextOn]}>{t('{n} dias',{n:d})}</Text></Pressable>)}
  </View>
  {court?<View style={styles.filter}>
   <Text style={styles.muted}>{t('A ver só: {c}',{c:court.name})}</Text>
   <Pressable accessibilityRole="button" onPress={()=>setCourt(null)}><Text style={styles.link}>{t('Ver todos os campos')}</Text></Pressable>
  </View>:null}
  {info?<Pressable accessibilityRole="button" onPress={()=>setInfo('')} style={styles.infoBox}><Text style={styles.muted}>{info}</Text></Pressable>:null}
  {error?<Text style={styles.error}>{error}</Text>:!stats?<Text style={styles.muted}>{t('A carregar…')}</Text>:<>
   <View style={styles.tiles}>
    <Tile label={t('Reservas confirmadas')} value={String(stats.confirmed)} delta={statsDelta(stats.confirmed,stats.previous?.confirmed)}
     note={t('{r} pedidos · {c} canceladas · {d} recusadas',{r:stats.requested,c:stats.cancelled,d:stats.declined})} onInfo={()=>setInfo(t(INFO.confirmed))}/>
    <Tile label={t('Ocupação')} value={stats.occupancyPercent===null?'—':stats.occupancyPercent+'%'}
     delta={statsPointsDelta(stats.occupancyPercent,stats.previous?.occupancyPercent)} onInfo={()=>setInfo(t(INFO.occupancy))}
     note={stats.occupancyPercent===null?t('Define o horário e os campos para calcular.'):t('{a} h reservadas por campo, por dia',{a:decimal(stats.averageBookedHoursPerCourtPerDay??0)})}/>
    <Tile label={t('Receita estimada')} value={euros(stats.estimatedRevenueCents)} delta={statsDelta(stats.estimatedRevenueCents,stats.previous?.estimatedRevenueCents)}
     note={t('{p} reservas marcadas como pagas',{p:stats.paidConfirmed})} onInfo={()=>setInfo(t(INFO.revenue))}/>
    <Tile label={t('Por cobrar')} value={euros(stats.unpaidPastCents??0)} warn={(stats.unpaidPast??0)>0}
     note={t('{n} reservas já jogadas sem pagamento marcado',{n:stats.unpaidPast??0})} onInfo={()=>setInfo(t(INFO.unpaid))}/>
    <Tile label={t('Jogadores')} value={String(stats.players)} delta={statsDelta(stats.players,stats.previous?.players)}
     note={t('{r} reservaram mais de uma vez',{r:stats.returningPlayers})} onInfo={()=>setInfo(t(INFO.players))}/>
    {!court?<Tile label={t('Jogos no recinto')} value={String(stats.games)} note={t('Jogos criados na Jynlo com este recinto')}/>:null}
   </View>
   {stats.previous?<Text style={styles.small}>{t('Comparado com os {n} dias anteriores.',{n:stats.days})}</Text>:null}
   {daily.length?<>
    <Text style={styles.h3}>{occ?t('Ocupação por dia'):t('Reservas por dia')}</Text>
    <View style={[styles.cols,{gap:1}]} accessibilityLabel={daily.map(p=>`${dayLabel(p.date)}: ${occ?(p.occupancyPercent??0)+'%':p.confirmed}`).join(', ')}>
     {daily.map((p,i)=><View key={p.date} style={styles.col}>
      <View style={[styles.colBar,{height:`${occ?Math.min(100,p.occupancyPercent??0):(max(daily.map(x=>x.confirmed))?Math.round(p.confirmed*100/max(daily.map(x=>x.confirmed))):0)}%`}]}/>
      <Text style={styles.colLabel} numberOfLines={1}>{i%step===0?dayLabel(p.date):''}</Text>
     </View>)}
    </View>
   </>:null}
   {stats.courts.length&&!court?<>
    <Text style={styles.h3}>{t('Ocupação por campo')}</Text>
    {stats.courts.map(c=><Pressable key={c.courtId} style={styles.barRow} accessibilityRole="button"
      accessibilityLabel={`${t('Ver só {c}',{c:c.name})}: ${c.occupancyPercent??0}%`} onPress={()=>setCourt({id:c.courtId,name:c.name})}>
     <Text style={styles.barLabel} numberOfLines={1}>{c.name}</Text>
     <View style={styles.track}><View style={[styles.fill,{width:`${c.occupancyPercent??0}%`}]}/></View>
     <Text style={styles.barValue}>{c.occupancyPercent===null?'—':c.occupancyPercent+'%'}</Text>
    </Pressable>)}
    <Text style={styles.small}>{t('Carrega num campo para ver os números só desse campo.')}</Text>
   </>:null}
   <Text style={styles.h3}>{t('Reservas por dia da semana')}</Text>
   <View style={styles.cols} accessibilityLabel={stats.confirmedByWeekday.map((n,i)=>`${t(WEEKDAYS[i]??'')}: ${n}`).join(', ')}>
    {stats.confirmedByWeekday.map((n,i)=><View key={i} style={styles.col}>
     <View style={[styles.colBar,{height:`${max(stats.confirmedByWeekday)?Math.round(n*100/max(stats.confirmedByWeekday)):0}%`}]}/>
     <Text style={styles.colLabel}>{t(WEEKDAYS[i]??'')}</Text>
    </View>)}
   </View>
   <Text style={styles.h3}>{t('Reservas por hora de início')}</Text>
   <View style={styles.cols} accessibilityLabel={stats.confirmedByHour.map((n,h)=>n?`${h}h: ${n}`:'').filter(Boolean).join(', ')||t('Sem reservas')}>
    {stats.confirmedByHour.slice(8).map((n,i)=><View key={i} style={styles.col}>
     <View style={[styles.colBar,{height:`${max(stats.confirmedByHour)?Math.round(n*100/max(stats.confirmedByHour)):0}%`}]}/>
     <Text style={styles.colLabel}>{(i+8)%3===0?`${i+8}h`:''}</Text>
    </View>)}
   </View>
   {stats.quietSlots?.length?<>
    <Text style={styles.h3}>{t('Horas vazias')}</Text>
    <Text style={styles.muted}>{t('Horários em que o recinto está aberto mas quase ninguém reserva. Um jogo aberto nestas horas aparece a quem procura jogo na zona.')}</Text>
    {stats.quietSlots.map(q=><View key={q.dayOfWeek+q.startTime} style={styles.quiet}>
     <Text style={styles.strong}>{t(WEEKDAY_NAMES[q.dayOfWeek-1]??'')}, {q.startTime}–{q.endTime}
      <Text style={styles.small}> · {t('{p}% de ocupação',{p:q.occupancyPercent??0})}</Text></Text>
     <Button secondary title={t('Criar jogo aberto')} onPress={()=>router.push({pathname:'/sessions/create',
      params:{venueId:String(venueId),day:q.nextDate,time:q.startTime,...(sport?{sport}:{})}})}/>
    </View>)}
   </>:null}
   <Text style={styles.muted}>{t('A receita é estimada a partir do preço das reservas confirmadas. Só contagens: ninguém vê aqui quem reservou.')}</Text>
  </>}
 </View>;
}

function Tile({label,value,note,delta,warn,onInfo}:{label:string;value:string;note:string;delta?:Delta;warn?:boolean;onInfo?:()=>void}){
 return <View style={[styles.tile,warn&&styles.tileWarn]}>
  <Pressable disabled={!onInfo} onPress={onInfo} accessibilityRole={onInfo?'button':undefined} accessibilityLabel={onInfo?label+' ⓘ':undefined}>
   <Text style={styles.tileLabel}>{label}{onInfo?' ⓘ':''}</Text></Pressable>
  <Text style={styles.tileValue}>{value}</Text>
  {delta?<Text style={[styles.delta,!delta.up&&styles.deltaDown]}>{delta.text}</Text>:null}
  <Text style={styles.tileNote}>{note}</Text>
 </View>;
}

const styles=StyleSheet.create({
 card:{gap:10,padding:16,borderRadius:16,backgroundColor:C.surface,marginBottom:14},
 h2:{color:C.white,fontSize:18,fontWeight:'900'},
 h3:{color:C.white,fontSize:14,fontWeight:'800',marginTop:6},
 strong:{color:C.white,fontSize:14,fontWeight:'800'},
 muted:{color:C.muted,fontSize:13,lineHeight:18},
 small:{color:C.muted,fontSize:12},
 link:{color:tc('#5ef1d6'),fontSize:13,textDecorationLine:'underline'},
 error:{color:tc('#ffb4b4'),fontSize:14},
 filter:{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center'},
 infoBox:{borderWidth:1,borderColor:C.border,borderRadius:10,padding:10},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:8},
 chip:{minHeight:44,paddingHorizontal:12,justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:C.border},
 chipOn:{backgroundColor:tc('#62e6c4'),borderColor:tc('#62e6c4')},
 chipText:{color:C.white,fontWeight:'800'},
 chipTextOn:{color:tc('#063a35')},
 tiles:{flexDirection:'row',flexWrap:'wrap',gap:8},
 tile:{flexGrow:1,flexBasis:'46%',borderWidth:1,borderColor:C.border,borderRadius:12,padding:10,gap:2},
 tileWarn:{borderColor:tc('rgba(252,211,77,0.6)')},
 tileLabel:{color:C.muted,fontSize:12},
 tileValue:{color:C.white,fontSize:22,fontWeight:'800'},
 tileNote:{color:C.muted,fontSize:11,lineHeight:15},
 delta:{color:tc('#7ae5c5'),fontSize:12,fontWeight:'800'},
 deltaDown:{color:tc('#fca5a5')},
 barRow:{flexDirection:'row',alignItems:'center',gap:8,minHeight:36},
 barLabel:{color:C.white,fontSize:13,width:96},
 track:{flex:1,height:12,borderRadius:4,backgroundColor:tc('rgba(120,190,190,0.16)'),overflow:'hidden'},
 fill:{height:'100%',backgroundColor:tc('#22d3b8'),borderTopRightRadius:4,borderBottomRightRadius:4},
 barValue:{color:C.white,fontSize:13,width:40,textAlign:'right'},
 cols:{flexDirection:'row',alignItems:'flex-end',gap:3,height:110,borderBottomWidth:1,borderBottomColor:C.border},
 col:{flex:1,height:'100%',justifyContent:'flex-end',alignItems:'center'},
 colBar:{width:'100%',maxWidth:24,minHeight:2,borderTopLeftRadius:4,borderTopRightRadius:4,backgroundColor:tc('#22d3b8')},
 colLabel:{color:C.muted,fontSize:10,height:14,marginTop:2},
 quiet:{gap:8,borderWidth:1,borderColor:C.border,borderRadius:12,padding:10},
});
