'use strict';
/** WhatsApp-style chat timing: a separator at the start of each local day, only the time in a bubble. */
function timeOf(value){
 if(value instanceof Date)return Number.isFinite(value.getTime())?value.getTime():null;
 if(typeof value==='number')return Number.isFinite(value)&&value>0?value:null;
 if(typeof value!=='string'||!value.trim())return null;
 const parsed=Date.parse(value);return Number.isFinite(parsed)?parsed:null;
}
function dayKey(time){const d=new Date(time);return d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate();}

/** '' when the message is on the same day as the previous one; otherwise Hoje, Ontem or a short date. */
function chatDayLabel(current,previous,t,locale,now){
 const time=timeOf(current);if(time===null)return '';
 const before=timeOf(previous);if(before!==null&&dayKey(before)===dayKey(time))return '';
 const ref=now||new Date();
 const today=new Date(ref.getFullYear(),ref.getMonth(),ref.getDate()).getTime();
 const d=new Date(time);const day=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();
 const delta=Math.round((today-day)/86400000);
 if(delta===0)return t('Hoje');
 if(delta===1)return t('Ontem');
 const options=d.getFullYear()===ref.getFullYear()?{day:'numeric',month:'short'}:{day:'numeric',month:'short',year:'numeric'};
 return new Intl.DateTimeFormat(locale||'pt-PT',options).format(d);
}

/** Only HH:mm, for inside a bubble. */
function chatTimeLabel(value,locale){
 const time=timeOf(value);if(time===null)return '';
 return new Intl.DateTimeFormat(locale||'pt-PT',{hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(time));
}

module.exports={chatDayLabel,chatTimeLabel};
