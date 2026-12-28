import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { openPerson, WeekRow } from '@/components/friend-bits';
import { NoRace } from '@/components/no-race';
import { GoalBar, GoalPicker, NudgeButton, NudgeCard, openSession, SessionRow, streakLine, WeekBars } from '@/components/training';
import { Button, Chips, FIXED, s, Screen, success, T, useColors } from '@/components/ui';
import { LIVE } from '@/lib/backend';
import { format, iso, isPast, midnight, monday, parse, toGo } from '@/lib/dates';
import { planWeek, sessionDate } from '@/lib/plan';
import { HOURS } from '@/lib/reminders';
import { alsoDid, committed, doneThisWeek, lastWeeks, me, myCommitted, myNudges, progress } from '@/lib/select';
import { useStore } from '@/lib/store';
import { LEVELS } from '@/lib/types';

export default function TrainScreen() {
  const { state, setLevel, toggleSession, setRest, setRemind, refresh } = useStore();
  // Show what friends have checked off since the last look.
  useFocusEffect(useCallback(() => { if (LIVE) refresh(); }, [refresh]));
  const { race: asked } = useLocalSearchParams<{ race?: string }>();
  const c = useColors();
  const [pick, setPick] = useState('');
  useEffect(() => {
    if (!asked) return;
    setPick(asked);
    router.setParams({ race: '' });
  }, [asked]);
  const mine = myCommitted(state);
  const race = mine.find((r) => r.id === pick) ?? mine.find((r) => !isPast(r)) ?? mine[0];
  if (!race) return <NoRace title="Train" />;
  const chooser = mine.length > 1 && <Chips items={mine.map((r) => [r.id, r.label] as const)} value={race.id} onChange={setPick} />;
  if (isPast(race))
    return (
      <Screen>
        <T kind="title">Train</T>
        {chooser}
        <T>{race.name} is done. Mark it Finished, then pick the next one.</T>
        <Button title="Open the race" onPress={() => router.push({ pathname: '/race/[id]', params: { id: race.id } })} />
      </Screen>
    );

  const self = me(state);
  const level = state.mine[race.id].level;
  const week = planWeek(race, level);
  const start = monday(), today = iso(midnight());
  const done = doneThisWeek(state, race);
  const [x, goal] = progress(state, self, race);
  const weeks = lastWeeks(state, self, race);
  const resting = state.rests.includes(start);
  const dates = week.sessions.map((q) => sessionDate(race, start, q));
  // Today's session, or else the next one this week that is still open
  const now = dates.findIndex((d, i) => d === today && !done.includes(i));
  const next = dates.findIndex((d, i) => d > today && !done.includes(i));
  const didToday = dates.some((d, i) => d === today && done.includes(i));
  const friends = committed(state, race.id).filter((m) => m.person.friend);
  const toggle = (i: number) => { const on = done.includes(i); toggleSession(race.id, i); if (!on) success(); };

  return (
    <Screen
      onRefresh={LIVE ? refresh : undefined}
      header={
        <>
          <View>
            <T kind="title" color={FIXED.white}>{week.waiting ? 'Getting ready' : week.left === 1 ? 'Race week' : `Week ${week.number} of ${week.length}`}</T>
            <T color={FIXED.onBlue}>{race.name} · {toGo(race)}</T>
          </View>
          <View style={{ flexDirection: 'row', gap: 3 }} accessible accessibilityLabel={week.waiting ? 'Plan not started' : `Week ${week.number} of ${week.length}`}>
            {Array.from({ length: week.length }, (_, i) => (
              <View key={i} style={{ flex: 1, height: 26, borderRadius: 3, backgroundColor: week.waiting || i >= week.number ? '#ffffff44' : i === week.number - 1 ? '#ff6a4a' : FIXED.white }} />
            ))}
          </View>
          <T color={FIXED.white}>{week.note}</T>
          <Button quiet title="See the whole plan" onPress={() => router.push({ pathname: '/whole-plan', params: { race: race.id } })} />
        </>
      }>
      {chooser}
      {myNudges(state).map((n) => <NudgeCard key={n.from} nudge={n} />)}

      {resting ? (
        <View style={{ gap: 10 }}>
          <T kind="heading">You’re taking this week off</T>
          <T>Rest up. Your streak is safe and nobody can nudge you.</T>
          <Button title="Start training again" onPress={() => { setRest(false); }} />
        </View>
      ) : now >= 0 ? (
        <View style={{ gap: 10 }}>
          <View>
            <T kind="heading">Today: {week.sessions[now].title}</T>
            <T>{week.sessions[now].detail}</T>
          </View>
          <View style={s.pair}>
            <Button style={s.flex} title="I did it" onPress={() => toggle(now)} />
            <Button style={s.flex} quiet title="How to do it" onPress={() => openSession(race, level, start, now)} />
          </View>
        </View>
      ) : (
        <View>
          <T kind="heading">{didToday ? 'Done for today' : x >= goal ? 'Week goal done' : 'Nothing planned today'}</T>
          <T>{next >= 0 ? `Next up: ${week.sessions[next].title} on ${format(parse(dates[next]), { weekday: 'long' })}.` : done.length < week.sessions.length ? 'You can still catch up on a session below.' : 'That’s the whole week. Rest well.'}</T>
        </View>
      )}

      <View style={{ gap: 10 }}>
        <View style={s.between}>
          <T kind="heading">This week</T>
          <T kind="bold" color={x >= goal ? c.red : c.dim}>{x >= goal ? `Goal hit, ${x} done` : `${x} of ${goal} done`}</T>
        </View>
        <GoalBar done={x} goal={goal} />
        {!!streakLine(weeks) && <T kind="small">{streakLine(weeks)}</T>}
        <View>
          {week.sessions.map((q, i) => (
            <SessionRow
              key={q.day + q.title} first={!i} session={q} on={done.includes(i)} others={alsoDid(state, race, q)}
              onToggle={() => toggle(i)} onInfo={() => openSession(race, level, start, i)}
            />
          ))}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <T kind="heading">Friends on this race</T>
        {friends.map(({ person }, i) => (
          <WeekRow key={person.id} first={!i} person={person} week={progress(state, person, race)} onPress={() => openPerson(person.id)} right={<NudgeButton person={person} race={race} />} />
        ))}
        {!friends.length && <T>None yet. Send a friend your plan and you’ll see each other’s week here.</T>}
        <Button quiet={!!friends.length} title="Send this plan to friends" onPress={() => router.push({ pathname: '/send-plan', params: { race: race.id } })} />
      </View>

      {weeks.length > 1 && (
        <View style={{ gap: 10 }}>
          <T kind="heading">Your last weeks</T>
          <WeekBars weeks={weeks} mine />
        </View>
      )}

      <View style={{ gap: 16 }}>
        <T kind="heading">Make it fit you</T>
        <GoalPicker race={race} planned={week.sessions.length} />
        <View style={{ gap: 8 }}>
          <T kind="bold">Plan</T>
          <Chips items={[['0', LEVELS[0]], ['1', LEVELS[1]]] as const} value={level ? '1' : '0'} onChange={(v) => { setLevel(race.id, v === '1' ? 1 : 0); }} />
        </View>
        <View style={{ gap: 8 }}>
          <T kind="bold">Remind me on training days</T>
          <Chips items={HOURS} value={state.remind === null ? '' : (String(state.remind) as '7')} onChange={(h) => { setRemind(h ? Number(h) : null); }} />
        </View>
        {!resting && (
          <View style={{ gap: 6 }}>
            <Button quiet title="Take this week off" onPress={() => { setRest(true); }} />
            <T kind="small">For an injury, an illness or a holiday. You keep your streak.</T>
          </View>
        )}
      </View>
      <T kind="small">Example plan, not written by a coach. Skip a session if something hurts, and check with a doctor before you start if you have a health condition.</T>
    </Screen>
  );
}
