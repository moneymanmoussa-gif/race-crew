import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ask } from '@/lib/ask';
import { format, monday, parse, timeAgo } from '@/lib/dates';
import { planWeek } from '@/lib/plan';
import { inUnits } from '@/lib/sessions';
import { findPerson, findRace, firstName, isResting, lastWeeks, levelOn, listNames, ME, nudgeState, progress, streak, weekKey, type Done, type WeekStat } from '@/lib/select';
import { NUDGES } from '@/lib/social';
import { useStore } from '@/lib/store';
import type { Level, Nudge, Person, Race, Workout } from '@/lib/types';
import { brief, kindOf, via } from '@/lib/workout';
import type { Session } from '@/lib/plan';
import { Avatar, Button, Check, Faces, FIXED, Icon, IconButton, Row, s, success, T, tap, useColors } from './ui';
import { KIND_ICONS } from './week-strip';

export const openSession = (race: Race, level: Level, week: string, i: number) =>
  router.push({ pathname: '/session', params: { race: race.id, level: String(level), week, i: String(i) } });

/** Pick another day for a session of my plan */
export const openMove = (race: Race, week: string, i: number, every = false) => router.push({ pathname: '/move', params: { race: race.id, week, i: String(i), ...(every && { every: '1' }) } });
export const openWorkout = (race: string, week: string, i: number) => router.push({ pathname: '/workout', params: { race, week, i: String(i) } });
export const openExtra = (id?: string) => router.push({ pathname: '/extra', params: id ? { id } : {} });
/** A picture to send: of a race, a medal, or this week when neither is given */
export const openShare = (of: { race?: string; medal?: string } = {}) => router.push({ pathname: '/share', params: of });
export const openProgress = () => router.push('/progress');
export const openSeason = () => router.push('/season');
/** A session or a routine, one part at a time */
export const openFollow = (of: { race: string; level: string; week: string; i: string } | { routine: string }) => router.push({ pathname: '/follow', params: of });
export const openLibrary = () => router.push('/library');
export const openRoutine = (id: string) => router.push({ pathname: '/routine', params: { id } });
export const openConnect = () => router.push('/connect');
export const openWorkouts = (person: string) => router.push({ pathname: '/workouts', params: { person } });

/** Tick a session on or off. Asks first when that would throw away what was logged. */
export function useToggle(race: Race | undefined) {
  const { state, toggleSession } = useStore();
  return (i: number) => {
    if (!race) return;
    const key = weekKey(race.id);
    if (!(state.done[key] ?? []).includes(i)) { toggleSession(race.id, i); success(); }
    else if (state.logs[`${key}|${i}`]) ask('Undo this session?', 'What you logged for it goes too.', [{ text: 'Undo it', danger: true, onPress: () => { toggleSession(race.id, i); } }]);
    else toggleSession(race.id, i);
  };
}

/** One workout in a list, with what was said about it. */
export function DoneRow({ item, first, onPress }: { item: Done; first?: boolean; onPress?: () => void }) {
  const { state } = useStore();
  const kind = kindOf(item.title), [ios, web] = KIND_ICONS[kind];
  const line = item.log && brief(item.log, kind, state.units);
  return (
    <Row
      first={first} title={item.title} left={<Icon ios={ios} web={web} size={22} />} onPress={onPress}
      sub={[line || (onPress && !item.log ? 'Add how it went' : ''), item.log?.note && `“${item.log.note}”`, [item.race ? item.race.name : `Extra, ${format(parse(item.day), { weekday: 'long' })}`, via(item.log)].filter(Boolean).join(' · ')].filter(Boolean).join('\n')}
    />
  );
}

/** What I logged for a session, or a way to add it. */
export function HowItWent({ title, log, onPress }: { title: string; log?: Workout; onPress: () => void }) {
  const { state } = useStore();
  const c = useColors();
  if (kindOf(title) === 'race') return null;
  const line = log && brief(log, kindOf(title), state.units);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={log ? `Change how ${title} went` : `Add how ${title} went`} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center' }, pressed && { opacity: 0.6 }]}>
      {!!line && <T kind="bold" color={c.blue}>{line}</T>}
      {!!log?.note && <T>“{log.note}”</T>}
      {!!log?.from && <T kind="small">{via(log)}</T>}
      {!log && <T kind="bold" color={c.blue}>Add how it went</T>}
    </Pressable>
  );
}

/** One session of my week: tap to tick it off, or open how to do it. */
export function SessionRow({ session, day = session.day, on, log, others, pace, first, onToggle, onInfo, onLog }: {
  /** The day I do it on, when I moved it */
  day?: string; onLog: () => void; pace?: string; log?: Workout; session: Session; on: boolean; others: Person[]; first?: boolean; onToggle: () => void; onInfo: () => void;
}) {
  const c = useColors();
  const { state: { units } } = useStore();
  return (
    <View style={{ borderTopColor: c.rule, borderTopWidth: first ? 0 : StyleSheet.hairlineWidth }}>
    <View style={s.row}>
      <Pressable
        accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} onPress={() => { tap(); onToggle(); }}
        style={({ pressed }) => [s.flex, { flexDirection: 'row', alignItems: 'center', gap: 12 }, pressed && { opacity: 0.6 }]}>
        <Check on={on} />
        <View style={s.flex}>
          <T kind="bold">{session.title}</T>
          <T kind="small">{day} · {inUnits(session.detail, units)}</T>
          {!!pace && !on && <T kind="small" color={c.blue} style={{ fontWeight: '600' }}>{pace}</T>}
          {!!others.length && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 5 }}>
              <Faces people={others} size={24} most={3} />
              <T kind="small" style={s.flex}>{others.length > 2 ? `${others.length} of your crew` : listNames(others.map(firstName))} did this</T>
            </View>
          )}
        </View>
      </Pressable>
      <IconButton ios="info" web="info" label={`How to do ${session.title}`} onPress={onInfo} />
    </View>
    {on && <View style={{ paddingLeft: 40, marginTop: -8, paddingBottom: 6 }}><HowItWent title={session.title} log={log} onPress={onLog} /></View>}
    </View>
  );
}

const BAR = 58;
/** Sessions done in each of the last weeks. A full bar reached the goal. */
export function WeekBars({ weeks, mine }: { weeks: WeekStat[]; mine: boolean }) {
  const c = useColors();
  const tone = mine ? c.red : c.blue;
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {weeks.map((w) => {
        const hit = w.done >= w.goal;
        return (
          <View
            key={w.week} accessible style={{ flex: 1, maxWidth: 56, gap: 4, alignItems: 'center' }}
            accessibilityLabel={`${w.current ? 'This week' : `Week of ${format(parse(w.week), { month: 'long', day: 'numeric' })}`}: ${w.rest ? 'week off' : `${w.done} of ${w.goal} sessions`}`}>
            <View style={{ height: BAR, alignSelf: 'stretch', borderRadius: 6, backgroundColor: c.soft, justifyContent: 'flex-end', overflow: 'hidden' }}>
              <View style={{ height: Math.min(1, w.done / Math.max(1, w.goal)) * BAR, backgroundColor: tone, opacity: hit ? 1 : 0.45 }} />
            </View>
            <T kind="small" maxFontSizeMultiplier={1.2} style={{ fontSize: 12, lineHeight: 15 }} numberOfLines={1}>{w.current ? 'Now' : w.rest ? 'Off' : `${w.done}/${w.goal}`}</T>
          </View>
        );
      })}
    </View>
  );
}

/** "3 weeks in a row", and what keeps it going. */
export function streakLine(weeks: WeekStat[], name?: string) {
  const n = streak(weeks), now = weeks.at(-1)!;
  if (!n) return name ? '' : now.rest ? '' : 'Hit your goal this week to start a streak.';
  const run = n === 1 ? '1 week on goal' : `${n} weeks in a row on goal`;
  if (name || now.done >= now.goal || now.rest) return `${run}.`;
  return `${run}. ${now.goal - now.done} more to make it ${n + 1}.`;
}

export function NudgeButton({ person, race }: { person: Person; race: Race }) {
  const { state, nudge } = useStore();
  const how = nudgeState(state, person, race);
  // The row already says when someone has the week off.
  if (how === 'no' || how === 'resting') return null;
  const send = () =>
    ask(`Nudge ${firstName(person)}`, `About ${race.name}. They see it in their Train tab.`, NUDGES.map((text, note) => ({ text, onPress: () => { nudge(person.id, race.id, note); success(); } })));
  return <Button quiet disabled={how === 'sent'} title={how === 'sent' ? 'Nudged' : 'Nudge'} onPress={send} />;
}

/** A friend asking me to train. */
export function NudgeCard({ nudge }: { nudge: Nudge }) {
  const { state, closeNudge } = useStore();
  const c = useColors();
  const from = findPerson(state, nudge.from), race = findRace(state, nudge.race);
  if (!from || !race) return null;
  return (
    <View style={[s.card, { backgroundColor: c.soft, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
      <Avatar person={from} />
      <View style={s.flex}>
        <T kind="bold">{NUDGES[nudge.note] ?? NUDGES[0]}</T>
        <T kind="small">{firstName(from)} nudged you about {race.name} · {timeAgo(nudge.at)}</T>
      </View>
      <View style={{ borderRadius: 20, backgroundColor: c.bg }}><IconButton ios="xmark" web="close" label={`Close ${firstName(from)}’s nudge`} onPress={() => { closeNudge(nudge.from); }} /></View>
    </View>
  );
}

/** How a friend is doing on one plan: where they are, this week's sessions, and the weeks before. */
export function PlanProgress({ person, race }: { person: Person; race: Race }) {
  const { state } = useStore();
  const c = useColors();
  const level = levelOn(person, race.id), week = planWeek(race, level);
  const [x, y] = progress(state, person, race);
  const weeks = lastWeeks(state, person, race);
  const done = person.done[race.id] ?? [];
  const line = streakLine(weeks, person.name);
  const went = (title: string, i: number) => {
    const log = person.logs[`${weekKey(race.id)}|${i}`];
    return log ? [brief(log, kindOf(title), state.units), log.note ? `“${log.note}”` : ''].filter(Boolean) : [];
  };
  return (
    <View style={[s.card, { backgroundColor: c.bg, borderWidth: 1.5, borderColor: c.rule, gap: 12 }]}>
      <View style={s.between}>
        <View style={s.flex}>
          <T kind="sub">{race.name}</T>
          <T kind="small">{week.waiting ? 'Getting ready' : week.left === 1 ? 'Race week' : `Week ${week.number} of ${week.length}`} · {isResting(person) ? 'taking this week off' : x >= y ? `goal hit, ${x} done` : `${x} of ${y} this week`}</T>
        </View>
        {person.id !== ME && !isResting(person) && <NudgeButton person={person} race={race} />}
      </View>
      {weeks.length > 1 && <WeekBars weeks={weeks} mine={person.id === ME} />}
      {!!line && <T kind="bold">{line}</T>}
      <View>
        {week.sessions.map((session, i) => (
          <Row
            key={session.day + session.title} first={!i} title={session.title} sub={[`${session.day} · ${inUnits(session.detail, state.units)}`, ...went(session.title, i)].join('\n')}
            left={<View accessible accessibilityLabel={done.includes(i) ? 'Done' : 'Not done yet'}><Check on={done.includes(i)} /></View>}
            onPress={() => openSession(race, level, monday(), i)}
          />
        ))}
      </View>
    </View>
  );
}

/** A row of steps, minus and plus, for how many sessions a week to aim for. */
export function GoalPicker({ race, planned }: { race: Race; planned: number }) {
  const { state, setGoal } = useStore();
  const goal = Math.min(state.mine[race.id].goal ?? planned, planned);
  const set = (n: number) => { setGoal(race.id, n >= planned ? null : n); };
  return (
    <View style={s.between}>
      <View style={s.flex}>
        <T kind="bold">Week goal</T>
        <T kind="small">{goal === planned ? `Every session, ${planned} a week` : `${goal} of ${planned} sessions. Friends see you hit it.`}</T>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ opacity: goal > 1 ? 1 : 0.35 }}><IconButton ios="minus" web="remove" label="Fewer sessions a week" onPress={() => { if (goal > 1) set(goal - 1); }} /></View>
        <T kind="heading" style={{ minWidth: 16, textAlign: 'center' }}>{goal}</T>
        <View style={{ opacity: goal < planned ? 1 : 0.35 }}><IconButton ios="plus" web="add" label="More sessions a week" onPress={() => { if (goal < planned) set(goal + 1); }} /></View>
      </View>
    </View>
  );
}

/** The week goal as one block per session, filled as you go. */
export function GoalBar({ done, goal }: { done: number; goal: number }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 4 }} accessible accessibilityLabel={`${done} of ${goal} sessions done`}>
      {Array.from({ length: goal }, (_, i) => <View key={i} style={{ flex: 1, height: 12, borderRadius: 6, backgroundColor: i < done ? FIXED.red : c.rule }} />)}
    </View>
  );
}
