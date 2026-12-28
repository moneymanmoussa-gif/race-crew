import type { RaceType } from './types';

export type GearItem = {
  /** Short id, shared with the server. Same letters rule as app.gear_picks.slot */
  slot: string;
  name: string;
  /** What to look for */
  look: string;
  /** Products that independent reviews picked. Sources and dates are in docs/gear-sources.md. Empty when we found no solid test. */
  picks: string[];
};

const RACE_SHOES = ['Nike Alphafly 3', 'ASICS Metaspeed Sky Tokyo', 'adidas Adizero Adios Pro 4', 'New Balance SC Elite v5'];
const DAILY_SHOES = ['ASICS Novablast 6', 'Brooks Glycerin 23', 'Saucony Ride 19'];
const GELS = ['Maurten Gel 100', 'SiS Beta Fuel', 'GU Energy Gel'];
const TRI_SHOES = ['Nike Vaporfly 4', 'Nike Alphafly 3', 'ASICS Metaspeed Sky Tokyo'];
const WETSUITS = ['Zone3 Aspire', 'Orca Athlex Flex', 'Blueseventy Fusion'];
const BIKE: GearItem = { slot: 'bike', name: 'Road or tri bike, serviced', look: 'Fit beats price. Get it serviced two weeks out, then ride it again before race day.', picks: [] };
const HELMET: GearItem = { slot: 'helmet', name: 'Helmet', look: 'It must be safety approved and undamaged. Buckle it before you touch the bike.', picks: [] };

export const GEAR: Record<RaceType, GearItem[]> = {
  hyrox: [
    { slot: 'shoes', name: 'Shoes with grip for the sled', look: 'Grippy rubber for the sled and a stable base for lunges and wall balls, but light enough for 8 km of running.', picks: ['Saucony Endorphin Pro 5', 'PUMA Deviate NITRO Elite', 'PUMA Velocity NITRO 4', 'HOKA Mach 6'] },
    { slot: 'shorts', name: 'Shorts or tights you can lunge in', look: 'Nothing that rides up or slides down over 100 m of lunges. Test them with a sandbag.', picks: [] },
    { slot: 'chalk', name: 'Grip chalk (check venue rules)', look: 'For the farmers carry and the sled pull. Liquid chalk makes less mess.', picks: [] },
    { slot: 'knees', name: 'Knee sleeves', look: 'Padding for the lunges and burpees. Snug, but easy to run in.', picks: [] },
    { slot: 'fuel', name: 'Carb drink for the start area', look: 'Something you already train with, finished about 15 minutes before your wave.', picks: ['Maurten Gel 100', 'SiS Beta Fuel'] },
  ],
  marathon: [
    { slot: 'shoes', name: 'Race shoes, worn in for 30+ miles', look: 'Light and springy with a plate. Try before you buy: fit matters more than the ranking.', picks: RACE_SHOES },
    { slot: 'long-shoes', name: 'Long-run shoes', look: 'Soft and hard-wearing. These take most of your training miles.', picks: DAILY_SHOES },
    { slot: 'fuel', name: 'Gels, one for every 30 minutes', look: 'Practise with the same gel on every long run. Nothing new on race day.', picks: GELS },
    { slot: 'balm', name: 'Anti-chafe balm', look: 'Feet, thighs, underarms and anywhere a strap or seam rubs.', picks: [] },
    { slot: 'belt', name: 'Belt or shorts that hold gels', look: 'Fill it and run 5 miles. If it bounces, keep looking.', picks: [] },
    { slot: 'layer', name: 'Throwaway layer for the start', look: 'An old sweatshirt you can leave behind. Many races donate them.', picks: [] },
  ],
  half: [
    { slot: 'shoes', name: 'Race shoes, worn in', look: 'Plated shoes feel fast over 13.1. A soft daily shoe is just as good for a first half.', picks: ['Nike Alphafly 3', 'Saucony Endorphin Speed 4', 'ASICS Novablast 6'] },
    { slot: 'fuel', name: 'Two or three gels', look: 'One about every 30 to 40 minutes. Practise on long runs.', picks: GELS },
    { slot: 'balm', name: 'Anti-chafe balm', look: 'Feet, thighs, underarms and anywhere a strap or seam rubs.', picks: [] },
    { slot: 'watch', name: 'Running watch', look: 'Clear pace on the screen and enough battery. Any basic GPS watch will do.', picks: [] },
  ],
  full: [
    { slot: 'wetsuit', name: 'Wetsuit (check water temperature rules)', look: 'Tight with no gaps at the neck and lower back, but easy at the shoulders. Swim in it before race day.', picks: WETSUITS },
    { slot: 'goggles', name: 'Goggles and a spare pair', look: 'A seal that suits your face. Tinted for sun, clear for a grey morning.', picks: [] },
    BIKE,
    HELMET,
    { slot: 'repair', name: 'Spare tubes, levers, pump', look: 'Practise changing a tube at home until it takes under 5 minutes.', picks: [] },
    { slot: 'fuel', name: 'Food for the bike', look: 'This race is won on eating. Work out how much per hour and rehearse it on long rides.', picks: ['SiS Beta Fuel', 'Maurten Gel 100'] },
    { slot: 'belt', name: 'Race belt', look: 'Turns your number from back to front in one move, with no pins.', picks: [] },
    { slot: 'shoes', name: 'Run shoes with quick laces', look: 'Cushion matters more than speed after 112 miles. Swap in elastic laces.', picks: TRI_SHOES },
  ],
  mid: [
    { slot: 'wetsuit', name: 'Wetsuit (check water temperature rules)', look: 'Tight with no gaps at the neck and lower back, but easy at the shoulders. Swim in it before race day.', picks: WETSUITS },
    { slot: 'goggles', name: 'Goggles', look: 'A seal that suits your face. Tinted for sun, clear for a grey morning.', picks: [] },
    BIKE,
    HELMET,
    { slot: 'repair', name: 'Spare tube, levers, pump', look: 'Practise changing a tube at home until it takes under 5 minutes.', picks: [] },
    { slot: 'shoes', name: 'Run shoes with quick laces', look: 'Easy to pull on with wet feet. Swap in elastic laces.', picks: TRI_SHOES },
  ],
  obstacle: [
    { slot: 'shoes', name: 'Trail shoes that drain', look: 'Deep lugs for mud, and mesh that lets water out. Waterproof shoes stay full.', picks: ['Salomon Speedcross 6', 'Altra Lone Peak 9', 'Nike Zegama 2'] },
    { slot: 'socks', name: 'Long socks for the rope climb', look: 'Over the calf, thin and quick to dry. They save your shins from rope burn.', picks: [] },
    { slot: 'top', name: 'Quick-dry top, no cotton', look: 'Close fitting, so nothing snags on wire or walls.', picks: [] },
    { slot: 'vest', name: 'Hydration vest for the 21K', look: 'Slim enough to crawl in. Skip it for the 5K and 10K.', picks: ['Salomon ADV Skin 12'] },
    { slot: 'change', name: 'Dry change of clothes', look: 'Towel, warm top, spare shoes and a bin bag for the muddy ones.', picks: [] },
  ],
  ultra: [
    { slot: 'shoes', name: 'Trail shoes, half a size up', look: 'Feet swell over the hours. Look for cushion you still like after a long day.', picks: ['HOKA Speedgoat 7', 'Saucony Peregrine 16', 'HOKA Stinson 8'] },
    { slot: 'vest', name: 'Hydration vest', look: 'Load it with race weight and run downhill. It should not bounce or rub.', picks: ['Salomon ADV Skin 12', 'Ultimate Direction Ultra Vest 6.0'] },
    { slot: 'light', name: 'Headlamp and spare battery', look: 'Check how long it lasts on the setting you actually run with, not the best case.', picks: ['Petzl Nao RL', 'Petzl Iko Core', 'Black Diamond Distance 1500'] },
    { slot: 'jacket', name: 'Rain jacket', look: 'Taped seams and a hood. Mountain weather turns fast, and some races check for it.', picks: [] },
    { slot: 'feet', name: 'Foot care kit', look: 'Tape, blister patches, lube and spare socks. Stop and fix a hot spot early.', picks: [] },
    { slot: 'bags', name: 'Drop bags, labelled', look: 'Shoes, socks, light, warm layer and your favourite food, one bag per stop.', picks: [] },
  ],
};

/** One thing to pack or plan for at each race. */
export const TIPS: Record<string, string> = {
  'hx-chi': 'February in Chicago is freezing outside and warm inside. Wear old layers to the venue and race light.',
  'hx-phx': 'The desert air is dry, even indoors. Start drinking the day before and bring a bottle for the warm-up.',
  'hx-las': 'Dry air and long walks through big venues. Bring a bottle and keep your race shoes in your bag until the warm-up.',
  'hx-mia': 'Miami is humid. Pack a spare shirt and socks, and dry your hands before the sled pull.',
  'hx-san': 'Mild weather, so pack light. Put your effort into shoes that grip the sled.',
  'hx-pdx': 'May can be wet in Portland. Walk in wearing other shoes so your race pair starts dry.',
  'hx-pue': 'Puebla sits at about 7,000 feet. Arrive early if you can, and run the first two laps slower than you want to.',
  'ma-aus': 'Hilly early miles and weather that can be 35 or 70 degrees. Pack for both and decide that morning.',
  'ma-lax': 'It can warm up fast here. Light colours, sunscreen and a cap you can pour water on.',
  'ma-tyo': 'Early March is cold on the start line. Gloves and an old layer help, and check the race’s rules on what you can carry.',
  'ma-bos': 'A long wait in Hopkinton, then downhill miles before the Newton hills. Warm layers to throw away, and shoes that protect your quads.',
  'ma-lon': 'April can be cold, wet or warm. A bin bag keeps you dry in the start pens.',
  'ma-cpt': 'Wind is the wild card. Pick a close-fitting top and hide in a group.',
  'ma-dul': 'The lake can bring fog, wind or humid heat in June. Bring one cool-day and one hot-day kit.',
  'ma-syd': 'A hilly course for a big marathon. Choose shoes you trust downhill and on corners.',
  'ma-ber': 'Flat and fast, so this is the one for your quickest shoes. Take your own gels.',
  'ma-chi': 'Flat but open to the wind. Arm sleeves are easy to peel off if the day warms up.',
  'ma-mcm': 'The climbs come early and the bridge is exposed. Pace the first miles and keep a gel for late on.',
  'ma-nyc': 'You can wait hours on Staten Island, then cross windy bridges. Bring warm throwaway layers and something to sit on.',
  'ha-car': 'Cool coastal air and rolling hills. A light layer for the start is plenty.',
  'ha-zio': 'Canyon mornings in February are close to freezing. Gloves and a hat to start.',
  'ha-den': 'You are a mile up. If you live lower, start slower and drink more than usual.',
  'tr-tex': 'Hot and humid, and the lake can be too warm for a wetsuit. Practise a swim without one and plan extra salt.',
  'tr-jax': 'Florida in May is hot and sticky. Light kit, lots of fluid on the bike and ice on the run.',
  'tr-lak': 'A mountain bike course. Fit easy climbing gears and bring a layer for the cold descents.',
  'tr-sac': 'The bike is flat and often windy. Get comfortable holding one position for hours.',
  'tr-tul': 'October can swing from cool to hot. Pack arm warmers and a cap.',
  'tr-laq': 'The lake is cold in December. A neoprene cap under your race cap and ear plugs make the swim much nicer.',
  'ob-atl': 'March mud here is cold and sticky. Deep lugs, and dry clothes in the car.',
  'ob-sjc': 'Steep, dry hills. Good downhill grip beats mud lugs.',
  'ob-big': 'Ski slopes near 7,000 feet. Expect to hike, and bring a windproof layer for the top.',
  'ob-cos': 'High, dry and sunny. Sunscreen, extra water and a calm first climb.',
  'ul-bla': 'Rocky desert trail with cold mornings and hot afternoons. Tough soles, a buff for dust and a warm layer for the start.',
  'ul-wes': 'Possible snow up high, then canyons that can pass 100 degrees. Ice bandana, sun sleeves and a second pair of shoes.',
  'ul-har': 'Most of it is above 10,000 feet with summer storms. A real rain jacket, warm gloves and poles.',
  'ul-lea': 'It starts at 4 am, two miles up. Headlamp, gloves and a warm layer to start, and again for the night.',
};
