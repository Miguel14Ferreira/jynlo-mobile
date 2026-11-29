import React,{useCallback,useState} from 'react';
import {Alert,Image,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect,useRouter} from 'expo-router';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {mediaRequestSource} from '../lib/protected-media-source';
import {deleteHighlight,profileHighlights,resolveJynloMedia,type HighlightSummary} from '../lib/social-feed-api';

/** "Destaques" circles on a profile, like Instagram. Opens the highlight in the Story viewer. */
export function ProfileHighlights({username,token,canEdit=false}:{username:string;token:string|null;canEdit?:boolean}){
 const router=useRouter();
 const [items,setItems]=useState<HighlightSummary[]>([]);
 useFocusEffect(useCallback(()=>{
  let alive=true;
  if(!token||!username){setItems([]);return()=>{alive=false;};}
  void profileHighlights(username,token).then(list=>{if(alive)setItems(list);}).catch(()=>{if(alive)setItems([]);});
  return()=>{alive=false;};
 },[username,token]));
 if(!items.length)return null;
 return <View style={styles.wrap}>
  <Text style={styles.title}>{t('Destaques')}</Text>
  {canEdit?<Text style={styles.hint}>{t('Mantém um destaque premido para o apagar. Para tirar uma Story, abre-a e toca em «Tirar do destaque».')}</Text>:null}
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
   {items.map(h=><Pressable key={h.id} accessibilityRole="button" accessibilityLabel={t('Ver destaque {name}',{name:h.title})}
     onPress={()=>router.push({pathname:'/(tabs)',params:{highlightId:String(h.id)}})}
     onLongPress={canEdit?()=>Alert.alert(h.title,t('Apagar este destaque? As Stories com mais de 24 horas deixam de existir.'),[
      {text:t('Cancelar'),style:'cancel'},
      {text:t('Apagar destaque'),style:'destructive',onPress:()=>{void deleteHighlight(h.id,token).then(()=>setItems(list=>list.filter(x=>x.id!==h.id)))
        .catch(e=>Alert.alert(t('Destaques'),e instanceof Error?e.message:t('Não foi possível apagar o destaque.')));}}]):undefined}
     style={styles.item}>
    <View style={styles.ring}>
     {h.coverUrl&&!h.coverVideo?<Image source={mediaRequestSource(resolveJynloMedia(h.coverUrl)||h.coverUrl,token)} style={styles.cover}/>
      :<Text maxFontSizeMultiplier={1.3} style={styles.star}>★</Text>}
    </View>
    <Text style={styles.label} numberOfLines={1}>{h.title}</Text>
   </Pressable>)}
  </ScrollView>
 </View>;
}

const styles=StyleSheet.create({
 wrap:{gap:8,marginVertical:8},
 title:{color:C.white,fontWeight:'900',fontSize:15},
 row:{gap:14,paddingRight:8},
 item:{width:72,alignItems:'center',gap:4},
 ring:{width:64,height:64,borderRadius:32,borderWidth:2,borderColor:C.mint,overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:C.surface},
 cover:{width:'100%',height:'100%'},
 star:{color:C.mint,fontSize:26},
 label:{color:C.white,fontSize:12,fontWeight:'700'},
 hint:{color:C.muted,fontSize:12},
});
