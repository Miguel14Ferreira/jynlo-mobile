/** BCrypt (the server) only takes up to 72 bytes: accents take 2, emojis 4. Same rule as the website. */
export const PASSWORD_MAX_BYTES=72;
export function utf8Bytes(text:string):number{
 let n=0;for(const ch of text){const c=ch.codePointAt(0)??0;n+=c<0x80?1:c<0x800?2:c<0x10000?3:4;}return n;
}
export const passwordTooLong=(text:string)=>utf8Bytes(text)>PASSWORD_MAX_BYTES;
