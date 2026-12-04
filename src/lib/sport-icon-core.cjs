'use strict';
// Drawn sport icons (MaterialCommunityIcons) instead of emoji: one consistent line style everywhere.
const norm=s=>String(s??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const RULES=[
 [/futebol americano|flag football/,'football'],[/futsal|futebol|soccer/,'soccer'],[/basquet/,'basketball'],[/volei/,'volleyball'],
 [/andebol/,'handball'],[/tenis de mesa|ping/,'table-tennis'],[/padel|tenis|squash/,'tennis'],[/badminton/,'badminton'],
 [/karting/,'go-kart'],[/automobil|rally|formula/,'flag-checkered'],[/motociclismo|motocross|mota/,'motorbike'],
 [/ciclismo|btt|bicicleta/,'bike'],[/polo aquatico/,'water-polo'],[/natacao|aguas abertas/,'swim'],[/surf|bodyboard/,'surfing'],
 [/canoa|kayak|caiaque/,'kayaking'],[/remo/,'rowing'],[/corrida|atletismo|maratona|trail/,'run'],[/caminhada|hiking|montanhismo/,'hiking'],
 [/golfe|golf/,'golf'],[/xadrez/,'chess-knight'],[/rugby|rugbi/,'rugby'],[/hoquei/,'hockey-sticks'],[/boxe|kickbox|muay/,'boxing-glove'],
 [/judo|jiu|karate|taekwondo|artes marciais/,'karate'],[/esgrima/,'fencing'],[/basebol|softbol/,'baseball'],[/cricket|criquete/,'cricket'],
 [/skate/,'skateboard'],[/ski|snowboard/,'ski'],[/yoga|pilates/,'yoga'],[/ginasio|crossfit|muscula|fitness/,'dumbbell'],
 [/escalada|boulder/,'carabiner'],[/airsoft|paintball|tiro/,'target'],
];
function sportIconName(sport){const s=norm(sport);for(const [re,name] of RULES)if(re.test(s))return name;return 'trophy-outline';}
module.exports={sportIconName};
