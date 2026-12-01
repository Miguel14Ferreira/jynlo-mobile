const test=require('node:test');
const assert=require('node:assert/strict');
const {calendarLayout,addDays,weekStart}=require('../src/lib/venue-calendar.cjs');

test('venue calendar places bookings by Lisbon time and court lane, without declined ones',()=>{
 const courts=[{id:1,name:'Campo 1',active:true},{id:2,name:'Campo 2',active:true}];
 const bookings=[
  {id:1,status:'PENDING',courtId:2,courtName:'Campo 2',requesterUsername:'a',startAt:'2026-12-02T18:00:00Z',endAt:'2026-12-02T19:30:00Z'},
  {id:2,status:'DECLINED',courtId:1,courtName:'Campo 1',requesterUsername:'b',startAt:'2026-12-02T18:00:00Z',endAt:'2026-12-02T19:00:00Z'},
  {id:3,status:'CONFIRMED',courtId:1,courtName:'Campo 1',requesterUsername:'c',startAt:'2026-07-01T17:00:00Z',endAt:'2026-07-01T18:00:00Z',paidConfirmedAt:'x'}];
 const day=calendarLayout({bookings,courts,hours:[{openTime:'09:00',closeTime:'23:00'}],dates:['2026-12-02'],courtId:null});
 assert.equal(day.columns[0].blocks.length,1);
 assert.equal(day.columns[0].blocks[0].lane,0);
 assert.equal(day.columns[0].blocks[0].lanes,1,'alone at that time: full width');
 assert.equal(day.start,540);
 const summer=calendarLayout({bookings,courts,hours:[],dates:['2026-07-01'],courtId:1});
 assert.equal(summer.columns[0].blocks[0].startMin,18*60,'summer time: 17:00 UTC is 18:00 in Lisbon');
 assert.equal(summer.columns[0].blocks[0].paid,true);
 assert.equal(weekStart(new Date('2026-12-01T10:00:00Z')),'2026-11-30');
 assert.equal(addDays('2026-12-31',1),'2027-01-01');
});

test('venue manage screen offers the calendar next to the list',()=>{
 const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/venues/[id]/manage.tsx'),'utf8');
 assert.match(src,/<VenueDayCalendar /);
 assert.match(src,/requests\.filter\(r=>r\.id===selectedId\)/);
});
