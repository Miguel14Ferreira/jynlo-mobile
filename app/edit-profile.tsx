import {THEME_CHOICE,saveThemeChoice,type ThemeChoice} from '../src/lib/theme-mode';
import {tc} from '../src/lib/theme-mode';
import React,{useCallback,useState} from 'react';
import {t} from '../src/lib/i18n';
import {Alert,Image,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {reloadAppAsync} from 'expo';
import type {ImagePickerAsset} from 'expo-image-picker';
import {useFocusEffect,useRouter} from 'expo-router';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Button,Loader,Message,Page} from '../src/components/UI';
import {useAuth} from '../src/lib/auth';
import {DEMO_MODE,request} from '../src/lib/api';
import {C} from '../src/lib/theme';
import {uploadMyProfilePhoto} from '../src/lib/profile-photo';
import {parseFavoriteSports,normalizeCatalog,toggleFavoriteSport,validateFavoriteSports,filterSports} from '../src/lib/favorite-sports.cjs';
import {sportName} from '../src/lib/sport-names.cjs';
import {SportIcon} from '../src/components/SportIcon';
import {Glyph} from '../src/components/Glyph';
import {MenuGroup,MenuItem} from '../src/components/MenuList';
import ProfilePrivacySettings from '../src/components/ProfilePrivacySettings';

type Profile={
 username:string;fullName?:string|null;nickname?:string|null;
 dateOfBirth?:string|null;address?:string|null;country?:string|null;
 location?:string|null;postalCode?:string|null;
 indicativePhone?:string|null;phone?:string|null;gender?:string|null;
 email?:string|null;favoriteSports?:string|null;bio?:string|null;
 skillLevel?:string|null;availability?:string|null;mfa?:boolean|null;
 profilePicUrl?:string|null;
};
type Editable=Pick<Profile,'fullName'|'nickname'|'dateOfBirth'|'address'|'country'|'location'|
 'postalCode'|'indicativePhone'|'phone'|'gender'|'email'|'favoriteSports'|'bio'|
 'skillLevel'|'availability'>;
type Field=keyof Editable;
const fields:{key:Field;label:string;limit:number}[]=[
 {key:'fullName',label:'Nome completo',limit:120},
 {key:'nickname',label:'Nome pelo qual queres ser tratado',limit:80},
 {key:'dateOfBirth',label:'Data de nascimento (AAAA-MM-DD)',limit:10},
 {key:'email',label:'Email',limit:254},
 {key:'bio',label:'Sobre mim',limit:280},
 {key:'country',label:'País',limit:100},
 {key:'location',label:'Localidade',limit:120},
 {key:'address',label:'Morada',limit:255},
 {key:'postalCode',label:'Código postal',limit:32},
 {key:'indicativePhone',label:'Indicativo (sem +)',limit:4},
 {key:'phone',label:'Telemóvel',limit:15},
 {key:'availability',label:'Disponibilidade',limit:120},
];
const normalize=(value:unknown)=>typeof value==='string'?value:'';
function isAdult(date:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
 const y=Number(date.slice(0,4)),m=Number(date.slice(5,7)),d=Number(date.slice(8,10));
 const dt=new Date(Date.UTC(y,m-1,d));
 if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==m-1||dt.getUTCDate()!==d)return false;
 const today=new Date(),oldest=new Date(Date.UTC(today.getUTCFullYear()-120,today.getUTCMonth(),today.getUTCDate()));
 const youngest=new Date(Date.UTC(today.getUTCFullYear()-18,today.getUTCMonth(),today.getUTCDate()));
 return dt>=oldest&&dt<=youngest;
}
export default function EditProfileScreen(){
 const auth=useAuth(),router=useRouter();
 // The save bar sits above the phone's navigation bar (Android gesture/3-button bar, iPhone home indicator).
 const insets=useSafeAreaInsets();
 const [themeChoice,setThemeChoice]=useState<ThemeChoice>(THEME_CHOICE);
 const [original,setOriginal]=useState<Profile|null>(null);
 const [values,setValues]=useState<Editable>({});
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
 const [error,setError]=useState(''),[success,setSuccess]=useState(false);
 const [selectedPhoto,setSelectedPhoto]=useState<ImagePickerAsset|null>(null);
 const [photoBusy,setPhotoBusy]=useState(false),[photoSuccess,setPhotoSuccess]=useState(false);
 const [catalog,setCatalog]=useState<string[]>([]),[catalogReady,setCatalogReady]=useState(false);
 const [sportsSearch,setSportsSearch]=useState(''),[showSports,setShowSports]=useState(false);
 useFocusEffect(useCallback(()=>{
  if(DEMO_MODE){
   // Demonstration: a sample profile so the form can be reviewed; saving stays disabled.
   const sample={username:'tiago',fullName:'Tiago Martins',email:'tiago@exemplo.pt',phone:'912 345 678',location:'Lisboa',country:'Portugal',
    bio:'Futebol às quintas e padel ao fim de semana.',favoriteSports:'Futebol,Padel,Corrida',skillLevel:'INTERMEDIATE',gender:''} as unknown as Profile;
   setCatalog(['Futebol','Padel','Ténis','Corrida','Basquetebol','Voleibol','Futsal','Ciclismo']);setCatalogReady(true);setOriginal(sample);
   const initial:Editable={};for(const {key} of fields)initial[key]=normalize(sample[key]);
   initial.gender='';initial.skillLevel='INTERMEDIATE';setValues(initial);setLoading(false);return;
  }
  if(!auth.token){setLoading(false);return;}
  let active=true;setLoading(true);setError('');setSuccess(false);setPhotoSuccess(false);setSelectedPhoto(null);
  setCatalogReady(false);setCatalog([]);
  Promise.all([request<Profile>('/api/profile/me/mobile',{token:auth.token}),
    request<string[]>('/api/profile/sports-catalog',{token:auth.token})])
   .then(([profile,sports])=>{if(!active)return;setCatalog(normalizeCatalog(sports));setCatalogReady(true);setOriginal(profile);
    const initial:Editable={};
    for(const {key} of fields)initial[key]=normalize(profile[key]);
    initial.gender=normalize(profile.gender);
    initial.skillLevel=normalize(profile.skillLevel);
    setValues(initial);
   }).catch(()=>{if(active)setError(t('Não foi possível carregar o perfil. Tenta abrir novamente.'));})
   .finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[auth.token]));
 const set=(key:Field,value:string)=>setValues(v=>({...v,[key]:value}));
 async function choosePhoto(){
  if(photoBusy||busy||!auth.token||DEMO_MODE)return;
  setError('');setPhotoSuccess(false);
  try{
   const ImagePicker=await import('expo-image-picker');
   const result=await ImagePicker.launchImageLibraryAsync({
    mediaTypes:['images'],allowsEditing:true,aspect:[1,1],quality:0.75,
    exif:false,base64:false
   });
   if(!result.canceled&&result.assets?.[0])setSelectedPhoto(result.assets[0]);
  }catch{setError(t('Não foi possível abrir a galeria de fotografias.'));}
 }
 async function savePhoto(){
  if(!selectedPhoto||photoBusy||busy||!auth.token||DEMO_MODE)return;
  setError('');setPhotoBusy(true);setPhotoSuccess(false);
  try{
   const updated=await uploadMyProfilePhoto(auth.token,selectedPhoto);
   setOriginal(prev=>prev?{...prev,profilePicUrl:updated.profilePicUrl}:prev);
   setSelectedPhoto(null);
   setPhotoSuccess(true);
  }catch(e){setError(e instanceof Error?e.message:t('Não foi possível confirmar o envio da fotografia.'));}
  finally{setPhotoBusy(false);}
 }
 async function save(){
  if(busy||!original||!auth.token||DEMO_MODE)return;
  const date=normalize(values.dateOfBirth),email=normalize(values.email).trim();
  const sportsError=validateFavoriteSports(normalize(values.favoriteSports),catalog);
  if(!catalogReady||sportsError){setError(sportsError||t('Carrega o catálogo de modalidades antes de guardar.'));return;}
  if(!isAdult(date)){setError(t('Introduz uma data de nascimento válida (mínimo de 18 anos).'));return;}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){setError(t('Introduz um email válido.'));return;}
  const indicativePhone=normalize(values.indicativePhone).trim(),phone=normalize(values.phone).trim();
  if(Boolean(indicativePhone)!==Boolean(phone)|| (indicativePhone&&!/^\d{1,4}$/.test(indicativePhone))||
    (phone&&!/^\d{4,15}$/.test(phone))||indicativePhone.length+phone.length>15){
    setError(t('Confirma o indicativo e o número de telemóvel.'));return;
  }
  setBusy(true);setError('');setSuccess(false);
  try{
   const payload={
    fullName:normalize(values.fullName).trim(),nickname:normalize(values.nickname).trim(),
    dateOfBirth:date,address:normalize(values.address).trim(),country:normalize(values.country).trim(),
    location:normalize(values.location).trim(),postalCode:normalize(values.postalCode).trim(),
    indicativePhone,phone,gender:normalize(values.gender),
    email,favoriteSports:parseFavoriteSports(values.favoriteSports).join(','),bio:normalize(values.bio).trim(),
    skillLevel:normalize(values.skillLevel),availability:normalize(values.availability).trim(),
    // Never silently disable or enable MFA when editing unrelated profile fields.
    mfa:original.mfa??false
   };
   const updated=await request<Profile>('/api/profile/me',{token:auth.token,method:'PUT',body:payload});
   // Compare later edits with what was just saved (the reply may omit or reformat some fields).
   setOriginal({...updated,...(Object.fromEntries((Object.keys(values) as Field[]).map(k=>[k,normalize(values[k])])) as Editable)});
   setSuccess(true);setTimeout(()=>setSuccess(false),2500);
  }catch(e){setError(t('Não foi possível guardar. Verifica os dados e tenta novamente.'));}
  finally{setBusy(false);}
 }
 const dirty=!!original&&(Object.keys(values) as Field[]).some(k=>normalize(values[k])!==normalize(original[k]));
 /** The theme is applied when the app starts, so changing it restarts the app (after a warning). */
 function changeTheme(choice:ThemeChoice){
  if(choice===themeChoice)return;
  Alert.alert(t('Mudar o tema'),
   dirty?t('A app vai reiniciar para aplicar o tema. As alterações que ainda não guardaste perdem-se.'):t('A app vai reiniciar para aplicar o tema.'),[
   {text:t('Cancelar'),style:'cancel'},
   {text:t('Reiniciar'),onPress:()=>{void (async()=>{
     setThemeChoice(choice);
     await saveThemeChoice(choice);
     try{await reloadAppAsync('theme');}catch{setSuccess(false);setError(t('Tema guardado. Fecha e volta a abrir a app para o ver.'));}
    })();}}
  ]);
 }
 const input=(key:Field,label:string,limit:number,extra?:Partial<React.ComponentProps<typeof TextInput>>)=><View key={key} style={styles.field}>
  <Text style={styles.label}>{label}</Text>
  <TextInput style={[styles.input,key==='bio'&&styles.bio]} value={normalize(values[key])} onChangeText={v=>set(key,v)} maxLength={limit}
   multiline={key==='bio'} editable={!busy} placeholderTextColor={C.muted} {...extra}/>
 </View>;
 const chip=(selected:boolean,label:string,onPress:()=>void,key:string,icon?:React.ReactNode)=><Pressable key={key} accessibilityRole={/^[sca]/.test(key)?"checkbox":"radio"}
  accessibilityState={{checked:selected}} disabled={busy} onPress={onPress} style={[styles.chip,selected&&styles.chipOn]}>
  {icon}<Text style={[styles.chipText,selected&&styles.chipTextOn]}>{label}</Text></Pressable>;
 const availability=normalize(values.availability).split(',').map(x=>x.trim()).filter(Boolean);
 const toggleAvailability=(slot:string)=>{const has=availability.some(a=>a.toLowerCase()===slot.toLowerCase());
  set('availability',(has?availability.filter(a=>a.toLowerCase()!==slot.toLowerCase()):[...availability,slot]).join(', ').slice(0,120));};
 const favorites=parseFavoriteSports(values.favoriteSports);
 const toggleSport=(sport:string)=>{try{set('favoriteSports',toggleFavoriteSport(normalize(values.favoriteSports),sport,catalog));setError('');}
  catch(e){setError(e instanceof Error?e.message:t('Não foi possível alterar a seleção.'));}};
 return <View style={{flex:1,backgroundColor:C.background}}><Page>
  {!auth.token||DEMO_MODE?<Message>{t('Inicia sessão numa conta real para editar o perfil.')}</Message>:null}
  {loading?<Loader/>:null}
  {error?<Message tone="error">{error}</Message>:null}
  {photoSuccess?<Message>{t('Fotografia atualizada com sucesso.')}</Message>:null}
  {original&&!loading?<View style={styles.form}>
   {/* Photo and handle on top, like the site. */}
   <View style={styles.photoHead}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Escolher fotografia')} disabled={busy||photoBusy} onPress={()=>{void choosePhoto();}}>
     {selectedPhoto?.uri||original.profilePicUrl?<Image source={{uri:selectedPhoto?.uri||original.profilePicUrl||''}} style={styles.photo}/>
      :<View style={[styles.photo,{alignItems:'center',justifyContent:'center'}]}><Text maxFontSizeMultiplier={1.2} style={styles.photoInitial}>{(original.fullName||original.username).charAt(0).toUpperCase()}</Text></View>}
     <View style={styles.photoBadge}><Glyph name="camera" size={15} color={tc('#06231F')}/></View>
    </Pressable>
    <Text style={styles.handle}>@{original.username}</Text>
    {selectedPhoto?<View style={styles.photoActions}>
     <Button compact title={photoBusy?t('A enviar…'):t('Guardar fotografia')} disabled={photoBusy||busy} onPress={()=>{void savePhoto();}}/>
     <Button compact secondary title={t('Cancelar')} disabled={photoBusy} onPress={()=>setSelectedPhoto(null)}/>
    </View>:<Pressable accessibilityRole="button" onPress={()=>router.push({pathname:'/social/[username]',params:{username:original.username}})}>
     <Text style={styles.link}>{t('Ver o meu perfil')} ›</Text></Pressable>}
   </View>

   <View style={styles.group}>
    <Text style={styles.groupTitle}>{t('Sobre ti')}</Text>
    {input('fullName',t('Nome completo'),120)}
    {input('nickname',t('Como queres ser tratado'),80)}
    {input('bio',t('Sobre mim'),280,{placeholder:t('Ex.: Jogo futsal às sextas, defesa esquerdo.')})}
    {input('dateOfBirth',t('Data de nascimento'),10,{placeholder:'AAAA-MM-DD',keyboardType:'numbers-and-punctuation'})}
    <Text style={styles.label}>{t('Género')}</Text>
    <View style={styles.options}>{([['',t('Não indicar')],['masculino',t('Masculino')],['feminino',t('Feminino')],['outro',t('Outro')]] as const).map(([v,label])=>
     chip(normalize(values.gender)===v,label,()=>set('gender',v),'g'+v))}</View>
   </View>

   <View style={styles.group}>
    <Text style={styles.groupTitle}>{t('Como jogas')}</Text>
    <Text style={styles.label}>{t('Modalidades favoritas')}</Text>
    <View style={styles.options}>
     {favorites.map(sport=>chip(true,sportName(sport)+'  ×',()=>toggleSport(sport),'s'+sport,<SportIcon sport={sport} size={16} color={C.mint}/>))}
     <Pressable accessibilityRole="button" disabled={!catalogReady||busy} onPress={()=>setShowSports(v=>!v)} style={[styles.chip,styles.chipAdd]}>
      <Text style={styles.chipAddText}>{showSports?t('Fechar'):'+ '+t('Adicionar')}</Text></Pressable>
    </View>
    {showSports&&catalogReady?<View style={styles.sportsSearchBox}>
     <TextInput style={styles.input} value={sportsSearch} onChangeText={setSportsSearch} placeholder={t('Pesquisar modalidades')} placeholderTextColor={C.muted}/>
     <View style={styles.options}>{filterSports(catalog,sportsSearch).slice(0,30).map(sport=>
      chip(favorites.includes(sport),sportName(sport),()=>toggleSport(sport),'c'+sport,<SportIcon sport={sport} size={16} color={favorites.includes(sport)?C.mint:C.white}/>))}</View>
     {filterSports(catalog,sportsSearch).length>30?<Text style={styles.identity}>{t('Mostradas 30 modalidades. Pesquisa para veres mais.')}</Text>:null}
    </View>:null}
    <Text style={styles.label}>{t('Nível')}</Text>
    <View style={styles.options}>{([['',t('Não indicar')],['BEGINNER',t('Iniciante')],['INTERMEDIATE',t('Intermédio')],['ADVANCED',t('Avançado')]] as const).map(([v,label])=>
     chip(normalize(values.skillLevel)===v,label,()=>set('skillLevel',v),'l'+v))}</View>
    <Text style={styles.label}>{t('Quando costumas jogar?')}</Text>
    <View style={styles.options}>{AVAILABILITY.map(slot=>chip(availability.some(a=>a.toLowerCase()===t(slot).toLowerCase()),t(slot),()=>toggleAvailability(t(slot)),'a'+slot))}</View>
   </View>

   <View style={styles.group}>
    <Text style={styles.groupTitle}>{t('Contacto e localização')}</Text>
    <View style={styles.field}>
     <Text style={styles.label}>{t('Email')}</Text>
     <Pressable accessibilityRole="button" onPress={()=>router.push('/change-email')} style={[styles.input,styles.inputRow]}>
      <Text style={styles.inputText} numberOfLines={1}>{normalize(values.email)}</Text><Text style={styles.link}>{t('Mudar')}</Text></Pressable>
    </View>
    <View style={styles.field}>
     <Text style={styles.label}>{t('Telemóvel')}</Text>
     <View style={{flexDirection:'row',gap:8}}>
      <View style={[styles.input,styles.inputRow,{width:86,paddingHorizontal:10}]}>
       <Text style={styles.inputText}>+</Text>
       <TextInput style={[styles.inputText,{flex:1,minHeight:48}]} value={normalize(values.indicativePhone)} onChangeText={v=>set('indicativePhone',v.replace(/\D/g,''))}
        maxLength={4} keyboardType="phone-pad" placeholder="351" placeholderTextColor={C.muted} editable={!busy} accessibilityLabel={t('Indicativo')}/>
      </View>
      <TextInput style={[styles.input,{flex:1}]} value={normalize(values.phone)} onChangeText={v=>set('phone',v.replace(/[^\d]/g,''))} maxLength={15}
       keyboardType="phone-pad" placeholder="912 345 678" placeholderTextColor={C.muted} editable={!busy} accessibilityLabel={t('Telemóvel')}/>
     </View>
    </View>
    {input('location',t('Localidade'),120,{placeholder:t('Ex.: Lisboa')})}
    {input('country',t('País'),100)}
    {input('address',t('Morada (opcional)'),255)}
    {input('postalCode',t('Código postal (opcional)'),32)}
   </View>

   {auth.token&&!DEMO_MODE?<View style={styles.group}>
    <Text style={styles.groupTitle}>{t('Privacidade')}</Text>
    <ProfilePrivacySettings token={auth.token}/>
   </View>:null}

   <View style={styles.group}>
    <Text style={styles.groupTitle}>{t('Aparência')}</Text>
    <View style={styles.options}>{([['system',t('Automático')],['light',t('Claro')],['dark',t('Normal')],['black',t('Escuro')]] as const).map(([v,label])=>
     chip(themeChoice===v,label,()=>changeTheme(v),'t'+v))}</View>
    <Text style={styles.identity}>{t('«Automático» usa o Claro ou o Normal conforme o modo do telemóvel. «Escuro» é quase preto.')}</Text>
   </View>

   <View style={styles.group}>
    <Text style={styles.groupTitle}>{t('Conta e segurança')}</Text>
    <MenuGroup>
     <MenuItem icon="key-outline" title={t('Palavra-passe')} onPress={()=>router.push('/change-password')}/>
     <MenuItem icon="shield-checkmark-outline" title={t('Verificação em dois passos')} onPress={()=>router.push('/security-mfa')}/>
     <MenuItem icon="phone-portrait-outline" title={t('Sessões ativas')} onPress={()=>router.push('/device-sessions')}/>
     <MenuItem icon="ban-outline" title={t('Pessoas bloqueadas')} onPress={()=>router.push('/blocked-people')} last/>
    </MenuGroup>
   </View>
  </View>:null}
 </Page>
 {success?<View pointerEvents="none" style={[styles.toastWrap,{bottom:24+insets.bottom}]}><View style={styles.toast}><Text style={styles.toastText}>✓ {t('Dados guardados com sucesso.')}</Text></View></View>:null}
 {original&&!loading&&(dirty||busy)&&!success?<View style={[styles.footer,{paddingBottom:16+insets.bottom}]}>
  <Button title={busy?t('A guardar…'):dirty?t('Guardar alterações'):t('Sem alterações')} disabled={busy||!catalogReady||photoBusy||!dirty} onPress={()=>{void save();}}/>
 </View>:null}
 </View>;
}
const AVAILABILITY=['Manhãs','Tardes','Noites','Dias úteis','Fins de semana'];
const styles=StyleSheet.create({
 form:{gap:22,paddingBottom:130},field:{gap:6},label:{color:C.muted,fontSize:13,fontWeight:'700'},
 group:{gap:12},groupTitle:{color:C.white,fontSize:18,fontWeight:'800'},
 input:{minHeight:50,color:C.white,borderRadius:14,backgroundColor:C.surface2,paddingHorizontal:14,fontSize:16},
 inputRow:{flexDirection:'row',alignItems:'center',gap:6},inputText:{color:C.white,fontSize:16,flexShrink:1},
 bio:{minHeight:98,textAlignVertical:'top',paddingTop:12},
 identity:{color:C.muted,fontSize:13},link:{color:C.mint,fontSize:15,fontWeight:'800'},
 options:{flexDirection:'row',flexWrap:'wrap',gap:8},
 chip:{minHeight:40,flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:14,borderRadius:20,backgroundColor:C.surface2},
 chipOn:{backgroundColor:tc('rgba(122,229,197,0.18)')},chipText:{color:C.white,fontSize:15,fontWeight:'700'},chipTextOn:{color:C.mint},
 chipAdd:{backgroundColor:'transparent',borderWidth:StyleSheet.hairlineWidth,borderColor:C.mint},chipAddText:{color:C.mint,fontSize:15,fontWeight:'800'},
 photoHead:{alignItems:'center',gap:8},
 photo:{height:104,width:104,borderRadius:52,backgroundColor:C.surface2},photoInitial:{color:C.white,fontSize:38,fontWeight:'800'},
 photoBadge:{position:'absolute',right:2,bottom:2,width:30,height:30,borderRadius:15,backgroundColor:C.mint,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:C.background},
 handle:{color:C.white,fontSize:17,fontWeight:'800'},
 photoActions:{flexDirection:'row',gap:8},
 sportsSearchBox:{gap:10,padding:12,borderRadius:16,backgroundColor:C.surface},
 toastWrap:{position:'absolute',left:0,right:0,alignItems:'center'},
 toast:{paddingHorizontal:18,paddingVertical:12,borderRadius:24,backgroundColor:C.mint},toastText:{color:tc('#06231F'),fontSize:15,fontWeight:'800'},
 footer:{position:'absolute',left:0,right:0,bottom:0,padding:16,paddingBottom:24,backgroundColor:tc('rgba(6,24,32,0.96)')},
});
