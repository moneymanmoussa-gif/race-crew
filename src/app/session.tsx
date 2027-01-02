import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { openGoalTime, usePace } from '@/components/goal-bits';
import { MoveList } from '@/components/moves';
import { Sources, StepList } from '@/components/plan-bits';
import { openPlus, useLocked } from '@/components/plus-bits';
import { Close } from '@/components/race-bits';
import { HowItWent, openMove, openWorkout, useToggle } from '@/components/training';
import { Avatar, Button, Row, s, Screen, T, useColors } from '@/components/ui';
import { format, isPast, monday, parse } from '@/lib/dates';
import { GUIDES } from '@/lib/guide';
import { canAim, sessionPace } from '@/lib/pace';
import { comeback, lessOf, tooFar } from '@/lib/comeback';
import { canMove, dateOf } from '@/lib/days';
import { planWeek, sessionDate } from '@/lib/plan';
import { alsoDid, doneThisWeek, findRace } from '@/lib/select';
import { inUnits, time } from '@/lib/sessions';
import { useStore } from '@/lib/store';
import type { Level } from '@/lib/types';
import { kindOf } from '@/lib/workout';
import { openFollow, openRoutine } from '@/components/training';
import { follow } from '@/lib/follow';

/** What a session is for and how to do it. */
export default function SessionScreen() {
  const { race: id, level: l, week, i: n } = useLocalSearchParams<{ race: string; level: string; week: string; i: string }>();
  const { state } = useStore();
  const race = findRace(state, id);
  const toggle = useToggle(race), paceOf = usePace(race), locked = useLocked();
  const c = useColors();
  const level = Math.min(2, Number(l) || 0) as Level, i = Number(n);
  const session = race && planWeek(race, level, parse(week)).sessions[i];
  if (!race || !session) return <Screen sheet><View style={s.between}><T kind="title">Session</T><Close /></View><T>This session is no longer in the plan.</T></Screen>;
  const guide = GUIDES[session.title];
  const mine = state.mine[race.id];
  // Only this week of my own plan can be ticked off.
  const open = !!mine?.stage && mine.level === level && week === monday() && !isPast(race);
  const on = open && doneThisWeek(state, race).includes(i);
  // How it went can still be added later.
  const did = mine?.level === level && (state.done[`${race.id}|${week}`] ?? []).includes(i);
  const pace = paceOf(session);
  // Would a goal time give this one a pace? Any goal shows that.
  const couldPace = !pace && !!mine?.stage && !mine.aim && !isPast(race) && canAim(race.type) && !!sessionPace(race, session.title, session.detail, 36000, [], state.units);
  const planned = !!mine?.stage && mine.level === level && !isPast(race);
  // Back after a break, or after missing the long runs: do less of it
  const back = open ? comeback(state, race) : null, far = open ? tooFar(state, race, (x) => findRace(state, x)) : null;
  const less = back ? lessOf(session, back.share) : far && far.session.title === session.title ? `Make it about ${far.miles} miles this time. Your longest run in the last four weeks is ${far.lately} ${far.lately === 1 ? 'mile' : 'miles'}.` : '';
  const others = week === monday() ? alsoDid(state, race, session) : [];
  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">{session.title}</T>
          <T>{format(parse(planned || did ? dateOf(state, race, week, session) : sessionDate(race, week, session)), { weekday: 'long', month: 'long', day: 'numeric' })} · {race.name}</T>
        </View>
        <Close />
      </View>
      <View style={{ gap: 4 }}>
        <T kind="heading">{inUnits(session.detail, state.units)}</T>
        {session.mins > 0 && !/^\d+ (h|min)/.test(session.detail) && <T>About {time(session.mins)}</T>}
        {!!pace && <T kind="bold" color={c.blue}>{pace}</T>}
        {!!less && !on && <T kind="bold">{inUnits(less, state.units)}</T>}
      </View>
      {couldPace && <Button quiet title="Set a goal time to get a pace" onPress={() => openGoalTime(race.id)} />}
      {locked && !!mine?.stage && !!mine.aim && !!sessionPace(race, session.title, session.detail, mine.aim, state.medals, state.units) && <Button quiet title="See your pace for this with Plus" onPress={() => openPlus('pace')} />}
      {open && <Button quiet={on} title={on ? 'Done. Tap to undo' : 'I did it'} onPress={() => toggle(i)} />}
      {planned && canMove(race, week, session) && <Button quiet title={on ? 'I did it on another day' : 'Move to another day'} onPress={() => openMove(race, week, i)} />}
      {did && <HowItWent title={session.title} log={state.logs[`${race.id}|${week}|${i}`]} onPress={() => openWorkout(race.id, week, i)} />}
      {open && !on && follow(session).length > 0 && (
        <View style={{ gap: 6 }}>
          <Button quiet title={session.title === 'Swim and strength' ? 'Follow along in the gym' : 'Follow along'} onPress={() => openFollow({ race: race.id, level: String(level), week, i: String(i) })} />
          <T kind="small">Timers, sets and rests, one step at a time.</T>
        </View>
      )}
      {guide && (
        <>
          <View style={{ gap: 4 }}>
            <T kind="sub">What it’s for</T>
            <T>{guide.why}</T>
          </View>
          <View style={{ gap: 4 }}>
            <T kind="sub">How hard</T>
            <T>{guide.effort}</T>
          </View>
        </>
      )}
      <StepList race={race} session={session} />
      {open && !on && kindOf(session.title) !== 'swim' && (
        <View>
          <Row first title="Warm up first" onPress={() => openRoutine(kindOf(session.title) === 'run' ? 'before-run' : 'before-gym')} />
          <Row title="Stretch after" onPress={() => openRoutine('after')} />
        </View>
      )}
      <MoveList title="The moves" note="Tap one to see how to do it." moves={session.moves} />
      {guide && (
        <>
          <View style={{ gap: 6 }}>
            <T kind="sub">Good to know</T>
            {guide.tips.map((tip) => <T key={tip}>{tip}</T>)}
          </View>
          <Sources title="Read more" keys={guide.links} />
        </>
      )}
      {!!others.length && (
        <View>
          <T kind="sub">Did this one this week</T>
          {others.slice(0, 10).map((p, k) => <Row key={p.id} first={!k} title={p.name} left={<Avatar person={p} />} />)}
        </View>
      )}
      <T kind="small">Example session, not written by a coach. Stop if something hurts.</T>
    </Screen>
  );
}
