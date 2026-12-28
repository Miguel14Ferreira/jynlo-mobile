// Links to share on WhatsApp and other apps. The API's share page gives link previews a real card
// (sport, place, time, free spots) and sends people straight on to jynlosports.com.
const SHARE_API='https://jynlosports.com/s'; // Render rewrites /s/* to the API's share page
const positiveId=id=>{const n=Number(id);if(!Number.isInteger(n)||n<1)throw Error('id inválido');return n;};
const sessionShareUrl=id=>`${SHARE_API}/sessions/${positiveId(id)}`;
const communityShareUrl=id=>`${SHARE_API}/communities/${positiveId(id)}`;
/** Profile link with a preview card (photo, name, sports); usernames may contain spaces on older accounts. */
const profileShareUrl=username=>{
 const name=String(username||'').trim();
 if(!name||name.length>128)throw Error('utilizador inválido');
 return `${SHARE_API}/profiles/${encodeURIComponent(name)}`;
};
module.exports={SHARE_API,sessionShareUrl,communityShareUrl,profileShareUrl};
