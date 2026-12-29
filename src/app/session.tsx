import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { openGoalTime, usePace } from '@/components/goal-bits';
import { MoveList } from '@/components/moves';
import { Close } from '@/components/race-bits';
import { HowItWent, openWorkout, useToggle } from '@/components/training';
import { Avatar, Button, Row, s, Screen, T, useColors } from '@/components/ui';
import { format, isPast, monday, parse } from '@/lib/dates';
import { GUIDES } from '@/lib/guide';
import { movesIn } from '@/lib/moves';
import { canAim, sessionPace } from '@/lib/pace';
import { planWeek, sessionDate } from '@/lib/plan';
import { alsoDid, doneThisWeek, findRace } from '@/lib/select';
import { useStore } from '@/lib/store';
import type { Level } from '@/lib/types';

/** What a session is for and how to do it. */
export default function SessionScreen() {
  const { race: id, level: l, week, i: n } = useLocalSearchParams<{ race: string; level: string; week: string; i: string }>();
  const { state } = useStore();
  const race = findRace(state, id);
  const toggle = useToggle(race), paceOf = usePace(race);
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
  const others = week === monday() ? alsoDid(state, race, session) : [];
  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">{session.title}</T>
          <T>{format(parse(sessionDate(race, week, session)), { weekday: 'long', month: 'long', day: 'numeric' })} · {race.name}</T>
        </View>
        <Close />
      </View>
      <View style={{ gap: 4 }}>
        <T kind="heading">{session.detail}</T>
        {!!pace && <T kind="bold" color={c.blue}>{pace}</T>}
      </View>
      {couldPace && <Button quiet title="Set a goal time to get a pace" onPress={() => openGoalTime(race.id)} />}
      {open && <Button quiet={on} title={on ? 'Done. Tap to undo' : 'I did it'} onPress={() => toggle(i)} />}
      {did && <HowItWent title={session.title} log={state.logs[`${race.id}|${week}|${i}`]} onPress={() => openWorkout(race.id, week, i)} />}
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
          <View style={{ gap: 8 }}>
            <T kind="sub">How to do it</T>
            {guide.steps.map((step, k) => (
              <View key={step} style={{ flexDirection: 'row', gap: 10 }}>
                <T kind="sub" style={{ width: 16 }}>{k + 1}</T>
                <T style={s.flex}>{step}</T>
              </View>
            ))}
          </View>
        </>
      )}
      <MoveList title="The moves" moves={movesIn(race.type, session.title).map((name) => ({ name }))} />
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
