import {fetch as expoFetch} from 'expo/fetch';
import {File} from 'expo-file-system';
import {API_BASE,DEMO_MODE} from './api';
import {privatePdfEndpoint,type PdfChatTarget} from './chat-pdf-attachment';

/** Voice notes go through the same private attachment endpoint as PDFs and photos, in every kind of chat. */
export type VoiceChatTarget=PdfChatTarget;
export const VOICE_MAX_MS=2*60_000;
const MAX_BYTES=12*1024*1024;

/** AAC in MPEG-4 starts with an "ftyp" box (iOS: M4A brand, Android: isom/mp42). */
export function looksLikeM4a(bytes:Uint8Array):boolean{
 return bytes.length>=12&&bytes[4]===0x66&&bytes[5]===0x74&&bytes[6]===0x79&&bytes[7]===0x70;
}

export async function sendChatVoice(target:VoiceChatTarget,token:string,uri:string,replyId?:number|null):Promise<void>{
 if(DEMO_MODE||!token)throw Error('Inicia sessão para enviar mensagens de voz.');
 const path=privatePdfEndpoint(target);
 if(replyId!=null&&(!Number.isSafeInteger(replyId)||replyId<=0))throw Error('Mensagem citada inválida.');
 const file=new File(uri);
 if(!file.exists||!file.size)throw Error('A gravação já não está disponível.');
 if(file.size>MAX_BYTES)throw Error('A mensagem de voz é demasiado longa.');
 const bytes=await file.bytes();
 if(!looksLikeM4a(bytes))throw Error('Não foi possível ler a gravação. Tenta gravar de novo.');
 const form=new FormData();
 const name='voice-note-'+Date.now()+'.m4a';
 // Explicit part type: the server checks the declared format and the audio header.
 // expo/fetch serialises any {name,type,bytes()} part (see expo/src/winter/fetch/convertFormData).
 const part={name,type:'audio/mp4',bytes:async()=>bytes};
 form.append(target.scope==='team'||target.scope==='private'?'files':'file',part as unknown as Blob);
 if(replyId!=null)form.append('replyToMessageId',String(replyId));
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),45000);
 try{
  const response=await expoFetch(API_BASE+path,{
   method:'POST',headers:{Authorization:'Bearer '+token,Accept:'application/json'},
   credentials:'omit',redirect:'error',body:form,signal:controller.signal
  });
  if(!response.ok){
   if(response.status===401)throw Error('Sessão expirada. Inicia sessão novamente.');
   if(response.status===403)throw Error('Sem permissão para enviar nesta conversa.');
   if(target.scope==='session'&&response.status===409)throw Error('O chat do jogo está encerrado. Confirma o estado do jogo.');
   if(target.scope==='team'&&response.status===409)throw Error('O chat da equipa está desativado.');
   if(response.status===413)throw Error('A mensagem de voz ultrapassa o limite permitido.');
   if(response.status===503)throw Error('Armazenamento privado indisponível.');
   throw Error('O servidor não aceitou a mensagem de voz.');
  }
  const result=await response.json() as {id?:number;attachmentMimeType?:string|null;attachments?:Array<{mimeType:string}>};
  const mime=target.scope==='team'||target.scope==='private'?result.attachments?.[0]?.mimeType:result.attachmentMimeType;
  if(!Number.isSafeInteger(result.id)||!mime||!mime.startsWith('audio/'))
   throw Error('Não foi possível confirmar o envio. Consulta o histórico antes de repetir.');
 }catch(e){
  if(controller.signal.aborted)throw Error('Tempo esgotado. Consulta o histórico antes de repetir.');
  if(e instanceof Error)throw e;
  throw Error('Falha na ligação. Consulta o histórico antes de repetir.');
 }finally{clearTimeout(timeout);}
}
