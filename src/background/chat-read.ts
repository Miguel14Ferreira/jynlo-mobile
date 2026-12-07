import * as Notifications from 'expo-notifications';

/** "direct:joao", "session:12", "community:3", "private:9", "team:4": the same reference chat alerts carry. */
export function validConversationRef(conv:unknown):conv is string{
 return typeof conv==='string'&&/^(direct:[a-z0-9._ @-]{1,128}|(session|community|private|team):[1-9][0-9]{0,18})$/.test(conv);
}

/** The conversation a shown alert belongs to (only alerts sent with a reference can be matched). */
export function alertConversation(content:{data?:unknown}|null|undefined):string|null{
 const data=content?.data as {conv?:unknown;dataString?:unknown}|undefined;
 if(!data||typeof data!=='object')return null;
 if(validConversationRef(data.conv))return data.conv;
 if(typeof data.dataString==='string'){
  try{const parsed=JSON.parse(data.dataString) as {conv?:unknown};if(validConversationRef(parsed?.conv))return parsed.conv;}catch{/* not JSON */}
 }
 return null;
}

/** Removes from the tray every alert of that conversation; other alerts stay. */
export async function dismissConversationAlerts(conv:unknown):Promise<number>{
 if(!validConversationRef(conv))return 0;
 let removed=0;
 try{
  const shown=await Notifications.getPresentedNotificationsAsync();
  for(const n of shown){
   if(alertConversation(n.request?.content)!==conv)continue;
   try{await Notifications.dismissNotificationAsync(n.request.identifier);removed++;}catch{/* already gone */}
  }
 }catch{/* tray not readable: nothing to do */}
 return removed;
}
