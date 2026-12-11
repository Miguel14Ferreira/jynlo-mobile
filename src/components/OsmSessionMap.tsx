import {tc} from '../lib/theme-mode';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {useRouter} from 'expo-router';
import {useAuth} from '../lib/auth';
import {ALL_VENUES_ZOOM,COUNTRY_AREA,VENUE_LIST_MAX,mapVenues,venueArea,type MapVenue} from '../lib/venue-map-api';
import {Image,PanResponder,Pressable,StyleSheet,Text,View,type GestureResponderEvent} from 'react-native';
import {t} from '../lib/i18n';
import {C} from '../lib/theme';
import {sportName} from '../lib/sport-names.cjs';
import type {SessionSummary} from '../lib/types';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const core=require('../lib/osm-map-core.cjs') as {
 project:(lat:number,lon:number,z:number)=>{x:number;y:number};
 unproject:(x:number,y:number,z:number)=>{latitude:number;longitude:number};
 tilesFor:(c:{latitude:number;longitude:number},z:number,w:number,h:number)=>{key:string;url:string;left:number;top:number}[];
 pinsFor:<T extends {latitude?:number|null;longitude?:number|null}>(items:T[],c:{latitude:number;longitude:number},z:number,w:number,h:number,gap?:number)=>{x:number;y:number;items:T[]}[];
 regionFor:(c:{latitude:number;longitude:number},z:number,w:number,h:number)=>{latitude:number;longitude:number;latitudeDelta:number;longitudeDelta:number};
};

export type MapRegion={latitude:number;longitude:number;latitudeDelta:number;longitudeDelta:number};
type Props={
 sessions:SessionSummary[];
 onOpen:(id:number)=>void;
 onRegion?:(region:MapRegion)=>void;
 /** The page should stop scrolling while a finger is on the map. */
 onInteraction?:(active:boolean)=>void;
};
const HEIGHT=380;
type Layer='all'|'games'|'venues';
const LAYERS:{id:Layer;label:string}[]=[{id:'all',label:'Tudo'},{id:'games',label:'Jogos'},{id:'venues',label:'Recintos'}];
const AREAS={mainland:{latitude:39.5,longitude:-8.0,zoom:6},azores:{latitude:38.5,longitude:-28.0,zoom:6},madeira:{latitude:32.7,longitude:-16.9,zoom:9}};
const TILE_HEADERS={'User-Agent':'Jynlo/1.0 (geral@jynlosports.com)'};
const dist=(e:GestureResponderEvent)=>{
 const [a,b]=e.nativeEvent.touches;
 return a&&b?Math.hypot(a.pageX-b.pageX,a.pageY-b.pageY):0;
};

/** OpenStreetMap view of the games: drag, pinch, + / −, and a card on the tapped pin. No API key needed. */
export default function OsmSessionMap({sessions,onOpen,onRegion,onInteraction}:Props){
 const [width,setWidth]=useState(340);
 const [center,setCenter]=useState({latitude:39.5,longitude:-8.0});
 const [zoom,setZoom]=useState(6);
 const [selected,setSelected]=useState<SessionSummary[]|null>(null);
 const [layer,setLayer]=useState<Layer>('all');
 const [venues,setVenues]=useState<MapVenue[]>([]);
 const [selectedVenues,setSelectedVenues]=useState<MapVenue[]|null>(null);
 const router=useRouter();
 const auth=useAuth();
 const venueKey=useRef('');
 const zoomedOut=zoom<ALL_VENUES_ZOOM;
 const state=useRef({center,zoom,width,start:{x:0,y:0},startCenter:center,pinch:0});
 state.current.center=center;state.current.zoom=zoom;state.current.width=width;

 const report=(c:{latitude:number;longitude:number},z:number)=>onRegion?.(core.regionFor(c,z,state.current.width,HEIGHT));
 const move=(c:{latitude:number;longitude:number},z:number)=>{
  const next={latitude:Math.max(-85,Math.min(85,c.latitude)),longitude:Math.max(-180,Math.min(180,c.longitude))};
  setCenter(next);setZoom(z);report(next,z);
 };
 const zoomBy=(delta:number)=>{
  const z=Math.max(4,Math.min(16,state.current.zoom+delta));
  if(z!==state.current.zoom){setSelected(null);setSelectedVenues(null);move(state.current.center,z);}
 };

 const responder=useMemo(()=>PanResponder.create({
  onStartShouldSetPanResponder:()=>false,
  onMoveShouldSetPanResponder:(e,g)=>e.nativeEvent.touches.length>1||Math.abs(g.dx)>4||Math.abs(g.dy)>4,
  onPanResponderTerminationRequest:()=>false,
  onPanResponderGrant:e=>{
   const s=state.current;
   s.startCenter=s.center;
   s.start=core.project(s.center.latitude,s.center.longitude,s.zoom);
   s.pinch=dist(e);
  },
  onPanResponderMove:(e,g)=>{
   const s=state.current;
   const touches=e.nativeEvent.touches.length;
   if(touches>1){
    const d=dist(e);
    if(!s.pinch){s.pinch=d;return;}
    if(d/s.pinch>1.5||d/s.pinch<0.66){
     const z=Math.max(4,Math.min(16,s.zoom+(d>s.pinch?1:-1)));
     s.pinch=d;
     if(z!==s.zoom){s.zoom=z;s.start=core.project(s.center.latitude,s.center.longitude,z);s.startCenter=s.center;setZoom(z);}
    }
    return;
   }
   const c=core.unproject(s.start.x-g.dx,s.start.y-g.dy,s.zoom);
   s.center=c;setCenter(c);
  },
  onPanResponderRelease:()=>{const s=state.current;s.pinch=0;report(s.center,s.zoom);},
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }),[]);

 // Venues of the visible area, a moment after the map stops moving (same as the web).
 useEffect(()=>{
  if(layer==='games')return;
  let alive=true;
  const timer=setTimeout(()=>{
   const c=core.project(center.latitude,center.longitude,zoom);
   const nw=core.unproject(c.x-width/2,c.y-HEIGHT/2,zoom),se=core.unproject(c.x+width/2,c.y+HEIGHT/2,zoom);
   const area=zoomedOut?COUNTRY_AREA:venueArea(nw.latitude,se.latitude,nw.longitude,se.longitude,center);
   const key=zoomedOut?'country':[area.minLat,area.maxLat,area.minLon,area.maxLon].map(n=>n.toFixed(3)).join(',');
   if(key===venueKey.current)return;
   venueKey.current=key;
   mapVenues(area,false).then(list=>{if(alive)setVenues(list);}).catch(()=>{venueKey.current='';});
  },350);
  return()=>{alive=false;clearTimeout(timer);};
 },[center,zoom,width,layer,zoomedOut]);

 const tiles=core.tilesFor(center,zoom,width,HEIGHT);
 const pins=layer==='venues'?[]:core.pinsFor(sessions,center,zoom,width,HEIGHT,34);
 const venuePins=layer==='games'?[]:core.pinsFor(venues,center,zoom,width,HEIGHT,34);
 const firstVenue=selectedVenues?.[0];
 const selectedVenuePin=firstVenue?venuePins.find(p=>p.items.some(i=>i.id===firstVenue.id)):null;
 const venueCardLeft=selectedVenuePin?Math.max(8,Math.min(width-248,selectedVenuePin.x-120)):0;
 const venueCardBelow=selectedVenuePin?selectedVenuePin.y<200:false;
 const createHere=(id:number)=>{const target={pathname:'/sessions/create',params:{venueId:String(id)}} as const;
  if(auth.token)router.push(target);else router.push({pathname:'/login',params:{redirect:`/sessions/create?venueId=${id}`}});};
 const firstSelected=selected?.[0];
 const selectedPin=firstSelected?pins.find(p=>p.items.some(i=>i.id===firstSelected.id)):null;
 const cardLeft=selectedPin?Math.max(8,Math.min(width-248,selectedPin.x-120)):0;
 const cardBelow=selectedPin?selectedPin.y<200:false;

 return <View style={styles.wrap}>
  <View style={styles.layers} accessibilityRole="radiogroup" accessibilityLabel={t('O que mostrar no mapa')}>
   {LAYERS.map(l=><Pressable key={l.id} accessibilityRole="radio" accessibilityState={{selected:layer===l.id}}
     onPress={()=>{setLayer(l.id);setSelected(null);setSelectedVenues(null);}} style={[styles.layer,layer===l.id&&styles.layerOn]}>
    <Text style={[styles.layerText,layer===l.id&&styles.layerTextOn]}>{t(l.label)}</Text></Pressable>)}
  </View>
  <View style={styles.areas}>
   {(['mainland','azores','madeira'] as const).map(a=><Pressable key={a} accessibilityRole="button" style={styles.area}
     onPress={()=>{setSelected(null);setSelectedVenues(null);move(AREAS[a],AREAS[a].zoom);}}>
     <Text style={styles.areaText}>{a==='mainland'?t('Continente'):a==='azores'?t('Açores'):t('Madeira')}</Text>
   </Pressable>)}
  </View>
  <View style={[styles.map,{height:HEIGHT}]} onLayout={e=>setWidth(e.nativeEvent.layout.width)}
    onTouchStart={()=>onInteraction?.(true)} onTouchEnd={()=>onInteraction?.(false)} onTouchCancel={()=>onInteraction?.(false)}
    accessibilityLabel={t('Mapa dos jogos')} {...responder.panHandlers}>
   {tiles.map(tile=><Image key={tile.key} source={{uri:tile.url,headers:TILE_HEADERS}} style={[styles.tile,{left:tile.left,top:tile.top}]}/>)}
   {venuePins.map(pin=>{const book=pin.items.some(v=>v.acceptsBookings);const head=pin.items.find(v=>v.acceptsBookings)??pin.items[0]!;const many=pin.items.length>1;return <Pressable key={'v'+head.id} accessibilityRole="button"
     accessibilityLabel={many?t('Ver {n} recintos nesta zona',{n:pin.items.length}):t('Ver o recinto {name}',{name:head.name})}
     onPress={()=>{setSelected(null);if(pin.items.length>VENUE_LIST_MAX&&zoom<16){setSelectedVenues(null);const lat=pin.items.reduce((n,v)=>n+v.latitude,0)/pin.items.length,lon=pin.items.reduce((n,v)=>n+v.longitude,0)/pin.items.length;move({latitude:lat,longitude:lon},Math.min(16,zoom+2));return;}setSelectedVenues([...pin.items].sort((a,b)=>Number(b.acceptsBookings)-Number(a.acceptsBookings)||a.name.localeCompare(b.name,'pt')));}}
     hitSlop={8} style={[styles.venuePin,many&&styles.venueCluster,book&&styles.venueBook,{left:pin.x-(many?(String(pin.items.length).length>2?24:18):13),top:pin.y-(many?36:26)}]}>
     <Text style={styles.venuePinText}>{many?pin.items.length:'⌂'}</Text>
   </Pressable>;})}
   {pins.map(pin=>{const head=pin.items[0]!;return <Pressable key={head.id} accessibilityRole="button"
     accessibilityLabel={pin.items.length>1?t('Ver {n} jogos nesta zona',{n:pin.items.length}):t('Ver jogo de {sport} em {city}',{sport:sportName(head.sport),city:head.city||''})}
     onPress={()=>{setSelectedVenues(null);setSelected([...pin.items].sort((a,b)=>Date.parse(a.gameDate)-Date.parse(b.gameDate)));}}
     hitSlop={8}
     style={[styles.pin,pin.items.length>1&&styles.cluster,{left:pin.x-(pin.items.length>1?18:13),top:pin.y-(pin.items.length>1?36:26)}]}>
     <Text style={styles.pinText}>{pin.items.length>1?pin.items.length:'●'}</Text>
   </Pressable>;})}
   {selected&&selectedPin?<View style={[styles.card,{left:cardLeft,top:cardBelow?selectedPin.y+8:undefined,
     bottom:cardBelow?undefined:HEIGHT-selectedPin.y+34}]}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar')} onPress={()=>setSelected(null)} style={styles.close} hitSlop={8}>
     <Text style={styles.closeText}>×</Text>
    </Pressable>
    {/* Compact rows: the whole row opens the game. */}
    {selected.slice(0,4).map((s,i)=><Pressable key={s.id} accessibilityRole="button" onPress={()=>onOpen(s.id)}
      accessibilityLabel={t('Ver jogo de {sport} em {city}',{sport:sportName(s.sport),city:s.city||''})}
      style={({pressed})=>[styles.item,i>0&&styles.itemDivided,pressed&&{opacity:.7}]}>
     <View style={{flex:1,minWidth:0}}>
      <Text style={styles.itemTitle} numberOfLines={1}>{sportName(s.sport)} · {new Date(s.gameDate).toLocaleString('pt-PT',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}</Text>
      <Text style={styles.itemMeta} numberOfLines={1}>{s.city} · {s.participantCount}/{s.maxParticipants} · {s.priceAmount>0?s.priceAmount.toFixed(2).replace('.',',')+' €':t('Grátis')}</Text>
     </View>
     <Text style={styles.chevron}>›</Text>
    </Pressable>)}
    {selected.length>4?<Text style={styles.itemMeta}>{t('+{n} jogos — aproxima o mapa',{n:selected.length-4})}</Text>:null}
   </View>:null}
   {selectedVenues&&selectedVenuePin?<View style={[styles.card,{left:venueCardLeft,top:venueCardBelow?selectedVenuePin.y+8:undefined,
     bottom:venueCardBelow?undefined:HEIGHT-selectedVenuePin.y+34}]}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Fechar')} onPress={()=>setSelectedVenues(null)} style={styles.close} hitSlop={8}>
     <Text style={styles.closeText}>×</Text>
    </Pressable>
    {selectedVenues.slice(0,3).map((v,i)=><View key={v.id} style={[styles.venueItem,i>0&&styles.itemDivided]}>
     <Text style={styles.itemTitle} numberOfLines={1}>{v.name}</Text>
     <Text style={styles.itemMeta} numberOfLines={1}>{[v.city,v.sports].filter(Boolean).join(' · ')}</Text>
     {v.acceptsBookings?<Text style={styles.bookText}>✓ {t('Reservas na Jynlo')}</Text>:null}
     <View style={styles.venueActions}>
      <Pressable accessibilityRole="button" onPress={()=>router.push({pathname:'/venues/[id]',params:{id:String(v.id)}})} style={styles.open}>
       <Text style={styles.openText}>{v.acceptsBookings?t('Reservar'):t('Ver recinto')}</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={()=>createHere(v.id)} style={[styles.open,styles.ghost]}>
       <Text style={[styles.openText,{color:C.mint}]}>{t('Criar jogo aqui')}</Text></Pressable>
     </View>
    </View>)}
    {selectedVenues.length>3?<Text style={styles.itemMeta}>{t('+{n} recintos — aproxima o mapa',{n:selectedVenues.length-3})}</Text>:null}
   </View>:null}
   <View style={styles.zoom}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Aproximar mapa')} onPress={()=>zoomBy(1)} style={styles.zoomBtn}><Text style={styles.zoomText}>+</Text></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Afastar mapa')} onPress={()=>zoomBy(-1)} style={[styles.zoomBtn,styles.zoomBtnLast]}><Text style={styles.zoomText}>−</Text></Pressable>
   </View>
  </View>
  <Text style={styles.credit}>{t('© OpenStreetMap contributors · Os jogos aparecem em zonas aproximadas; os recintos, na morada pública.')}</Text>
 </View>;
}
const styles=StyleSheet.create({
 wrap:{gap:8},
 areas:{flexDirection:'row',gap:8},
 layers:{flexDirection:'row',alignSelf:'flex-start',gap:4,padding:4,borderRadius:12,backgroundColor:C.surface},
 layer:{paddingHorizontal:14,minHeight:34,justifyContent:'center',borderRadius:9},
 layerOn:{backgroundColor:C.mint},
 layerText:{color:C.white,fontWeight:'800',fontSize:13},
 layerTextOn:{color:C.background},
 venuePin:{position:'absolute',width:26,height:26,borderRadius:7,borderWidth:2,borderColor:'#FFF7E6',backgroundColor:'#F59E0B',alignItems:'center',justifyContent:'center'},
 venueCluster:{minWidth:36,width:'auto',paddingHorizontal:7,borderRadius:18,height:36},
 venueBook:{backgroundColor:'#FB923C',borderColor:'#2CE0C6'},
 venuePinText:{color:'#3B2300',fontWeight:'900',fontSize:12},
 venueItem:{gap:2,paddingVertical:8,paddingRight:16},
 venueActions:{flexDirection:'row',flexWrap:'wrap',gap:6},
 ghost:{backgroundColor:'transparent',borderWidth:1,borderColor:C.mint},
 bookText:{color:C.mint,fontSize:12,fontWeight:'800'},
 area:{paddingHorizontal:12,minHeight:36,justifyContent:'center',borderRadius:10,backgroundColor:C.surface},
 areaText:{color:C.white,fontWeight:'800',fontSize:13},
 map:{overflow:'hidden',borderRadius:16,backgroundColor:tc('#AAD3DF')},
 tile:{position:'absolute',width:256,height:256},
 pin:{position:'absolute',width:26,height:26,borderRadius:13,borderWidth:2,borderColor:tc('#F6FFFE'),backgroundColor:tc('#00BCA9'),alignItems:'center',justifyContent:'center'},
 cluster:{width:36,height:36,borderRadius:18,backgroundColor:tc('#17D5C7')},
 pinText:{color:tc('#002B30'),fontWeight:'900',fontSize:12},
 card:{position:'absolute',width:240,paddingHorizontal:12,paddingVertical:6,gap:0,borderRadius:14,backgroundColor:tc('#0B2A38')},
 close:{position:'absolute',top:4,right:8,zIndex:2},
 closeText:{color:tc('#BAD0D7'),fontSize:20},
 item:{flexDirection:'row',alignItems:'center',gap:6,minHeight:48,paddingVertical:6,paddingRight:16},
 itemDivided:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:tc('#2A5562')},
 chevron:{color:C.mint,fontSize:22,fontWeight:'700'},
 itemTitle:{color:C.white,fontWeight:'900',fontSize:14},
 itemMeta:{color:tc('#ABCBD0'),fontSize:12},
 open:{alignSelf:'flex-start',marginTop:4,paddingHorizontal:12,paddingVertical:6,borderRadius:999,backgroundColor:C.mint},
 openText:{color:C.background,fontWeight:'800',fontSize:13},
 zoom:{position:'absolute',top:10,right:10,borderRadius:10,overflow:'hidden',borderWidth:1,borderColor:tc('#257485')},
 zoomBtn:{width:40,height:40,alignItems:'center',justifyContent:'center',backgroundColor:tc('#0D3443')},
 zoomBtnLast:{borderTopWidth:1,borderTopColor:tc('#257485')},
 zoomText:{color:tc('#F4FBFD'),fontSize:20,fontWeight:'800'},
 credit:{color:tc('#B6CCD0'),fontSize:11,lineHeight:16},
});
