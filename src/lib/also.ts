import type { Race } from './types';

/**
 * Some companies guard the brand on their races closely, so the app calls those races by a plain name of its own: where it is, and
 * what kind of race. `races.ts` keeps the name their organizer uses and this turns it into the plain one, so a race that is added
 * there needs nothing more. People can type the name they know to find it, and see it once, in the small print of its page.
 */
const KINDS: [brand: RegExp, kind: string, short?: string][] = [
  [/^HYROX /, 'Hybrid Race'],
  [/^IRONMAN 70\.3 /, 'Half Triathlon', 'Half Tri'],
  [/^IRONMAN /, 'Full Triathlon'],
  [/^Spartan /, 'Obstacle Race'],
  [/^Tough Mudder /, 'Mud Run', 'Mud Run'],
  [/^Rock ’n’ Roll /, 'Half Marathon'],
];

/** Races where the rest of the name is a brand as well, or does not say where it is */
const OWN: Record<string, [name: string, label: string]> = {
  'hx-wch': ['Hybrid Race World Championships', 'Hybrid Worlds'],
  'tr-kon': ['Kona Triathlon World Championship', 'Kona'],
  'tr-wch': ['Half Triathlon World Championship', 'Half Tri Worlds'],
  'tr-eag': ['Cambridge Half Triathlon', 'Cambridge'],
  'tr-mus': ['Geneva Half Triathlon', 'Geneva'],
  'tr-nic': ['Nice Full Triathlon', 'Nice'],
  'ob-spa': ['Sparta Obstacle Race World Championship', 'Sparta'],
  'ob-lad': ['LA Stadium Obstacle Race', 'LA Stadium'],
  'ob-tam': ['Tampa Stadium Obstacle Race', 'Tampa'],
  'ob-tla': ['Los Angeles Mud Run', 'LA Mud Run'],
  'ha-phx': ['Tempe Half Marathon', 'Tempe'],
  // There is another half marathon in San Diego.
  'ha-san': ['San Diego June Half Marathon', 'San Diego'],
  'ma-wdw': ['Orlando Theme Park Marathon', 'Theme Park'],
  'ha-dis': ['Orlando Theme Park Half Marathon', 'Theme Park Half'],
  'ha-pri': ['Orlando February Half Marathon', 'Orlando'],
  'ul-utm': ['Mont-Blanc Mountain Ultra', 'Mont-Blanc'],
};

/** A race under its plain name. Everything with the brand in it moves to `real`, so no screen shows it by mistake. Any other race stays as it is. */
export function plainly(r: Race): Race {
  const own = OWN[r.id], [brand, kind, short] = KINDS.find(([says]) => says.test(r.name)) ?? [];
  const real = { name: r.name, site: r.site };
  if (own) return { ...r, name: own[0], label: own[1], site: '', real };
  if (!brand) return r;
  // The short name is the place. It says the kind too where the organizer's does, because that place has more than one race.
  const place = r.label.replace(/^TM | 70\.3$/, ''), both = `${place} ${short}`;
  return { ...r, name: `${r.name.replace(brand, '')} ${kind}`, label: place !== r.label && both.length <= 16 ? both : place, site: '', real };
}

/** Other ways people write the names their organizers use */
const WAYS: [says: RegExp, words: string][] = [[/^IRONMAN/, 'iron man'], [/^IRONMAN (?!70)/, '140.6'], [/^Rock/, 'and &'], [/Disney/, 'rundisney']];
/** What someone may type to find a race with a plain name. Only for looking it up, never to show. */
export const alsoTyped = (r: Pick<Race, 'real'>) => (r.real ? [r.real.name, ...WAYS.flatMap(([says, words]) => (says.test(r.real!.name) ? [words] : []))].join(' ') : '');
