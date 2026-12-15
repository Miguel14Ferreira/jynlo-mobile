/** Skin tones in the same order as WhatsApp: none, then light to dark. */
const SKIN_TONES=['','\u{1F3FB}','\u{1F3FC}','\u{1F3FD}','\u{1F3FE}','\u{1F3FF}'];

/** Puts the skin tone after the first character (dropping a following variation selector). */
function withSkinTone(emoji,tone){
 if(!tone)return emoji;
 const first=String.fromCodePoint(emoji.codePointAt(0));
 return first+tone+emoji.slice(first.length).replace(/^️/,'');
}

const isModifier=cp=>cp>=0x1F3FB&&cp<=0x1F3FF;
const isRegional=cp=>cp>=0x1F1E6&&cp<=0x1F1FF;
const isJoinPart=cp=>cp===0x200D||cp===0xFE0F||cp===0x20E3||(cp>=0xE0020&&cp<=0xE007F);
const isPictographic=cp=>cp>=0x1F000&&cp<=0x1FAFF&&!isModifier(cp)&&!isRegional(cp)
 ||cp>=0x2100&&cp<=0x2BFF||cp===0x00A9||cp===0x00AE||cp===0x203C||cp===0x2049||cp===0x3030||cp===0x303D||cp===0x3297||cp===0x3299;

/**
 * One emoji only (as the server accepts for reactions): no text and never two emojis.
 * Written without Unicode regex classes so it behaves the same on every phone engine.
 */
function isSingleEmoji(value){
 if(typeof value!=='string'||!value||value.length>16)return false;
 const cps=Array.from(value,ch=>ch.codePointAt(0));
 if(/^[0-9#*]️?⃣$/.test(value))return true;
 if(cps.length===2&&isRegional(cps[0])&&isRegional(cps[1]))return true;
 let bases=0,joined=true;
 for(const cp of cps){
  if(cp===0x200D){joined=true;continue;}
  if(isPictographic(cp)){if(!joined)return false;bases++;joined=false;continue;}
  if(isModifier(cp)||isJoinPart(cp)){if(bases===0)return false;continue;}
  return false;
 }
 return bases>=1&&!joined;
}

module.exports={SKIN_TONES,withSkinTone,isSingleEmoji};
