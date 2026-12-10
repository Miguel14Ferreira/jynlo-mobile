import React,{useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {t,useLanguage} from '../lib/i18n';
import {C} from '../lib/theme';
import {tc} from '../lib/theme-mode';
import {bookingError} from './VenueJynloBooking';
import {venueStats,type VenueStats} from '../lib/venue-jynlo-api';

const WEEKDAYS=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
const PERIODS=[7,30,90];

/** Same as the website's «Estatísticas»: counts only, never who booked. */
export function VenueStatsPanel({venueId,token}:{venueId:number;token:string}){
 const {language}=useLanguage();
 const [days,setDays]=useState(30);
 const [stats,setStats]=useState<VenueStats|null>(null);
 const [error,setError]=useState('');
 useEffect(()=>{
  let alive=true;
  setError('');
  venueStats(venueId,token,days).then(s=>{if(alive)setStats(s);})
   .catch(e=>{if(alive){setStats(null);setError(bookingError(e,t('Não foi possível carregar as estatísticas.')));}});
  return()=>{alive=false;};
 },[venueId,token,days]);
 const locale=language==='en'?'en-GB':language==='es'?'es-ES':'pt-PT';
 const euros=(c:number)=>new Intl.NumberFormat(locale,{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(c/100);
 const hours=(m:number)=>String(Math.round(m/6)/10).replace('.',',');
 const max=(a:number[])=>Math.max(...a,0);
 return <View style={styles.card}>
  <Text style={styles.h2}>{t('Estatísticas')}</Text>
  <View style={styles.chips}>
   {PERIODS.map(d=><Pressable key={d} accessibilityRole="radio" accessibilityState={{checked:days===d}} onPress={()=>setDays(d)}
     style={[styles.chip,days===d&&styles.chipOn]}><Text style={[styles.chipText,days===d&&styles.chipTextOn]}>{t('{n} dias',{n:d})}</Text></Pressable>)}
  </View>
  {error?<Text style={styles.error}>{error}</Text>:!stats?<Text style={styles.muted}>{t('A carregar…')}</Text>:<>
   <View style={styles.tiles}>
    <Tile label={t('Reservas confirmadas')} value={String(stats.confirmed)}
     note={t('{r} pedidos · {c} canceladas · {d} recusadas',{r:stats.requested,c:stats.cancelled,d:stats.declined})}/>
    <Tile label={t('Ocupação')} value={stats.occupancyPercent===null?'—':stats.occupancyPercent+'%'}
     note={stats.occupancyPercent===null?t('Define o horário e os campos para calcular.'):t('{h} h reservadas de {o} h abertas',{h:hours(stats.bookedMinutes),o:hours(stats.openMinutes)})}/>
    <Tile label={t('Receita estimada')} value={euros(stats.estimatedRevenueCents)} note={t('{p} reservas marcadas como pagas',{p:stats.paidConfirmed})}/>
    <Tile label={t('Jogadores')} value={String(stats.players)} note={t('{r} reservaram mais de uma vez',{r:stats.returningPlayers})}/>
    <Tile label={t('Jogos no recinto')} value={String(stats.games)} note={t('Jogos criados na Jynlo com este recinto')}/>
   </View>
   {stats.courts.length?<>
    <Text style={styles.h3}>{t('Ocupação por campo')}</Text>
    {stats.courts.map(c=><View key={c.courtId} style={styles.barRow}
      accessibilityLabel={`${c.name}: ${c.occupancyPercent??0}%, ${c.confirmed} ${t('reservas')}`}>
     <Text style={styles.barLabel} numberOfLines={1}>{c.name}</Text>
     <View style={styles.track}><View style={[styles.fill,{width:`${c.occupancyPercent??0}%`}]}/></View>
     <Text style={styles.barValue}>{c.occupancyPercent===null?'—':c.occupancyPercent+'%'}</Text>
    </View>)}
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
   <Text style={styles.muted}>{t('A receita é estimada a partir do preço das reservas confirmadas. Só contagens: ninguém vê aqui quem reservou.')}</Text>
  </>}
 </View>;
}

function Tile({label,value,note}:{label:string;value:string;note:string}){
 return <View style={styles.tile}>
  <Text style={styles.tileLabel}>{label}</Text>
  <Text style={styles.tileValue}>{value}</Text>
  <Text style={styles.tileNote}>{note}</Text>
 </View>;
}

const styles=StyleSheet.create({
 card:{gap:10,padding:16,borderRadius:16,backgroundColor:C.surface,marginBottom:14},
 h2:{color:C.white,fontSize:18,fontWeight:'900'},
 h3:{color:C.white,fontSize:14,fontWeight:'800',marginTop:6},
 muted:{color:C.muted,fontSize:13,lineHeight:18},
 error:{color:tc('#ffb4b4'),fontSize:14},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:8},
 chip:{minHeight:44,paddingHorizontal:12,justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:C.border},
 chipOn:{backgroundColor:tc('#62e6c4'),borderColor:tc('#62e6c4')},
 chipText:{color:C.white,fontWeight:'800'},
 chipTextOn:{color:tc('#063a35')},
 tiles:{flexDirection:'row',flexWrap:'wrap',gap:8},
 tile:{flexGrow:1,flexBasis:'46%',borderWidth:1,borderColor:C.border,borderRadius:12,padding:10,gap:2},
 tileLabel:{color:C.muted,fontSize:12},
 tileValue:{color:C.white,fontSize:22,fontWeight:'800'},
 tileNote:{color:C.muted,fontSize:11,lineHeight:15},
 barRow:{flexDirection:'row',alignItems:'center',gap:8},
 barLabel:{color:C.white,fontSize:13,width:96},
 track:{flex:1,height:12,borderRadius:4,backgroundColor:tc('rgba(120,190,190,0.16)'),overflow:'hidden'},
 fill:{height:'100%',backgroundColor:tc('#22d3b8'),borderTopRightRadius:4,borderBottomRightRadius:4},
 barValue:{color:C.white,fontSize:13,width:40,textAlign:'right'},
 cols:{flexDirection:'row',alignItems:'flex-end',gap:3,height:110,borderBottomWidth:1,borderBottomColor:C.border},
 col:{flex:1,height:'100%',justifyContent:'flex-end',alignItems:'center'},
 colBar:{width:'100%',maxWidth:24,minHeight:2,borderTopLeftRadius:4,borderTopRightRadius:4,backgroundColor:tc('#22d3b8')},
 colLabel:{color:C.muted,fontSize:10,height:14,marginTop:2},
});
