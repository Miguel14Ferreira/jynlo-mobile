// A light tap felt in the hand on the main actions (joining a game, liking, sending).
// Optional: older builds without the native module, or the web, simply skip it.
let module:typeof import('expo-haptics')|null|undefined;
async function haptics(){
 if(module!==undefined)return module;
 try{module=await import('expo-haptics');}catch{module=null;}
 return module;
}
export function tapFeedback(kind:'light'|'success'='light'){
 void haptics().then(h=>{
  if(!h)return;
  const run=kind==='success'?h.notificationAsync(h.NotificationFeedbackType.Success):h.impactAsync(h.ImpactFeedbackStyle.Light);
  void run.catch(()=>{});
 }).catch(()=>{});
}
