import {request} from './api';
import type {PaymentMethod} from './session-payments-api';

export interface TournamentPaymentPlayer{username:string;fullName:string|null;claimedAt:string|null;confirmedAt:string|null;paidOnline?:boolean}
export interface TournamentPayments{
 entryFeeCents:number|null;method:PaymentMethod|null;mbwayPhone:string|null;organiser:boolean;participant:boolean;
 mine:{claimedAt:string|null;confirmedAt:string|null}|null;confirmedCount:number;playerCount:number;players:TournamentPaymentPlayer[];
 onlineReady?:boolean;onlineAccountUsername?:string|null;iban?:string|null;ibanHolder?:string|null;
 perTeam?:boolean;teams?:{id:number;name:string;captain:string|null;paidAt:string|null;paidOnline:boolean}[];
 myTeam?:{id:number;name:string;paidAt:string|null}|null;
}
const base=(communityId:number,tournamentId:number)=>`/api/communities/${communityId}/tournaments/${tournamentId}/payments`;
export const tournamentPayments=(c:number,id:number,token:string)=>request<TournamentPayments>(base(c,id),{token});
export const setTournamentPayment=(c:number,id:number,token:string,entryFeeCents:number|null,method:PaymentMethod|null,phone:string|null,
 iban:string|null=null,ibanHolder:string|null=null)=>
 request<TournamentPayments>(base(c,id),{token,method:'PUT',body:{entryFeeCents,method,phone,iban,ibanHolder}});
export const claimTournamentPayment=(c:number,id:number,token:string,paid:boolean)=>
 request<TournamentPayments>(base(c,id)+'/claim',{token,method:'POST',body:{paid}});
export const confirmTournamentPayment=(c:number,id:number,token:string,username:string,paid:boolean)=>
 request<TournamentPayments>(base(c,id)+'/confirm',{token,method:'POST',body:{username,paid}});
export const tournamentCheckout=(c:number,id:number,token:string)=>
 request<{url:string}>(base(c,id)+'/checkout',{token,method:'POST',body:{}});
export const refundTournamentPayment=(c:number,id:number,token:string,username:string)=>
 request<TournamentPayments>(base(c,id)+'/refund',{token,method:'POST',body:{username}});
export const refundTournamentTeam=(c:number,id:number,token:string,teamId:number)=>
 request<TournamentPayments>(base(c,id)+'/refund-team',{token,method:'POST',body:{teamId}});
