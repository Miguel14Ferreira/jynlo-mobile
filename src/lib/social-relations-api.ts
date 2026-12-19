import {DEMO_MODE,request} from './api';
export type SocialPerson={username:string;fullName:string|null;nickname:string|null;profilePicUrl:string|null};
export type PeopleListKind='followers'|'following';
const usernamePath=(username:string)=>{
 const cleaned=username.trim();
 if(!/^[a-zA-Z0-9_.@\u00C0-\u024F-](?:[a-zA-Z0-9_.@\u00C0-\u024F -]{0,126}[a-zA-Z0-9_.@\u00C0-\u024F-])?$/.test(cleaned))throw new Error('Utilizador inválido.');
 return encodeURIComponent(cleaned);
};
export async function followingPeople(username:string,kind:PeopleListKind,token:string|null):Promise<SocialPerson[]>{
 if(kind!=='followers'&&kind!=='following')throw new Error('Lista social inválida.');
 const user=usernamePath(username);
 if(DEMO_MODE)return [];
 return request<SocialPerson[]>(`/api/follows/${user}/${kind}`,{token});
}
export async function postLikers(postId:number,token:string|null):Promise<SocialPerson[]>{
 if(!Number.isSafeInteger(postId)||postId<=0)throw new Error('Publicação inválida.');
 if(DEMO_MODE)return [];
 return request<SocialPerson[]>(`/api/feed/posts/${postId}/likers`,{token});
}

export type PublicProfileAffiliations={
 teams:Array<{id:number;name:string;sport:string|null}>;
 communities:Array<{id:number;name:string;sport:string|null}>;
};
export async function publicProfileAffiliations(username:string,token:string|null):Promise<PublicProfileAffiliations>{
 const user=usernamePath(username);
 if(!token||DEMO_MODE)throw new Error('É necessário iniciar sessão para consultar as filiações públicas.');
 return request<PublicProfileAffiliations>(`/api/profile/${user}/public-affiliations`,{token});
}

/** Public, server-calculated sports activity; not editable trophy claims. */
export type PublicSportsActivity={
 activitiesCompleted:number;peoplePlayedWith:number;sportsPractised:number;
 eventsCreated:number;participantsMobilized:number;communitiesJoined:number;
 achievements:string[];
 weeklyStreak?:number;bestWeeklyStreak?:number;playedThisWeek?:boolean;
};
export async function publicSportsActivity(username:string,token:string|null):Promise<PublicSportsActivity>{
 const user=usernamePath(username);
 if(DEMO_MODE)return {activitiesCompleted:42,peoplePlayedWith:87,sportsPractised:3,eventsCreated:12,participantsMobilized:140,communitiesJoined:4,achievements:[]};
 if(!token)throw new Error('É necessário iniciar sessão.');
 return request<PublicSportsActivity>(`/api/profiles/${user}/activity`,{token});
}

export type PublicCompletedParticipation={
 tournamentId:number;tournamentName:string;
 communityId:number;communityName:string;
 sport:string|null;completedAt:string;individualChampion:boolean;
 wins:number|null;draws:number|null;losses:number|null;
};
export async function publicCompletedParticipations(username:string,token:string|null):Promise<PublicCompletedParticipation[]>{
 const user=usernamePath(username);
 if(!token||DEMO_MODE)throw new Error('É necessário iniciar sessão.');
 return request<PublicCompletedParticipation[]>(`/api/profile/${user}/completed-individual-participations`,{token});
}

export type PublicIndividualTitle={
 tournamentId:number;tournamentName:string;
 communityId:number;communityName:string;
 sport:string|null;completedAt:string;
};
export async function publicIndividualTitles(username:string,token:string|null):Promise<PublicIndividualTitle[]>{
 const user=usernamePath(username);
 if(!token||DEMO_MODE)throw new Error('É necessário iniciar sessão.');
 return request<PublicIndividualTitle[]>(`/api/profile/${user}/individual-titles`,{token});
}

export type FollowStatus={followedByMe:boolean;followsMe:boolean;followers:number;following:number;requestPending?:boolean;privateProfile?:boolean};
export type PublicSportsProfile=SocialPerson&{
 bio?:string|null;location?:string|null;country?:string|null;
 favoriteSports?:string|null;skillLevel?:string|null;joinDateDisplay?:string|null;
};
export async function publicSportsProfile(username:string,token:string|null):Promise<PublicSportsProfile>{
 const user=usernamePath(username);
 // Demonstration: a sample profile, so the screen can be reviewed without the API.
 if(DEMO_MODE)return {username:user,fullName:user==='tiago'?'Tiago Martins':user,nickname:null,profilePicUrl:null,bio:'Futebol às quintas e padel ao fim de semana.',location:'Lisboa',country:'Portugal',favoriteSports:'Futebol,Padel,Corrida',skillLevel:'INTERMEDIATE',joinDateDisplay:'março de 2026'};
 return request<PublicSportsProfile>(`/api/profile/${user}`,{token});
}
export async function followStatus(username:string,token:string|null):Promise<FollowStatus>{
 const user=usernamePath(username);
 if(DEMO_MODE)return {followedByMe:false,followsMe:false,followers:128,following:96};
 if(!token)throw new Error('Inicia sessão para consultar as relações sociais.');
 return request<FollowStatus>(`/api/follows/${user}/status`,{token});
}
export async function changeFollow(username:string,follow:boolean,token:string|null):Promise<FollowStatus>{
 const user=usernamePath(username);
 if(!token||DEMO_MODE)throw new Error('Inicia sessão para seguir pessoas.');
 return request<FollowStatus>(`/api/follows/${user}`,{token,method:follow?'POST':'DELETE'});
}

export type StoryFriend={username:string;fullName:string|null;nickname:string|null;profilePicUrl:string|null;chatBlocked:boolean;blockedByMe:boolean};
/** The backend's authenticated list is limited to established friendships. */
export async function storyMentionFriends(token:string|null):Promise<StoryFriend[]>{
 if(!token||DEMO_MODE)return [];
 const result=await request<StoryFriend[]>('/api/friends/me',{token});
 if(!Array.isArray(result))throw Error('Não foi possível carregar a lista de amigos.');
 return result.filter(person=>person&&typeof person.username==='string'&&
  /^[a-zA-Z0-9_.\u00C0-\u024F-][a-zA-Z0-9_. \u00C0-\u024F-]{0,43}[a-zA-Z0-9_.\u00C0-\u024F-]$/.test(person.username)&&!person.chatBlocked&&!person.blockedByMe);
}

/** Stories can mention discoverable profiles, not only existing friendships.
 * The backend verifies profile identity and block rules on publication. */
export async function searchStoryMentionProfiles(query:string,token:string|null):Promise<StoryFriend[]>{
 const term=query.trim().replace(/^@/,'').slice(0,60);
 if(!token||term.length<3||DEMO_MODE)return [];
 const response=await request<Array<{username:string;fullName?:string|null;nickname?:string|null;
   profilePicUrl?:string|null}>>('/api/profile/name/'+encodeURIComponent(term),{token});
 if(!Array.isArray(response))return [];
 const seen=new Set<string>();
 return response.filter(profile=>{
   if(!profile||typeof profile.username!=='string'||!/^[a-zA-Z0-9_.-]{2,45}$/.test(profile.username))return false;
   const name=profile.username.toLowerCase();
   if(seen.has(name))return false;
   seen.add(name);
   return true;
 }).slice(0,12).map(profile=>({
   username:profile.username,fullName:profile.fullName||null,nickname:profile.nickname||null,
   profilePicUrl:profile.profilePicUrl||null,chatBlocked:false,blockedByMe:false
 }));
}
/** People followed by the people you follow, with who ("Seguido por @x"). */
export type KnownSuggestion=SocialPerson&{followedByCount:number;followedBy:string[]};
export async function peopleYouMayKnow(token:string|null):Promise<KnownSuggestion[]>{
 if(DEMO_MODE||!token)return [];
 return request<KnownSuggestion[]>('/api/follows/suggestions?limit=8',{token});
}

/** "Sugestões para ti": each person with the strongest reason (played together, same community…). */
export type SuggestionReason='PLAYED_TOGETHER'|'COMMUNITY'|'MUTUAL_FRIEND'|'FOLLOWED_BY'|'NEARBY_SPORT'|'NEW_ON_JYNLO'|'SUGGESTED';
export type PeopleSuggestion={username:string;fullName:string|null;nickname:string|null;profilePicUrl:string|null;
 reason:SuggestionReason;detail:string|null;count:number;requestSent:boolean;
 /** Set in the app after «Seguir +»: public profiles are followed at once, private ones get a request. */
 followed?:boolean};
export async function peopleSuggestions(token:string|null):Promise<PeopleSuggestion[]>{
 if(DEMO_MODE||!token)return [];
 const result=await request<PeopleSuggestion[]>('/api/people/suggestions?limit=30',{token});
 return Array.isArray(result)?result.filter(s=>s&&typeof s.username==='string'):[];
}
export async function dismissPeopleSuggestion(username:string,token:string|null):Promise<void>{
 if(DEMO_MODE||!token)return;
 await request<unknown>(`/api/people/suggestions/${encodeURIComponent(username)}/dismiss`,{token,method:'POST'});
}
export function suggestionReasonText(s:PeopleSuggestion,tr:(k:string,p?:Record<string,string|number>)=>string):string{
 const n=Math.max(1,s.count||1),d=s.detail||'';
 switch(s.reason){
  case 'PLAYED_TOGETHER':return n>1?tr('Jogaram juntos {n} vezes',{n}):d?tr('Jogaram juntos a {d}',{d}):tr('Já jogaram juntos');
  case 'COMMUNITY':return n>1?tr('Está em {n} comunidades contigo',{n}):tr('Também está na comunidade {c}',{c:d});
  case 'MUTUAL_FRIEND':return n>1?tr('Contacto de @{a} e mais {n}',{a:d,n:n-1}):tr('Contacto de @{a}',{a:d});
  case 'FOLLOWED_BY':return n>1?tr('Seguido por @{a} e mais {n}',{a:d,n:n-1}):tr('Seguido por @{a}',{a:d});
  case 'NEARBY_SPORT':return tr('Joga {s} perto de ti',{s:d.toLowerCase()});
  case 'NEW_ON_JYNLO':return tr('Novo na Jynlo');
  case 'SUGGESTED':return tr('Sugestão para ti');
  default:return tr('Sugestões para ti');
 }
}

/** Friendship with someone, for the profile's "Adicionar amigo" button. */
export type FriendshipState={friends:boolean;pendingRequest:boolean};
export async function friendshipState(username:string,token:string|null):Promise<FriendshipState>{
 return request<FriendshipState>(`/api/friends/status/${encodeURIComponent(username)}`,{token});
}
/** «Seguir»: friend requests no longer exist (a private profile gets a follow request). */
export async function sendFriendRequest(username:string,token:string|null):Promise<void>{
 await request<unknown>(`/api/follows/${encodeURIComponent(username)}`,{token,method:'POST'});
}
export async function cancelFriendRequest(username:string,token:string|null):Promise<void>{
 await request<unknown>(`/api/friends/requests/${encodeURIComponent(username)}`,{token,method:'DELETE'});
}

/** What a non-member sees before joining a community. */
export type CommunityPreviewPerson={username:string;fullName:string|null;nickname:string|null;profilePicUrl:string|null;friend:boolean;role:string|null};
export type CommunityPreviewGame={id:number;gameDate:string|null;sport:string|null;players:string|null;confirmed:number};
export type CommunityPreview={publicCommunity:boolean;memberCount:number;createdAt:string|null;city:string|null;gamesLast30Days:number;
 friendCount:number;members:CommunityPreviewPerson[];admins:CommunityPreviewPerson[];upcoming:CommunityPreviewGame[]};
export async function communityPreview(id:number|string,token:string|null):Promise<CommunityPreview|null>{
 if(DEMO_MODE||!token)return null;
 return request<CommunityPreview>(`/api/communities/${encodeURIComponent(String(id))}/preview`,{token});
}

export interface PersonResult {username:string;fullName:string|null;profilePicUrl:string|null;location:string|null;favoriteSports:string|null}
/** "Mais contas" in the Messages search: people matching the term (the server already leaves out blocks). */
export async function searchPeople(query:string,token:string|null):Promise<PersonResult[]>{
 const term=query.trim().replace(/^@/,'').slice(0,60);
 if(!token||term.length<2||DEMO_MODE)return [];
 const response=await request<Array<Partial<PersonResult>>>('/api/profile/name/'+encodeURIComponent(term),{token});
 if(!Array.isArray(response))return [];
 return response.filter(p=>p&&typeof p.username==='string'&&/^[a-zA-Z0-9_.\u00C0-\u024F-][a-zA-Z0-9_. \u00C0-\u024F-]{0,43}[a-zA-Z0-9_.\u00C0-\u024F-]$/.test(p.username))
  .map(p=>({username:p.username!,fullName:p.fullName??null,profilePicUrl:p.profilePicUrl??null,location:p.location??null,favoriteSports:p.favoriteSports??null}));
}
/** Best matches first (username, then a name word starting with the term); never yourself or someone already listed. */
export function rankPeople<T extends {username:string;fullName:string|null}>(list:T[],term:string,exclude:string[],me:string):T[]{
 const q=term.trim().toLowerCase().replace(/^@/,'');
 const skip=new Set([...exclude,me].filter(Boolean).map(u=>u.toLowerCase()));
 const score=(p:T)=>{const u=p.username.toLowerCase(),n=(p.fullName||'').toLowerCase();
  return u===q?0:u.startsWith(q)?1:n.startsWith(q)||n.split(/\s+/).some(w=>w.startsWith(q))?2:3;};
 return list.filter(p=>!skip.has(p.username.toLowerCase())).map((p,i)=>({p,s:score(p),i})).sort((a,b)=>a.s-b.s||a.i-b.i).map(x=>x.p);
}
