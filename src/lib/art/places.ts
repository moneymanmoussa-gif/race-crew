import { RACES } from '../races';
import type { RaceType } from '../types';
import type { Ink } from './ink';
import { spell, type Face } from './lettering';
import { SCENES, SKIES } from './scenes';

// Which drawing, lettering and ribbon a race gets, from where it is held.

/** The plate with the name, then the ribbon: cloth, stripes, print */
const COLORS: [plate: Ink, cloth: Ink, stripe: Ink, print: Ink][] = [
  ['red', 'night', 'cream', 'cream'], ['ink', 'red', 'cream', 'cream'], ['teal', 'orange', 'cream', 'cream'], ['forest', 'forest', 'sun', 'cream'],
  ['brick', 'sky', 'brick', 'ink'], ['plum', 'plum', 'pink', 'cream'], ['cream', 'ink', 'sun', 'cream'], ['night', 'sun', 'night', 'night'],
  ['sun', 'teal', 'cream', 'cream'], ['ink', 'white', 'red', 'ink'], ['red', 'sun', 'red', 'ink'], ['ink', 'sky', 'white', 'ink'],
  ['forest', 'cream', 'forest', 'forest'], ['brick', 'brick', 'sun', 'cream'], ['teal', 'sea', 'white', 'ink'], ['night', 'orange', 'night', 'ink'],
];

type Row = [scene: string, face: Face, colors: number, places: string];
/** The first place of each row is the one the drawing was made for. The others share it, with their own sky and ribbon. A name that exists more than once comes with its state, so it only fits a race whose city we know. */
const ROWS: Row[] = [
  ['towers', 'plain', 11, 'Chicago|São Paulo|Frankfurt|Singapore|Santiago|Columbus|Rockford, IL|Kuala Lumpur|Bengaluru|Greater Noida|Noida|Katowice|Panama City, Panama|San Salvador, El Salvador|Curitiba|Leipzig|Zhuhai|Duisburg'],
  ['newyork', 'deco', 15, 'New York|New Jersey'],
  ['brooklyn', 'slab', 1, 'Brooklyn'],
  ['lighthouse', 'slab', 0, 'Boston|New England|Bar Harbor|Halifax|Augusta, ME|Montauk|Cape Cod|Portland, ME|Charlottetown|Porthtowan|Mölle|Sandusky, OH'],
  ['bell', 'slab', 1, 'Philadelphia|Macungie'],
  ['dome', 'roman', 3, 'Sacramento|Madison|Little Rock|Helsinki|Montgomery|Hartford|Salem, OR|Brasília|Fredericton'],
  ['obelisk', 'roman', 5, 'Washington|Arlington, VA|Buenos Aires'],
  ['goldengate', 'plain', 14, 'San Francisco|Stinson Beach|Oakland'],
  ['palms', 'round', 2, 'Los Angeles|Long Beach|La Quinta|Carlsbad|Oceanside|Palm Beach County|Cancun|Tampa|Southern California|Honolulu|Panama City Beach|Bermuda|San Jose|Naples|Málaga|San Juan, Puerto Rico|Manta, Ecuador|Barranquilla|Aracaju|Puerto Vallarta|San José del Cabo|Waialua|Langkawi|Lapu-Lapu|Colombo|Laoag|Davao City|Veracruz|Da Nang|Agadir'],
  ['wave', 'round', 10, 'Huntington Beach|Santa Cruz|Gold Coast|Mooloolaba|Virginia Beach|Myrtle Beach|Galveston|Newport|Waimea|Rimini|Mossel Bay|Gqeberha|Les Sables d’Olonne|Swansea|Hengchun|Punta del Este|Jesolo|Desaru|Florianópolis'],
  ['sailboat', 'round', 9, 'San Diego|Auckland|Cardiff|Weymouth|Geelong|Nice|Geneva|Annapolis|Lake George|Alcúdia|Calella|Newport Beach|Cervia|Cascais|Vilamoura|Knokke-Heist|Hoorn|Penghu|Alghero|Poreč|Umag|Busselton|Pylos|Cartagena'],
  ['vegas', 'round', 5, 'Las Vegas|Stateline|Reno'],
  ['cactus', 'west', 13, 'Phoenix|Tempe|Mesa|Fountain Hills|Mayer, AZ|Tucson|Scottsdale|El Paso|Palm Springs|Fruita, CO|Ruidoso, NM'],
  ['arch', 'west', 4, 'Moab|Springdale, UT|Hurricane, UT|St. George|Flagstaff|Death Valley|Sedona|Grand Canyon|Batopilas'],
  ['peaks', 'slab', 0, 'Denver|Colorado Springs|Boulder|Fort Carson|Calgary|Monterrey|Boise|Montana|Big Sky|Kaysville, UT|Interlaken|Grindelwald|Kranjska Gora|Bariloche|Red Deer|Garmisch-Partenkirchen|San Juan, Argentina'],
  ['summit', 'slab', 6, 'Leadville|Chamonix|Silverton|Cortina d’Ampezzo|Snowbird|Zermatt|Killington|Whistler|Morzine|Verbier|Crans-Montana|Kitzbühel|Ordino, Andorra|Vielha|Thredbo|Quito|Corte, France|Blue Mountains, ON|Bogotá'],
  ['aspens', 'slab', 1, 'Fort Collins|Steamboat Springs|Fairplay|Aspen|Vail|Park City|Breckenridge'],
  ['volcano', 'plain', 1, 'Mount St. Helens|Kailua-Kona|Taupō|Puebla|Puerto del Carmen|Near Seattle|Seattle|Monroe, WA|Gran Canaria|Pucón|Puerto Varas|Santa Cruz de Tenerife|Reykjavik'],
  ['lake', 'slab', 3, 'Minneapolis|Hugo, MN|Duluth|Huntsville, ON|Mont-Tremblant|Burlington|Lake Placid|Willamette Pass|Courtland, ON|Olympic Valley|Michigan|Poconos|Klagenfurt|Lake Elsinore|Thun, Switzerland|Zell am See|Rapperswil-Jona|Coeur d’Alene|Jönköping|Penrith, Australia|Erkner|Hokuto'],
  ['longhorn', 'west', 13, 'Austin|Waco|Fort Worth|Burnet, TX|Bandera|Little Elm|Dallas|San Antonio|Arlington'],
  ['guitar', 'west', 2, 'Nashville|Near Nashville|Memphis'],
  ['peach', 'round', 3, 'Atlanta|Fairburn|Augusta|Savannah|Fort Oglethorpe|Macon'],
  ['plains', 'west', 10, 'Lincoln|Attica, IN|Sterling, IL|Spring Grove, IL|Wichita|Topeka|Oklahoma|Kansas'],
  ['flags', 'plain', 9, 'Indianapolis|Daytona Beach|Charlotte Motor|Muncie, IN'],
  ['car', 'plain', 8, 'Detroit|Oxford, MI'],
  ['archbridge', 'plain', 6, 'Pittsburgh|Sydney|Newcastle|Brisbane|Chattanooga|Cincinnati|Near Cincinnati|Cologne Bridge|Portland Bridge|Louisville|Richland, WA|Richmond|Bilbao|Toledo, OH|Redding, CA|Maastricht|Baton Rouge'],
  ['rocket', 'plain', 1, 'Houston|Near Houston|The Woodlands|Cape Canaveral|Toulouse|Huntsville'],
  ['castle', 'roman', 5, 'Edinburgh|Tenby|Kalmar|Warsaw|Glasgow|Loudonville|Kraków|Bari|Inverness|Ljubljana|Helsingør|Tallinn|Caernarfon|Salzburg|Belgrade|Le Mont-Saint-Michel|Tours, France'],
  ['clocktower', 'roman', 0, 'London|Ottawa|Leeds'],
  ['eiffel', 'deco', 6, 'Paris|Lyon'],
  ['gate', 'roman', 7, 'Berlin|Madrid'],
  ['colosseum', 'roman', 13, 'Rome|Verona'],
  ['parthenon', 'roman', 14, 'Athens|Sparta, Greece'],
  ['windmill', 'slab', 4, 'Rotterdam|Holland|Solvang'],
  ['rowhouses', 'slab', 8, 'Amsterdam|Copenhagen|Stockholm|Riga|Bruges|Charleston|Mechelen|Gothenburg|Tromsø|Oslo|Colmar'],
  ['spires', 'roman', 0, 'Cologne|Prague|Vienna|Barcelona|Milan|Vitoria-Gasteiz|Basel|Florence|St. Pölten|Hradec Králové|Vichy|Aix-en-Provence|Le Puy-en-Velay'],
  ['torii', 'plain', 9, 'Tokyo|Nagoya|Kyoto'],
  ['palace', 'plain', 14, 'Seoul|Incheon|Osaka|Hanoi|Beijing|Goseong|Kaga, Japan'],
  ['temple', 'round', 13, 'Bangkok|Bali|Phuket|Chiang Mai|Betong|Mumbai'],
  ['lantern', 'round', 5, 'Taipei|Taichung|Kaohsiung'],
  ['dunes', 'roman', 14, 'Dubai|Abu Dhabi|Doha|Riyadh|Marrakesh|Marrakech|Ras Al Khaimah|Muscat|Salalah'],
  ['sugarloaf', 'round', 10, 'Rio de Janeiro'],
  ['tablemountain', 'plain', 4, 'Cape Town'],
  ['pyramid', 'slab', 13, 'Mexico City|Cozumel|Mérida|Lima, Peru'],
  ['agave', 'west', 7, 'Guadalajara|León|Tequila'],
  ['mapleleaf', 'slab', 9, 'Toronto|Montreal|Quebec|Winnipeg|Victoria|Mississauga'],
  ['bear', 'slab', 3, 'Big Bear|Big Bear Lake|Logan, UT|Polebridge|Yosemite|Altadena|Townsend, TN'],
  ['bison', 'west', 13, 'Buffalo|Sturgis|Great Falls|Bozeman|Fargo'],
  ['crab', 'round', 1, 'Baltimore|Cambridge, MD|Ocean City'],
  ['flamingo', 'deco', 5, 'Miami|Miami Beach|Key West'],
  ['orange', 'round', 2, 'Orlando|Valencia|Seville'],
  ['biplane', 'slab', 0, 'Dayton|Wilmington, NC|Kitty Hawk|Spring Lake, NC'],
  ['grapes', 'roman', 5, 'Napa|Santa Rosa|Corning|Sonoma|Bordeaux|Healdsburg|Radda in Chianti|Malaucène|Bad Schönborn|Remich'],
  ['whale', 'round', 11, 'Monterey|Carmel|Vancouver|Maui'],
  ['rose', 'deco', 3, 'Portland|Pasadena|Tyler'],
  ['crown', 'roman', 7, 'Near Charlotte|Charlotte|Queen Creek'],
  ['coveredbridge', 'slab', 1, 'West Windsor|Columbus, IN|Vermont|New Hampshire|Virginia|State College|Windham, OH|Mount Solon, VA'],
  ['derrick', 'west', 13, 'Tulsa|Oklahoma City|Midland'],
  ['tram', 'plain', 11, 'Lisbon|Melbourne|New Orleans|Porto'],
  ['bee', 'slab', 7, 'Manchester|Bolton|Salt Lake City|Orem'],
  ['anchor', 'slab', 0, 'Hamburg|Norfolk|Gdansk|Jacksonville|Cleveland'],
  ['junk', 'plain', 3, 'Hong Kong|Ha Long|Shanghai'],
  ['trumpet', 'deco', 1, 'Kansas City|St. Louis'],
  ['corn', 'slab', 3, 'Omaha|Des Moines|Iowa|Akron'],
  ['clover', 'roman', 12, 'Dublin|Cork|Galway|Belfast'],
  ['koala', 'round', 8, 'Port Macquarie|Adelaide'],
  ['reef', 'round', 2, 'Cairns|Bahamas'],
  ['acacia', 'slab', 13, 'Durban|Nairobi|Johannesburg|Kruger'],
  ['fern', 'plain', 11, 'Rotorua|Wellington|Christchurch|Queenstown|Valdivia, Chile|Paraty|Katoomba|George, South Africa|Taiping, Malaysia'],
  ['trail', 'slab', 5, 'Auburn|Raleigh|Eugene|Sylacauga|La Grange, WI'],
  ['road', 'slab', 0, 'Bakersfield'],
];

const letter = (ch: string) => ch.toLowerCase() !== ch.toUpperCase();
/** " new york " from "New York!", so whole words can be looked up */
const plain = (t: string) => ` ${[...t].map((ch) => (letter(ch) || /\d/.test(ch) ? ch.toLowerCase() : ' ')).join('').replace(/ +/g, ' ').trim()} `;

type Home = { row: Row; name: string; first: boolean };
const HOMES = new Map<string, Home>(ROWS.flatMap((row) => row[3].split('|').map((name, i) => [name.toLowerCase(), { row, name, first: !i }] as const)));
/** Long names first, so Virginia Beach is not taken for Virginia. Nice is too often just a word. */
const SAID = [...HOMES.values()].filter((h) => !/,|^Near |^Nice$/.test(h.name)).map((h) => ({ ...h, find: plain(h.name) })).sort((a, b) => b.find.length - a.find.length);

/** What the name of a race says about where it is, for a place nobody has drawn yet */
const HINTS: [words: RegExp, scene: string, face: Face][] = [
  [/lake|canoe|paddle/i, 'lake', 'slab'], [/beach|coast|shore|surf|ocean/i, 'wave', 'round'], [/light ?house|cape|island/i, 'lighthouse', 'slab'], [/harbou?r|marina|\bbay|sail/i, 'sailboat', 'round'],
  [/river|bridge|creek/i, 'archbridge', 'plain'], [/canyon|red rock/i, 'arch', 'west'], [/mountain|peak|\balp/i, 'peaks', 'slab'], [/summit|snow|ridge/i, 'summit', 'slab'], [/desert|cactus/i, 'cactus', 'west'],
  [/bear/i, 'bear', 'slab'], [/rose|flower|garden/i, 'rose', 'deco'], [/wine|vine/i, 'grapes', 'roman'], [/farm|prairie|field/i, 'plains', 'west'], [/castle|\bfort/i, 'castle', 'roman'], [/old town|village/i, 'rowhouses', 'slab'],
  [/palm|tropic|sunset/i, 'palms', 'round'], [/pine|wood|forest|trail/i, 'trail', 'slab'], [/king|queen|crown|royal/i, 'crown', 'roman'], [/capital|capitol/i, 'dome', 'roman'], [/\bcity|metro|urban|downtown/i, 'towers', 'plain'], [/\brock|music|country/i, 'guitar', 'west'],
];
const OTHERS: Record<RaceType, string> = { hyrox: 'weights', marathon: 'road', half: 'road', full: 'threesports', mid: 'threesports', obstacle: 'wall', ultra: 'trail' };

/** Words that say what kind of race it is, and names of race brands. These medals are our own, so no brand is ever on them. */
const NOT_A_PLACE = /\b(hyrox|iron ?man|70\.3|140\.6|spartan|tough mudder|savage|rock ?[’'&n]*(?:and)? ?[’'n]* ?roll|half|full|marathon|triathlon|tri|ultra|trail|run|race|relay|classic|international|the|\d+ ?km?|\d+ ?miles?|\d+ ?miler|miles?|miler|series|sprint|super|beast|trifecta|world|championships?|finals?|open|city of)\b/gi;
function wordsIn(name: string) {
  const left = [...name.replace(NOT_A_PLACE, ' ')].map((ch) => (letter(ch) || /[\d.&'’\- ]/.test(ch) ? ch : ' ')).join('').replace(/\s+/g, ' ').replace(/^[-&.’' ]+|[-&.’' ]+$/g, '');
  if (left.length <= 18) return left;
  const cut = left.lastIndexOf(' ', 18);
  return left.slice(0, cut > 6 ? cut : 18);
}

export type Look = { scene: string; sky: Ink; plate: Ink; cloth: Ink; stripe: Ink; print: Ink; /** Which way the ribbon is striped */ weave: number; face: Face; words: string };
const hash = (t: string) => [...t].reduce((n, ch) => (n * 33 + ch.charCodeAt(0)) % 100003, 11);
const turn = (n: number, of: number) => ((n % of) + of) % of;

/** Where the races in the app are held, by name, for medals of friends that only come with a name */
const KNOWN = new Map(RACES.flatMap((r) => [r.name, r.real?.name ?? r.name].map((name) => [name.toLowerCase(), r.city] as const)));

/** How the medal of a race looks. The same race looks the same everywhere in the app, and gets a new sky and ribbon each year, like the real ones. */
export function lookOf(race: { type: RaceType; name: string; date: string; /** Without it, the name has to say where it is. */ city?: string }): Look {
  const known = KNOWN.get(race.name.trim().toLowerCase()), place = race.city ?? known ?? '', city = place.toLowerCase(), short = city.split(',')[0], heard = plain(race.name);
  // A race somebody added goes by its own name first, and by the nearest city only when the name says nothing.
  const named = known ? undefined : SAID.find((h) => heard.includes(h.find)), hint = known || named ? undefined : HINTS.find(([words]) => words.test(race.name));
  const home = named ?? HOMES.get(city) ?? HOMES.get(short) ?? HOMES.get(short.replace(/^near /, '')), near = place.split(',')[0].replace(/^Near /, '');
  const said = named?.name.split(',')[0] ?? (known ? near : wordsIn(race.name) || near);
  const scene = hint?.[1] ?? home?.row[0] ?? OTHERS[race.type], fancy = hint?.[2] ?? home?.row[1] ?? 'slab';
  // The narrow letters know the most accents, and fit long names.
  const best = spell('plain', said), wanted = spell(fancy, said).length < best.length || best.length > 11 ? 'plain' : fancy, words = spell(wanted, said) || 'FINISHER';
  const own = hash(words), year = Number(race.date.slice(0, 4)) - 2027, first = home?.first && plain(said) === plain(home.name);
  const skies = [SCENES[scene].sky, ...(SKIES[scene] ?? []).filter((x) => x !== SCENES[scene].sky)], sky = skies[turn(year + (first ? 0 : own), skies.length)];
  const [plate, cloth, stripe, print] = COLORS[turn((home?.row[2] ?? 0) + (first ? 0 : own) + year * 5, COLORS.length)];
  return { scene, sky, plate: plate === sky ? 'ink' : plate, cloth, stripe, print, weave: turn(own + year, 3), face: wanted, words };
}

/** Is there a drawing for this place? A test checks it for every race in the app. */
export const drawn = (city: string) => HOMES.has(city.toLowerCase()) || HOMES.has(city.toLowerCase().split(',')[0].replace(/^near /, ''));
