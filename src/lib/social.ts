import { cityLabel, findClub } from './club';
import { dateRange, parse, timeAgo } from './dates';
import { GEAR } from './gear';
import { article, clock, RANKS } from './medals';
import { planWeek } from './plan';
import { inUnits } from './sessions';
import { MEASURES, scoreText } from './challenge';
import { findPerson, findRace, firstName, levelOn, listNames, ME } from './select';
import { commentsOn } from './together';
import { EXTRAS, felt, headline, via } from './workout';
import { LEVELS, TYPES, type Act, type ExtraKind, type Level, type Measure, type Medal, type Nudged, type Race, type RaceType, type Rank, type State, type Units } from './types';

export const slotName = (type: RaceType, slot: string) => GEAR[type].find((g) => g.slot === slot)?.name ?? 'Gear';

/** Join the parts of a line and start it with a capital. */
const dots = (parts: (string | false | null | undefined)[]) => { const t = parts.filter(Boolean).join(' · '); return t.charAt(0).toUpperCase() + t.slice(1); };

const VERBS = ['', 'committed to', 'registered for', 'finished'];

/** Put an item from the friends feed into words. Null when it is about something no longer in the app. */
export function describe(s: State, act: Act): { title: string; sub: string; note?: string } | null {
  const person = findPerson(s, act.who);
  if (!person) return null;
  const who = firstName(person);
  const when = timeAgo(act.at);
  const [kind, a, b, ...rest] = act.item.split('|');
  if (kind === 'gear') {
    const type = a as RaceType;
    return TYPES[type] ? { title: `${who} ${person.id === ME ? 'use' : 'uses'} ${rest.join('|')}`, sub: `${TYPES[type].name} gear · ${when}` } : null;
  }
  if (kind === 'medal') {
    const type = a as RaceType, name = rest.join('|');
    const medal = person.medals.find((m) => m.type === type && m.name === name);
    return TYPES[type] && RANKS[Number(b)] ? { title: `${who} earned ${article(Number(b))} medal at ${name}`, sub: [clock(medal?.secs), when].filter(Boolean).join(' · ') } : null;
  }
  if (kind === 'extra') {
    const title = act.log && EXTRAS[b as ExtraKind] && headline(who, EXTRAS[b as ExtraKind], act.log, s.units);
    return title ? { title, sub: dots([felt(act.log!), via(act.log), when]), note: act.log!.note ?? undefined } : null;
  }
  if (kind === 'win') {
    const measure = MEASURES[b as Measure];
    return measure ? { title: `${who} won a challenge`, sub: dots([measure.name(s.units), scoreText(b as Measure, Number(rest[0]), s.units), when]) } : null;
  }
  if (kind === 'club') {
    const club = findClub(a);
    return club ? { title: `${who} ${person.id === ME ? 'run' : 'runs'} with ${club.name}`, sub: `Run club in ${cityLabel(club.city)} · ${when}` } : null;
  }
  const race = findRace(s, a);
  if (!race) return null;
  if (kind === 'race') return { title: `${who} ${VERBS[Number(b)]} ${race.name}`, sub: `${dateRange(race)} · ${when}` };
  const session = planWeek(race, levelOn(person, race.id), parse(b)).sessions[Number(rest[0])];
  if (!session) return null;
  const line = act.log && headline(who, session.title, act.log, s.units);
  return {
    title: line || `${who} checked off ${session.title}`,
    sub: dots([line && !line.includes(session.title) && session.title, act.log && felt(act.log), via(act.log), race.name, when]),
    note: act.log?.note ?? undefined,
  };
}

/** The medal something in the feed is about, to show with it. */
export function medalOf(s: State, act: Act): (Pick<Medal, 'type' | 'name' | 'date' | 'secs' | 'rank'> & { id?: string }) | null {
  const [kind, type, rank, ...rest] = act.item.split('|') as ['medal', RaceType, string, ...string[]], name = rest.join('|');
  if (kind !== 'medal' || !TYPES[type] || !RANKS[Number(rank)]) return null;
  const known = findPerson(s, act.who)?.medals.find((m) => m.type === type && m.name === name);
  return { id: known?.id, type, name, date: known?.date ?? act.at.slice(0, 10), secs: known?.secs ?? null, rank: Number(rank) as Rank };
}

/** What a nudge can say. The server only stores the number, so keep the order and add new ones at the end. */
export const NUDGES = ['Time to get a session in', 'I’m training today. Join me?', 'You’re close to your goal. Finish it', 'We miss you out there. Start small'] as const;

/** "Maya did Long run after your nudge", or null while we wait. */
export function nudgeWorked(s: State, n: Nudged) {
  const person = findPerson(s, n.to), race = findRace(s, n.race);
  if (!n.did || !person || !race) return null;
  const [week, i] = n.did.split('|');
  const session = planWeek(race, levelOn(person, race.id), parse(week)).sessions[Number(i)];
  return `${firstName(person)} did ${session ? session.title : 'a session'} after your nudge`;
}

/** Something short to say with one tap. Nothing once I have written, or when nobody has written to me. */
export function quickLines(s: State, act: Act): string[] {
  const said = commentsOn(s, act), [kind, race, stage] = act.item.split('|');
  if (act.who === ME) return said.length && said.at(-1)!.who !== ME ? ['Thank you!', 'Your turn next'] : [];
  if (said.some((k) => k.who === ME)) return [];
  if (kind === 'medal' || kind === 'win' || (kind === 'race' && stage === '3')) return ['Congratulations!', 'So well earned', 'Tell me everything'];
  if (kind === 'race') return ['Let’s go!', 'You’ve got this', ...((s.mine[race]?.stage ?? 0) > 0 ? ['See you there'] : [])];
  if (kind === 'gear') return ['Good pick', 'Worth it?'];
  if (kind === 'club') return ['Sounds fun', 'Save me a spot'];
  return ['Nice work!', 'So strong', 'Keep it up'];
}

export const fivesLine = (s: State, act: Act) => {
  const names = act.fives.flatMap((id) => { const p = findPerson(s, id); return p ? [p.id === ME ? 'you' : firstName(p)] : []; });
  return names.length ? `High five from ${listNames(names)}` : '';
};

/** This week's plan as a plain message, for friends who do not have the app yet. */
export function planMessage(race: Race, level: Level, code: string, units: Units) {
  const week = planWeek(race, level);
  return [
    `Train for ${race.name} with me? ${dateRange(race)}, ${race.city}.`,
    `This week, ${LEVELS[level].toLowerCase()} plan:\n${week.sessions.map((x) => `${x.day}: ${x.title}. ${inUnits(x.detail, units)}`).join('\n')}`,
    ...(code ? [`We can train together on Race Crew. Type in my friend code when you sign up: ${code}`] : []),
  ].join('\n\n');
}
