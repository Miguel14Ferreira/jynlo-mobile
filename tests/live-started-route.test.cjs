'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {notificationDestination}=require('../src/lib/notification-route.cjs');
test('a friend going live opens the list of lives',()=>{
 assert.deepEqual(notificationDestination({type:'LIVE_STARTED'}),{kind:'lives'});
});
