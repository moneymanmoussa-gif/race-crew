import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { RacePlan, short } from '@/components/goal-bits';
import { PlusCard, useLocked } from '@/components/plus-bits';
import { Close } from '@/components/race-bits';
import { Button, Field, Row, s, Screen, success, T, useColors } from '@/components/ui';
import { article, clock, rankFor, toSecs } from '@/lib/medals';
import { aimLine, aimProblem, canAim, predict, sessionPace } from '@/lib/pace';
import { wholePlan } from '@/lib/plan';
import { findRace } from '@/lib/select';
import { useStore } from '@/lib/store';

/** Pick a finish time and see what it takes, on race day and in training. */
export default function GoalTime() {
  const { race: id } = useLocalSearchParams<{ race: string }>();
  const { state, setEntry } = useStore();
  const c = useColors(), locked = useLocked();
  const race = findRace(state, id), mine = race && state.mine[race.id];
  const boxes = (secs: number): [string, string] => [String(Math.floor(secs / 3600)), String(Math.floor(secs / 60) % 60).padStart(2, '0')];
  const [[h, m], set] = useState<[string, string]>(() => (mine?.aim ? boxes(mine.aim) : ['', '']));
  if (!race || !mine || !canAim(race.type)) return <Screen sheet><View style={s.between}><T kind="title">Goal time</T><Close /></View><T>Commit to a race first.</T></Screen>;

  const typed = toSecs([h, m, '']);
  const bad = typed === null ? '' : Number.isNaN(typed) ? 'Minutes go up to 59.' : aimProblem(race.type, typed);
  const aim = bad ? null : typed;
  const guess = predict(race.type, state.medals);
  // To the next minute up, because a goal you can reach is worth more.
  const hint = guess && Math.ceil(guess.secs / 60) * 60;
  const rank = aim ? rankFor(race.type, state.division, aim) : 0;
  const seen = new Set<string>();
  const training = aim ? wholePlan(race, mine.level).flatMap((w) => w.week.sessions).flatMap((q) => {
    const pace = seen.has(q.title) ? '' : sessionPace(race, q.title, q.detail, aim, state.medals, state.units);
    seen.add(q.title);
    return pace ? [{ title: q.title, pace }] : [];
  }) : [];
  const save = (to: number | null) => { setEntry(race.id, { aim: to }); success(); router.back(); };

  return (
    <Screen sheet>
      <View style={[s.between, { alignItems: 'flex-start' }]}>
        <View style={s.flex}>
          <T kind="title">Goal time</T>
          <T>{race.name}</T>
        </View>
        <Close />
      </View>
      <View style={{ gap: 6 }}>
        <View style={s.pair}>
          <Field label="Hours" value={h} onChangeText={(x) => set([x, m])} keyboardType="number-pad" inputMode="numeric" maxLength={2} placeholder="0" />
          <Field label="Minutes" value={m} onChangeText={(x) => set([h, x])} keyboardType="number-pad" inputMode="numeric" maxLength={2} placeholder="0" />
        </View>
        {bad ? <T kind="bold">{bad}</T> : <T kind="small">Only you see your goal.</T>}
      </View>
      {guess && hint !== aim && (
        <View style={[s.card, { backgroundColor: c.soft, gap: 12 }]}>
          <T>{guess.from.type === race.type ? `Your best here is ${clock(guess.from.secs)}, from ${guess.from.name}.` : `Your ${clock(guess.from.secs)} at ${guess.from.name} points to about ${short(hint!)}.`}</T>
          <Button quiet title={`Use ${short(hint!)}`} onPress={() => set(boxes(hint!))} />
        </View>
      )}
      {!!aim && (
        <>
          <View>
            <T kind="heading" color={c.red}>{aimLine(race.type, aim, state.units)}</T>
            {rank > 1 && <T>That would be {article(rank)} medal.</T>}
          </View>
          {guess && aim < guess.secs * 0.95 && <T kind="bold">That’s a lot faster than your races so far. Your easy runs stay at a pace you can hold now.</T>}
          {locked && <PlusCard perk="pace" text="Where to be at every point on race day, and how fast to do each session until then." />}
          {!locked && <View>
            <T kind="heading">On race day</T>
            <RacePlan race={race} aim={aim} />
          </View>}
          {!locked && !!training.length && (
            <View>
              <T kind="heading">In training</T>
              {training.map((q, i) => <Row key={q.title} first={!i} title={q.title} sub={q.pace} />)}
            </View>
          )}
        </>
      )}
      <Button title={mine.aim ? 'Save my goal' : 'Set my goal'} disabled={!aim} onPress={() => save(aim)} />
      {!!mine.aim && <Button quiet title="Remove my goal" onPress={() => save(null)} />}
      <T kind="small">These are estimates, not from a coach. Slow down when it’s hot, hilly or you’re tired.</T>
    </Screen>
  );
}
