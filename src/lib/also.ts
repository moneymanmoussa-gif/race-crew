import type { Race } from './types';

/**
 * Races put on under a company's brand have a plain name in the app: where it is, and what kind of race. People still type
 * the name they know, so these words help the search find it. They are never shown, on any screen.
 */
const ALSO: [words: string, fits: (r: Race) => boolean][] = [
  ['hyrox', (r) => r.id.startsWith('hx-')],
  ['ironman iron man', (r) => r.id.startsWith('tr-')],
  ['70.3', (r) => r.id.startsWith('tr-') && r.type === 'mid'],
  ['140.6', (r) => r.id.startsWith('tr-') && r.type === 'full'],
  ['spartan', (r) => r.site === 'spartan.com'],
  ['tough mudder', (r) => r.site === 'toughmudder.com'],
  ['rock n roll and & ’n’ \'n\'', (r) => r.site === 'runrocknroll.com'],
  ['walt disney world princess rundisney', (r) => r.site === 'rundisney.com'],
  // An older copy on the phone may have a race without a site.
  ['utmb', (r) => !!r.site?.endsWith('utmb.world')],
  ['eagleman', (r) => r.id === 'tr-eag'],
  ['musselman', (r) => r.id === 'tr-mus'],
  ['dodger', (r) => r.id === 'ob-lad'],
  ['raymond james', (r) => r.id === 'ob-tam'],
];
export const alsoTyped = (r: Race) => ALSO.filter(([, fits]) => fits(r)).map(([words]) => words).join(' ');

/** Brands that never show in the app. The tests look for them in everything people can read. */
export const BRANDS = /hyrox|iron ?man|\b70\.3|140\.6|spartan|mudder|rock.{0,4}n.{0,3} ?roll|disney|\butmb\b|strava/i;

/** Events people know by the name in front. The races we list never have it, so a bib only shows it when someone typed it in the name of a race they added. */
export const FRONT: Partial<Record<Race['type'], RegExp>> = { hyrox: /^(HYROX) +(?=\S)/i, full: /^(IRONMAN) +(?!70\.3)(?=\S)/i, mid: /^(IRONMAN 70\.3) +(?=\S)/i };
/** The same names in the short name on the map */
export const FRONT_LABEL = /^HYROX\s+|^IRONMAN(\s+70\.3)?(\s+|$)|^70\.3\s+|\s+70\.3$/i;
