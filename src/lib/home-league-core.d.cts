export type MyLeague={communityId:number;communityName:string;position:number;total:number;points:number;games:number;wins:number;gapAbove:number|null;aboveName:string|null;leaderPoints:number|null};
export function pickMyLeague(items:{communityId:number;communityName:string;standings:unknown[]}[],username:string|null|undefined):MyLeague|null;
