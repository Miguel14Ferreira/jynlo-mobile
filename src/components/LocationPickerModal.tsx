import React from 'react';
import {ActivityIndicator,FlatList,Modal,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {t} from '../lib/i18n';
import {tc} from '../lib/theme-mode';
import {C} from '../lib/theme';
import {JynloIcon} from './JynloIcon';
import type {SocialPlace} from '../lib/social-place-search';

type Props={
 visible:boolean;
 value:string;
 onChangeText:(value:string)=>void;
 options:SocialPlace[];
 loading:boolean;
 /** True once the text is a place picked from the suggestions. */
 verified:boolean;
 onPick:(place:SocialPlace)=>void;
 onClear:()=>void;
 onClose:()=>void;
};

/**
 * Instagram-style place search: the field sits at the top, under the title, so it is never hidden by the
 * keyboard, and the suggestions fill the space below it.
 */
export default function LocationPickerModal({visible,value,onChangeText,options,loading,verified,onPick,onClear,onClose}:Props){
 return <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
  <SafeAreaView style={styles.screen} edges={['top','bottom']}>
   <View style={styles.head}>
    <Text style={styles.title}>{t('Adicionar localização')}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Concluído')} onPress={onClose} hitSlop={10}>
     <Text style={styles.done}>{t('Concluído')}</Text></Pressable>
   </View>
   <View style={styles.searchRow}>
    <JynloIcon name="location" size={19} color={C.mint}/>
    <TextInput autoFocus value={value} onChangeText={onChangeText} placeholder={t('Procurar um local')}
     accessibilityLabel={t('Procurar um local')} placeholderTextColor={C.muted} maxLength={160}
     returnKeyType="search" style={styles.input}/>
    {value?<Pressable accessibilityRole="button" accessibilityLabel={t('Remover localização')} onPress={onClear} hitSlop={10}>
     <JynloIcon name="close" size={18} color={C.muted}/></Pressable>:null}
   </View>
   {loading?<View style={styles.hintRow}><ActivityIndicator color={C.mint}/><Text style={styles.hint}>{t('A procurar localizações…')}</Text></View>:null}
   {verified?<Text style={styles.hint}>{t('Localização escolhida: {v}',{v:value})}</Text>
    :value.trim().length>=2&&!loading&&options.length===0?<Text style={styles.hint}>{t('Sem resultados. Experimenta outro nome ou a cidade.')}</Text>
    :value.trim().length<2?<Text style={styles.hint}>{t('Escreve o nome do campo, do pavilhão ou da cidade.')}</Text>:null}
   <FlatList data={options} keyExtractor={place=>place.id} keyboardShouldPersistTaps="handled"
    renderItem={({item})=><Pressable accessibilityRole="button" accessibilityLabel={t('Escolher localização {v}',{v:item.label})}
     onPress={()=>onPick(item)} style={styles.option}>
     <JynloIcon name="location" size={18} color={C.mint}/>
     <View style={{flex:1}}><Text style={styles.optionTitle}>{item.label}</Text>
      {item.subtitle?<Text style={styles.hint}>{item.subtitle}</Text>:null}</View>
    </Pressable>}/>
  </SafeAreaView>
 </Modal>;
}

const styles=StyleSheet.create({
 screen:{flex:1,backgroundColor:C.background,paddingHorizontal:16,gap:12},
 head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingTop:10},
 title:{color:C.white,fontSize:20,fontWeight:'900'},
 done:{color:C.mint,fontWeight:'800',fontSize:16},
 searchRow:{flexDirection:'row',alignItems:'center',gap:10,borderWidth:1,borderColor:C.border,borderRadius:16,
  paddingHorizontal:14,minHeight:50,backgroundColor:tc('rgba(255,255,255,0.04)')},
 input:{flex:1,color:C.white,fontSize:16,paddingVertical:10},
 hintRow:{flexDirection:'row',alignItems:'center',gap:8},
 hint:{color:C.muted,fontSize:13},
 option:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:13,borderBottomWidth:1,borderBottomColor:C.border},
 optionTitle:{color:C.white,fontWeight:'800',fontSize:15}
});
