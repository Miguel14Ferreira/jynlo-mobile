export type SocialPlace={id:string;label:string;subtitle:string};

/** Free sources only (GeoNames via Open-Meteo + OpenStreetMap/Photon). Google Places is
 * switched off on the server since the Google Cloud trial ended. */
export async function searchSocialPlaces(text:string,_token:string|null):Promise<SocialPlace[]>{
 const query=text.trim().slice(0,100);
 if(query.length<2)return [];
 const [cities,places]=await Promise.all([
  (async():Promise<SocialPlace[]>=>{
   try{
    const response=await fetch('https://geocoding-api.open-meteo.com/v1/search?'+
     new URLSearchParams({name:query,count:'12',language:'pt'}));
    if(!response.ok)return [];
    const data=await response.json() as {results?:Array<{id:number;name:string;country?:string;admin1?:string;admin2?:string}>};
    return (data.results||[]).filter(place=>Number.isSafeInteger(place.id)&&typeof place.name==='string'&&place.name.trim())
      .map(place=>({id:'geonames:'+place.id,label:place.name,subtitle:[place.admin2,place.admin1,place.country]
        .filter((value,index,all)=>value&&all.indexOf(value)===index&&value!==place.name).join(', ')}));
   }catch{return [];}
  })(),
  (async():Promise<SocialPlace[]>=>{
   try{
    const response=await fetch('https://photon.komoot.io/api/?'+
     new URLSearchParams({q:query,limit:'12',lang:'pt'}));
    if(!response.ok)return [];
    const data=await response.json() as {features?:Array<{properties?:{
      osm_id?:number;osm_type?:string;name?:string;street?:string;city?:string;
      district?:string;county?:string;state?:string;country?:string
    }}>};
    return (data.features||[]).flatMap(feature=>{
      const point=feature.properties;
      if(!point?.name||!point.osm_id||!point.osm_type)return [];
      const components=[point.street,point.district,point.city,point.county,point.state,point.country]
        .filter((part,index,all)=>part&&all.indexOf(part)===index&&part!==point.name);
      return [{id:'osm:'+point.osm_type+':'+point.osm_id,label:point.name,subtitle:components.join(', ')}];
    });
   }catch{return [];}
  })()
 ]);
 const seen=new Set<string>();
 return [...cities,...places].filter(place=>{
  const label=socialPlaceLabel(place).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if(seen.has(label))return false;
  seen.add(label);
  return true;
 }).slice(0,12);
}

export function socialPlaceLabel(place:SocialPlace):string{
 return [place.label.trim(),place.subtitle.trim()].filter(Boolean).join(', ').slice(0,160);
}
