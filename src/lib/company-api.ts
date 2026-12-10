import {DEMO_MODE,request} from './api';

export type CompanyKind='COMPANY'|'COUNCIL'|'CLUB';
export type CompanyRole='OWNER'|'MANAGER';
export interface CompanyInput{name:string;kind:CompanyKind;nif:string;description:string;contactEmail:string;contactPhone:string;website:string;billingAddress:string}
export interface CompanyMemberView{username:string;role:CompanyRole;since:string}
export interface CompanyVenueView{venueId:number;name:string;city:string;pendingRequests:number;acceptsBookings:boolean}
export interface CompanyView{id:number;name:string;kind:CompanyKind;nif:string|null;description:string|null;contactEmail:string|null;contactPhone:string|null;
 website:string|null;billingAddress:string|null;verified:boolean;myRole:CompanyRole|null;members:CompanyMemberView[];venues:CompanyVenueView[]}
export interface MyCompany{id:number;name:string;role:CompanyRole;verified:boolean;venues:number}
export interface CompanyVenueSummary{venueId:number;name:string;city:string;pendingRequests:number;confirmed:number;occupancyPercent:number|null;estimatedRevenueCents:number;unpaidPastCents:number;players:number}
export interface CompanyOverview{companyId:number;days:number;confirmed:number;occupancyPercent:number|null;estimatedRevenueCents:number;unpaidPastCents:number;pendingRequests:number;venues:CompanyVenueSummary[]}
export interface PublicCompany{id:number;name:string;kind:CompanyKind;description:string|null;website:string|null;verified:boolean;venues:{venueId:number;name:string;city:string}[]}

export const COMPANY_KINDS:{id:CompanyKind;label:string}[]=[{id:'COMPANY',label:'Empresa'},{id:'COUNCIL',label:'Câmara municipal ou junta'},{id:'CLUB',label:'Clube ou associação'}];
export const emptyCompanyInput=():CompanyInput=>({name:'',kind:'COMPANY',nif:'',description:'',contactEmail:'',contactPhone:'',website:'',billingAddress:''});
export const companyInputOf=(c:CompanyView):CompanyInput=>({name:c.name,kind:c.kind,nif:c.nif??'',description:c.description??'',contactEmail:c.contactEmail??'',
 contactPhone:c.contactPhone??'',website:c.website??'',billingAddress:c.billingAddress??''});

const id=(n:number)=>{if(!Number.isSafeInteger(n)||n<=0)throw Error('Empresa inválida.');return n;};
const u=(name:string)=>encodeURIComponent(name.replace(/^@/,'').trim());

export const myCompanies=(token:string|null):Promise<MyCompany[]>=>DEMO_MODE||!token?Promise.resolve([]):request<MyCompany[]>('/api/companies/mine',{token});
export const company=(n:number,token:string)=>request<CompanyView>(`/api/companies/${id(n)}`,{token});
export const createCompany=(input:CompanyInput,token:string)=>request<CompanyView>('/api/companies',{token,method:'POST',body:input});
export const updateCompany=(n:number,input:CompanyInput,token:string)=>request<CompanyView>(`/api/companies/${id(n)}`,{token,method:'PUT',body:input});
export const companyOverview=(n:number,days:number,token:string)=>request<CompanyOverview>(`/api/companies/${id(n)}/overview?days=${days}`,{token});
export const addCompanyMember=(n:number,username:string,role:CompanyRole,token:string)=>request<CompanyView>(`/api/companies/${id(n)}/members`,{token,method:'POST',body:{username:username.replace(/^@/,'').trim(),role}});
export const changeCompanyRole=(n:number,username:string,role:CompanyRole,token:string)=>request<CompanyView>(`/api/companies/${id(n)}/members/${u(username)}`,{token,method:'PUT',body:{role}});
export const removeCompanyMember=(n:number,username:string,token:string)=>request<CompanyView|null>(`/api/companies/${id(n)}/members/${u(username)}`,{token,method:'DELETE'});
export const addCompanyVenue=(n:number,venueId:number,token:string)=>request<CompanyView>(`/api/companies/${id(n)}/venues`,{token,method:'POST',body:{venueId}});
export const removeCompanyVenue=(n:number,venueId:number,token:string)=>request<CompanyView>(`/api/companies/${id(n)}/venues/${venueId}`,{token,method:'DELETE'});
export const publicCompany=(n:number)=>request<PublicCompany>(`/api/public/companies/${id(n)}`);
export const companyOfVenue=(venueId:number)=>request<{id?:number;name?:string}|null>(`/api/public/venues/${venueId}/company`);

export function companyError(e:unknown,fallback:string):string{
 const m=(e as {message?:string})?.message;
 return typeof m==='string'&&m.trim()&&m.length<300?m:fallback;
}
