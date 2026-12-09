'use strict';
const {tr}=require('./i18n-core.cjs');
const {zoneWallTimeToMillis}=require('./session-create-core.cjs');

/** Validate the existing Jynlo /api/sessions/{id}/details contract. */
function asInt(value,label,min,max){
 const text=String(value??'').trim();
 if(!/^[0-9]+$/.test(text))throw Error(tr('{label}: indica um número inteiro.',{label}));
 const number=Number(text);
 if(!Number.isSafeInteger(number)||number<min||number>max)
  throw Error(label+': valor fora dos limites ('+min+'–'+max+').');
 return number;
}
function toDateTime(date,hour,zone='Europe/Lisbon'){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(hour))
  throw Error(tr('Indica uma data e hora válidas.'));
 // The clock of the place where the game is played (Portugal or the Azores), not the phone's.
 const check=new Date(Date.UTC(+date.slice(0,4),+date.slice(5,7)-1,+date.slice(8,10)));
 const instant=zoneWallTimeToMillis(date,hour,zone);
 if(!Number.isFinite(instant)||check.getUTCFullYear()!==+date.slice(0,4)||
    check.getUTCMonth()+1!==+date.slice(5,7)||check.getUTCDate()!==+date.slice(8,10))
  throw Error(tr('A data e hora não existem no calendário local.'));
 return new Date(instant).toISOString();
}
function editSessionPayload(fields,allowedSports,now=Date.now()){
 const sport=String(fields.sport||'').trim();
 if(!allowedSports.includes(sport))throw Error(tr('Escolhe uma modalidade válida do catálogo Jynlo.'));
 const city=String(fields.city||'').trim(),address=String(fields.address||'').trim();
 if(city.length<2||city.length>120)throw Error(tr('Indica uma cidade entre 2 e 120 caracteres.'));
 if(address.length<1||address.length>500)throw Error(tr('Indica uma morada até 500 caracteres.'));
 const description=String(fields.description??'').trim();
 if(description.length>1000||/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(description))
  throw Error(tr('A descrição deve ter até 1000 caracteres e não pode conter caracteres de controlo.'));
 const meeting=String(fields.meetingPointInstructions||'').trim();
 if(meeting.length>240||/[\r\n\x00-\x1f\x7f]/.test(meeting))
  throw Error(tr('O ponto de encontro deve ter uma linha até 240 caracteres.'));
 const maxParticipants=asInt(fields.maxParticipants,tr('Máximo de jogadores'),2,100);
 const occupied=Number(fields.currentParticipantCount);
 const external=Number(fields.currentExternalConfirmedParticipants);
 if(fields.currentParticipantCount!=null&&Number.isSafeInteger(occupied)&&occupied>=0&&maxParticipants<occupied)
  throw Error(tr('A capacidade não pode ser inferior ao número de jogadores já inscritos.'));
 if(fields.currentExternalConfirmedParticipants!=null&&Number.isSafeInteger(external)&&external>=0&&maxParticipants<external+1)
  throw Error(tr('A capacidade deve incluir os jogadores externos e a vaga do organizador.'));
 const minParticipants=asInt(fields.minParticipants,tr('Mínimo de jogadores'),2,maxParticipants);
 const priceText=String(fields.priceAmount??'').trim().replace(',','.');
 if(!/^\d+(\.\d{1,2})?$/.test(priceText))throw Error(tr('Indica um preço válido até duas casas decimais.'));
 const priceAmount=Number(priceText);
 if(!Number.isFinite(priceAmount)||priceAmount<0||priceAmount>100000)
  throw Error(tr('O preço indicado não é válido.'));
 const gameDate=toDateTime(String(fields.date||''),String(fields.hour||''),fields.zone||'Europe/Lisbon');
 if(Date.parse(gameDate)<=now)throw Error(tr('A data e hora devem ser futuras.'));
 return {sport,gameDate,maxParticipants,minParticipants,priceAmount,city,address,meetingPointInstructions:meeting||null,description};
}
module.exports={editSessionPayload,toDateTime};
