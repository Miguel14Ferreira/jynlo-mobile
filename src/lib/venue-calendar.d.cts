import type {BookingCourt,BookingHours,VenueBooking} from './venue-jynlo-api';
export interface CalendarBlock{id:number;status:VenueBooking['status'];paid:boolean;claimed:boolean;courtName:string;user:string;
 priceCents:number|null;top:number;height:number;lane:number;lanes:number;startMin:number;endMin:number}
export interface CalendarLayout{start:number;end:number;columns:{date:string;day:number;blocks:CalendarBlock[]}[];
 ticks:{minutes:number;top:number;label:string}[];lanes:number;courts:BookingCourt[]}
export function lisbonParts(iso:string):{date:string;minutes:number};
export function addDays(date:string,n:number):string;
export function isoDay(date:string):number;
export function weekStart(now:Date,weeks?:number):string;
export function calendarLayout(input:{bookings:VenueBooking[];courts:BookingCourt[];hours:BookingHours[];dates:string[];courtId:number|null}):CalendarLayout;
export function hhmm(min:number):string;
export function overlapLanes(sorted:{startMin:number;endMin:number}[]):{lane:number;lanes:number}[];
