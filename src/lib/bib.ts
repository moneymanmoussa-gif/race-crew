import { shortName } from './new-race';
import { TYPES, type Race } from './types';

/** Events people know by the name in front. It is only ever shown as part of the name of a real event, never for a kind of race. */
const KNOWN: Partial<Record<Race['type'], RegExp>> = { hyrox: /^(HYROX) +(?=\S)/i, full: /^(IRONMAN) +(?!70\.3)(?=\S)/i, mid: /^(IRONMAN 70\.3) +(?=\S)/i };

/** What a race bib says: "HYROX" over "Chicago" when the event is called that, or else the kind of race over its short name. */
export function bibOf(r: Pick<Race, 'type' | 'name' | 'label'>): { top: string; title: string; width: number } {
  const front = KNOWN[r.type]?.exec(r.name), rest = front ? r.name.slice(front[0].length).trim() : '';
  const own = r.label.replace(/^HYROX\s+|^IRONMAN(\s+70\.3)?(\s+|$)|^70\.3\s+|\s+70\.3$/i, '').trim();
  // A race somebody added has a short name cut from its whole name, so the front may have pushed the place out.
  const title = !front ? r.label : r.name.toLowerCase().startsWith(r.label.toLowerCase()) ? shortName(rest) : own || shortName(rest);
  const top = front ? front[1].toUpperCase() : TYPES[r.type].short;
  return { top, title, width: Math.max(66, title.length * 8.6 + 18, top.length * 7.4 + 32) };
}
