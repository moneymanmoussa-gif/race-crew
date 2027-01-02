import { format, iso, monday, parse } from './dates';
import { inUnits, phaseAt, raceWeekOf, readyAt, sessionsIn, isShort, SHAPE, time, type Phase, type Session } from './sessions';
import { TYPES, type Level, type Race, type RaceType, type Units } from './types';

export type { Session } from './sessions';
export type Week = {
  length: number;
  /** Weeks left, counting race week as 1 */
  left: number;
  /** Which week of the plan this is, from 1 */
  number: number;
  waiting: boolean;
  phase: Phase | 'Recovery week' | 'Race week';
  note: string;
  sessions: Session[];
  /** Everything added up. Miles only for plans that count them, and 0 in race week. */
  mins: number;
  miles: number;
};

// What each part of a plan is for
const FOCUS: Record<RaceType, Record<Phase, string>> = {
  hyrox: { Base: 'Learn the stations and run easy.', Build: 'Faster kilometers, shorter rests, heavier lifts.', Peak: 'Rehearse the race. Run and stations back to back.', Taper: 'Do less but keep it quick, so you arrive fresh.' },
  marathon: { Base: 'Easy miles, hills and strength.', Build: 'Longer runs and more tempo.', Peak: 'The longest runs, with miles at marathon pace. Sleep more.', Taper: 'Fewer miles, a little speed. Feeling restless is normal.' },
  half: { Base: 'Easy miles, hills and strength.', Build: 'Tempo runs get longer.', Peak: 'The longest runs and your fastest work. Sleep more.', Taper: 'Fewer miles, a little speed. Arrive fresh.' },
  full: { Base: 'Swim technique, steady riding, easy running.', Build: 'Longer rides, and runs straight off the bike.', Peak: 'The biggest days, at race effort. Practice your food.', Taper: 'Much less volume, short race-pace efforts. Sleep a lot.' },
  mid: { Base: 'Swim technique, steady riding, easy running.', Build: 'Harder rides, and runs straight off the bike.', Peak: 'Long days at race effort. Practice your food.', Taper: 'Less volume, short race-pace efforts.' },
  obstacle: { Base: 'Grip, hills and easy trail miles.', Build: 'More climbing, heavier carries.', Peak: 'Obstacles between miles, like race day.', Taper: 'Do less and let your grip recover.' },
  ultra: { Base: 'Build your miles slowly, mostly easy.', Build: 'Back-to-back long days and longer climbs.', Peak: 'Your longest days, in race gear, eating race food.', Taper: 'Let your legs come back. Don’t add anything new.' },
};

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Every session on the day the plan gives it, see days.ts */
export const SAME = '0123456';
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** The Monday of race week. For a race on a Monday or Tuesday that is the week before, so the last easy runs still fit. */
const raceWeek = (race: Race) => {
  const d = parse(race.start);
  return monday(d.getDay() === 1 || d.getDay() === 2 ? addDays(d, -3) : d);
};

/** The date of a session in the week that starts on `week`, a Monday. For my own plan use dateOf, which knows what I moved. */
export function sessionDate(race: Race, week: string, session: Session, days = SAME): string {
  const start = parse(week);
  if (DAYS.includes(session.day)) return iso(addDays(start, Number(days[DAYS.indexOf(session.day)])));
  const day = addDays(parse(race.start), session.day === 'Race' ? 0 : session.day === 'Mid' ? -2 : -4);
  return iso(day < start ? start : day);
}

/** Every week of the plan, first to last, with the Monday it starts on. */
export function wholePlan(race: Race, level: Level): { monday: string; week: Week }[] {
  const last = parse(raceWeek(race)), length = TYPES[race.type].weeks;
  return Array.from({ length }, (_, i) => {
    const at = addDays(last, (i + 1 - length) * 7);
    return { monday: iso(at), week: planWeek(race, level, at) };
  });
}

// An easier week is a good time for a shorter race, to practice the day itself.
const TUNE_UP: Partial<Record<RaceType, [week: number, text: string]>> = {
  marathon: [8, 'A half marathon race fits well here instead of the long run.'], half: [8, 'A 10K race fits well here instead of the long run.'],
  mid: [8, 'A sprint or Olympic-distance race fits well here.'], full: [12, 'An Olympic-distance race fits well here.'],
};

/** This week's sessions for a race, worked back from race week. Weeks run Monday to Sunday, like check-ins. */
export function planWeek(race: Race, level: Level, now?: Date): Week {
  const { type } = race, length = TYPES[type].weeks, last = raceWeek(race);
  const left = Math.max(1, Math.round((+parse(last) - +parse(monday(now))) / (7 * 864e5)) + 1);
  const waiting = left > length, number = length - left + 1, n = Math.max(1, number);
  const phase = left === 1 ? 'Race week' : SHAPE[type].easy.includes(n) ? 'Recovery week' : phaseAt(type, n);
  const sessions = left === 1 ? raceWeekOf(race) : sessionsIn(type, level, n, isShort(race));
  const sum = (of: 'mins' | 'miles') => (left === 1 ? 0 : sessions.reduce((t, q) => t + q[of], 0));
  return {
    length, left, number, waiting, phase, sessions,
    mins: sum('mins'), miles: ['marathon', 'half', 'ultra'].includes(type) ? sum('miles') : 0,
    note: waiting
      ? `Your ${length}-week plan starts ${format(addDays(parse(last), (1 - length) * 7), { weekday: 'long', month: 'long', day: 'numeric' })}. Hold this easy base until then.`
      : phase === 'Race week' ? 'Trust the work. Stay off your feet.'
      : phase === 'Recovery week' ? `Recovery week: less volume so the work sinks in.${TUNE_UP[type]?.[0] === n ? ` ${TUNE_UP[type][1]}` : ''}`
      : `${phase}: ${FOCUS[type][phase][0].toLowerCase()}${FOCUS[type][phase].slice(1)}`,
  };
}

/** "About 5 h 10 min, 28 miles" */
export const weekTotal = (week: Week, units: Units) => (week.mins ? inUnits(`About ${time(Math.round(week.mins / 10) * 10)}${week.miles ? `, ${week.miles} miles` : ''}`, units) : '');
/** What to keep when there is no time for everything */
export const keySessions = (week: Week) => (week.left === 1 || week.sessions.every((q) => q.key) ? [] : week.sessions.filter((q) => q.key).map((q) => q.title));

/** What someone should be able to do before they start at week `n`, so the first long day is not a jump. */
export const readyFor = (type: RaceType, level: Level, units: Units, n = 1) => inUnits(readyAt(type, level, n), units);
