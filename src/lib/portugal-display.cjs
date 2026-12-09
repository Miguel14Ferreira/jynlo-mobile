'use strict';
/**
 * Games happen in Portugal, so their times are shown in Portugal's time, also to someone whose
 * phone keeps another country's clock. Phones on a Portuguese clock (mainland, Madeira, Azores)
 * are left exactly as they are.
 */
const {zoneOffsetMinutes,deviceClockDiffers}=require('./session-create-core.cjs');
const PORTUGUESE_ZONES=['Europe/Lisbon','Atlantic/Madeira','Atlantic/Azores'];
const DISPLAY_ZONE='Europe/Lisbon';
let active=false;

function deviceTimeZone(){
 try{return Intl.DateTimeFormat().resolvedOptions().timeZone||'';}catch{return '';}
}
function deviceAbroad(zone=deviceTimeZone(),now=Date.now()){
 return zone?!PORTUGUESE_ZONES.includes(zone):deviceClockDiffers(DISPLAY_ZONE,now);
}
/** A Date whose local getters (getHours, getDate…) read Lisbon's clock at that instant. */
function shiftToPortugal(date){
 const ms=date.getTime();
 if(!Number.isFinite(ms))return date;
 return new Date(ms+(zoneOffsetMinutes(ms,DISPLAY_ZONE)+date.getTimezoneOffset())*60000);
}
/** The date to read with getHours()/getDate() for what the screen shows. */
function displayDate(date){return active?shiftToPortugal(date):date;}
function portugalDisplayActive(){return active;}
function withZone(options){
 return options&&options.timeZone?options:Object.assign({},options||{},{timeZone:DISPLAY_ZONE});
}
/** Called once, at start-up. Returns whether the phone is abroad and times were set to Portugal. */
function installPortugalDisplay(zone=deviceTimeZone()){
 if(active||!deviceAbroad(zone))return active;
 active=true;
 try{
  const Original=Intl.DateTimeFormat;
  const Patched=function(locales,options){return new Original(locales,withZone(options));};
  Patched.prototype=Original.prototype;
  Patched.supportedLocalesOf=Original.supportedLocalesOf.bind(Original);
  Intl.DateTimeFormat=Patched;
 }catch{/* manual formatting below still follows Portugal */}
 for(const name of ['toLocaleString','toLocaleDateString','toLocaleTimeString']){
  const original=Date.prototype[name];
  Date.prototype[name]=function(locales,options){return original.call(this,locales,withZone(options));};
 }
 return true;
}
module.exports={deviceTimeZone,deviceAbroad,shiftToPortugal,displayDate,portugalDisplayActive,installPortugalDisplay};
