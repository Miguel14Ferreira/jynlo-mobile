'use strict';
// App language. Portuguese text is the key: a screen not translated yet simply
// stays in Portuguese, and a missing English entry never shows a raw key.

const LANGUAGES=['pt','en','es'];

/** Saved choice first; otherwise the phone's language (Portuguese for pt-*, English for anything else).
 * Spanish is only used when chosen (not offered automatically until it is announced). */
function pickLanguage(saved,deviceLocale){
 if(LANGUAGES.includes(saved))return saved;
 return /^pt\b/i.test(String(deviceLocale||'pt'))?'pt':'en';
}

function fill(text,params){
 if(!params)return text;
 return text.replace(/\{(\w+)\}/g,(m,k)=>Object.prototype.hasOwnProperty.call(params,k)?String(params[k]):m);
}

function translate(dictionary,language,text,params,fallback){
 const source=String(text??'');
 // "contexto::Texto" picks a different English for the same Portuguese
 // (e.g. "A seguir" = "Up next" for games, "Following" for people).
 const sep=source.indexOf('::');
 const shown=sep>=0?source.slice(sep+2):source;
 const look=d=>d&&language!=='pt'?(Object.prototype.hasOwnProperty.call(d,source)?d[source]:Object.prototype.hasOwnProperty.call(d,shown)?d[shown]:undefined):undefined;
 // Spanish falls back to English (fallback dictionary), then Portuguese.
 const out=look(dictionary)??look(fallback)??shown;
 return fill(out,params);
}

/** Placeholders like {count} must be the same in both languages. */
function placeholders(text){return [...String(text).matchAll(/\{(\w+)\}/g)].map(m=>m[1]).sort();}

/** BCP-47 tag for dates and numbers. */
function localeTag(language){return language==='en'?'en-GB':language==='es'?'es-ES':'pt-PT';}

// Current language for shared helpers (.cjs) that build labels outside React.
// The app sets it through src/lib/i18n.tsx; tests and the server-free helpers stay in Portuguese.
let current='pt';
function setCurrentLanguage(language){current=LANGUAGES.includes(language)?language:'pt';}
function currentLanguage(){return current;}
/** Translate with the current language (English dictionary loaded on first use). */
function tr(text,params){
 if(current==='es')return translate(require('./i18n-es.cjs').ES,current,text,params,require('./i18n-en.cjs').EN);
 const dictionary=current==='en'?require('./i18n-en.cjs').EN:null;
 return translate(dictionary,current,text,params);
}

module.exports={LANGUAGES,pickLanguage,translate,placeholders,localeTag,setCurrentLanguage,currentLanguage,tr};
