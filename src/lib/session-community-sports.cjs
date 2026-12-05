'use strict';
const {tr}=require('./i18n-core.cjs');
const {communitySports}=require('./community-core.cjs');

/** Only sports present in every target community may be shared. */
function availableSessionSports(groups,catalog){
 if(!Array.isArray(catalog))throw Error(tr('Catálogo de modalidades inválido.'));
 if(!Array.isArray(groups)||groups.length===0)return [...catalog];
 // A community without sports set ("Modalidade não indicada") accepts any sport.
 return catalog.filter(sport=>groups.every(group=>{const own=communitySports(group);return own.length===0||own.includes(sport);}));
}
module.exports={availableSessionSports};
