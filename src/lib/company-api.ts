import {API_BASE,DEMO_MODE,request} from './api';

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

export type CompanyRelation='NONE'|'REQUESTED'|'FOLLOWING'|'MEMBER';
export type CompanyVisibility='PUBLIC'|'PRIVATE';
export interface CompanyPost{id:number;companyId:number;companyName:string;companyHandle:string|null;companyLogoUrl:string|null;body:string;createdAt:string;canDelete:boolean}
export interface CompanyProfile{id:number;handle:string|null;name:string;kind:CompanyKind;description:string|null;website:string|null;contactEmail:string|null;contactPhone:string|null;
 verified:boolean;visibility:CompanyVisibility;logoUrl:string|null;coverUrl:string|null;venues:{venueId:number;name:string;city:string;sports:string|null}[];
 followers:number;memberCount:number;members:{username:string;displayName:string;role:CompanyRole}[]|null;posts:CompanyPost[]|null;locked:boolean;relation:CompanyRelation;canManage:boolean;canEdit:boolean}
export interface CompanyFollowRequest{username:string;displayName:string;requestedAt:string}
export interface CompanySearchResult{id:number;handle:string|null;name:string;kind:CompanyKind;logoUrl:string|null;venues:number}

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

const key=(k:string)=>{const v=String(k||'').replace(/^@/,'').trim();if(!v||v.length>40)throw Error('Empresa inválida.');return encodeURIComponent(v);};
/** Company profile by id or @handle; with a token it adds follow state and management buttons. */
export const companyProfile=(k:string,token:string|null)=>token?request<CompanyProfile>(`/api/companies/profile/${key(k)}`,{token}):request<CompanyProfile>(`/api/public/companies/profile/${key(k)}`);
export const followCompany=(n:number,token:string)=>request<{relation:CompanyRelation}>(`/api/companies/${id(n)}/follow`,{token,method:'POST'});
export const unfollowCompany=(n:number,token:string)=>request<{relation:CompanyRelation}>(`/api/companies/${id(n)}/follow`,{token,method:'DELETE'});
export const companyFollowRequests=(n:number,token:string)=>request<CompanyFollowRequest[]>(`/api/companies/${id(n)}/follow-requests`,{token});
export const acceptCompanyRequest=(n:number,username:string,token:string)=>request<CompanyFollowRequest[]>(`/api/companies/${id(n)}/follow-requests/${u(username)}/accept`,{token,method:'POST'});
export const declineCompanyRequest=(n:number,username:string,token:string)=>request<CompanyFollowRequest[]>(`/api/companies/${id(n)}/follow-requests/${u(username)}`,{token,method:'DELETE'});
export const publishCompanyPost=(n:number,body:string,token:string)=>request<CompanyPost>(`/api/companies/${id(n)}/posts`,{token,method:'POST',body:{body}});
export const deleteCompanyPost=(n:number,postId:number,token:string)=>request<void>(`/api/companies/${id(n)}/posts/${id(postId)}`,{token,method:'DELETE'});
export const followingCompanyPosts=(token:string|null):Promise<CompanyPost[]>=>DEMO_MODE||!token?Promise.resolve([]):request<CompanyPost[]>('/api/companies/following/posts',{token});
export const saveCompanyProfileSettings=(n:number,handle:string,visibility:CompanyVisibility,token:string)=>
 request<{handle:string|null;visibility:CompanyVisibility}>(`/api/companies/${id(n)}/profile`,{token,method:'PUT',body:{handle:handle.replace(/^@/,'').trim().toLowerCase(),visibility}});
export const removeCompanyImage=(n:number,kind:'logo'|'cover',token:string)=>request<CompanyProfile>(`/api/companies/${id(n)}/${kind}`,{token,method:'DELETE'});
export const searchCompanies=(q:string)=>q.trim().length<2?Promise.resolve([] as CompanySearchResult[]):request<CompanySearchResult[]>(`/api/public/companies/search?q=${encodeURIComponent(q.trim())}`);
export async function uploadCompanyImage(n:number,kind:'logo'|'cover',token:string,asset:{uri:string;mimeType?:string|null;fileSize?:number|null}):Promise<CompanyProfile>{
 const mime=asset.mimeType||'image/jpeg';
 if(!['image/jpeg','image/png','image/webp'].includes(mime))throw Error('Seleciona uma imagem JPG, PNG ou WebP.');
 if(asset.fileSize!=null&&asset.fileSize>8*1024*1024)throw Error('A imagem tem de ter até 8 MB.');
 const form=new FormData();
 form.append('image',{uri:asset.uri,name:kind+'.'+(mime==='image/png'?'png':mime==='image/webp'?'webp':'jpg'),type:mime} as unknown as Blob);
 const response=await fetch(API_BASE+`/api/companies/${id(n)}/${kind}`,{method:'PUT',headers:{Authorization:'Bearer '+token,Accept:'application/json'},body:form,credentials:'omit'});
 if(!response.ok){
  if(response.status===403)throw Error('Só os donos podem mudar as imagens da empresa.');
  if(response.status===413)throw Error('A imagem tem de ter até 8 MB.');
  throw Error('Não foi possível enviar a imagem.');
 }
 return await response.json() as CompanyProfile;
}

export function companyError(e:unknown,fallback:string):string{
 const m=(e as {message?:string})?.message;
 return typeof m==='string'&&m.trim()&&m.length<300?m:fallback;
}
