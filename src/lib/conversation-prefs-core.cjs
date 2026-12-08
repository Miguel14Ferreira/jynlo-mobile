'use strict';
/**
 * WhatsApp-style list choices (pinned, archived, deleted for me, marked unread).
 * Pure helpers shared by the Messages tab and its tests.
 */
const MAX_PINNED=3;
function prefKey(kind,id){return String(kind||'')+':'+String(id||'').toLowerCase();}
function time(value){const n=Date.parse(value||'');return Number.isFinite(n)?n:0;}
/** A newer message brings an archived or deleted conversation back, as in WhatsApp. */
function newerThan(item,moment){return !!moment&&time(item.latestAt)>time(moment);}
function applyConversationPrefs(items,prefs){
 const byKey=new Map();
 for(const pref of Array.isArray(prefs)?prefs:[])if(pref&&pref.kind&&pref.id)byKey.set(prefKey(pref.kind,pref.id),pref);
 const visible=[],archived=[];
 for(const item of Array.isArray(items)?items:[]){
  const pref=byKey.get(prefKey(item.kind,item.id));
  if(pref&&pref.clearedAt&&!newerThan(item,pref.clearedAt))continue;
  const entry={...item,pinned:!!(pref&&pref.pinnedAt),pinnedAt:pref&&pref.pinnedAt||null,markedUnread:!!(pref&&pref.markedUnread)};
  if(pref&&pref.archivedAt&&!newerThan(item,pref.archivedAt))archived.push(entry);else visible.push(entry);
 }
 const order=(a,b)=>(b.pinned-a.pinned)||(a.pinned?time(b.pinnedAt)-time(a.pinnedAt):0)||(time(b.latestAt)-time(a.latestAt));
 visible.sort(order);archived.sort(order);
 return {visible,archived};
}
function pinnedCount(prefs){return (Array.isArray(prefs)?prefs:[]).filter(p=>p&&p.pinnedAt).length;}
module.exports={MAX_PINNED,prefKey,applyConversationPrefs,pinnedCount};
