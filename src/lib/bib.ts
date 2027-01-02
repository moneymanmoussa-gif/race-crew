import { shortName } from './new-race';
import { TYPES, type Race } from './types';

/** Brands people type in front of the name of a race they add. Without them the place fits on the bib. */
const FRONT: Partial<Record<Race['type'], RegExp>> = { hyrox: /^HYROX +(?=\S)/i, full: /^IRONMAN +(?!70\.3)(?=\S)/i, mid: /^IRONMAN 70\.3 +(?=\S)/i, obstacle: /^(Spartan( Race)?|Tough Mudder) +(?=\S)/i };

/** What a race bib says: the kind of race over its short name, like "Hybrid" over "Chicago". */
export function bibOf(r: Pick<Race, 'type' | 'name' | 'label' | 'real'>): { top: string; title: string; width: number } {
  const top = TYPES[r.type].short, rest = r.name.replace(FRONT[r.type] ?? '', '');
  // The top says the kind already, so our own short names don't have to: "Nice Half Tri" is "Nice" here.
  const title = r.real ? r.label.replace(new RegExp(`^${top} | ${top}$`, 'i'), '') : rest === r.name ? r.label : shortName(rest);
  return { top, title, width: Math.max(66, title.length * 8.6 + 18, top.length * 7.4 + 32) };
}
