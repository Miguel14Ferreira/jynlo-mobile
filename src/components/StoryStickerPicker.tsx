import {tc} from '../lib/theme-mode';
import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {mySessions} from '../lib/parity-api';
import {sportName} from '../lib/sport-names.cjs';
import type {SessionSummary} from '../lib/types';
import {STICKER_COLORS,type StorySticker} from './StoryStickers';

const MAX=8;
const COUNTDOWN_OPTIONS:Array<[string,number]>=[['1 hora',1],['3 horas',3],['Amanhã',24],['3 dias',72],['1 semana',168]];

function gameLabel(s:SessionSummary){
 const d=new Date(s.gameDate);
 const when=Number.isFinite(d.getTime())?d.toLocaleString('pt-PT',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'';
 return [sportName(s.sport),when,s.city].filter(Boolean).join(' · ').slice(0,60);
}

/** Adds stickers to the Story being made: extra text, countdown, a Jynlo game, or an @mention. */
const EMOJIS=['⚽','🏀','🎾','🏐','🏓','🏃','🚴','🏊','🏆','🥇','💪','🔥','👏','🙌','😂','😍','😎','🥳','😅','💯','❤️','✅','📍','⏰'];

export function StoryStickerPicker({stickers,onAdd,token,username,disabled}:{
 stickers:StorySticker[];onAdd:(s:StorySticker)=>void;token:string|null;username:string|null;disabled?:boolean;
}){
 const [open,setOpen]=useState<null|'TEXT'|'COUNTDOWN'|'GAME'|'MENTION'|'POLL'|'QUESTION'>(null);
 const [optionA,setOptionA]=useState(t('Sim')),[optionB,setOptionB]=useState(t('Não'));
 const [text,setText]=useState(''),[color,setColor]=useState('white'),[hours,setHours]=useState(24);
 const [games,setGames]=useState<SessionSummary[]|null>(null),[error,setError]=useState('');
 const full=stickers.length>=MAX;
 const choose=(kind:typeof open)=>{
  setOpen(open===kind?null:kind);setText('');setError('');
  if(kind==='GAME'&&games===null){
   void mySessions(token,username).then(m=>{
    const now=Date.now(),seen=new Set<number>();
    setGames([...m.created,...m.joined].filter(s=>{if(seen.has(s.id))return false;seen.add(s.id);return Date.parse(s.gameDate)>now-6*3600000;})
     .sort((a,b)=>Date.parse(a.gameDate)-Date.parse(b.gameDate)).slice(0,8));
   }).catch(()=>{setGames([]);setError(t('Não foi possível carregar os teus jogos.'));});
  }
 };
 const add=(s:StorySticker)=>{onAdd(s);setOpen(null);setText('');};
 const y=30+(stickers.length%4)*12;
 return <View style={styles.wrap}>
  {/* Emojis first: one tap drops a big emoji on the Story (a plain text sticker, same on the web). */}
  <View style={styles.emojiGrid}>
   {EMOJIS.map(e=><Pressable key={e} accessibilityRole="button" accessibilityLabel={t('Adicionar emoji {e}',{e})} disabled={disabled||full}
     onPress={()=>add({type:'TEXT',text:e,style:'plain',color:'white',x:50,y:40+(stickers.length%4)*8,scale:2.2})} style={styles.emoji}>
    <Text maxFontSizeMultiplier={1.2} style={styles.emojiText}>{e}</Text></Pressable>)}
  </View>
  <View style={styles.row}>
   {(['TEXT','POLL','QUESTION','COUNTDOWN','GAME','MENTION'] as const).map(kind=><Pressable key={kind} accessibilityRole="button"
     accessibilityState={{selected:open===kind,disabled:disabled||full}} disabled={disabled||full} onPress={()=>choose(kind)}
     style={[styles.chip,open===kind&&styles.chipOn]}>
    <Text style={[styles.chipText,open===kind&&styles.chipTextOn]}>{kind==='TEXT'?'Aa '+t('Texto'):kind==='POLL'?''+t('Sondagem'):kind==='QUESTION'?'? '+t('Pergunta'):kind==='COUNTDOWN'?''+t('Contagem'):kind==='GAME'?''+t('Jogo'):'@ '+t('Menção')}</Text>
   </Pressable>)}
  </View>
  {full?<Text style={styles.hint}>{t('Chegaste ao máximo de {n} autocolantes.',{n:MAX})}</Text>:null}
  {stickers.length?<Text style={styles.hint}>{t('Arrasta os autocolantes na imagem; com dois dedos rodas e mudas o tamanho. Toca num para o remover.')}</Text>:null}
  {open==='TEXT'?<View style={styles.form}>
   <TextInput value={text} onChangeText={setText} maxLength={80} placeholder={t('Escreve algo')} placeholderTextColor={C.muted}
    style={styles.input} accessibilityLabel={t('Texto do autocolante')}/>
   <View style={styles.row}>{Object.entries(STICKER_COLORS).map(([key,value])=><Pressable key={key} accessibilityRole="button"
     accessibilityLabel={t('Cor do texto')} accessibilityState={{selected:color===key}} onPress={()=>setColor(key)}
     style={[styles.swatch,{backgroundColor:value},color===key&&styles.swatchOn]}/>)}</View>
   <Pressable accessibilityRole="button" disabled={!text.trim()} onPress={()=>add({type:'TEXT',text:text.trim(),color,x:50,y})}
    style={[styles.add,!text.trim()&&{opacity:.5}]}><Text style={styles.addText}>{t('Adicionar')}</Text></Pressable>
  </View>:null}
  {open==='POLL'?<View style={styles.form}>
   <TextInput value={text} onChangeText={setText} maxLength={60} placeholder={t('Ex.: Quem ganha no sábado?')} placeholderTextColor={C.muted}
    style={styles.input} accessibilityLabel={t('Pergunta da sondagem')}/>
   <View style={styles.row}>
    <TextInput value={optionA} onChangeText={setOptionA} maxLength={25} style={[styles.input,{flex:1}]} accessibilityLabel={t('Opção 1')}/>
    <TextInput value={optionB} onChangeText={setOptionB} maxLength={25} style={[styles.input,{flex:1}]} accessibilityLabel={t('Opção 2')}/>
   </View>
   <Pressable accessibilityRole="button" disabled={!text.trim()||!optionA.trim()||!optionB.trim()}
    onPress={()=>add({type:'POLL',text:text.trim(),options:[optionA.trim(),optionB.trim()],x:50,y})}
    style={[styles.add,(!text.trim()||!optionA.trim()||!optionB.trim())&&{opacity:.5}]}><Text style={styles.addText}>{t('Adicionar')}</Text></Pressable>
  </View>:null}
  {open==='QUESTION'?<View style={styles.form}>
   <TextInput value={text} onChangeText={setText} maxLength={60} placeholder={t('Ex.: Que campo preferes?')} placeholderTextColor={C.muted}
    style={styles.input} accessibilityLabel={t('Pergunta')}/>
   <Text style={styles.hint}>{t('As respostas só aparecem para ti.')}</Text>
   <Pressable accessibilityRole="button" disabled={!text.trim()} onPress={()=>add({type:'QUESTION',text:text.trim(),x:50,y})}
    style={[styles.add,!text.trim()&&{opacity:.5}]}><Text style={styles.addText}>{t('Adicionar')}</Text></Pressable>
  </View>:null}
  {open==='COUNTDOWN'?<View style={styles.form}>
   <TextInput value={text} onChangeText={setText} maxLength={40} placeholder={t('Ex.: Final da época')} placeholderTextColor={C.muted}
    style={styles.input} accessibilityLabel={t('Título da contagem')}/>
   <View style={styles.row}>{COUNTDOWN_OPTIONS.map(([label,h])=><Pressable key={h} accessibilityRole="button"
     accessibilityState={{selected:hours===h}} onPress={()=>setHours(h)} style={[styles.chip,hours===h&&styles.chipOn]}>
     <Text style={[styles.chipText,hours===h&&styles.chipTextOn]}>{t(label)}</Text></Pressable>)}</View>
   <Pressable accessibilityRole="button" disabled={!text.trim()}
    onPress={()=>add({type:'COUNTDOWN',text:text.trim(),endsAt:new Date(Date.now()+hours*3600000).toISOString(),x:50,y})}
    style={[styles.add,!text.trim()&&{opacity:.5}]}><Text style={styles.addText}>{t('Adicionar')}</Text></Pressable>
  </View>:null}
  {open==='GAME'?<View style={styles.form}>
   {error?<Text style={styles.error}>{error}</Text>:null}
   {games===null?<Text style={styles.hint}>{t('A carregar os teus jogos…')}</Text>:
    games.length===0&&!error?<Text style={styles.hint}>{t('Não tens jogos marcados.')}</Text>:
    games.map(g=><Pressable key={g.id} accessibilityRole="button" onPress={()=>add({type:'GAME',sessionId:g.id,text:gameLabel(g),x:50,y})}
     style={styles.game}><Text style={styles.gameText}>{gameLabel(g)}</Text></Pressable>)}
  </View>:null}
  {open==='MENTION'?<View style={styles.form}>
   <TextInput value={text} onChangeText={v=>setText(v.replace(/\s/g,''))} maxLength={41} autoCapitalize="none" autoCorrect={false}
    placeholder={t('@utilizador')} placeholderTextColor={C.muted} style={styles.input} accessibilityLabel={t('Utilizador a mencionar')}/>
   {text.replace(/^@/,'').length===1?<Text style={styles.hint}>{t('Escreve pelo menos 2 letras.')}</Text>:null}
   <Pressable accessibilityRole="button" disabled={!/^@?[A-Za-z0-9_.-]{2,40}$/.test(text)}
    onPress={()=>add({type:'MENTION',username:text.replace(/^@/,''),x:50,y})}
    style={[styles.add,!/^@?[A-Za-z0-9_.-]{2,40}$/.test(text)&&{opacity:.5}]}><Text style={styles.addText}>{t('Adicionar')}</Text></Pressable>
  </View>:null}
 </View>;
}

const styles=StyleSheet.create({
 emojiGrid:{flexDirection:'row',flexWrap:'wrap',gap:4},emoji:{width:46,height:46,alignItems:'center',justifyContent:'center',borderRadius:12},emojiText:{fontSize:28},
 wrap:{gap:8},
 title:{color:C.white,fontWeight:'900',fontSize:15},
 row:{flexDirection:'row',flexWrap:'wrap',gap:8},
 chip:{minHeight:40,paddingHorizontal:12,borderRadius:20,borderWidth:1,borderColor:C.border,justifyContent:'center',backgroundColor:C.surface},
 chipOn:{backgroundColor:C.mint,borderColor:C.mint},
 chipText:{color:C.white,fontWeight:'800'},
 chipTextOn:{color:tc('#04211b')},
 form:{gap:8,padding:10,borderRadius:12,backgroundColor:C.surface},
 input:{minHeight:44,paddingHorizontal:12,borderRadius:10,borderWidth:1,borderColor:C.border,color:C.white,backgroundColor:C.surface2},
 swatch:{width:30,height:30,borderRadius:15,borderWidth:2,borderColor:tc('rgba(255,255,255,.4)')},
 swatchOn:{borderColor:C.mint,borderWidth:3},
 add:{minHeight:42,borderRadius:21,backgroundColor:C.mint,alignItems:'center',justifyContent:'center'},
 addText:{color:tc('#04211b'),fontWeight:'900'},
 game:{minHeight:44,paddingHorizontal:12,borderRadius:10,borderWidth:1,borderColor:C.border,justifyContent:'center'},
 gameText:{color:C.white,fontWeight:'700'},
 hint:{color:C.muted,fontSize:13},
 error:{color:tc('#ffb4a8')},
});
