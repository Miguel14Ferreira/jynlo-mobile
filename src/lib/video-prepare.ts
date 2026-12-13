/**
 * Phone videos are huge (1 min of Full HD ≈ 100 MB). Before uploading we re-encode
 * to ≈720p / 2 Mbit/s MP4, like WhatsApp: ~15 MB a minute, still sharp on a phone.
 * Also drops the GPS location and other metadata from the file.
 * If the native compressor is unavailable or fails, the original file is kept and the
 * usual size check decides.
 */
export const COMPRESS_FROM_BYTES=6*1024*1024;
export const STORY_MAX_SECONDS=60;

export type PreparedVideo={uri:string;fileSize:number;mimeType:'video/mp4';compressed:boolean};

export function needsCompression(size:number,mime:string|null):boolean{
 return !mime||mime!=='video/mp4'||!(size>0)||size>COMPRESS_FROM_BYTES;
}

/** Duration from the picker (milliseconds on Android/iOS); null when unknown. */
export function storyTooLong(durationMs:number|null|undefined):boolean{
 return Number.isFinite(durationMs)&&(durationMs as number)>STORY_MAX_SECONDS*1000+500;
}

export async function prepareVideo(uri:string,onProgress?:(fraction:number)=>void):Promise<PreparedVideo|null>{
 try{
  const {Video}=await import('react-native-compressor');
  const out=await Video.compress(uri,{compressionMethod:'manual',maxSize:1280,bitrate:2_000_000,
   preserveMetadata:false,progressDivider:5},p=>onProgress?.(Math.max(0,Math.min(1,p))));
  const path=out.startsWith('file://')?out:'file://'+out;
  const {File}=await import('expo-file-system');
  const f=new File(path);
  if(!f.exists||!(f.size>0))return null;
  return {uri:path,fileSize:f.size,mimeType:'video/mp4',compressed:true};
 }catch{return null;}
}
