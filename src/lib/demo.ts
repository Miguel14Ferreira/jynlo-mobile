import type { SessionSummary, SessionDetail, SessionParticipant, SessionTeamPlayer, SessionTeamSuggestion, PublicSessionPreview, SessionFilters, PendingSessionInvite, JoinSessionResponse } from './types';

const future = (days: number, hour: number) => {
  const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d.toISOString();
};
const SEED: SessionSummary[] = [
  { id: 900001, sport: 'Futebol', city: 'Lisboa', gameDate: future(2, 20),
    distanceKm: 2.1, participantCount: 5, maxParticipants: 10, priceAmount: 3,
    privateGame: false, status: 'OPEN' },
  { id: 900002, sport: 'Voleibol', city: 'Odivelas', gameDate: future(3, 19),
    distanceKm: 5.4, participantCount: 8, maxParticipants: 12, priceAmount: 0,
    privateGame: false, status: 'OPEN' },
  { id: 900003, sport: 'Karting', city: 'Lisboa', gameDate: future(5, 18),
    distanceKm: 7.8, participantCount: 7, maxParticipants: 8, priceAmount: 20,
    privateGame: false, status: 'OPEN' },
  { id: 900005, sport: 'Futebol', city: 'Lisboa', gameDate: future(4, 21),
    distanceKm: 3, participantCount: 0, maxParticipants: 10, priceAmount: 0,
    privateGame: false, status: 'OPEN' }
];
/** Tutorial video build: a fictitious «Colegio Pio» futsal game and games created only in memory. */
const TUTORIAL_DEMO = process.env.EXPO_PUBLIC_JYNLO_STORE_SHOTS === '1' && process.env.EXPO_PUBLIC_JYNLO_TUTORIAL === '1';
/** Before (tomorrow), during (started 15 minutes ago) and after (played yesterday, organised by the viewer). */
export const TUTORIAL_GAME_ID = 900077;
export const TUTORIAL_LIVE_ID = 900078;
export const TUTORIAL_DONE_ID = 900079;
export const TUTORIAL_TEAMS_ID = 900080;
const TUTORIAL_PLAYERS = ['Rui','Bruno','Diogo','Hugo','Nuno','Filipe','Ricardo','Marco','Pedro'];
const minutesAgo = (m: number) => new Date(Date.now() - m * 60000).toISOString();
if (TUTORIAL_DEMO) for (const [id, gameDate] of [[TUTORIAL_GAME_ID, future(1, 21)], [TUTORIAL_LIVE_ID, minutesAgo(15)], [TUTORIAL_DONE_ID, minutesAgo(26 * 60)], [TUTORIAL_TEAMS_ID, future(1, 21)]] as const)
  SEED.push({ id, sport: 'Futsal', city: 'Lisboa', gameDate, distanceKm: 1.2, participantCount: 10, maxParticipants: 10,
    priceAmount: 3, privateGame: true, status: 'OPEN' });
const tutorialGame = (id: number) => id === TUTORIAL_GAME_ID || id === TUTORIAL_LIVE_ID || id === TUTORIAL_DONE_ID || id === TUTORIAL_TEAMS_ID;
const tutorialOrganised = (id: number) => id === TUTORIAL_DONE_ID || id === TUTORIAL_TEAMS_ID;
const created = new Map<number, {creator:string;address:string}>();
let nextCreatedId = 900100;
const joined = new Map<number, Set<string>>();
// Store screenshots: the demo player is already in the first game, as a real player would be.
if (process.env.EXPO_PUBLIC_JYNLO_STORE_SHOTS === '1') joined.set(900001, new Set(['Tiago','Pedro','André','João']));
if (TUTORIAL_DEMO) { joined.set(TUTORIAL_GAME_ID, new Set(['Miguel'])); joined.set(TUTORIAL_LIVE_ID, new Set(['Miguel'])); }
const waitlisted = new Map<number, string[]>();
const invites: (PendingSessionInvite & {username:string})[] = [];
const cancelled = new Set<number>();
let nextInviteId = 990001;
function demoNames(id: number): string[] {
  // Fictitious first names: demo builds never show or contact real people.
  const base = created.has(id) ? [] : tutorialOrganised(id) ? ['Miguel', ...TUTORIAL_PLAYERS] : tutorialGame(id) ? TUTORIAL_PLAYERS : id === 900005 ? ['Tiago'] : [
    'Marco','Rui','Bruno','Diogo','Hugo',
    ...(id === 900002 ? ['Nuno','Filipe','Ricardo'] : []),
    ...(id === 900003 ? ['Nuno','Filipe'] : [])
  ];
  return [...base, ...(joined.get(id) ? Array.from(joined.get(id)!) : [])];
}
function current(id: number, username?: string): SessionSummary {
  const raw = SEED.find(s => s.id === id);
  if (!raw) throw new Error('Jogo de demonstração não encontrada.');
  const names = demoNames(id);
  return { ...raw, participantCount:names.length,
    joinedByViewer: Boolean(username && names.includes(username)),
    waitlistedByViewer: Boolean(username && waitlisted.get(id)?.includes(username)),
    status: cancelled.has(id) ? 'CANCELLED' : names.length >= raw.maxParticipants ? 'FULL' : 'OPEN' };
}
export const demoSessions = (filters: SessionFilters, username?: string): SessionSummary[] =>
  SEED.map(s=>current(s.id,username)).filter(s =>
    (!filters.sport || s.sport.toLocaleLowerCase('pt-PT').includes(filters.sport.toLocaleLowerCase('pt-PT'))) &&
    (!filters.city || s.city.toLocaleLowerCase('pt-PT').includes(filters.city.toLocaleLowerCase('pt-PT'))) &&
    (!filters.availableOnly || (s.status === 'OPEN' && s.participantCount < s.maxParticipants))
  );
export const demoPreview = (id:number): PublicSessionPreview => {
  const s=current(id);return {id:s.id,sport:s.sport,city:s.city,gameDate:s.gameDate,
    participantCount:s.participantCount,maxParticipants:s.maxParticipants,
    priceAmount:s.priceAmount,status:s.status,gamePhoto:null,venueName:null,address:null};
};
export const demoDetail = (id:number,username:string):SessionDetail => {
  const s=current(id,username);return {...s, creatorUsername:created.get(id)?.creator??(tutorialOrganised(id)?'Miguel':tutorialGame(id)?'Rui':id===900005?'Tiago':'Marco'),
    ...(created.has(id)||tutorialGame(id)?{paymentMethod:'ONLINE' as const,teamBalanceSupported:true}:{}),
    joined:Boolean(s.joinedByViewer),waitlisted:Boolean(s.waitlistedByViewer),
    waitlistPosition:username&&waitlisted.get(id)?.includes(username)?waitlisted.get(id)!.indexOf(username)+1:null,
    address:created.get(id)?.address??(tutorialGame(id)?'Pavilhão do Colégio Pio, Lisboa':'Pavilhão do Bairro, Lisboa'),
    meetingPointInstructions:'Entrada principal, 10 minutos antes',
    canSeeExactAddress:Boolean(s.joinedByViewer),gamePhoto:null,minParticipants:6};
};
export const demoParticipants = (id:number):SessionParticipant[] => demoNames(id).map((name,index)=>({
  id:index+1,username:name,joinedAt:new Date().toISOString(),attendanceStatus:'PENDING',
  ...(confirmedTeams.has(id)?{teamCode:confirmedTeams.get(id)!.teamA.some(p=>p.username===name)?'A' as const:'B' as const}:{})}
));
/** Tutorial build: teams balanced from fictitious community results (wins, goals). */
const confirmedTeams=new Map<number,SessionTeamSuggestion>();
const TUTORIAL_FORM:Record<string,[number,number,number]>={Miguel:[14,9,11],Rui:[15,10,7],Bruno:[13,6,9],Diogo:[12,7,4],Hugo:[10,4,6],
  Nuno:[14,8,12],Filipe:[11,5,3],Ricardo:[9,4,5],Marco:[15,11,14],Pedro:[12,6,8]};
export function demoTeamSuggestion(id:number,source:string):SessionTeamSuggestion{
  if(!TUTORIAL_DEMO)throw new Error('Inicia sessão para consultar equipas.');
  const player=(username:string)=>{const [games,wins,goals]=TUTORIAL_FORM[username]??[0,0,0];
    return {username,strengthScore:source==='RANDOM'?0:Math.round((wins/Math.max(games,1)*60+goals/Math.max(games,1)*40)*10)/10,
      statsAvailable:source!=='RANDOM'&&games>0,games,wins,goals,assists:0};};
  const all=demoNames(id).map(player).sort((a,b)=>b.strengthScore-a.strengthScore);
  // Snake draft (A B B A A B B A …) keeps both sides close.
  const teamA:SessionTeamPlayer[]=[],teamB:SessionTeamPlayer[]=[];
  all.forEach((p,i)=>([0,3].includes(i%4)?teamA:teamB).push(p));
  const sum=(t:SessionTeamPlayer[])=>Math.round(t.reduce((n,p)=>n+p.strengthScore,0)*10)/10;
  return {teamA,teamB,teamAScore:sum(teamA),teamBScore:sum(teamB),playersWithStats:all.filter(p=>p.statsAvailable).length,totalPlayers:all.length};
}
export function demoConfirmTeams(id:number,source:string):SessionTeamSuggestion{
  const s=demoTeamSuggestion(id,source);confirmedTeams.set(id,s);return s;
}
export const demoJoin = (id:number,username:string):JoinSessionResponse => {
  const s=current(id,username);
  if(s.joinedByViewer)return {state:'PARTICIPANT',waitlistPosition:null};
  if(s.waitlistedByViewer)return {state:'WAITLISTED',waitlistPosition:waitlisted.get(id)!.indexOf(username)+1};
  if(s.status==='CANCELLED'||s.status==='COMPLETED') throw new Error('Este jogo está encerrado.');
  if(s.status!=='OPEN' && s.status!=='FULL') throw new Error('Inscrição indisponível.');
  if(s.status==='FULL'){
    if(!waitlisted.has(id))waitlisted.set(id,[]);
    const queue=waitlisted.get(id)!;queue.push(username);
    return {state:'WAITLISTED',waitlistPosition:queue.length};
  }
  if(!joined.has(id))joined.set(id,new Set());
  joined.get(id)!.add(username);
  return {state:'PARTICIPANT',waitlistPosition:null};
};
export function demoLeave(id:number,username:string):void {
  if(joined.get(id)?.delete(username))return;
  const queue=waitlisted.get(id);
  if(queue?.includes(username)){queue.splice(queue.indexOf(username),1);return;}
  throw new Error('Não há presença para cancelar.');
}
export function demoCancel(id:number,username:string):void {
  if(id!==900005||username!=='Tiago')throw new Error('Só o organizador pode cancelar.');
  cancelled.add(id);
}
export function demoInvites(username:string):PendingSessionInvite[]{
  return invites.filter(i=>i.username===username).map(({username:_ignore,...rest})=>rest);
}
export function demoInvitePlayer(id:number,organizer:string,username:string):{id:number}{
  if(id!==900005||organizer!=='Tiago')throw new Error('Apenas o organizador pode convidar.');
  if(!username.trim()||username.toLowerCase()===organizer.toLowerCase())throw new Error('Escolhe outro utilizador.');
  if(cancelled.has(id))throw new Error('Jogo cancelado.');
  if(invites.some(i=>i.sessionId===id&&i.username===username))throw new Error('Já existe um convite pendente.');
  const invite:PendingSessionInvite&{username:string}={id:nextInviteId++,sessionId:id,username,inviterUsername:organizer,createdAt:new Date().toISOString(),sport:'Futebol',city:'Lisboa',gameDate:current(id).gameDate,status:current(id).status};
  invites.push(invite);return {id:invite.id};
}
export function demoRespondInvite(sessionId:number,inviteId:number,username:string,accept:boolean):JoinSessionResponse|void {
  const index=invites.findIndex(i=>i.sessionId===sessionId&&i.id===inviteId&&i.username===username);
  if(index<0)throw new Error('Convite não encontrado.');
  if(cancelled.has(sessionId))throw new Error('Jogo cancelado.');
  const result=accept?demoJoin(sessionId,username):undefined;
  invites.splice(index,1);
  return result;
}

/** Tutorial build only: «creates» the game in memory, never on a server. */
export function demoCreate(payload:{sport:string;gameDate:string;city:string;address:string;maxParticipants:number;priceAmount:number;privateGame:boolean},username:string):SessionDetail{
  if(!TUTORIAL_DEMO)throw new Error('A demonstração não permite criar jogos reais.');
  if(!username)throw new Error('Inicia sessão para criar um jogo.');
  const id=nextCreatedId++;
  SEED.push({id,sport:payload.sport,city:payload.city,gameDate:payload.gameDate,distanceKm:0,participantCount:1,
    maxParticipants:payload.maxParticipants,priceAmount:payload.priceAmount,privateGame:payload.privateGame,status:'OPEN'});
  created.set(id,{creator:username,address:payload.address+(payload.city?', '+payload.city:'')});
  joined.set(id,new Set([username]));
  return demoDetail(id,username);
}
export const demoCreatorOf=(id:number):string|null=>created.get(id)?.creator??null;
