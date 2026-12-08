export type RelationState='friends'|'following'|'requested'|'followBack'|'askToFollow'|'follow';
export function relationState(status:{followedByMe?:boolean;followsMe?:boolean;requestPending?:boolean;privateProfile?:boolean}|null|undefined,friends?:boolean):RelationState;
export const RELATION_LABEL:Record<RelationState,string>;
