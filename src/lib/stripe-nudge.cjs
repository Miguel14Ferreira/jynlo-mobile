'use strict';
/** After "Agora não", the suggestion stays hidden for 30 days. */
const STRIPE_NUDGE_KEY='jynlo-stripe-nudge-until';
const STRIPE_NUDGE_SNOOZE_MS=30*86400000;
/** The fewest places still unpaid (after payment opened) before suggesting in-app payments. */
const STRIPE_NUDGE_MIN_PENDING=3;

/**
 * Suggest in-app payments only to an organiser who could use them (available, not active yet), who is
 * collecting by hand (MB WAY, transfer or in person) and who is actually chasing people: at least
 * 3 places unpaid after payment opened. Never while snoozed.
 */
function showStripeNudge({organiser,available,chargesEnabled,method,pending,payOpen,snoozedUntil,now=Date.now()}){
  if(!organiser||!available||chargesEnabled)return false;
  if(!method||method==='ONLINE')return false;
  if(!payOpen||!(pending>=STRIPE_NUDGE_MIN_PENDING))return false;
  const until=Number(snoozedUntil);
  return !(Number.isFinite(until)&&until>now);
}
module.exports={STRIPE_NUDGE_KEY,STRIPE_NUDGE_SNOOZE_MS,STRIPE_NUDGE_MIN_PENDING,showStripeNudge};
