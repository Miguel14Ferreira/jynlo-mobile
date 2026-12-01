'use strict';
/** Only expose a link button for valid HTTPS coordinates deliberately shared in chat. */
function chatLocationUrl(text){
 if(typeof text!=='string'||text.length>4000)return null;
 const matches=text.match(/https:\/\/www\.google\.com\/maps\?q=(-?\d{1,3}(?:\.\d{1,8})?),(-?\d{1,3}(?:\.\d{1,8})?)(?=$|\s)/g);
 if(!matches?.length)return null;
 const url=matches[matches.length-1];
 const coords=url.match(/\?q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/);
 if(!coords)return null;
 const lat=Number(coords[1]),lng=Number(coords[2]);
 if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return null;
 return url;
}
/** Text sent for a shared position (same as the website): label with accuracy, then the map link. */
function chatLocationText(lat,lng,accuracy){
 const acc=typeof accuracy==='number'&&Number.isFinite(accuracy)?' (±'+Math.max(1,Math.round(accuracy))+' m)':'';
 return '📍 A minha localização'+acc+'\nhttps://www.google.com/maps?q='+Number(lat).toFixed(6)+','+Number(lng).toFixed(6);
}
/** The "(±N m)" accuracy written in a location message, if any. */
function chatLocationAccuracy(text){
 const m=typeof text==='string'?text.match(/\(±(\d{1,5}) m\)/):null;
 return m?Number(m[1]):null;
}
module.exports={chatLocationUrl,chatLocationText,chatLocationAccuracy};
