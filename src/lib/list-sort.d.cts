export interface ListSort{key:string;dir:'asc'|'desc'}
export function sortRowsBy<T>(rows:readonly T[],sort:ListSort|null|undefined,get:(row:T,key:string)=>number|string|null|undefined):T[];
export function nextSort(current:ListSort|null|undefined,key:string):ListSort;
export function winRate(wins:number|null|undefined,games:number|null|undefined):number;
