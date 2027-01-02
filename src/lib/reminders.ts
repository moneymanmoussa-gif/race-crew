import { daysTo, iso, midnight, monday, parse } from './dates';
import { dateOf } from './days';
import { planWeek } from './plan';
import { OFFERS, plusOf } from './plus';
import { inUnits } from './sessions';
import { doneThisWeek, findRace, levelOn, mainRace, me, packed, progress, training, weekKey } from './select';
import { hour, meetTitle, myMeets } from './together';
import type { State } from './types';

export type Reminder = { at: Date; title: string; body: string };

/** One reminder for each training day in the next two weeks and one the evening before a race, leaving out what is done, weeks off, and weeks that reached the goal. */
export function remindersFor(s: State, now = new Date(), /** Races with a message from day one that nobody has opened */ sealed: string[] = []): Reminder[] {
  const out: Reminder[] = [];
  // Nobody should be surprised by a charge.
  const plus = s.plusRemind ? plusOf(s, now) : null;
  if (plus?.trial) {
    const at = parse(plus.trial);
    at.setDate(at.getDate() - 2);
    at.setHours(10);
    if (at > now) out.push({ at, title: 'Your free week ends in 2 days', body: `Race Crew Plus is then ${OFFERS[plus.offer].price} ${OFFERS[plus.offer].per}. To stop it, cancel in your Apple account settings.` });
  }
  if (s.remind === null) return out;
  // An hour before training with friends
  for (const m of myMeets(s, now)) {
    const [h, min] = m.time.split(':').map(Number), at = parse(m.day);
    at.setHours(h - 1, min);
    if (at > now && +at < +now + 14 * 864e5) out.push({ at, title: `${meetTitle(m)} at ${hour(m.time)}`, body: [m.place, m.note].filter(Boolean).join('. ') });
  }
  for (const race of sealed.map((id) => findRace(s, id)).filter((r) => r && s.mine[r.id]?.stage)) {
    const at = parse(race!.end || race!.start);
    at.setHours(19);
    if (at > now && +at < +now + 14 * 864e5) out.push({ at, title: 'You’ve got a message', body: `From you, on day one of ${race!.name}. It opens when you’re across the line.` });
  }
  for (let i = 0; i < 14; i++) {
    const day = midnight(now);
    day.setDate(day.getDate() + i);
    // The evening before a race, whatever hour the training reminders are at
    const eve = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 18);
    for (const race of eve > now ? training(s, me(s), day).filter((r) => daysTo(r, day) === 1) : []) {
      const [x, y] = packed(s, race);
      out.push({ at: eve, title: 'Race day tomorrow', body: `${race.name}. ${x >= y ? 'Everything is packed. Sleep well.' : `${y - x} ${y - x === 1 ? 'thing' : 'things'} left on your packing list.`}` });
    }
    const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), s.remind);
    const week = monday(day);
    if (at <= now || s.rests.includes(week)) continue;
    // Races that will be over by that day drop out.
    // One plan at a time, but race day itself always counts.
    const main = mainRace(s, me(s), day);
    const today = training(s, me(s), day).filter((race) => iso(day) <= race.start && (race.id === main?.id || iso(day) === race.start)).flatMap((race) => {
      const [x, y] = progress(s, me(s), race, day);
      const done = s.done[weekKey(race.id, day)] ? doneThisWeek(s, race, day) : [];
      return planWeek(race, levelOn(me(s), race.id), day).sessions
        .filter((session, n) => dateOf(s, race, week, session) === iso(day) && !done.includes(n) && (race.id === main?.id || session.day === 'Race') && (x < y || session.day === 'Race'))
        .map((session) => ({ race, session }));
    });
    if (!today.length) continue;
    const [first] = today;
    out.push({
      at,
      title: first.session.day === 'Race' ? 'Race day' : today.length > 1 ? `${today.length} sessions today` : `${first.session.title} today`,
      body: first.session.day === 'Race' ? `${first.race.name}. Trust the work.` : today.map((t) => `${today.length > 1 ? `${t.session.title}: ` : ''}${inUnits(t.session.detail, s.units)} (${t.race.label})`).join('\n'),
    });
  }
  return out.sort((a, b) => +a.at - +b.at);
}

export const HOURS = [['', 'Off'], ['7', '7 am'], ['12', 'Noon'], ['18', '6 pm']] as const;
