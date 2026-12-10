import React from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {tc} from '../lib/theme-mode';
import {COMPANY_KINDS,type CompanyInput} from '../lib/company-api';

const FIELDS:{key:Exclude<keyof CompanyInput,'kind'>;label:string;limit:number;multiline?:boolean;keyboard?:'email-address'|'phone-pad'|'url'|'number-pad'}[]=[
 {key:'name',label:'Nome da empresa',limit:140},
 {key:'nif',label:'NIF',limit:20,keyboard:'number-pad'},
 {key:'contactEmail',label:'Email de contacto',limit:160,keyboard:'email-address'},
 {key:'contactPhone',label:'Telefone',limit:30,keyboard:'phone-pad'},
 {key:'website',label:'Site',limit:255,keyboard:'url'},
 {key:'billingAddress',label:'Morada fiscal',limit:255},
 {key:'description',label:'Descrição (aparece na página pública)',limit:1000,multiline:true},
];

/** Same fields as the website's company form. */
export function CompanyForm({value,onChange,disabled,short}:{value:CompanyInput;onChange:(v:CompanyInput)=>void;disabled?:boolean;short?:boolean}){
 const fields=short?FIELDS.filter(f=>f.key==='name'||f.key==='nif'||f.key==='contactEmail'):FIELDS;
 return <View style={{gap:10}}>
  <Text style={companyStyles.label}>{t('Tipo')}</Text>
  <View style={companyStyles.chips}>{COMPANY_KINDS.map(k=><Pressable key={k.id} accessibilityRole="radio" accessibilityState={{selected:value.kind===k.id}} disabled={disabled}
   onPress={()=>onChange({...value,kind:k.id})} style={[companyStyles.chip,value.kind===k.id&&companyStyles.chipOn]}>
   <Text style={[companyStyles.chipText,value.kind===k.id&&companyStyles.chipTextOn]}>{t(k.label)}</Text></Pressable>)}</View>
  {fields.map(f=><View key={f.key} style={{gap:4}}>
   <Text style={companyStyles.label}>{t(f.label)}</Text>
   <TextInput value={value[f.key]} onChangeText={v=>onChange({...value,[f.key]:v})} maxLength={f.limit} editable={!disabled} multiline={f.multiline}
    keyboardType={f.keyboard} autoCapitalize={f.keyboard==='email-address'||f.keyboard==='url'?'none':'sentences'} accessibilityLabel={t(f.label)}
    placeholderTextColor={C.muted} style={[companyStyles.input,f.multiline&&companyStyles.multiline]}/>
  </View>)}
 </View>;
}

export const companyStyles=StyleSheet.create({
 h1:{color:C.white,fontSize:26,fontWeight:'900'},
 h2:{color:C.white,fontSize:18,fontWeight:'800',marginTop:6},
 hint:{color:C.muted,fontSize:14,lineHeight:20},
 label:{color:C.muted,fontSize:13,fontWeight:'700'},
 input:{minHeight:46,paddingHorizontal:12,borderRadius:12,borderWidth:1,borderColor:C.border,backgroundColor:C.background,color:C.white,fontSize:15},
 multiline:{height:95,textAlignVertical:'top',paddingTop:12},
 card:{padding:14,borderRadius:16,borderWidth:1,borderColor:C.border,backgroundColor:C.surface,gap:6},
 row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
 name:{color:C.white,fontSize:16,fontWeight:'800',flexShrink:1},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:8},
 chip:{paddingHorizontal:12,paddingVertical:8,borderRadius:999,borderWidth:1,borderColor:C.border},
 chipOn:{backgroundColor:tc('#7cf6df'),borderColor:tc('#7cf6df')},
 chipText:{color:C.white,fontWeight:'700'},
 chipTextOn:{color:'#04130d'},
 badgeOk:{color:tc('#7cf6df'),fontWeight:'800',fontSize:13},
 badgeWait:{color:'#fde68a',fontWeight:'800',fontSize:13},
 tile:{flexGrow:1,flexBasis:'45%',padding:12,borderRadius:14,borderWidth:1,borderColor:C.border,gap:2},
 tileValue:{color:C.white,fontSize:22,fontWeight:'900'},
});
