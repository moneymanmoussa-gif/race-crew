import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { openPerson, WeekRow } from '@/components/friend-bits';
import { GoalTimeRow, usePace } from '@/components/goal-bits';
import { NoRace } from '@/components/no-race';
import { openAthletes } from '@/components/compare-bits';
import { ComebackCard, openPlans, ReadyCard } from '@/components/plan-bits';
import { openPlus, useLocked } from '@/components/plus-bits';
import { TodaysMeets } from '@/components/meet-bits';
import { TopMedal } from '@/components/race-medal';
import { MyRaceCards } from '@/components/race-week';
import { DoneRow, GoalPicker, NudgeButton, NudgeCard, openExtra, openLibrary, openProgress, openSeason, openSession, openShare, openWorkout, openWorkouts, SessionRow, streakLine, useToggle, WeekBars } from '@/components/training';
import { Button, Chips, FIXED, Row, s, Screen, success, T, useColors } from '@/components/ui';
import { WeekStrip } from '@/components/week-strip';
import { LIVE } from '@/lib/backend';
import { inWords } from '@/lib/compare';
import { format, iso, isPast, midnight, monday, parse, toGo } from '@/lib/dates';
import { myWeek } from '@/lib/days';
import { DAYS, keySessions, planWeek, weekTotal } from '@/lib/plan';
import { HOURS } from '@/lib/reminders';
import { alsoDid, committed, doneThisWeek, lastWeeks, listNames, mainRace, me, ME, myCommitted, myNudges, progress, weekKey, workouts } from '@/lib/select';
import { inUnits } from '@/lib/sessions';
import { useStore } from '@/lib/store';
import { LEVELS, type Level } from '@/lib/types';
import { kindOf, totalsLine } from '@/lib/workout';

/** This week's workouts outside the plan, and a way to add one. */
function Extras({ empty }: { empty?: boolean }) {
  const { state } = useStore();
  const list = workouts(state, me(state)).filter((w) => w.extra && w.week === monday());
  return (
    <View style={{ gap: 10 }}>
      {!!list.length && <View>{list.map((w, i) => <DoneRow key={w.key} first={!i && !!empty} item={w} onPress={() => openExtra(w.key)} />)}</View>}
      <Button quiet title={empty ? 'Log a workout' : 'Log another workout'} onPress={() => openExtra()} />
      {empty && <Row first title="Training library" sub="Warm-ups, stretches, and how to do every exercise and session" onPress={openLibrary} />}
      {empty && !!state.extras.length && <Button quiet title="See all my workouts" onPress={() => openWorkouts(ME)} />}
    </View>
  );
}

export default function TrainScreen() {
  const { state, setLevel, setMain, setRest, setRemind, refresh } = useStore();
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
  const main = mainRace(state, me(state));
  const race = mine.find((r) => r.id === pick) ?? main ?? mine.find((r) => !isPast(r)) ?? mine[0];
  const toggle = useToggle(race);
  const paceOf = usePace(race), locked = useLocked();
  if (!race) return <NoRace title="Train" week><Extras empty /></NoRace>;
  const chooser = mine.length > 1 && <Chips items={mine.map((r) => [r.id, r.label] as const)} value={race.id} onChange={setPick} />;
  if (isPast(race))
    return (
      <Screen>
        <T kind="title">Train</T>
        {chooser}
        <MyRaceCards />
        <T>{race.name} is done. When you’re ready for the next one, pick it on the map.</T>
        <Button quiet title="Open the map" onPress={() => router.navigate('/')} />
        <Extras empty />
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
  // In the order I do them, with what I moved
  const plan = myWeek(state, race, start), open = plan.filter((p) => !done.includes(p.i));
  // Today's session, or else the next one this week that is still open
  const now = open.find((p) => p.date === today)?.i ?? -1, next = open.find((p) => p.date > today);
  const did = plan.find((p) => p.date === today && done.includes(p.i))?.i ?? -1;
  const logOf = (i: number) => state.logs[`${weekKey(race.id)}|${i}`];
  const time = totalsLine(workouts(state, self).filter((w) => w.week === start && (w.extra || w.race.id === race.id)), state.units), total = time && `${time} so far`;
  const friends = committed(state, race.id).filter((m) => m.person.friend);
  // What to keep in a busy week, less what is done already
  const key = keySessions(week), keep = [...new Set(week.sessions.filter((q, i) => q.key && !done.includes(i)).map((q) => q.title))];

  return (
    <Screen
      onRefresh={LIVE ? refresh : undefined}
      header={
        <>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <View style={[s.flex, { gap: 8 }]}>
              <View>
                <T kind="title" color={FIXED.white}>{week.waiting ? 'Getting ready' : week.left === 1 ? 'Race week' : `Week ${week.number} of ${week.length}`}</T>
                <T color={FIXED.onBlue}>{race.name}, {toGo(race)}</T>
              </View>
              <T color={FIXED.white}>{week.note}</T>
              {!!weekTotal(week, state.units) && <T color={FIXED.onBlue}>{weekTotal(week, state.units)}</T>}
            </View>
            <TopMedal race={race} />
          </View>
          <View style={{ flexDirection: 'row', gap: 3 }} accessible accessibilityLabel={week.waiting ? 'Plan not started' : `Week ${week.number} of ${week.length}`}>
            {Array.from({ length: week.length }, (_, i) => (
              <View key={i} style={{ flex: 1, height: 26, borderRadius: 3, backgroundColor: week.waiting || i >= week.number ? '#ffffff44' : i === week.number - 1 ? '#ff6a4a' : FIXED.white }} />
            ))}
          </View>
          <Button quiet title="See the whole plan" onPress={() => router.push({ pathname: '/whole-plan', params: { race: race.id } })} />
        </>
      }>
      {chooser}
      {!!main && main.id !== race.id && (
        <View style={[s.card, { backgroundColor: c.soft, gap: 12 }]}>
          <T>You’re training for {main.name} first, so this plan is waiting. Your week goal and streak follow your main race.</T>
          <Button title="Train for this one first" onPress={() => { setMain(race.id); success(); }} />
        </View>
      )}
      <MyRaceCards />
      {week.number > 1 && <ReadyCard race={race} />}
      {!resting && <ComebackCard race={race} />}
      <TodaysMeets />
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
            <T>{inUnits(week.sessions[now].detail, state.units)}</T>
            {!!paceOf(week.sessions[now]) && <T kind="bold" color={c.blue}>{paceOf(week.sessions[now])}</T>}
          </View>
          <View style={s.pair}>
            <Button style={s.flex} title="I did it" onPress={() => toggle(now)} />
            <Button style={s.flex} quiet title="How to do it" onPress={() => openSession(race, level, start, now)} />
          </View>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          <View>
          <T kind="heading">{did >= 0 ? 'Done for today' : x >= goal ? 'Week goal done' : 'Nothing planned today'}</T>
          <T>{next ? `Next up: ${next.q.title} on ${format(parse(next.date), { weekday: 'long' })}.` : done.length < week.sessions.length ? 'You can still catch up on a session below.' : 'That’s the whole week. Rest well.'}</T>
          </View>
          {did >= 0 && !logOf(did) && week.left > 1 && <Button title="Add how it went" onPress={() => openWorkout(race.id, start, did)} />}
        </View>
      )}

      <View style={{ gap: 10 }}>
        <View style={s.between}>
          <T kind="heading">This week</T>
          <T kind="bold" color={x >= goal ? c.red : c.dim}>{x >= goal ? `Goal hit, ${x} done` : `${x} of ${goal} done`}</T>
        </View>
        <WeekStrip today={(new Date().getDay() + 6) % 7} days={Array.from({ length: 7 }, (_, d) => { const at = parse(start); at.setDate(at.getDate() + d); const on = plan.filter((p) => p.date === iso(at)), left = on.find((p) => !done.includes(p.i)); return on.length ? { kind: kindOf((left ?? on[0]).q.title), done: !left } : null; })} />
        {!!total && <T kind="bold">{total}</T>}
        {!!streakLine(weeks) && <T kind="small">{streakLine(weeks)}</T>}
        {x >= goal && <Button quiet title="Share my week" onPress={() => openShare()} />}
        <View>
          {plan.map(({ q, i, day }, k) => (
            <SessionRow
              key={q.day + q.title} first={!k} session={q} day={day} pace={i === now ? '' : paceOf(q)} on={done.includes(i)} log={logOf(i)} others={alsoDid(state, race, q)} onLog={() => openWorkout(race.id, start, i)}
              onToggle={() => toggle(i)} onInfo={() => openSession(race, level, start, i)}
            />
          ))}
        </View>
        {!!key.length && keep.length > 0 && x < goal && !resting && <T kind="small"><T kind="small" style={{ fontWeight: '600' }}>Busy week? </T>Keep {listNames(keep)}, and skip the rest.</T>}
        <Extras />
      </View>

      <View style={{ gap: 6 }}>
        <T kind="heading">Friends on this race</T>
        {friends.map(({ person }, i) => (
          <WeekRow key={person.id} first={!i} person={person} week={progress(state, person, race)} onPress={() => openPerson(person.id)} right={<NudgeButton person={person} race={race} />} />
        ))}
        {!friends.length && <T>None yet. Send a friend your plan and you’ll see each other’s week here.</T>}
        <Button quiet={!!friends.length} title="Send this plan to friends" onPress={() => router.push({ pathname: '/send-plan', params: { race: race.id } })} />
      </View>

      {(weeks.length > 1 || x > 0) && (
        <View style={{ gap: 10 }}>
          <T kind="heading">{weeks.length > 1 ? 'Your last weeks' : 'Your workouts'}</T>
          {weeks.length > 1 && <WeekBars weeks={weeks} mine />}
          <View style={s.pair}>
            <Button style={s.flex} quiet title="My progress" onPress={openProgress} />
            <Button style={s.flex} quiet title="My workouts" onPress={() => openWorkouts(ME)} />
          </View>
        </View>
      )}

      <View style={{ gap: 16 }}>
        <T kind="heading">Make it fit you</T>
        {mine.filter((r) => !isPast(r)).length > 1 && <Row first title="Your season" sub={`Main race: ${main?.name}`} onPress={openSeason} />}
        <GoalTimeRow race={race} />
        <GoalPicker race={race} planned={week.sessions.length} />
        {week.left > 1 && <Row first title="Your training days" sub={DAYS.filter((d) => plan.some((p) => p.day === d)).join(', ')} onPress={() => router.push({ pathname: '/training-days', params: { race: race.id } })} />}
        <View style={{ gap: 8 }}>
          <T kind="bold">Plan</T>
          <Chips items={[['0', LEVELS[0]], ['1', LEVELS[1]], ['2', locked ? `${LEVELS[2]} (Plus)` : LEVELS[2]]] as const} value={String(level) as '0'} onChange={(v) => { if (v === '2' && locked) openPlus('advanced'); else setLevel(race.id, Number(v) as Level); }} />
          {level === 2 && <T kind="small">For people who already train most days of the week. If that isn’t you yet, start with Intermediate.</T>}
        </View>
        <Row first title="Plans from other coaches" sub={`Public ${inWords(race.type)} plans, with links`} onPress={() => openPlans(race.type)} />
        <Row title="Training library" sub="Warm-ups, stretches, and how to do every exercise and session" onPress={openLibrary} />
        <Row title="See how faster people train" sub="Put your week next to theirs" onPress={() => openAthletes(race.type)} />
        <View style={{ gap: 8 }}>
          <T kind="bold">Remind me on training days</T>
          <Chips items={HOURS} value={state.remind === null ? '' : (String(state.remind) as '7')} onChange={(h) => { setRemind(h ? Number(h) : null); }} />
        </View>
        {!resting && (
          <View style={{ gap: 6 }}>
            <Button quiet title="Take this week off" onPress={() => { setRest(true); }} />
            <T kind="small">For an injury, an illness or a vacation. You keep your streak.</T>
          </View>
        )}
      </View>
      <T kind="small">Example plan, not written by a coach. Skip a session if something hurts, and check with a doctor before you start if you have a health condition.</T>
    </Screen>
  );
}
