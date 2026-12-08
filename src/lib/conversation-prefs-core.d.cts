export interface ConversationPref{kind:string;id:string;pinnedAt:string|null;archivedAt:string|null;clearedAt:string|null;markedUnread:boolean}
export const MAX_PINNED:number;
export function prefKey(kind:string,id:string):string;
export function applyConversationPrefs<T extends {kind:string;id:string;latestAt:string|null}>(items:T[],prefs:ConversationPref[]):{
 visible:(T&{pinned:boolean;pinnedAt:string|null;markedUnread:boolean})[];
 archived:(T&{pinned:boolean;pinnedAt:string|null;markedUnread:boolean})[];
};
export function pinnedCount(prefs:ConversationPref[]):number;
