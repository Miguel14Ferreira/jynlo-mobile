'use strict';
// English names for the sports, venue types and surfaces of the Jynlo catalogue
// (same list as the web, src/app/shared/venue-catalogue-display.ts).
// The Portuguese value stays the data (filters, API, storage); only the label changes.
const {currentLanguage}=require('./i18n-core.cjs');
const EN_SPORTS=Object.freeze({
  "Aeromodelismo": "Aeromodelling",
  "Aikido": "Aikido",
  "Airsoft": "Airsoft",
  "Andebol": "Handball",
  "Apneia": "Freediving",
  "Artes Marciais Chinesas": "Chinese martial arts",
  "Atividades Subaquáticas": "Underwater sports",
  "Atletismo": "Athletics",
  "Automobilismo": "Motorsport",
  "Badminton": "Badminton",
  "Basebol": "Baseball",
  "Basquetebol": "Basketball",
  "Basquetebol 3x3": "3x3 Basketball",
  "Bilhar": "Billiards",
  "BMX": "BMX",
  "Bodyboard": "Bodyboarding",
  "Bowling": "Bowling",
  "Boxe": "Boxing",
  "Breaking": "Breaking",
  "Bridge": "Bridge",
  "Calistenia": "Calisthenics",
  "Caminhada": "Walking",
  "Campismo": "Camping",
  "Canoagem": "Canoeing",
  "Canoagem Slalom": "Canoe slalom",
  "Canoagem Velocidade": "Canoe sprint",
  "Ciclismo": "Cycling",
  "Ciclismo de Estrada": "Road cycling",
  "Ciclismo de Pista": "Track cycling",
  "Ciclocrosse": "Cyclocross",
  "Columbofilia": "Pigeon racing",
  "Corfebol": "Korfball",
  "Corrida": "Running",
  "Corrida de obstáculos": "Obstacle course racing",
  "Cricket": "Cricket",
  "Curling": "Curling",
  "Damas": "Checkers",
  "Dança Desportiva": "DanceSport",
  "Escalada": "Climbing",
  "Esgrima": "Fencing",
  "Esqui": "Skiing",
  "Esqui Alpino": "Alpine skiing",
  "Esqui de Fundo": "Cross-country skiing",
  "Esqui Freestyle": "Freestyle skiing",
  "Esqui de Montanha": "Ski mountaineering",
  "Flag Football": "Flag football",
  "Futebol": "Football",
  "Futebol Americano": "American football",
  "Futevólei": "Footvolley",
  "Futsal": "Futsal",
  "Ginásio": "Gym",
  "Ginástica": "Gymnastics",
  "Ginástica Artística": "Artistic gymnastics",
  "Ginástica Rítmica": "Rhythmic gymnastics",
  "Golfe": "Golf",
  "Halterofilismo": "Weightlifting",
  "Hipismo": "Equestrian sports",
  "Hóquei": "Hockey",
  "Hóquei em Campo": "Field hockey",
  "Hóquei em Patins": "Roller hockey",
  "Hóquei no Gelo": "Ice hockey",
  "Jiu-Jitsu": "Jiu-jitsu",
  "Jiu-Jitsu Brasileiro": "Brazilian jiu-jitsu",
  "Judo": "Judo",
  "Karaté": "Karate",
  "Karting": "Karting",
  "Kempo": "Kempo",
  "Kickboxing": "Kickboxing",
  "Kung Fu": "Kung fu",
  "Lacrosse": "Lacrosse",
  "Luta Greco-Romana": "Greco-Roman wrestling",
  "Luta Livre Olímpica": "Freestyle wrestling",
  "Mergulho": "Diving",
  "Montanhismo": "Mountaineering",
  "Motociclismo": "Motorcycling",
  "Motocross": "Motocross",
  "Motonáutica": "Powerboating",
  "Mountain Bike": "Mountain biking",
  "Muay Thai": "Muay Thai",
  "Musculação": "Strength training",
  "Natação": "Swimming",
  "Natação Artística": "Artistic swimming",
  "Natação em Águas Abertas": "Open-water swimming",
  "Orientação": "Orienteering",
  "Padel": "Padel",
  "Paraquedismo": "Skydiving",
  "Parkour": "Parkour",
  "Patinagem": "Skating",
  "Patinagem Artística": "Figure skating",
  "Patinagem de Velocidade": "Speed skating",
  "Pentatlo Moderno": "Modern pentathlon",
  "Pesca Desportiva": "Sport fishing",
  "Petanca": "Pétanque",
  "Pickleball": "Pickleball",
  "Pilates": "Pilates",
  "Polo Aquático": "Water polo",
  "Powerlifting": "Powerlifting",
  "Remo": "Rowing",
  "Rugby": "Rugby",
  "Rugby Sevens": "Rugby sevens",
  "Skate": "Skateboarding",
  "Snowboard": "Snowboarding",
  "Softbol": "Softball",
  "Squash": "Squash",
  "Stand Up Paddle": "Stand-up paddleboarding",
  "Surf": "Surfing",
  "Teqball": "Teqball",
  "Taekwondo": "Taekwondo",
  "Ténis": "Tennis",
  "Ténis de praia": "Beach tennis",
  "Ténis de mesa": "Table tennis",
  "Tiro": "Shooting",
  "Tiro com Arco": "Archery",
  "Trail Running": "Trail running",
  "Trampolim": "Trampolining",
  "Triatlo": "Triathlon",
  "Vela": "Sailing",
  "Voo Livre": "Free flight",
  "Voleibol": "Volleyball",
  "Voleibol de Praia": "Beach volleyball",
  "Xadrez": "Chess",
  "Yoga": "Yoga",
  "Windsurf": "Windsurfing",
});
const EN_VENUE_TYPES=Object.freeze({
  "Equipamento desportivo": "Sports facility",
  "Instalação desportiva": "Sports facility",
  "Instalações desportivas": "Sports facilities",
  "Recinto desportivo": "Sports venue",
  "Pavilhão": "Sports hall",
  "Pavilhão desportivo": "Sports hall",
  "Polidesportivo": "Multi-sport court",
  "Complexo desportivo": "Sports complex",
  "Centro desportivo": "Sports centre",
  "Parque desportivo": "Sports park",
  "Campo": "Sports field",
  "Campo de futebol": "Football pitch",
  "Campo de futsal": "Futsal court",
  "Campo de ténis": "Tennis court",
  "Campo de padel": "Padel court",
  "Campo desportivo": "Sports field",
  "Piscina": "Swimming pool",
  "Piscina municipal": "Municipal swimming pool",
  "Estádio": "Stadium",
  "Pista": "Track",
  "Pista de atletismo": "Athletics track",
  "Ringue": "Sports court",
  "Ginásio": "Gym",
  "Sala de desporto": "Sports room",
  "Marina": "Marina",
  "Praia": "Beach",
  "Skatepark": "Skatepark",
  "Parque infantil": "Playground",
  "Outro": "Other",
});
const EN_SURFACES=Object.freeze({
  "Madeira": "Wood",
  "Relva": "Grass",
  "Relva natural": "Natural grass",
  "Relva sintética": "Artificial grass",
  "Sintético": "Synthetic turf",
  "Piso sintético": "Synthetic surface",
  "Pavimento sintético": "Synthetic surface",
  "Piso de borracha": "Rubber flooring",
  "Borracha": "Rubber",
  "Terra batida": "Clay",
  "Terra": "Dirt",
  "Areia": "Sand",
  "Betão": "Concrete",
  "Cimento": "Cement",
  "Asfalto": "Asphalt",
  "Alcatrão": "Asphalt",
  "Tartan": "Tartan track",
  "Piso duro": "Hard court",
  "Pavimento desportivo": "Sports flooring",
  "Água": "Water",
  "Gravilha": "Gravel",
  "Pedra": "Stone",
  "Misto": "Mixed",
  "Outro": "Other",
});
const key=v=>String(v).normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
const index=table=>Object.fromEntries(Object.entries(table).map(([pt,en])=>[key(pt),en]));
const TABLES={sport:index(EN_SPORTS),venueType:index(EN_VENUE_TYPES),surface:index(EN_SURFACES)};
function label(kind,value,language){
 if(value==null||value==='')return '';
 const text=String(value);
 const lang=language||currentLanguage();
 if(lang==='es'){
  // Server notifications and the server-side catalogue stay in English for Spanish users until Spanish is announced.
  const {ES}=require('./i18n-es.cjs');
  if(Object.prototype.hasOwnProperty.call(ES,text))return ES[text];
  return TABLES[kind][key(text)]??text;
 }
 if(lang!=='en')return text;
 return TABLES[kind][key(text)]??text;
}
/** Sport name to show: English in the English app, the stored value otherwise. Unknown names stay as they are. */
function sportName(value,language){return label('sport',value,language);}
/** A comma-separated list of sports ("Futebol, Padel"). */
function sportNames(value,language){
 if(value==null||value==='')return '';
 return String(value).split(',').map(s=>s.trim()).filter(Boolean).map(s=>sportName(s,language)).join(', ');
}
function venueTypeName(value,language){return label('venueType',value,language);}
function surfaceName(value,language){return label('surface',value,language);}
/** Search a sport by its Portuguese or English name (accents and case ignored). */
function sportMatches(value,query){
 const q=key(query||'');
 if(!q)return true;
 const en=TABLES.sport[key(value)];
 return key(value).includes(q)||(!!en&&key(en).includes(q));
}
module.exports={EN_SPORTS,EN_VENUE_TYPES,EN_SURFACES,sportName,sportNames,venueTypeName,surfaceName,sportMatches};
