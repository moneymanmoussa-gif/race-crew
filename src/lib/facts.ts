import { CONDITIONS } from './conditions';
import type { Race, Units } from './types';

export type Course = 'Flat' | 'Rolling' | 'Hilly' | 'Downhill';
const list = (course: Course, ids: string): [string, Course][] => ids.split(' ').map((id) => [id, course]);
// What each road course is known for. General knowledge, so check it with someone who has run it before launch.
export const COURSES: Record<string, Course> = Object.fromEntries([
  ...list('Flat', 'ma-wdw ma-hou ma-mia ma-sur ma-myr ma-tyo ma-bar ma-sha ma-rot ma-vie ma-lon ma-eug ma-cop ma-buf ma-ber ma-lbc ma-chi ma-cmh ma-tor ma-ams ma-sev ma-osa ma-seo ma-man ma-ham ma-pra ma-cle ma-ott ma-edi ma-rio ma-gol ma-san ma-bue ma-mel ma-fra ma-ind ma-ftw'),
  ...list('Rolling', 'ma-lax ma-rom ma-par ma-cpt ma-sto ma-dul ma-air ma-por ma-det ma-twi ma-dub ma-mcm ma-nyc ma-ric ma-phl ma-cim ma-hon ma-okc ma-lin ma-van ma-cal ma-bur ma-mex ma-mtl ma-des ma-akl ma-chk'),
  ...list('Hilly', 'ma-aus ma-atl ma-lit ma-bos ma-bsu ma-fly ma-pit ma-sfo ma-syd ma-bal ma-kan ma-ath ma-mad ma-hfx ma-mdi'),
  ...list('Downhill', 'ma-mes ma-col ma-stg ma-win ha-slc'),
  ...list('Flat', 'ha-dis ha-hou ha-mia ha-sur ha-las ha-cmh ha-ind ha-chi ha-sjo ha-sav ha-pri ha-lis ha-pra ha-ber ha-cop ha-dcu ha-cdf ha-val'),
  ...list('Rolling', 'ha-phx ha-car ha-zio ha-was ha-nyc ha-den ha-bro ha-san ha-nap ha-gnr ha-air ha-smo ha-mry'),
  ...list('Hilly', 'ha-nas ha-fly ha-akr ha-kan ha-atl ha-gol'),
  ...list('Flat', 'ma-dxb ma-lou ma-mrk ma-mil ma-glc ma-fre ma-far ma-cns ma-waw ma-lju ma-flo ma-val ma-shg'),
  ...list('Rolling', 'ma-mum ma-kyo ma-cow ma-nvl ma-mis ma-bel ma-tos ma-bri ma-ork ma-tro ma-rey ma-osl ma-loc ma-har ma-pei ma-opo ma-dal'),
  ...list('Hilly', 'ma-hkg ma-slc ma-jun'),
  ...list('Flat', 'ha-rak ha-bcn ha-rig ha-bog'),
  ...list('Rolling', 'ha-npl ha-par ha-got ha-sto'),
  ...list('Hilly', 'ha-two'),
]);
export const courseOf = (race: Race): Course | undefined => COURSES[race.id];

const c = (f: number) => Math.round((f - 32) / 1.8);
/** The numbers people ask about a race: weather, rain, height and hills. Empty for races people added themselves. */
export function raceFacts(race: Race, units: Units): { value: string; label: string }[] {
  if (race.type === 'hyrox' && !race.id.startsWith('added-')) return [{ value: '8 km', label: 'Total running' }, { value: '8', label: 'Stations' }, { value: 'Indoors', label: 'Any weather' }];
  const course = courseOf(race), at = CONDITIONS[race.id], out: { value: string; label: string }[] = [];
  if (at) {
    const [low, high, wet, feet] = at;
    out.push({ value: units === 'mi' ? `${low}° to ${high}°F` : `${c(low)}° to ${c(high)}°C`, label: 'Usual low and high' }, { value: `${wet}%`, label: 'Chance of rain' });
    if (feet >= 1000) out.push({ value: units === 'mi' ? `${feet.toLocaleString('en-US')} ft` : `${(Math.round(feet * 0.03048) * 10).toLocaleString('en-US')} m`, label: 'Altitude' });
  }
  if (course) out.push({ value: course, label: 'Course' });
  return out;
}
