import { CONDITIONS } from './conditions';
import { parse } from './dates';
import { courseOf } from './facts';
import { clock, tooFast } from './medals';
import type { Medal, Race, RaceType, Units } from './types';

// Goal times and the paces that come out of them. Where the numbers come from is in docs/pace-sources.md.
// They are estimates, and a qualified coach should review them before launch.

export const MARATHON = 42.195, HALF = 21.0975, MILE = 1.609344;
/** Races where a goal time makes sense. Obstacle courses and ultras are too different from each other. */
export const canAim = (type: RaceType) => type !== 'obstacle' && type !== 'ultra';
const SLOWEST: Partial<Record<RaceType, number>> = { hyrox: 4, marathon: 8, half: 5, mid: 9, full: 17 };
/** Why a goal cannot be right, or empty when it is fine. */
export const aimProblem = (type: RaceType, secs: number) =>
  tooFast(type, secs) ? 'That’s faster than anyone has done it. Check the numbers.' : secs > SLOWEST[type]! * 3600 ? `That’s over ${SLOWEST[type]} hours. Check the numbers.` : '';

/** Shorter races predict each other well with this. From a half to a marathon it is too hopeful, so that step has its own number. */
const scale = (secs: number, from: number, to: number) => secs * (to / from) ** 1.06;
const HALF_TO_MARATHON = 2.17;

const RECENT = 2 * 365 * 864e5;
/** My fastest marathon or half of the last two years. Older races say little about today. */
const recent = (medals: Medal[], types: RaceType[], now = new Date()) =>
  medals.filter((m) => types.includes(m.type) && m.secs && +now - +parse(m.date) < RECENT);

/** What my races so far point to, and the race it comes from. */
export function predict(type: RaceType, medals: Medal[], now?: Date): { secs: number; from: Medal } | null {
  const road = type === 'marathon' || type === 'half';
  const all = recent(medals, road ? ['marathon', 'half'] : [type], now).map((from) => ({
    from, secs: Math.round(from.type === type ? from.secs! : type === 'marathon' ? from.secs! * HALF_TO_MARATHON : scale(from.secs!, MARATHON, HALF)),
  }));
  // A time from the same kind of race says more than one worked out from another.
  const same = all.filter((x) => x.from.type === type);
  return (same.length ? same : all).sort((a, b) => a.secs - b.secs)[0] ?? null;
}

/** Seconds per km someone can hold for a half marathon, from a marathon or half time. */
const halfPace = (type: RaceType, secs: number) => (type === 'marathon' ? scale(secs, MARATHON, HALF) : secs) / HALF;
/** What to train at: the slower of the goal and what recent races show, so a big goal never makes easy runs too fast. */
function fitness(type: RaceType, aim: number | null, medals: Medal[], now?: Date): number | null {
  const goal = aim && (type === 'marathon' || type === 'half') ? halfPace(type, aim) : null;
  const shown = recent(medals, ['marathon', 'half'], now).map((m) => halfPace(m.type, m.secs!)).sort((a, b) => a - b)[0] ?? null;
  return goal && shown ? Math.max(goal, shown) : (goal ?? shown);
}

/** About how a finish time splits up, as shares of the total */
const SHARES = {
  hyrox: { run: 0.52, stations: 0.4, between: 0.08 },
  mid: { swim: 0.115, bike: 0.5, run: 0.35, between: 0.035 },
  full: { swim: 0.1, bike: 0.5, run: 0.375, between: 0.025 },
};
/** Swim in meters, bike and run in km */
const LEGS = { mid: { swim: 1931, bike: 56 * MILE, run: HALF }, full: { swim: 3862, bike: 112 * MILE, run: MARATHON } };
const isTri = (type: RaceType): type is 'mid' | 'full' => type === 'mid' || type === 'full';

const mmss = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')}`;
const unit = (units: Units) => (units === 'mi' ? 'a mile' : 'a km');
/** Seconds per km as "9:09 a mile". Rounded down, so holding it gets you there. */
export const paceText = (perKm: number, units: Units) => `${mmss(perKm * (units === 'mi' ? MILE : 1) + 1e-6)} ${unit(units)}`;
/** Training does not need to be exact to the second. */
const range = (perKm: number, from: number, to: number, units: Units) => {
  const five = (x: number) => mmss(Math.round((perKm * x * (units === 'mi' ? MILE : 1)) / 5) * 5);
  return `${five(from)} to ${five(to)} ${unit(units)}`;
};
const speed = (kmh: number, units: Units) => (units === 'mi' ? `${(kmh / MILE).toFixed(1)} mph` : `${kmh.toFixed(1)} km/h`);
const swim = (perMeter: number, units: Units) => `${mmss(perMeter * 100 * (units === 'mi' ? 0.9144 : 1) + 1e-6)} per 100 ${units === 'mi' ? 'yards' : 'meters'}`;

/** The three legs of a triathlon at a goal time, in seconds */
const legs = (type: 'mid' | 'full', aim: number) => ({ swim: aim * SHARES[type].swim, bike: aim * SHARES[type].bike, run: aim * SHARES[type].run, between: aim * SHARES[type].between });

/** One line for what a goal means on race day: "9:09 a mile" */
export function aimLine(type: RaceType, aim: number, units: Units) {
  if (type === 'hyrox') return `${mmss((aim * SHARES.hyrox.run) / 8)} for each 1 km run`;
  if (isTri(type)) return `${speed((LEGS[type].bike / legs(type, aim).bike) * 3600, units)}, then ${paceText(legs(type, aim).run / LEGS[type].run, units)}`;
  return paceText(aim / (type === 'marathon' ? MARATHON : HALF), units);
}

/** How hard one part of a session is */
export type Effort = 'easy' | 'steady' | 'race' | 'tempo' | '10k' | '5k' | 'hill' | 'lift' | 'strong' | 'hard' | 'pool';
/** Compared with half-marathon pace. Longer repeats are about 10K pace, shorter ones about 5K pace or a touch faster. */
const ROAD: Partial<Record<Effort, [number, number]>> = { easy: [1.2, 1.35], steady: [1.08, 1.15], tempo: [0.97, 1], '10k': [0.94, 0.96], '5k': [0.9, 0.92] };
const roadPace = (effort: Effort, detail: string, base: number | null, units: Units) => {
  const at = base && ROAD[effort], rep = /× (\d+) m\b/.exec(detail);
  if (!at) return '';
  if (effort !== '10k' && effort !== '5k') return range(base, ...at, units);
  return rep ? `Each ${rep[1]} m in ${mmss(Math.round(base * at[0] * (+rep[1] / 1000)))} to ${mmss(Math.round(base * at[1] * (+rep[1] / 1000)))}` : '';
};
/** Race speeds for a triathlon goal, in words */
const triPaces = (type: 'mid' | 'full', aim: number, units: Units) => {
  const leg = legs(type, aim), run = leg.run / LEGS[type].run;
  return { run: paceText(run, units), easy: type === 'full' ? range(run, 1, 1.12, units) : range(run, 1.05, 1.2, units), ride: speed((LEGS[type].bike / leg.bike) * 3600, units), pool: swim(leg.swim / LEGS[type].swim, units) };
};
const kmSplit = (aim: number) => `${mmss((aim * SHARES.hyrox.run) / 8)} for each 1 km`;

/** How fast to do one session of the plan. Empty when there is nothing useful to say. */
export function sessionPace(race: Race, title: string, detail: string, aim: number | null, medals: Medal[], units: Units, now?: Date): string {
  const { type } = race;
  if (title === 'Race day') return aim && canAim(type) ? aimLine(type, aim, units) : '';
  if (isTri(type)) {
    if (!aim) return '';
    const p = triPaces(type, aim, units);
    if (title === 'Run' || title === 'Long run') return p.easy;
    if (title === 'Long ride') return `Race day is ${p.ride}. Go a bit slower.`;
    if (title === 'Ride then run') return `${p.ride}, then ${p.run}`;
    return title.startsWith('Swim') ? `Race day is ${p.pool}` : '';
  }
  if (type === 'hyrox' && ['Race-pace runs', 'Compromised run', 'Race simulation'].includes(title)) return aim ? kmSplit(aim) : '';
  if (title === 'Marathon-pace run') return aim ? paceText(aim / MARATHON, units) : '';
  const effort: Effort | undefined = title === 'Easy run' || title === 'Long run' || title === 'Shakeout' ? 'easy' : title === 'Steady run' ? 'steady' : title === 'Tempo run' ? 'tempo'
    : title === 'Speed repeats' ? (/× \d{4,} m/.test(detail) ? '10k' : '5k') : undefined;
  return effort ? roadPace(effort, detail, fitness(type, aim, medals, now), units) : '';
}

/** How fast to do one part of a session, such as the warm-up or the main set. */
export function stepPace(race: Race, title: string, detail: string, effort: Effort | undefined, aim: number | null, medals: Medal[], units: Units, now?: Date): string {
  const { type } = race;
  if (!effort) return '';
  if (isTri(type)) {
    if (!aim) return '';
    if (title === 'Race day') return effort === 'race' ? aimLine(type, aim, units) : '';
    const p = triPaces(type, aim, units);
    if (title.startsWith('Swim')) return effort === 'pool' ? `Quicker than your race-day ${p.pool}` : effort === 'steady' ? p.pool : '';
    // On a ride only the run after it is marked as race effort.
    if (effort === 'race') return p.run;
    if (title === 'Run' || title === 'Long run') return effort === 'easy' ? p.easy : '';
    return effort === 'steady' ? `${p.ride} in the race parts` : '';
  }
  if (effort === 'race') return aim && canAim(type) ? (type === 'hyrox' ? kmSplit(aim) : aimLine(type, aim, units)) : '';
  return roadPace(effort, detail, fitness(type, aim, medals, now), units);
}

/** 2746 → "45:46", 10985 → "3:03:05" */
const by = (secs: number) => clock(Math.round(secs)).replace(/^0:0?/, '');
/** Where to be when on race day. */
export function racePlan(race: Race, aim: number, units: Units): { at: string; time: string; sub?: string }[] {
  const { type } = race;
  if (type === 'hyrox') {
    const { run, stations, between } = SHARES.hyrox;
    return [
      { at: '8 runs of 1 km', time: by(aim * run), sub: `${mmss((aim * run) / 8)} each` },
      { at: '8 stations', time: by(aim * stations), sub: `${mmss((aim * stations) / 8)} each on average. Wall balls often take the longest.` },
      { at: 'Getting in and out of stations', time: by(aim * between) },
    ];
  }
  if (isTri(type)) {
    const l = legs(type, aim), d = LEGS[type];
    return [
      { at: 'Swim', time: by(l.swim), sub: swim(l.swim / d.swim, units) },
      { at: 'Bike', time: by(l.bike), sub: speed((d.bike / l.bike) * 3600, units) },
      { at: 'Run', time: by(l.run), sub: paceText(l.run / d.run, units) },
      { at: 'Changing between them', time: by(l.between) },
    ];
  }
  const whole = type === 'marathon' ? MARATHON : HALF;
  const marks: [string, number][] = (type === 'marathon' ? (units === 'mi' ? [5, 10, 15, 20] : [10, 20, 30, 40]) : units === 'mi' ? [3, 6, 10] : [5, 10, 15])
    .map((n) => [units === 'mi' ? `Mile ${n}` : `${n} km`, n * (units === 'mi' ? MILE : 1)]);
  if (type === 'marathon') marks.push(['Halfway', HALF]);
  return [...marks.sort((a, b) => a[1] - b[1]), ['Finish', whole] as [string, number]].map(([at, km]) => ({ at, time: by((aim * km) / whole) }));
}

/** What about this race makes an even pace hard to hold. */
export function paceNotes(race: Race, units: Units): string[] {
  const course = courseOf(race), high = CONDITIONS[race.id]?.[1] ?? 0, feet = CONDITIONS[race.id]?.[3] ?? 0;
  return [
    course === 'Hilly' && 'This course is hilly. Go by effort, slower up and quicker down.',
    course === 'Downhill' && 'This course drops. Hold back early to save your legs.',
    high >= 75 && `It’s often warm here, up to about ${units === 'mi' ? `${high}°F` : `${Math.round((high - 32) / 1.8)}°C`}. Start slower on a hot day.`,
    feet >= 4000 && 'The air is thinner up here. If you live lower, expect to be slower.',
  ].filter((x): x is string => !!x);
}
