import {request} from './api';

export interface BookingCourt {id:number;name:string;sport:string|null;priceCents:number|null;slotMinutes:number;active:boolean}
export interface BookingHours {dayOfWeek:number;openTime:string;closeTime:string}
/** ONLINE: paid in the app into the venue's own Stripe account and marked paid automatically. */
export type VenuePayMethod='MBWAY'|'IN_PERSON'|'ONLINE';
export interface VenueOnlineStatus {available:boolean;connected:boolean;chargesEnabled:boolean}
export interface VenueBlock {id:number;username:string;reason:'NOT_PAID'|'NO_SHOW'|'BEHAVIOUR'|'OTHER';createdAt:string;createdBy:string}
export interface BookingOffer {venueId:number;acceptsBookings:boolean;courts:BookingCourt[];hours:BookingHours[];paymentMethod?:VenuePayMethod|null;mbwayPhone?:string|null;cancelHours?:number;refundMode?:RefundMode;managed?:boolean}
export type RefundMode='ALWAYS'|'NEVER'|'MANUAL';
export interface BookingSlot {start:string;end:string;free:boolean}
export interface CourtSlots {courtId:number;name:string;sport:string|null;priceCents:number|null;slotMinutes:number;slots:BookingSlot[]}
export interface DaySlots {venueId:number;date:string;courts:CourtSlots[]}
export interface ManagementStatus {manager:boolean;claimStatus:'PENDING'|'APPROVED'|'REJECTED'|null;decisionNote:string|null;acceptsBookings:boolean;adminSetup?:boolean;paused?:boolean;upcomingConfirmed?:number;companyId?:number|null}
export type BookingStatus='PENDING'|'CONFIRMED'|'DECLINED'|'CANCELLED';
export interface VenueBooking {
 id:number;venueId:number;venueName:string|null;courtId:number;courtName:string|null;requesterUsername:string;
 startAt:string;endAt:string;status:BookingStatus;priceCents:number|null;playerNote:string|null;ownerNote:string|null;
 sessionId:number|null;createdAt:string;decidedAt:string|null;
 paymentMethod?:VenuePayMethod|null;mbwayPhone?:string|null;paidClaimedAt?:string|null;paidConfirmedAt?:string|null;payBy?:string|null;
}
export interface VenueAvailability {venueId:number;name:string;city:string|null;district:string|null;latitude:number|null;longitude:number|null;paymentMethod:VenuePayMethod|null;courts:CourtSlots[];cancelHours?:number;refundMode?:RefundMode}
export interface ManagedVenue {venueId:number;name:string;city:string;pendingRequests:number;acceptsBookings:boolean}
export interface CourtInput {id?:number|null;name:string;sport?:string|null;priceCents?:number|null;slotMinutes:number;active:boolean}

export const bookingOffer=(venueId:number)=>request<BookingOffer>(`/api/venues/${venueId}/booking-offer`);
export const bookingSlots=(venueId:number,date:string)=>request<DaySlots>(`/api/venues/${venueId}/booking-slots?date=${encodeURIComponent(date)}`);
export const managementStatus=(venueId:number,token:string)=>request<ManagementStatus>(`/api/venues/${venueId}/management`,{token});
/** Pause or resume new bookings; courts, hours and payment stay saved. */
export const pauseVenueBookings=(venueId:number,token:string,paused:boolean)=>
 request<ManagementStatus>(`/api/venues/${venueId}/management/pause`,{token,method:'PUT',body:{paused}});
/** Stop managing the venue (no costs, no lock-in). */
export const leaveVenueManagement=async(venueId:number,token:string)=>{
 await request<void>(`/api/venues/${venueId}/management`,{token,method:'DELETE'});
};
export type ClaimRoleType='OWNER'|'MANAGER'|'STAFF';
export const claimVenue=(venueId:number,token:string,roleDescription:string,contactPhone:string|null,
 details?:{fullName:string;roleType:ClaimRoleType;certidaoCode:string|null;companyId?:number|null})=>
 request<unknown>(`/api/venues/${venueId}/claims`,{token,method:'POST',body:{roleDescription,contactPhone,...(details??{})}});
/** Proof that the person runs the venue: a code sent to the venue's public email. */
export type ClaimVerification={claimId:number;status:'CODE_SENT'|'VERIFIED'|'WAITING_FOR_JYNLO';sentTo:string|null;sentAt:string|null;verifiedAt:string|null};
export const claimVerification=(venueId:number,token:string)=>
 request<ClaimVerification|null>(`/api/venues/${venueId}/claims/verification`,{token});
export const verifyVenueClaim=(venueId:number,token:string,code:string)=>
 request<ClaimVerification>(`/api/venues/${venueId}/claims/verification`,{token,method:'POST',body:{code}});
export const resendVenueClaimCode=(venueId:number,token:string)=>
 request<ClaimVerification>(`/api/venues/${venueId}/claims/verification/resend`,{token,method:'POST',body:{}});
export const requestBooking=(venueId:number,token:string,courtId:number,startAt:string,note:string|null,sessionId:number|null)=>
 request<VenueBooking>(`/api/venues/${venueId}/booking-requests`,{token,method:'POST',body:{courtId,startAt,note,sessionId}});
/** Free slots across every venue that takes Jynlo bookings, for one day. */
export function searchCourts(date:string,sport:string,place:string,from:string):Promise<VenueAvailability[]>{
 const q=['date='+encodeURIComponent(date)];
 if(sport.trim())q.push('sport='+encodeURIComponent(sport.trim()));
 if(place.trim())q.push('place='+encodeURIComponent(place.trim()));
 if(from)q.push('from='+encodeURIComponent(from));
 return request<VenueAvailability[]>('/api/venue-bookings/search?'+q.join('&'));
}
export const linkBookingToSession=(bookingId:number,sessionId:number,token:string)=>
 request<VenueBooking>(`/api/venue-bookings/${bookingId}/session`,{token,method:'POST',body:{sessionId}});
export const managerOffer=(venueId:number,token:string)=>request<BookingOffer>(`/api/venues/${venueId}/management/offer`,{token});
export const saveCourts=(venueId:number,token:string,courts:CourtInput[])=>
 request<BookingOffer>(`/api/venues/${venueId}/management/courts`,{token,method:'PUT',body:courts});
export const saveHours=(venueId:number,token:string,hours:BookingHours[])=>
 request<BookingOffer>(`/api/venues/${venueId}/management/hours`,{token,method:'PUT',body:hours});
export const saveVenuePayment=(venueId:number,token:string,method:VenuePayMethod|null,phone:string|null)=>
 request<BookingOffer>(`/api/venues/${venueId}/management/payment`,{token,method:'PUT',body:{method,phone}});
export const venueOnlineStatus=(venueId:number,token:string)=>request<VenueOnlineStatus>(`/api/venues/${venueId}/management/online-payments`,{token});
export const venueOnlineOnboarding=(venueId:number,token:string)=>request<{url:string}>(`/api/venues/${venueId}/management/online-payments/onboarding`,{token,method:'POST',body:{}});
export const bookingCheckout=(id:number,token:string)=>request<{url:string}>(`/api/venue-bookings/${id}/checkout`,{token,method:'POST',body:{}});
export const venueBlocked=(venueId:number,token:string)=>request<VenueBlock[]>(`/api/venues/${venueId}/management/blocked`,{token});
export const blockRequester=(bookingId:number,token:string,reason:string)=>request<VenueBlock>(`/api/venue-bookings/${bookingId}/block-requester`,{token,method:'POST',body:{reason}});
export const unblockPlayer=(venueId:number,blockId:number,token:string)=>request<VenueBlock[]>(`/api/venues/${venueId}/management/blocked/${blockId}`,{token,method:'DELETE'});
export const markBookingPaid=(id:number,token:string,paid:boolean)=>request<VenueBooking>(`/api/venue-bookings/${id}/paid`,{token,method:'POST',body:{paid}});
export const confirmBookingPaid=(id:number,token:string,paid:boolean)=>request<VenueBooking>(`/api/venue-bookings/${id}/payment-received`,{token,method:'POST',body:{paid}});
export const venueRequests=(venueId:number,token:string)=>request<VenueBooking[]>(`/api/venues/${venueId}/management/requests`,{token});
export const myBookings=(token:string)=>request<VenueBooking[]>('/api/venue-bookings/mine',{token});
export const managedVenues=(token:string)=>request<ManagedVenue[]>('/api/venue-bookings/managed',{token});
export const cancelBooking=(id:number,token:string)=>request<VenueBooking>(`/api/venue-bookings/${id}/cancel`,{token,method:'POST',body:{}});
/** The venue cancels a booking with a reason and decides whether an in-app payment goes back. */
export const cancelBookingByVenue=(id:number,token:string,reason:string,refund:boolean)=>
 request<VenueBooking>(`/api/venue-bookings/${id}/venue-cancel`,{token,method:'POST',body:{reason,refund}});
export const saveCancellationRules=(venueId:number,token:string,cancelHours:number,refundMode:RefundMode)=>
 request<BookingOffer>(`/api/venues/${venueId}/management/cancellation`,{token,method:'PUT',body:{cancelHours,refundMode}});
export const answerBooking=(id:number,token:string,confirm:boolean,note:string|null)=>
 request<VenueBooking>(`/api/venue-bookings/${id}/${confirm?'confirm':'decline'}`,{token,method:'POST',body:{note}});

let acceptingCache:Promise<number[]>|null=null;
/** Ids of venues that take Jynlo bookings, fetched once per app session. */
export function acceptingVenues():Promise<number[]>{
 if(!acceptingCache)acceptingCache=request<number[]>('/api/venue-bookings/accepting').catch(()=>{acceptingCache=null;return [];});
 return acceptingCache;
}

/** Printable A4 poster with a QR code to the venue page, served by the website. */
export const venuePosterUrl=(venueId:number)=>`https://jynlosports.com/venues/${venueId}/cartaz`;

/** The venue's team: its managers approve requests, add and remove each other (Jynlo only approves the first one). */
export type VenueTeamClaim={id:number;username:string;roleDescription:string;createdAt:string};
export type VenueTeam={venueId:number;venueName:string;members:{username:string;since:string|null}[];pendingClaims:VenueTeamClaim[]};
export const venueTeam=(venueId:number,token:string)=>request<VenueTeam>(`/api/venues/${venueId}/management/team`,{token});
export const decideVenueTeamClaim=(venueId:number,claimId:number,approve:boolean,token:string)=>
 request<VenueTeam>(`/api/venues/${venueId}/management/team/claims/${claimId}`,{token,method:'POST',body:{approve}});
export const addVenueTeamMember=(venueId:number,username:string,token:string)=>
 request<VenueTeam>(`/api/venues/${venueId}/management/team`,{token,method:'POST',body:{username}});
export const removeVenueTeamMember=(venueId:number,username:string,token:string)=>
 request<VenueTeam>(`/api/venues/${venueId}/management/team/${encodeURIComponent(username)}`,{token,method:'DELETE'});

export interface VenueCourtStats {courtId:number;name:string;sport:string|null;confirmed:number;bookedMinutes:number;openMinutes:number;occupancyPercent:number|null}
/** Counts for the venue's managers; never player identities. */
export interface VenueStats {venueId:number;days:number;requested:number;confirmed:number;declined:number;cancelled:number;pending:number;
 bookedMinutes:number;openMinutes:number;occupancyPercent:number|null;estimatedRevenueCents:number;paidConfirmed:number;
 players:number;returningPlayers:number;games:number;courts:VenueCourtStats[];confirmedByWeekday:number[];confirmedByHour:number[];
 courtId?:number|null;averageBookedHoursPerCourtPerDay?:number|null;unpaidPast?:number;unpaidPastCents?:number;
 daily?:{date:string;confirmed:number;bookedMinutes:number;occupancyPercent:number|null}[];
 previous?:{confirmed:number;occupancyPercent:number|null;estimatedRevenueCents:number;players:number}|null;
 quietSlots?:{dayOfWeek:number;startTime:string;endTime:string;occupancyPercent:number|null;nextDate:string}[]}
export const venueStats=(venueId:number,token:string,days:number,courtId?:number|null)=>
 request<VenueStats>(`/api/venues/${venueId}/management/stats?days=${days}`+(courtId?`&courtId=${courtId}`:''),{token});
