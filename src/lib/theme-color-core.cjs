'use strict';
/**
 * Light theme from the dark design, colour by colour (keeps the hue, so the brand stays):
 * - dark backgrounds/surfaces become light, and "raised" darks become whiter (cards on a light-grey page);
 * - light text becomes dark text;
 * - accents (mint, orange, red…) are darkened enough to read on white;
 * - black scrims over photos and pure black media backgrounds are kept.
 */
function parse(input){
 if(typeof input!=='string')return null;
 const s=input.trim();
 let m=/^#([0-9a-f]{3,4})$/i.exec(s);
 if(m){const h=m[1];return {r:parseInt(h[0]+h[0],16),g:parseInt(h[1]+h[1],16),b:parseInt(h[2]+h[2],16),a:h.length===4?parseInt(h[3]+h[3],16)/255:1,kind:'hex'};}
 m=/^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(s);
 if(m)return {r:parseInt(m[1].slice(0,2),16),g:parseInt(m[1].slice(2,4),16),b:parseInt(m[1].slice(4,6),16),a:m[2]?parseInt(m[2],16)/255:1,kind:'hex'};
 m=/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(s);
 if(m)return {r:+m[1],g:+m[2],b:+m[3],a:m[4]==null?1:+m[4],kind:'rgba'};
 return null;
}
function toHsl({r,g,b}){
 r/=255;g/=255;b/=255;const max=Math.max(r,g,b),min=Math.min(r,g,b),l=(max+min)/2;let h=0,s=0;
 if(max!==min){const d=max-min;s=l>0.5?d/(2-max-min):d/(max+min);
  h=max===r?(g-b)/d+(g<b?6:0):max===g?(b-r)/d+2:(r-g)/d+4;h/=6;}
 return {h,s,l};
}
function toRgb({h,s,l}){
 if(s===0){const v=Math.round(l*255);return {r:v,g:v,b:v};}
 const q=l<0.5?l*(1+s):l+s-l*s,p=2*l-q;
 const f=t=>{if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return p+(q-p)*6*t;if(t<1/2)return q;if(t<2/3)return p+(q-p)*(2/3-t)*6;return p;};
 return {r:Math.round(f(h+1/3)*255),g:Math.round(f(h)*255),b:Math.round(f(h-1/3)*255)};
}
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function format({r,g,b},a,kind){
 if(kind==='rgba'||a<1)return `rgba(${r},${g},${b},${+a.toFixed(3)})`;
 return '#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('').toUpperCase();
}
function lightColor(input){
 const c=parse(input);if(!c)return input;
 const max=Math.max(c.r,c.g,c.b);
 // Scrims over photos/videos and pure black media backgrounds stay dark.
 if(max<=24&&(c.a<1||c.r===c.g&&c.g===c.b))return input;
 const {h,s,l}=toHsl(c);
 let out;
 if(l<0.32){
  // Page and surfaces: the darkest becomes the light-grey page, raised ones whiter.
  // Strongly coloured darks (the game band, badges) keep a visible light tint.
  // Same layering as the palette: page grey, cards white, chips/inputs a shade darker.
  const base=l<0.10?0.945:l<0.15?0.995:0.93-(l-0.15)*0.3;
  out={h,s:Math.min(s*0.4,0.25),l:clamp(base-(l>=0.15&&s>0.5?0.05:0),0.84,1)};
 }else if(l>0.78){
  // Light text and icons on dark: dark text, keeping a hint of the hue.
  out={h,s:Math.min(s*0.7,0.4),l:clamp((1-l)*1.25+0.08,0.08,0.4)};
 }else{
  // Accents: same hue, darker for contrast on white.
  out={h,s,l:clamp(l*0.5,0.22,0.36)};
 }
 return format(toRgb(out),c.a,c.kind);
}
/** «Escuro»: the same design on (near) black — darks get much darker and less coloured; text and accents stay. */
function blackColor(input){
 const c=parse(input);if(!c)return input;
 const {h,s,l}=toHsl(c);
 if(l>=0.32)return input;
 return format(toRgb({h,s:Math.min(s*0.45,0.3),l:clamp(l*0.42,0,0.14)}),c.a,c.kind);
}
/**
 * Sport palette (designer feedback, Dec 2026): the accents keep the logo's teal; the navy
 * darks become a near-black with a touch of green (the «crypto» feel came from the navy). Other hues (orange, red, yellow…) are untouched.
 * Runs before «Claro»/«Escuro», so the three themes share it.
 */
function sportColor(input){
 const c=parse(input);if(!c)return input;
 const {h,s,l}=toHsl(c);
 const deg=h*360;
 if(s<0.08||deg<155||deg>215)return input;
 let out;
 if(l<0.30&&l>=0.16&&s>=0.55)return input;                         // strong mid-dark teals are accents (buttons), not pages
 if(l<0.30) out={h:160/360,s:Math.min(s,0.45)*0.5,l};             // pages and cards: near-black, a touch of green
 else if(l>0.78) out={h:160/360,s:s*0.55,l};                       // text and pale tints
 else if(s<0.45) out={h:165/360,s:s*0.55,l};                       // muted text: grey-green, stays quiet
 else return input;                                                  // accents keep the logo's teal
 return format(toRgb(out),c.a,c.kind);
}
module.exports={lightColor,blackColor,sportColor,parse};
