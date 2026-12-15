import {tc} from '../lib/theme-mode';
import React,{useMemo,useState} from 'react';
import {FlatList,Modal,Pressable,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {EMOJI_GROUPS} from '../lib/emoji-data.cjs';
import {SKIN_TONES,withSkinTone} from '../lib/emoji-utils.cjs';

type Entry=readonly [string,string,0|1];
const GROUPS=EMOJI_GROUPS as readonly {id:string;emojis:readonly Entry[]}[];
const ICONS:Record<string,string>={recent:'🕘',smileys:'😀',people:'👋',animals:'🐶',food:'🍔',travel:'✈️',activities:'⚽',objects:'💡',symbols:'❤️',flags:'🏳️'};
const LABELS:Record<string,string>={recent:'Recentes',smileys:'Caras',people:'Pessoas',animals:'Animais e natureza',food:'Comida',travel:'Viagens',activities:'Atividades',objects:'Objetos',symbols:'Símbolos',flags:'Bandeiras'};

// Kept for the whole app session (like WhatsApp's "recent" row).
let recentEmojis:Entry[]=[];
let savedTone='';

const normalize=(text:string)=>text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');

/** Full emoji keyboard, like WhatsApp: categories, search in Portuguese and skin tones. */
export function EmojiCatalog({visible,onClose,onPick,title}:{visible:boolean;onClose:()=>void;onPick:(emoji:string)=>void;title?:string}){
 const {width}=useWindowDimensions();
 const columns=width<360?7:8;
 const [query,setQuery]=useState('');
 const [tone,setTone]=useState(savedTone);
 const [group,setGroup]=useState(recentEmojis.length?'recent':'smileys');
 const groups=useMemo(()=>recentEmojis.length?[{id:'recent',emojis:recentEmojis as readonly Entry[]},...GROUPS]:GROUPS,[visible]);
 const shown=useMemo(()=>{
  const q=normalize(query.trim());
  if(q){
   const words=q.split(/\s+/);
   return GROUPS.flatMap(g=>g.emojis).filter(e=>{const text=normalize(e[1]);return words.every(w=>text.includes(w));}).slice(0,200);
  }
  return groups.find(g=>g.id===group)?.emojis??GROUPS[0]?.emojis??[];
 },[query,group,groups]);
 const display=(e:Entry)=>e[2]?withSkinTone(e[0],tone):e[0];
 const pick=(e:Entry)=>{
  recentEmojis=[e,...recentEmojis.filter(r=>r[0]!==e[0])].slice(0,24);
  setQuery('');
  onPick(display(e));
 };
 return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
  <View style={styles.overlay}>
   <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('Fechar')}/>
   <View style={styles.sheet} testID="emoji-catalog">
    <View style={styles.head}>
     <Text style={styles.title}>{title||t('Emojis')}</Text>
     <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar')} onPress={onClose} hitSlop={10}><Text maxFontSizeMultiplier={1.3} style={styles.close}>×</Text></Pressable>
    </View>
    <View style={styles.top}>
     <TextInput testID="emoji-search" value={query} onChangeText={setQuery} placeholder={t('Pesquisar emoji')}
      placeholderTextColor={C.muted} style={styles.search} autoCorrect={false} accessibilityLabel={t('Pesquisar emoji')}/>
     <View style={styles.tones} accessibilityLabel={t('Tom de pele')}>
      {SKIN_TONES.map((value:string,i:number)=><Pressable key={i} accessibilityRole="button"
        accessibilityLabel={t('Tom de pele')+' '+(i+1)} accessibilityState={{selected:value===tone}}
        onPress={()=>{savedTone=value;setTone(value);}} style={[styles.tone,value===tone&&styles.on]}>
        <Text style={styles.toneText}>{withSkinTone('👋',value)}</Text>
      </Pressable>)}
     </View>
    </View>
    {query?null:<View style={styles.groups}>
     {groups.map(g=><Pressable key={g.id} accessibilityRole="button" accessibilityLabel={t(LABELS[g.id]||g.id)}
       accessibilityState={{selected:g.id===group}} onPress={()=>setGroup(g.id)} style={[styles.group,g.id===group&&styles.on]}>
       <Text style={styles.groupText}>{ICONS[g.id]||'•'}</Text>
     </Pressable>)}
    </View>}
    <FlatList key={columns} data={shown as Entry[]} numColumns={columns} keyExtractor={e=>e[0]}
     style={styles.grid} keyboardShouldPersistTaps="handled" initialNumToRender={64}
     ListEmptyComponent={<Text style={styles.empty}>{t('Nenhum emoji encontrado.')}</Text>}
     renderItem={({item})=><Pressable accessibilityRole="button" accessibilityLabel={item[1].split(' ')[0]||item[0]}
       onPress={()=>pick(item)} style={[styles.cell,{width:`${100/columns}%`}]}>
       <Text maxFontSizeMultiplier={1.3} style={styles.emoji}>{display(item)}</Text>
     </Pressable>}/>
   </View>
  </View>
 </Modal>;
}

const styles=StyleSheet.create({
 overlay:{flex:1,justifyContent:'flex-end',backgroundColor:tc('rgba(0,0,0,.6)')},
 sheet:{gap:10,padding:14,paddingBottom:26,borderTopLeftRadius:24,borderTopRightRadius:24,backgroundColor:C.background,borderWidth:1,borderColor:C.border},
 head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 title:{color:C.white,fontSize:18,fontWeight:'900'},
 close:{color:C.white,fontSize:26,lineHeight:28,paddingHorizontal:6},
 top:{flexDirection:'row',alignItems:'center',gap:6},
 search:{flex:1,minHeight:40,paddingHorizontal:14,borderRadius:20,borderWidth:1,borderColor:C.border,color:C.white,backgroundColor:tc('rgba(255,255,255,.05)')},
 tones:{flexDirection:'row'},
 tone:{padding:3,borderRadius:8},
 toneText:{fontSize:17},
 on:{backgroundColor:tc('rgba(56,224,192,.22)')},
 groups:{flexDirection:'row',justifyContent:'space-between'},
 group:{paddingVertical:5,paddingHorizontal:6,borderRadius:10},
 groupText:{fontSize:19},
 grid:{height:300,flexGrow:0},
 cell:{aspectRatio:1,alignItems:'center',justifyContent:'center'},
 emoji:{fontSize:27},
 empty:{color:C.muted,padding:14},
});
