import React from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {tc} from '../lib/theme-mode';

export type VenueManageTab='requests'|'stats'|'courts'|'payments'|'team'|'settings';
export const VENUE_MANAGE_TAB_IDS:VenueManageTab[]=['requests','stats','courts','payments','team','settings'];
const LABELS:Record<VenueManageTab,string>={requests:'Pedidos',stats:'Estatísticas',courts:'Campos e horário',payments:'Pagamentos e regras',team:'Equipa',settings:'Definições'};

/** Same sections as the website's venue management tabs. */
export function VenueManageTabs({tabs,active,onChange,pending,needsSetup}:{tabs:VenueManageTab[];active:VenueManageTab;onChange:(t:VenueManageTab)=>void;pending:number;needsSetup:boolean}){
 return <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" contentContainerStyle={styles.row} style={styles.bar}>
  {tabs.map(id=><Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:active===id}} onPress={()=>onChange(id)}
    style={[styles.tab,active===id&&styles.tabOn]}>
   <Text style={[styles.text,active===id&&styles.textOn]}>{t(LABELS[id])}</Text>
   {id==='requests'&&pending>0?<View style={styles.badge}><Text style={styles.badgeText}>{pending}</Text></View>:null}
   {id==='courts'&&needsSetup?<View style={styles.warn} accessibilityLabel={t('Falta configurar')}><Text style={styles.warnText}>!</Text></View>:null}
  </Pressable>)}
 </ScrollView>;
}

const styles=StyleSheet.create({
 bar:{marginBottom:14,flexGrow:0},
 row:{gap:6,padding:4,borderRadius:14,backgroundColor:C.surface},
 tab:{minHeight:44,paddingHorizontal:14,borderRadius:10,flexDirection:'row',alignItems:'center',gap:6},
 tabOn:{backgroundColor:tc('#62e6c4')},
 text:{color:C.white,fontWeight:'800'},
 textOn:{color:tc('#063a35')},
 badge:{minWidth:20,paddingHorizontal:6,borderRadius:999,backgroundColor:tc('#fcd34d'),alignItems:'center'},
 badgeText:{color:tc('#3b2a00'),fontSize:12,fontWeight:'800',lineHeight:20},
 warn:{width:18,height:18,borderRadius:9,backgroundColor:tc('#fca5a5'),alignItems:'center',justifyContent:'center'},
 warnText:{color:tc('#3b0000'),fontSize:12,fontWeight:'900'},
});
