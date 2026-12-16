import {tc} from '../lib/theme-mode';
import {LanguageQuickSwitch} from './LanguageSwitch';
import React,{useState} from 'react';
import {Alert,Modal,Pressable,StyleSheet,Text,View,type StyleProp,type ViewStyle} from 'react-native';
import {useRouter} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {t} from '../lib/i18n';
import {useAuth} from '../lib/auth';
import {C} from '../lib/theme';

/** Header account chip: like the website, a tap opens a small menu with profile shortcuts and «Terminar sessão». */
export function AccountMenu({style,children}:{style?:StyleProp<ViewStyle>;children:React.ReactNode}){
 const router=useRouter();const auth=useAuth();const insets=useSafeAreaInsets();
 const [open,setOpen]=useState(false);
 const go=(path:string)=>{setOpen(false);router.push(path as never);};
 const logout=()=>{setOpen(false);void auth.logout().then(()=>router.replace('/welcome'),error=>{
  router.replace('/welcome');
  Alert.alert(t('Verifica a sessão'),error instanceof Error?error.message:
   t('Não foi possível confirmar a remoção das credenciais. Verifica a sessão antes de partilhares o telemóvel.'));
 });};
 return <>
  <Pressable onPress={()=>auth.token?setOpen(true):router.push('/login')} style={style}
   accessibilityRole="button" accessibilityState={{expanded:open}}
   accessibilityLabel={auth.token?t('Abrir menu da conta'):t('Iniciar sessão')}>{children}</Pressable>
  <Modal visible={open} transparent animationType="fade" onRequestClose={()=>setOpen(false)}>
   <Pressable style={styles.backdrop} onPress={()=>setOpen(false)} accessibilityLabel={t('Fechar menu da conta')}>
    <View style={[styles.menu,{top:insets.top+64}]} accessibilityRole="menu">
     <Text style={styles.user} numberOfLines={1}>@{auth.username}</Text>
     <Pressable accessibilityRole="menuitem" style={styles.item} onPress={()=>{setOpen(false);if(auth.username)router.push({pathname:'/social/[username]',params:{username:auth.username}});}}><Text style={styles.itemText}>{t('Ver o meu perfil')}</Text></Pressable>
     <Pressable accessibilityRole="menuitem" style={styles.item} onPress={()=>go('/edit-profile')}><Text style={styles.itemText}>{t('Editar perfil')}</Text></Pressable>
     <Pressable accessibilityRole="menuitem" style={styles.item} onPress={()=>go('/my-sessions')}><Text style={styles.itemText}>{t('Os meus jogos')}</Text></Pressable>
     <Pressable accessibilityRole="menuitem" style={styles.item} onPress={()=>go('/communities/invites')}><Text style={styles.itemText}>{t('Convites e pedidos')}</Text></Pressable>
     <Pressable accessibilityRole="menuitem" style={styles.item} onPress={()=>go('/teams')}><Text style={styles.itemText}>{t('Equipas e torneios')}</Text></Pressable>
     <View style={styles.divider}/>
     <View style={styles.language}><Text style={styles.languageLabel}>Idioma · Language</Text><LanguageQuickSwitch/></View>
     <View style={styles.divider}/>
     <Pressable accessibilityRole="menuitem" style={styles.item} onPress={logout}><Text style={styles.logout}>{t('Terminar sessão')}</Text></Pressable>
    </View>
   </Pressable>
  </Modal>
 </>;
}
const styles=StyleSheet.create({
 backdrop:{flex:1,backgroundColor:tc('rgba(0,0,0,.35)')},
 menu:{position:'absolute',right:12,minWidth:220,paddingVertical:6,borderRadius:16,backgroundColor:tc('#072B35')},
 user:{color:C.muted,fontSize:12,fontWeight:'700',paddingHorizontal:16,paddingTop:8,paddingBottom:4},
 item:{minHeight:46,justifyContent:'center',paddingHorizontal:16},
 itemText:{color:C.white,fontSize:15,fontWeight:'700'},
 logout:{color:tc('#FF9999'),fontSize:15,fontWeight:'800'},
 language:{gap:8,paddingHorizontal:16,paddingVertical:8},
 languageLabel:{color:C.muted,fontSize:12,fontWeight:'800'},
 divider:{height:1,backgroundColor:tc('rgba(255,255,255,.1)'),marginVertical:4},
});
