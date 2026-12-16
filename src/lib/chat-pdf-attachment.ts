import {fetch as expoFetch} from 'expo/fetch';
import {File} from 'expo-file-system';
import type {DocumentPickerAsset} from 'expo-document-picker';
import {API_BASE,DEMO_MODE} from './api';

export type PdfChatScope='direct'|'community'|'session'|'team'|'private';
export type PdfChatTarget={scope:PdfChatScope;id:string|number;kind?:'chat'|'feed'};
export function privatePdfEndpoint(target:PdfChatTarget):string{
 const {scope,id}=target;
 if(scope==='direct'){
  const peer=String(id);
  if(!/^[a-zA-Z0-9_.@\u00C0-\u024F-](?:[a-zA-Z0-9_.@\u00C0-\u024F -]{0,126}[a-zA-Z0-9_.@\u00C0-\u024F-])?$/.test(peer))throw Error('Conversa inválida.');
  return '/api/chat/me/'+encodeURIComponent(peer)+'/attachments';
 }
 const numeric=Number(id);
 if(!Number.isSafeInteger(numeric)||numeric<=0||String(numeric)!==String(id))
  throw Error('Conversa inválida.');
 if(scope==='team'){
  if(target.kind!=='chat'&&target.kind!=='feed')throw Error('Tipo de conversa inválido.');
  return '/api/teams/'+numeric+'/'+target.kind+'/attachments/batch';
 }
 if(scope==='private')return '/api/private-groups/'+numeric+'/messages/attachments';
 if(scope!=='community'&&scope!=='session')throw Error('Tipo de conversa inválido.');
 return '/api/'+(scope==='community'?'communities':'sessions')+'/'+numeric+'/messages/attachments';
}
/** Documents the chat accepts (the server checks them again): PDF, Word/Excel/PowerPoint without macros, text and CSV. */
export const DOCUMENT_TYPES:Record<string,{mime:string;max:number}>={
 pdf:{mime:'application/pdf',max:5*1024*1024},
 docx:{mime:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',max:10*1024*1024},
 xlsx:{mime:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',max:10*1024*1024},
 pptx:{mime:'application/vnd.openxmlformats-officedocument.presentationml.presentation',max:10*1024*1024},
 txt:{mime:'text/plain',max:5*1024*1024},csv:{mime:'text/csv',max:5*1024*1024},
};
export function documentKind(name:string|null|undefined){
 const ext=(name||'').toLowerCase().split('.').pop()||'';
 return DOCUMENT_TYPES[ext]?{ext,...DOCUMENT_TYPES[ext]}:null;
}
export function checkPdfAsset(asset:DocumentPickerAsset):void{
 const kind=documentKind(asset.name);
 if(!asset.uri||!asset.name||!kind)throw Error('Escolhe um PDF, Word, Excel, PowerPoint, texto ou CSV.');
 if(!Number.isSafeInteger(asset.size)||!asset.size||asset.size>kind.max)
  throw Error('O documento deve ter um tamanho conhecido até '+Math.round(kind.max/1048576)+' MB.');
}
export async function sendChatPdf(
 target:PdfChatTarget,token:string,asset:DocumentPickerAsset,replyId?:number|null
):Promise<void>{
 if(DEMO_MODE||!token)throw Error('Inicia sessão para enviar documentos.');
 const path=privatePdfEndpoint(target);
 checkPdfAsset(asset);
 if(replyId!=null&&(!Number.isSafeInteger(replyId)||replyId<=0))
  throw Error('Mensagem citada inválida.');
 // Verify file signature locally before transmitting; the backend verifies bytes again.
 const file=new File(asset.uri);
 if(!file.exists||file.size!==asset.size)throw Error('O ficheiro selecionado já não está disponível.');
 const bytes=await file.bytes();
 const kind=documentKind(asset.name)!;
 if(bytes.length!==asset.size||(kind.ext==='pdf'&&(bytes.length<5||
   bytes[0]!==37||bytes[1]!==80||bytes[2]!==68||bytes[3]!==70||bytes[4]!==45))||
   (['docx','xlsx','pptx'].includes(kind.ext)&&(bytes.length<4||bytes[0]!==0x50||bytes[1]!==0x4b||bytes[2]!==3||bytes[3]!==4)))
  throw Error('O ficheiro selecionado não é um documento válido.');
 const form=new FormData();
 const safeName=asset.name.replace(/[\\/\x00-\x1f\x7f]/g,'_').slice(-140);
 form.append(target.scope==='team'||target.scope==='private'?'files':'file',file as unknown as Blob,safeName);
 if(replyId!=null)form.append('replyToMessageId',String(replyId));
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),30000);
 try{
  const response=await expoFetch(API_BASE+path,{
   method:'POST',headers:{Authorization:'Bearer '+token,Accept:'application/json'},
   credentials:'omit',redirect:'error',body:form,signal:controller.signal
  });
  if(!response.ok){
   if(response.status===401)throw Error('Sessão expirada. Inicia sessão novamente.');
   if(response.status===403)throw Error('Sem permissão para enviar nesta conversa.');
   if(target.scope==='session'&&response.status===409)
    throw Error('O chat do jogo está encerrado. Confirma o estado do jogo.');
   if(target.scope==='team'&&response.status===409)
    throw Error('O chat da equipa está desativado.');
   if(response.status===413)throw Error('O documento ultrapassa o limite permitido.');
   if(response.status===503)throw Error('Armazenamento privado indisponível.');
   throw Error('O servidor não aceitou o documento (os ficheiros com macros não são aceites).');
  }
  const result=await response.json() as {id?:number;attachmentMimeType?:string|null;attachments?:Array<{mimeType:string}>};
  if(!Number.isSafeInteger(result.id)||
    (target.scope==='team'||target.scope==='private'?result.attachments?.[0]?.mimeType!==documentKind(asset.name)?.mime
      :result.attachmentMimeType!==documentKind(asset.name)?.mime))
   throw Error('Não foi possível confirmar o envio. Consulta o histórico antes de repetir.');
 }catch(e){
  if(controller.signal.aborted)
   throw Error('Tempo esgotado. Consulta o histórico antes de repetir.');
  if(e instanceof Error)throw e;
  throw Error('Falha na ligação. Consulta o histórico antes de repetir.');
 }finally{clearTimeout(timeout);}
}
