const test=require('node:test');
const assert=require('node:assert/strict');
const {chatDayLabel,chatTimeLabel}=require('../src/lib/chat-day-core.cjs');
const t=k=>k;
const local=(y,m,d,h,mi)=>new Date(y,m-1,d,h,mi).toISOString();
const now=new Date(2026,11,9,13,0);

test('a separator only at the start of each local day',()=>{
 assert.equal(chatDayLabel(local(2026,12,9,0,1),local(2026,12,8,23,59),t,'pt-PT',now),'Hoje');
 assert.equal(chatDayLabel(local(2026,12,9,10,0),local(2026,12,9,9,0),t,'pt-PT',now),'');
 assert.equal(chatDayLabel(local(2026,12,8,10,0),null,t,'pt-PT',now),'Ontem');
 const older=chatDayLabel(local(2026,12,5,10,0),null,t,'pt-PT',now);
 assert.equal(older,'5 de dezembro');
 assert.equal(chatDayLabel(local(2026,12,5,10,0),null,t,'en-GB',now),'5 December');
 assert.equal(chatDayLabel(local(2025,12,5,10,0),null,t,'pt-PT',now),'5 de dezembro de 2025');
});

test('bubbles show only the time and never invent one',()=>{
 assert.equal(chatTimeLabel(local(2026,12,9,9,5),'pt-PT'),'09:05');
 assert.equal(chatTimeLabel('broken'),'');
 assert.equal(chatDayLabel(null,null,t),'');
});
