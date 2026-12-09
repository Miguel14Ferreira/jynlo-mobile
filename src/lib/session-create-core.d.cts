export interface CreateSessionForm {
 sport:string;day:string;time:string;city:string;address:string;
 latitude?:number|null;longitude?:number|null;locationConfirmed?:boolean;
 maxParticipants:string;price:string;privateGame:boolean;password:string;meetingPointInstructions:string;
 externalConfirmedParticipants?:string;minParticipants?:string;registrationOpeningMode?:'IMMEDIATE'|'MANUAL'|'SCHEDULED';communityId?:number|null;
 registrationDay?:string;registrationTime?:string;
 seasonGame?:boolean;seasonOpenToEveryone?:boolean;organiserPlays?:boolean;communityRankingsEnabled?:boolean;confirmActivateRankings?:boolean;
 additionalWeeklySlots?:Array<{day:string;time:string}>;
 communityShareIds?:number[];
 venueId?:number|null;recurrence?:'NONE'|'WEEKLY'|'BIWEEKLY';recurrenceOccurrences?:string;recurrenceTimeZone?:string;
 skillLevel?:''|'BEGINNER'|'INTERMEDIATE'|'ADVANCED';
}
export interface CreateSessionPayload{
 sport:string;gameDate:string;city:string;address:string;maxParticipants:number;
 priceAmount:number;privateGame:boolean;password:string|null;
 latitude:number|null;longitude:number|null;communityId:number|null;venueId:number|null;recurrence:'NONE'|'WEEKLY'|'BIWEEKLY';
 recurrenceOccurrences:number|null;externalConfirmedParticipants:number;registrationOpeningMode:'IMMEDIATE'|'MANUAL'|'SCHEDULED';
 registrationOpensAt:string|null;additionalWeeklyGameDates:string[];recurrenceTimeZone:string|null;playFormat:null;
 communityShareIds:number[];seasonCompetitionCommunityId:number|null;confirmActivateRankings:boolean;
 meetingPointInstructions:string|null;minParticipants:number;
 googleMapsUrl?:string|null;
 skillLevel?:'BEGINNER'|'INTERMEDIATE'|'ADVANCED';
}
export function formatSessionLocalDateTime(iso:string,zone?:PortugalZone):string;
export function zoneOffsetMinutes(instant:number,zone:string):number;
export function zoneWallTimeToMillis(day:string,time:string,zone?:PortugalZone):number;
export function formatLocalDateInput(value:string):string;
export function formatLocalTimeInput(value:string):string;
export type PortugalZone='Europe/Lisbon'|'Atlantic/Azores';
export function parseSessionDate(day:string,time:string,now?:number,zone?:PortugalZone):string;
export function portugalZone(latitude:number|null|undefined,longitude:number|null|undefined):PortugalZone;
export function deviceClockDiffers(zone?:PortugalZone,now?:number):boolean;
export function isSmallHours(time:string):boolean;
export function validateWeeklySlots(day:string,time:string,slots:Array<{day:string;time:string}>|undefined,
 recurrence:'NONE'|'WEEKLY'|'BIWEEKLY',occurrences:number|null,now?:number):string[];
export function chooseVenueLocation(form:CreateSessionForm,venue:{id:number;city?:string|null;address?:string|null}):CreateSessionForm;
export function detachVenueLocation(form:CreateSessionForm):CreateSessionForm;
export function changeCommunityMode(form:CreateSessionForm,mode:'INDEPENDENT'|'SINGLE'|'SHARED'):CreateSessionForm;
export function describeSessionConfirmation(payload:CreateSessionPayload,context?:{
 communityName?:string;sharedCommunityNames?:string[];venueName?:string;
}):string;
export function isValidCustomSport(name:string,allowedSports:readonly string[]):boolean;
export function createSessionPayload(input:CreateSessionForm,allowedSports:readonly string[],now?:number):CreateSessionPayload;
