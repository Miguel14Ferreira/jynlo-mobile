import {DEMO_MODE,TUTORIAL,request} from './api';
import {TUTORIAL_DONE_ID,TUTORIAL_GAME_ID,TUTORIAL_TEAMS_ID,demoCreatorOf} from './demo';

export type PaymentMethod='MBWAY'|'IN_PERSON'|'ONLINE'|'TRANSFER';
export interface SessionPaymentPlayer{username:string;profilePicUrl:string|null;claimedAt:string|null;confirmedAt:string|null;displayName?:string|null;guest?:boolean;
 /** Paid inside the app (Stripe): the organiser can refund it. */
 paidOnline?:boolean;
 /** Guests only (organiser, unpaid): personal payment link token to send them. */
 payToken?:string|null}
export interface SessionPayments{
 priceAmount:number|null;organiser:boolean;method:PaymentMethod|null;mbwayPhone:string|null;
 /** TRANSFER: bank transfer outside the app (shown when the MB WAY number would be). */
 iban?:string|null;ibanHolder?:string|null;
 me:{claimedAt:string|null;confirmedAt:string|null}|null;confirmedCount:number;playerCount:number;
 players:SessionPaymentPlayer[];lastReminderAt:string|null;payOpensAt?:string|null;
 /** Organiser: automatic reminders the day after and 3 days after the game are off for this game. */
 autoRemindersOff?:boolean|null;
 /** The organiser who receives the money (older servers omit it). */
 payee?:{username:string|null;fullName:string|null;profilePicUrl:string|null}|null;
}

function base(sessionId:number):string{
 if(!Number.isSafeInteger(sessionId)||sessionId<=0)throw Error('Jogo inválido.');
 return `/api/sessions/${sessionId}/payments`;
}
function requireToken(token:string|null):string{
 if(DEMO_MODE||!token)throw Error('Inicia sessão para ver os pagamentos.');
 return token;
}
/** Demo: the player pays by MB WAY after the game (fictitious organiser, no number shown yet). */
const demoPayments=(id:number):SessionPayments=>({priceAmount:3,organiser:false,method:'MBWAY',mbwayPhone:null,
 me:{claimedAt:null,confirmedAt:null},confirmedCount:0,playerCount:9,players:[],lastReminderAt:null,
 payOpensAt:new Date(Date.now()+3*86400000).toISOString(),payee:{username:'Marco',fullName:'Marco',profilePicUrl:null}});
/** Tutorial video build only: fictitious automatic (in-app) payments kept in memory. Nothing is sent anywhere. */
const tutorialMethods=new Map<number,{method:PaymentMethod|null;phone:string|null}>();
const tutorialPaid=new Set<number>();
let tutorialReminder:string|null=null;
export function tutorialPayments(id:number):SessionPayments{
 const now=Date.now(),iso=(ms:number)=>new Date(ms).toISOString();
 const creator=demoCreatorOf(id)??(id===TUTORIAL_TEAMS_ID?'Miguel':null);
 if(creator){
  const m=tutorialMethods.get(id);
  return {priceAmount:3,organiser:true,method:m?.method??'ONLINE',mbwayPhone:m?.phone??null,me:null,confirmedCount:0,playerCount:1,
   players:[],lastReminderAt:null,payOpensAt:iso(now+86400000),payee:{username:creator,fullName:creator,profilePicUrl:null}};
 }
 if(id===TUTORIAL_DONE_ID){
  const paid=(username:string,i:number)=>({username,profilePicUrl:null,claimedAt:null,confirmedAt:iso(now-(20-i)*3600000),paidOnline:true});
  const players=[...['Miguel','Rui','Bruno','Diogo','Nuno','Filipe','Ricardo','Marco','Pedro'].map(paid),
   {username:'convidado-1',displayName:'Zé (sem conta)',guest:true,profilePicUrl:null,claimedAt:null,confirmedAt:iso(now-19*3600000),paidOnline:true},
   {username:'Hugo',profilePicUrl:null,claimedAt:null,confirmedAt:null}];
  return {priceAmount:3,organiser:true,method:'ONLINE',mbwayPhone:null,me:null,confirmedCount:10,playerCount:11,players,
   lastReminderAt:tutorialReminder,payOpensAt:iso(now-26*3600000),payee:{username:'Miguel',fullName:'Miguel',profilePicUrl:null}};
 }
 // Player view: the pay button appears when the game starts (tomorrow's game: not yet; the live game: now).
 const opens=id===TUTORIAL_GAME_ID?iso(now+86400000):iso(now-15*60000);
 return {priceAmount:3,organiser:false,method:'ONLINE',mbwayPhone:null,me:{claimedAt:null,confirmedAt:tutorialPaid.has(id)?iso(now):null},
  confirmedCount:tutorialPaid.has(id)?7:6,playerCount:10,players:[],lastReminderAt:null,payOpensAt:opens,
  payee:{username:'Rui',fullName:'Rui',profilePicUrl:null}};
}
export const sessionPayments=async(id:number,token:string|null):Promise<SessionPayments>=>DEMO_MODE&&TUTORIAL?tutorialPayments(base(id)?id:id):DEMO_MODE?demoPayments(base(id)?id:id):
 request<SessionPayments>(base(id),{token:requireToken(token)});
export const setPaymentMethod=async(id:number,method:PaymentMethod|null,phone:string|null,token:string|null,
 iban:string|null=null,ibanHolder:string|null=null)=>DEMO_MODE&&TUTORIAL?(tutorialMethods.set(base(id)?id:id,{method,phone}),tutorialPayments(id)):
 request<SessionPayments>(base(id)+'/method',{token:requireToken(token),method:'PUT',body:{method,phone,iban,ibanHolder}});
export const claimPayment=async(id:number,paid:boolean,token:string|null)=>DEMO_MODE&&TUTORIAL?tutorialPayments(base(id)?id:id):
 request<SessionPayments>(base(id)+'/me',{token:requireToken(token),method:'PUT',body:{paid}});
export const confirmPayment=async(id:number,username:string,paid:boolean,token:string|null)=>
 request<SessionPayments>(base(id)+'/players/'+encodeURIComponent(username),{token:requireToken(token),method:'PUT',body:{paid}});
/** Organiser: "Não recebi" — clears the player's "Já paguei" and tells them. */
export const notReceivedPayment=async(id:number,username:string,token:string|null)=>
 request<SessionPayments>(base(id)+'/players/'+encodeURIComponent(username)+'/not-received',{token:requireToken(token),method:'POST',body:{}});
/** Marks every unpaid player (or only the usernames given, e.g. to undo) in one request. */
export const confirmManyPayments=async(id:number,usernames:string[]|null,paid:boolean,token:string|null)=>
 request<SessionPayments>(base(id)+'/players/batch',{token:requireToken(token),method:'POST',body:{usernames,paid}});
/** Organiser: turns the automatic follow-ups (day after and 3 days after, 19h) on or off for this game. */
export const setAutoReminders=async(id:number,off:boolean,token:string|null)=>DEMO_MODE&&TUTORIAL?{...tutorialPayments(id),autoRemindersOff:off}:
 request<SessionPayments>(base(id)+'/auto-reminders',{token:requireToken(token),method:'PUT',body:{off}});
export const remindUnpaid=async(id:number,token:string|null)=>DEMO_MODE&&TUTORIAL?(tutorialReminder=new Date().toISOString(),tutorialPayments(base(id)?id:id)):
 request<SessionPayments>(base(id)+'/remind',{token:requireToken(token),method:'POST',body:{}});

/** In-app payments: MB WAY or card through the organiser's own Stripe account, marked paid on their own. */
export interface OnlinePaymentStatus{available:boolean;connected:boolean;chargesEnabled:boolean}
export type FreeGameProgress={enabled:boolean;counted:number;every:number;towardsNext:number;available:boolean;maxCents:number;blockedReason:string|null};
/** «Jogo por conta da Jynlo»: progress towards the next free game. */
export const freeGameProgress=async(token:string|null):Promise<FreeGameProgress>=>DEMO_MODE&&TUTORIAL?{enabled:false,counted:0,every:10,towardsNext:0,available:false,maxCents:0,blockedReason:null}:request<FreeGameProgress>('/api/payments/free-game',{token:requireToken(token)});
export type PayoutDetails={method:'MBWAY'|'TRANSFER';mbwayPhone:string|null;iban:string|null;ibanHolder:string|null};
export type MyPayout={details:PayoutDetails|null;owedCents:number};
/** Organiser: where Jynlo transfers the free games it paid for players. */
export const myPayout=async(token:string|null)=>request<MyPayout>('/api/payments/payout-details',{token:requireToken(token)});
export const saveMyPayout=async(body:{method:'MBWAY'|'TRANSFER';mbwayPhone?:string;iban?:string;ibanHolder?:string},token:string|null)=>
 request<MyPayout>('/api/payments/payout-details',{method:'PUT',body,token:requireToken(token)});
export const onlinePaymentStatus=async(token:string|null):Promise<OnlinePaymentStatus>=>DEMO_MODE&&TUTORIAL?{available:true,connected:true,chargesEnabled:true}:request<OnlinePaymentStatus>('/api/payments/online/status',{token:requireToken(token)});
export const onlinePaymentOnboarding=async(id:number,token:string|null)=>
 request<{url:string}>('/api/payments/online/onboarding',{token:requireToken(token),method:'POST',body:{returnPath:`/menu/events/${id}`}});
/** Organiser: give back one player's in-app payment (Stripe). */
export const refundOnlinePayment=async(id:number,username:string,token:string|null)=>
 request<{refunded:number}>(base(id)+'/refund',{token:requireToken(token),method:'POST',body:{username}});
/** Stripe's form for the organiser's account, coming back to a given page (create or edit a game). */
export const onlinePaymentOnboardingTo=async(returnPath:string,token:string|null)=>
 request<{url:string}>('/api/payments/online/onboarding',{token:requireToken(token),method:'POST',body:{returnPath}});
export const startOnlinePayment=async(id:number,token:string|null):Promise<{url:string}>=>DEMO_MODE&&TUTORIAL?(tutorialPaid.add(base(id)?id:id),{url:''}):
 request<{url:string}>(base(id)+'/checkout',{token:requireToken(token),method:'POST',body:{}});

export interface PreviousUnpaid{sessionId:number|null;gameDate:string|null;sport:string|null;unpaid:string[]}
export const previousUnpaid=async(id:number,token:string|null)=>
 request<PreviousUnpaid>(base(id)+'/previous-unpaid',{token:requireToken(token)});

/** 912345678 → "912 345 678". */
export function phoneLabel(phone:string):string{
 return /^\d{9}$/.test(phone)?phone.slice(0,3)+' '+phone.slice(3,6)+' '+phone.slice(6):phone;
}
export function reminderBlocked(lastReminderAt:string|null,now=Date.now()):boolean{
 const last=lastReminderAt?Date.parse(lastReminderAt):NaN;
 return Number.isFinite(last)&&now-last<12*3600_000;
}

/** Paying in the app opens after the game. */
export function payNotYet(opensAt?:string|null,now=Date.now()):boolean{const at=opensAt?Date.parse(opensAt):NaN;return Number.isFinite(at)&&now<at;}

/** A game the player can pay now (payment opens 1h after the start). */
export interface DuePayment{sessionId:number;sport:string|null;gameDate:string;amount:number;method:PaymentMethod;
 /** MB WAY only: the number to pay. */
 mbwayPhone?:string|null}
export const duePayments=(token:string|null):Promise<DuePayment[]>=>
 DEMO_MODE||!token?Promise.resolve([]):request<DuePayment[]>('/api/payments/due',{token});

/** Before signing up: games paid in the app still owed. blocking = same organiser or community (the server refuses the sign-up). */
export interface UnpaidCheck{blocking:DuePayment[];others:DuePayment[]}
export const unpaidCheck=(id:number,token:string|null):Promise<UnpaidCheck>=>
 DEMO_MODE||!token?Promise.resolve({blocking:[],others:[]}):request<UnpaidCheck>(base(id)+'/unpaid-check',{token});

/** Before creating a game: games paid in the app still owed (creating waits until they are paid). */
export const unpaidCheckToCreate=(token:string|null):Promise<UnpaidCheck>=>
 DEMO_MODE||!token?Promise.resolve({blocking:[],others:[]}):request<UnpaidCheck>('/api/payments/unpaid-check',{token});

/** «Só jogadores com conta»: guests without an account cannot confirm through the invitation link. */
export const sessionAccountsOnly=(id:number,token:string|null):Promise<{accountsOnly:boolean}>=>
 DEMO_MODE||!token?Promise.resolve({accountsOnly:false}):request<{accountsOnly:boolean}>(`/api/sessions/${id}/accounts-only`,{token});
export const setSessionAccountsOnly=(id:number,accountsOnly:boolean,token:string|null)=>
 request<{accountsOnly:boolean}>(`/api/sessions/${id}/accounts-only`,{token:requireToken(token),method:'PUT',body:{accountsOnly}});
