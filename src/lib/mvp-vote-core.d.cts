export type MvpCandidate={username:string;name:string;profilePicUrl:string|null};
export type MvpVote={sessionId:number;sport:string|null;gameDate:string|null;status:'UNAVAILABLE'|'NOT_YET'|'OPEN'|'CLOSED';closesAt:string|null;
 canVote:boolean;answered:boolean;myChoice:string|null;candidates:MvpCandidate[];votes:number|null;winners:MvpCandidate[]};
export type MvpCardMode='hidden'|'pick'|'answered'|'thanks'|'result';
export function mvpCardMode(vote:MvpVote|null|undefined,opts?:{feed?:boolean;changing?:boolean;thanked?:boolean}):MvpCardMode;
export function chosenName(vote:MvpVote|null|undefined):string;
