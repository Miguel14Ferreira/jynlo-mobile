const TZ='Europe/Lisbon';
const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
/** Lisbon calendar date (YYYY-MM-DD) and minutes since midnight of an instant. */
function lisbonParts(iso){
 const p={};for(const x of fmt.formatToParts(new Date(iso)))p[x.type]=x.value;
 return {date:`${p.year}-${p.month}-${p.day}`,minutes:Number(p.hour)%24*60+Number(p.minute)};
}
function addDays(date,n){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
/** 1 = Monday … 7 = Sunday. */
function isoDay(date){const d=new Date(date+'T12:00:00Z').getUTCDay();return d===0?7:d;}
/** Monday of the Lisbon week containing `now`, moved by `weeks`. */
function weekStart(now,weeks){const today=lisbonParts(now.toISOString()).date;return addDays(today,1-isoDay(today)+7*(weeks||0));}
function toMin(hhmm){const [h,m]=String(hhmm||'0:0').split(':').map(Number);return h*60+(m||0);}
/**
 * Lays out a venue's bookings for the given Lisbon dates: one column per date, a lane per court
 * (or a single lane when one court is chosen). Declined and cancelled requests are left out.
 */
function calendarLayout({bookings,courts,hours,dates,courtId}){
 const active=(courts||[]).filter(c=>c.active!==false&&(courtId==null||c.id===courtId));
 const lanes=1;
 const live=(bookings||[]).filter(b=>(b.status==='PENDING'||b.status==='CONFIRMED')&&(courtId==null||b.courtId===courtId));
 let start=Infinity,end=-Infinity;
 for(const h of hours||[]){start=Math.min(start,toMin(h.openTime));end=Math.max(end,toMin(h.closeTime)||24*60);}
 const placed=live.map(b=>{const s=lisbonParts(b.startAt),e=lisbonParts(b.endAt);
  const endMin=e.date===s.date?e.minutes:24*60;return {b,date:s.date,startMin:s.minutes,endMin};})
  .filter(x=>dates.includes(x.date));
 for(const x of placed){start=Math.min(start,x.startMin);end=Math.max(end,x.endMin);}
 if(!isFinite(start)){start=8*60;end=23*60;}
 start=Math.floor(start/60)*60;end=Math.min(24*60,Math.ceil(end/60)*60);
 if(end-start<60)end=start+60;
 const span=end-start;
 const columns=dates.map(date=>{
  const day=placed.filter(x=>x.date===date).sort((p,q)=>p.startMin-q.startMin||p.endMin-q.endMin);
  const lanesOf=overlapLanes(day);
  return {date,day:isoDay(date),blocks:day.map((x,i)=>({
   id:x.b.id,status:x.b.status,paid:!!x.b.paidConfirmedAt,claimed:!!x.b.paidClaimedAt,
   courtName:x.b.courtName||'',user:x.b.requesterUsername,priceCents:x.b.priceCents,
   top:(x.startMin-start)/span*100,height:Math.max(2,(x.endMin-x.startMin)/span*100),
   lane:lanesOf[i].lane,lanes:lanesOf[i].lanes,startMin:x.startMin,endMin:x.endMin}))};});
 const ticks=[];for(let m=start;m<=end;m+=60)ticks.push({minutes:m,top:(m-start)/span*100,label:String(m/60%24).padStart(2,'0')+':00'});
 return {start,end,columns,ticks,lanes,courts:active};
}
function hhmm(min){return String(Math.floor(min/60)%24).padStart(2,'0')+':'+String(min%60).padStart(2,'0');}
/** Side-by-side lanes only where bookings overlap in time; a booking on its own takes the full width. */
function overlapLanes(sorted){
 const out=[];let group=[],ends=[],groupEnd=-1;
 const close=()=>{const n=Math.max(1,ends.length);for(const i of group)out[i].lanes=n;group=[];ends=[];};
 sorted.forEach((x,i)=>{
  if(x.startMin>=groupEnd){close();groupEnd=-1;}
  let lane=ends.findIndex(e=>e<=x.startMin);
  if(lane<0){lane=ends.length;ends.push(x.endMin);}else ends[lane]=x.endMin;
  out[i]={lane,lanes:1};group.push(i);groupEnd=Math.max(groupEnd,x.endMin);
 });
 close();return out;
}
module.exports={overlapLanes,lisbonParts,addDays,isoDay,weekStart,calendarLayout,hhmm};
