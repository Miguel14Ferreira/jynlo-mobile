import {DEMO_MODE,request} from './api';

/** A venue on the «Jogar» map: at its public address (games use approximate zones). */
export type MapVenue={id:number;name:string;city:string|null;sports:string|null;latitude:number;longitude:number;acceptsBookings:boolean};
/** Below this zoom the whole country is loaded once and grouped into bubbles; closer in, only the visible area. Same as the web. */
export const ALL_VENUES_ZOOM=10;
/** Portugal with the Azores and Madeira: one request covers every venue when the map is zoomed out. */
export const COUNTRY_AREA={minLat:29.5,maxLat:42.5,minLon:-31.8,maxLon:-6.0};
/** Tapping a bubble with more venues than this zooms in instead of listing them. */
export const VENUE_LIST_MAX=25;

/** The visible area, kept inside what the server accepts (about Portugal with the islands at most). */
export function venueArea(lat1:number,lat2:number,lon1:number,lon2:number,centre:{latitude:number;longitude:number}){
 let minLat=Math.max(-85,Math.min(lat1,lat2)),maxLat=Math.min(85,Math.max(lat1,lat2));
 let minLon=Math.max(-180,Math.min(lon1,lon2)),maxLon=Math.min(180,Math.max(lon1,lon2));
 if(maxLat-minLat>24){minLat=Math.max(-85,centre.latitude-12);maxLat=Math.min(85,centre.latitude+12);}
 if(maxLon-minLon>39){minLon=Math.max(-180,centre.longitude-19.5);maxLon=Math.min(180,centre.longitude+19.5);}
 return {minLat,maxLat,minLon,maxLon};
}

export async function mapVenues(area:{minLat:number;maxLat:number;minLon:number;maxLon:number},bookableOnly:boolean):Promise<MapVenue[]>{
 if(DEMO_MODE)return [];
 const q=`minLat=${area.minLat}&maxLat=${area.maxLat}&minLon=${area.minLon}&maxLon=${area.maxLon}&bookableOnly=${bookableOnly}`;
 const list=await request<MapVenue[]>(`/api/venues/map?${q}`);
 return Array.isArray(list)?list.filter(v=>v&&Number.isFinite(v.latitude)&&Number.isFinite(v.longitude)):[];
}
