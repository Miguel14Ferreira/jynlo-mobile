import {t} from './i18n';
import {displayDate} from './portugal-display.cjs';

/** Weekday + day/month, the clock time and a short relative hint («Hoje», «Amanhã»…). */
export function gameWhen(iso:string,now=new Date()):{date:string;time:string;relative:string;heading:string;dayKey:string}|null{
 const start=displayDate(new Date(iso));
 if(Number.isNaN(start.getTime()))return null;
 const days=[t('Domingo'),t('Segunda'),t('Terça'),t('Quarta'),t('Quinta'),t('Sexta'),t('Sábado')];
 const pad=(n:number)=>String(n).padStart(2,'0');
 const today=displayDate(new Date(now));today.setHours(0,0,0,0);
 const day=new Date(start);day.setHours(0,0,0,0);
 const diff=Math.round((day.getTime()-today.getTime())/86400000);
 const relative=diff===0?t('Hoje'):diff===1?t('Amanhã'):diff>1&&diff<7?t('Daqui a {n} dias',{n:diff}):'';
 const date=days[start.getDay()]+', '+pad(start.getDate())+'/'+pad(start.getMonth()+1);
 // Day heading for lists grouped by day: «Hoje», «Amanhã» or «Segunda, 07/12».
 const heading=diff===0?t('Hoje'):diff===1?t('Amanhã'):date;
 const dayKey=day.getFullYear()+'-'+pad(day.getMonth()+1)+'-'+pad(day.getDate());
 return {date,time:pad(start.getHours())+':'+pad(start.getMinutes()),relative,heading,dayKey};
}
