'use strict';
const {tr}=require('./i18n-core.cjs');
/** A successful HTTP response without an explicit state is not a confirmed join. */
function confirmedSessionJoin(result){
 if(!result||typeof result!=='object')return null;
 // No separate notice: the screen already shows "✓ Estás inscrito." once the game reloads.
 if(result.state==='PARTICIPANT')return {state:'PARTICIPANT',message:''};
 if(result.state==='WAITLISTED'){
  const position=result.waitlistPosition;
  if(position!=null&&(!Number.isSafeInteger(position)||position<=0))return null;
  return {state:'WAITLISTED',message:position!=null?tr('Entraste na lista de espera · posição {n}.',{n:position}):tr('Entraste na lista de espera.')};
 }
 return null;
}
module.exports={confirmedSessionJoin};
