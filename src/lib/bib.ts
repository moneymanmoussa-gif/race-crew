import { FRONT, FRONT_LABEL } from './also';
import { shortName } from './new-race';
import { TYPES, type Race } from './types';

/** What a race bib says: "Hybrid" over "Chicago", the kind of race over its short name. A race somebody added under a name that starts with a known event gets that name on top. */
export function bibOf(r: Pick<Race, 'type' | 'name' | 'label'>): { top: string; title: string; width: number } {
  const front = FRONT[r.type]?.exec(r.name), rest = front ? r.name.slice(front[0].length).trim() : '';
  const own = r.label.replace(FRONT_LABEL, '').trim();
  // A race somebody added has a short name cut from its whole name, so the front may have pushed the place out.
  const title = !front ? r.label : r.name.toLowerCase().startsWith(r.label.toLowerCase()) ? shortName(rest) : own || shortName(rest);
  const top = front ? front[1].toUpperCase() : TYPES[r.type].short;
  return { top, title, width: Math.max(66, title.length * 8.6 + 18, top.length * 7.4 + 32) };
}
