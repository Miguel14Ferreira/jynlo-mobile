import React,{useMemo,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import type {BookingCourt,BookingHours,VenueBooking} from '../lib/venue-jynlo-api';
import {addDays,calendarLayout,hhmm,isoDay,lisbonParts} from '../lib/venue-calendar.cjs';

const DAY_NAMES=['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'];
const HOUR_PX=52;

/** A venue's bookings on a day calendar: a lane per court, tap a booking to see and answer it. */
export function VenueDayCalendar({bookings,courts,hours,selectedId,onSelect}:{bookings:VenueBooking[];courts:BookingCourt[];
 hours:BookingHours[];selectedId:number;onSelect:(id:number)=>void}){
 const today=lisbonParts(new Date().toISOString()).date;
 const [date,setDate]=useState(today);
 const [courtId,setCourtId]=useState<number|null>(null);
 const layout=useMemo(()=>calendarLayout({bookings,courts,hours,dates:[date],courtId}),[bookings,courts,hours,date,courtId]);
 const active=courts.filter(c=>c.active!==false);
 const height=Math.max(360,(layout.end-layout.start)/60*HOUR_PX);
 const col=layout.columns[0];
 return <View style={styles.wrap}>
  <View style={styles.bar}>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Dia anterior')} onPress={()=>setDate(d=>addDays(d,-1))} style={styles.nav}><Text style={styles.navText}>‹</Text></Pressable>
   <View style={styles.dayLabel}>
    <Text style={[styles.strong,date===today&&{color:C.mint}]}>{t(DAY_NAMES[isoDay(date)-1]??'')} {date.slice(8,10)}/{date.slice(5,7)}</Text>
    {date!==today?<Pressable accessibilityRole="button" onPress={()=>setDate(today)}><Text style={styles.link}>{t('Hoje')}</Text></Pressable>:null}
   </View>
   <Pressable accessibilityRole="button" accessibilityLabel={t('Dia seguinte')} onPress={()=>setDate(d=>addDays(d,1))} style={styles.nav}><Text style={styles.navText}>›</Text></Pressable>
  </View>
  {active.length>1?<View style={styles.chips}>
   {[{id:null as number|null,name:t('Todos os campos')},...active.map(c=>({id:c.id as number|null,name:c.name}))].map(c=>
    <Pressable key={String(c.id)} accessibilityRole="radio" accessibilityState={{checked:courtId===c.id}} onPress={()=>setCourtId(c.id)}
     style={[styles.chip,courtId===c.id&&styles.chipOn]}><Text style={[styles.chipText,courtId===c.id&&styles.chipTextOn]}>{c.name}</Text></Pressable>)}
  </View>:null}
  {layout.lanes>1?<View style={styles.lanesHead}>
   <View style={styles.axis}/>{active.map(c=><Text key={c.id} numberOfLines={1} style={styles.laneName}>{c.name}</Text>)}
  </View>:null}
  <View style={[styles.grid,{height}]}>
   <View style={styles.axis}>
    {layout.ticks.map(tk=><Text key={tk.minutes} style={[styles.tick,{top:`${tk.top}%`}]}>{tk.label}</Text>)}
   </View>
   <View style={styles.day}>
    {layout.ticks.map(tk=><View key={tk.minutes} style={[styles.line,{top:`${tk.top}%`}]}/>)}
    {col?.blocks.map(b=>{
     const state=b.status==='PENDING'?t('Por responder'):b.paid?t('Paga'):t('Confirmada');
     return <Pressable key={b.id} accessibilityRole="button" accessibilityLabel={`${hhmm(b.startMin)}–${hhmm(b.endMin)} · ${b.courtName} · @${b.user} · ${state}`}
      onPress={()=>onSelect(b.id)} style={[styles.block,b.status==='PENDING'?styles.pending:b.paid?styles.paid:styles.confirmed,
       b.id===selectedId&&styles.selected,{top:`${b.top}%`,height:`${b.height}%`,left:`${b.lane/b.lanes*100}%`,width:`${100/b.lanes}%`}]}>
      <Text style={styles.blockStrong} numberOfLines={1}>{hhmm(b.startMin)}{b.paid?' ✓':''}</Text>
      <Text style={styles.blockText} numberOfLines={1}>{b.courtName}</Text>
      <Text style={styles.blockText} numberOfLines={1}>@{b.user}</Text>
     </Pressable>;})}
   </View>
  </View>
  {!col?.blocks.length?<Text style={styles.muted}>{t('Sem reservas neste dia.')}</Text>:null}
  <View style={styles.chips}>
   <Text style={[styles.key,styles.pending]}>{t('Por responder')}</Text>
   <Text style={[styles.key,styles.confirmed]}>{t('Confirmada')}</Text>
   <Text style={[styles.key,styles.paid]}>{t('Paga')} ✓</Text>
  </View>
 </View>;
}

const styles=StyleSheet.create({
 wrap:{gap:10},
 bar:{flexDirection:'row',alignItems:'center',gap:8},
 nav:{minWidth:44,minHeight:44,borderRadius:12,borderWidth:1,borderColor:C.border,alignItems:'center',justifyContent:'center'},
 navText:{color:C.white,fontSize:22,fontWeight:'800'},
 dayLabel:{flex:1,alignItems:'center',gap:2},
 strong:{color:C.white,fontWeight:'800',fontSize:16},
 link:{color:C.mint,fontWeight:'700'},
 muted:{color:C.muted},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:6},
 chip:{paddingHorizontal:12,minHeight:36,justifyContent:'center',borderRadius:999,borderWidth:1,borderColor:C.border},
 chipOn:{backgroundColor:C.mint,borderColor:C.mint},
 chipText:{color:C.white,fontWeight:'700'},
 chipTextOn:{color:'#06201b'},
 lanesHead:{flexDirection:'row',gap:4},
 laneName:{flex:1,color:C.muted,fontSize:11,fontWeight:'700',textAlign:'center'},
 grid:{flexDirection:'row',gap:4},
 axis:{width:42},
 tick:{position:'absolute',right:4,fontSize:11,color:C.muted,transform:[{translateY:-7}]},
 day:{flex:1,borderRadius:10,borderWidth:1,borderColor:C.border,overflow:'hidden'},
 line:{position:'absolute',left:0,right:0,borderTopWidth:1,borderColor:'rgba(96,176,182,.15)'},
 block:{position:'absolute',padding:4,borderRadius:8,borderWidth:1,overflow:'hidden'},
 pending:{backgroundColor:'#fcd34d',borderColor:'#f59e0b',color:'#0b1d26'} as any,
 confirmed:{backgroundColor:'#7ae5c5',borderColor:'#2ce0c6',color:'#0b1d26'} as any,
 paid:{backgroundColor:'#34d399',borderColor:'#059669',color:'#0b1d26'} as any,
 selected:{borderColor:'#ffffff',borderWidth:3,zIndex:2},
 blockStrong:{color:'#0b1d26',fontWeight:'800',fontSize:12},
 blockText:{color:'#0b1d26',fontSize:11},
 key:{paddingHorizontal:10,paddingVertical:3,borderRadius:999,borderWidth:1,fontWeight:'700',fontSize:12,overflow:'hidden'},
});
