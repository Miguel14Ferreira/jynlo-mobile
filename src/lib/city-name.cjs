'use strict';
// Some games were created with English city names ("Lisbon"). Show the Portuguese name everywhere.
const EN_TO_PT={lisbon:'Lisboa',oporto:'Porto',porto:'Porto',braga:'Braga',coimbra:'Coimbra',setubal:'Setúbal',evora:'Évora',faro:'Faro',
 'ponta delgada':'Ponta Delgada',funchal:'Funchal',sintra:'Sintra',cascais:'Cascais',azores:'Açores',madeira:'Madeira',algarve:'Algarve'};
function cityName(city){
 const raw=String(city??'').trim();
 if(!raw)return raw;
 const key=raw.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
 return /^(lisbon|oporto|azores)$/.test(key)?EN_TO_PT[key]:raw;
}
module.exports={cityName};
