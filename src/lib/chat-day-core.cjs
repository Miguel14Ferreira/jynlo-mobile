'use strict';
const {displayDate}=require('./portugal-display.cjs');
/** WhatsApp-style chat timing: a separator at the start of each local day, only the time in a bubble. */
function timeOf(value){
 if(value instanceof Date)return Number.isFinite(value.getTime())?value.getTime():null;
 if(typeof value==='number')return Number.isFinite(value)&&value>0?value:null;
 if(typeof value!=='string'||!value.trim())return null;
 const parsed=Date.parse(value);return Number.isFinite(parsed)?parsed:null;
}
const PT_MONTHS=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const EN_MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
function dayKey(time){const d=displayDate(new Date(time));return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate();}

/** '' when the message is on the same day as the previous one; otherwise Hoje, Ontem or a short date. */
function chatDayLabel(current,previous,t,locale,now){
 const time=timeOf(current);if(time===null)return '';
 const before=timeOf(previous);if(before!==null&&dayKey(before)===dayKey(time))return '';
 const ref=displayDate(now||new Date());
 const today=new Date(ref.getFullYear(),ref.getMonth(),ref.getDate()).getTime();
 const d=displayDate(new Date(time));const day=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();
 const delta=Math.round((today-day)/86400000);
 if(delta===0)return t('Hoje');
 if(delta===1)return t('Ontem');
 // Written out by hand: Intl on some phones has no Portuguese month names, and pt-PT's short form is «4/12».
 const en=String(locale||'').toLowerCase().startsWith('en');
 const month=(en?EN_MONTHS:PT_MONTHS)[d.getMonth()];
 const sameYear=d.getFullYear()===ref.getFullYear();
 return en?d.getDate()+' '+month+(sameYear?'':' '+d.getFullYear())
  :d.getDate()+' de '+month+(sameYear?'':' de '+d.getFullYear());
}

/** Only HH:mm, for inside a bubble. */
function chatTimeLabel(value,locale){
 const time=timeOf(value);if(time===null)return '';
 const d=displayDate(new Date(time));
 return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
}

module.exports={chatDayLabel,chatTimeLabel};
