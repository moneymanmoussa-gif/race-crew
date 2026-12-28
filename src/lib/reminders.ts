import { iso, midnight, monday } from './dates';
import { planWeek, sessionDate } from './plan';
import { doneThisWeek, levelOn, me, progress, training, weekKey } from './select';
import type { State } from './types';

export type Reminder = { at: Date; title: string; body: string };

/** One reminder for each training day in the next two weeks, leaving out what is done, weeks off, and weeks that reached the goal. */
export function remindersFor(s: State, now = new Date()): Reminder[] {
  if (s.remind === null) return [];
  const out: Reminder[] = [];
  for (let i = 0; i < 14; i++) {
    const day = midnight(now);
    day.setDate(day.getDate() + i);
    const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), s.remind);
    const week = monday(day);
    if (at <= now || s.rests.includes(week)) continue;
    // Races that will be over by that day drop out.
    const today = training(s, me(s), day).filter((race) => iso(day) <= race.start).flatMap((race) => {
      const [x, y] = progress(s, me(s), race, day);
      const done = s.done[weekKey(race.id, day)] ? doneThisWeek(s, race, day) : [];
      return planWeek(race, levelOn(me(s), race.id), day).sessions
        .filter((session, n) => sessionDate(race, week, session) === iso(day) && !done.includes(n) && (x < y || session.day === 'Race'))
        .map((session) => ({ race, session }));
    });
    if (!today.length) continue;
    const [first] = today;
    out.push({
      at,
      title: first.session.day === 'Race' ? 'Race day' : today.length > 1 ? `${today.length} sessions today` : `${first.session.title} today`,
      body: first.session.day === 'Race' ? `${first.race.name}. Trust the work.` : today.map((t) => `${today.length > 1 ? `${t.session.title}: ` : ''}${t.session.detail} (${t.race.label})`).join('\n'),
    });
  }
  return out;
}

export const HOURS = [['', 'Off'], ['7', '7 am'], ['12', 'Noon'], ['18', '6 pm']] as const;
